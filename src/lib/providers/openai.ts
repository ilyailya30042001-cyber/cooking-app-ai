import OpenAI from 'openai';

import { SYSTEM } from '../prompt';
import { type ToolDefinition, toolDefinitions } from '../tools';
import { assistantMessage, userParts } from './convert';
import { ChatError, type ChatMessage, type Provider } from './types';

type Item = OpenAI.Responses.ResponseInputItem;

const toTool = ({ name, description, schema }: ToolDefinition): OpenAI.Responses.FunctionTool => ({
  type: 'function',
  name,
  description,
  parameters: schema,
  strict: true,
});

function toItems(message: ChatMessage): Item[] {
  if (message.role === 'assistant') return (message.native as Item[]) ?? [];
  const parts = userParts(message);
  const results = parts.flatMap((p): Item[] =>
    p.type === 'result' ? [{ type: 'function_call_output', call_id: p.id, output: p.text }] : [],
  );
  const content = parts.flatMap((p): OpenAI.Responses.ResponseInputContent[] =>
    p.type === 'text'
      ? [{ type: 'input_text', text: p.text }]
      : p.type === 'image'
        ? [{ type: 'input_image', image_url: p.url, detail: 'auto' }]
        : [],
  );
  return content.length ? [...results, { role: 'user', content }] : results;
}

/** ChatGPT через Responses API: в Chat Completions новые модели не вызывают инструменты с рассуждением. */
export function openaiProvider(apiKey: string, fetchImpl?: typeof fetch): Provider {
  const client = new OpenAI({ apiKey, fetch: fetchImpl, dangerouslyAllowBrowser: true });
  return {
    async check() {
      await client.models.list();
    },
    async step({ model, messages, signal, system = SYSTEM, tools = toolDefinitions, onText, onActivity }) {
      let text = '';
      let response: OpenAI.Responses.Response | undefined;
      const stream = await client.responses.create(
        {
          model,
          instructions: system,
          input: messages.flatMap(toItems),
          tools: tools.map(toTool),
          max_output_tokens: 32_000,
          stream: true,
          // Переписка живёт на телефоне, поэтому рассуждения возвращаем сами, в зашифрованном виде.
          store: false,
          include: ['reasoning.encrypted_content'],
        },
        { signal },
      );
      for await (const event of stream) {
        if (event.type === 'response.output_item.added') {
          if (event.item.type === 'function_call') onActivity({ tool: event.item.name });
          else if (event.item.type === 'message' && text) text += '\n\n';
        } else if (event.type === 'response.output_text.delta' || event.type === 'response.refusal.delta') {
          text += event.delta;
          onActivity('writing');
          onText(text);
        } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
          response = event.response;
        } else if (event.type === 'response.failed') {
          throw new ChatError(`ChatGPT не смог ответить. ${event.response.error?.message ?? ''}`.trim());
        } else if (event.type === 'error') {
          throw new ChatError(`ChatGPT не смог ответить. ${event.message}`);
        }
      }
      if (!response) throw new Error('Поток оборвался');
      const functionCalls = response.output.filter((item) => item.type === 'function_call');
      const incomplete = response.status === 'incomplete';
      if (incomplete && response.incomplete_details?.reason === 'content_filter') {
        return { message: assistantMessage('', [], []), calls: [], status: 'refused' };
      }
      if (incomplete && (functionCalls.length > 0 || !text)) {
        return { message: assistantMessage('', [], []), calls: [], status: 'truncated' };
      }
      const calls = functionCalls.map((c) => ({ id: c.call_id, name: c.name, input: JSON.parse(c.arguments) }));
      return { message: assistantMessage(text, calls, response.output), calls, status: 'complete' };
    },
  };
}
