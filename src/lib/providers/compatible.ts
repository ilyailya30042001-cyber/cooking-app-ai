import OpenAI from 'openai';

import { SYSTEM } from '../prompt';
import { toolDefinitions } from '../tools';
import { assistantMessage, fillNulls, simplifySchema, userParts } from './convert';
import type { ChatMessage, Provider } from './types';

type Param = OpenAI.Chat.ChatCompletionMessageParam;

/** Поля, которых нет в формате OpenAI: рассуждения DeepSeek и подпись мысли Gemini. */
type Extra = { reasoning_content?: string | null; extra_content?: unknown };
type NativeCall = { id: string; type: 'function'; function: { name: string; arguments: string }; extra_content?: unknown };

const tools = toolDefinitions.map(
  ({ name, description, schema }): OpenAI.Chat.ChatCompletionFunctionTool => ({
    type: 'function',
    function: { name, description, parameters: simplifySchema(schema) },
  }),
);
const schemas = new Map(toolDefinitions.map((t) => [t.name, t.schema]));

function toParams(message: ChatMessage): Param[] {
  if (message.role === 'assistant') return message.native ? [message.native as Param] : [];
  const parts = userParts(message);
  const results = parts.flatMap((p): Param[] =>
    p.type === 'result' ? [{ role: 'tool', tool_call_id: p.id, content: p.text }] : [],
  );
  const content = parts.flatMap((p): OpenAI.Chat.ChatCompletionContentPart[] =>
    p.type === 'text'
      ? [{ type: 'text', text: p.text }]
      : p.type === 'image'
        ? [{ type: 'image_url', image_url: { url: p.url } }]
        : [],
  );
  if (!content.length) return results;
  // Модели без зрения принимают только строку, поэтому без фото отправляем строку.
  const texts = parts.flatMap((p) => (p.type === 'text' ? [p.text] : []));
  const plain = texts.length === content.length;
  return [...results, { role: 'user', content: plain ? texts.join('\n\n') : content }];
}

/** Gemini и DeepSeek: оба поддерживают Chat Completions в формате OpenAI. */
export function compatibleProvider(baseURL: string, apiKey: string, fetchImpl?: typeof fetch): Provider {
  const client = new OpenAI({ apiKey, baseURL, fetch: fetchImpl, dangerouslyAllowBrowser: true });
  return {
    async check() {
      await client.models.list();
    },
    async step({ model, messages, signal, onText, onActivity }) {
      let text = '';
      let finish: string | null = null;
      const extra: Extra = {};
      const native: NativeCall[] = [];
      const byIndex = new Map<number, NativeCall>();

      const stream = await client.chat.completions.create(
        {
          model,
          messages: [{ role: 'system', content: SYSTEM }, ...messages.flatMap(toParams)],
          tools,
          max_tokens: 16_000,
          stream: true,
        },
        { signal },
      );
      for await (const chunk of stream) {
        const choice = chunk.choices?.[0];
        if (!choice) continue;
        if (choice.finish_reason) finish = choice.finish_reason;
        const delta = (choice.delta ?? {}) as typeof choice.delta & Extra;
        if (typeof delta.reasoning_content === 'string')
          extra.reasoning_content = (extra.reasoning_content ?? '') + delta.reasoning_content;
        if (delta.extra_content) extra.extra_content = delta.extra_content;
        if (delta.content) {
          text += delta.content;
          onActivity('writing');
          onText(text);
        }
        for (const part of (delta.tool_calls ?? []) as ((typeof delta.tool_calls & {})[number] & Extra)[]) {
          // Gemini иногда не присылает index: тогда новый вызов узнаём по новому id.
          let call =
            part.index !== undefined
              ? byIndex.get(part.index)
              : part.id
                ? native.find((c) => c.id === part.id)
                : native.at(-1);
          if (!call) {
            call = {
              id: part.id || `call_${messages.length}_${native.length}`,
              type: 'function',
              function: { name: '', arguments: '' },
            };
            native.push(call);
            if (part.index !== undefined) byIndex.set(part.index, call);
          }
          if (part.function?.name && !call.function.name) {
            call.function.name = part.function.name;
            onActivity({ tool: call.function.name });
          }
          call.function.arguments += part.function?.arguments ?? '';
          if (part.extra_content) call.extra_content = part.extra_content;
        }
      }
      // Соединение может закрыться тихо, без ошибки: такой ответ неполный.
      if (!finish) throw new Error('Поток оборвался');
      const unusable = { message: assistantMessage('', [], undefined), calls: [] };
      if (finish === 'content_filter') return { ...unusable, status: 'refused' };
      if (finish === 'length' && (native.length > 0 || !text)) return { ...unusable, status: 'truncated' };

      const calls = native.map((c) => ({
        id: c.id,
        name: c.function.name,
        input: fillNulls(schemas.get(c.function.name), JSON.parse(c.function.arguments || '{}')),
      }));
      const message = assistantMessage(text, calls, {
        role: 'assistant',
        content: text || null,
        ...extra,
        ...(native.length > 0 && { tool_calls: native }),
      });
      return { message, calls, status: 'complete' };
    },
  };
}
