import OpenAI from 'openai';

import { SYSTEM } from '../prompt';
import { type ToolDefinition, toolDefinitions } from '../tools';
import { assistantMessage, fillNulls, simplifySchema, userParts } from './convert';
import { ChatError, type ChatMessage, type Provider, type Reply, type StepOptions } from './types';

type Param = OpenAI.Chat.ChatCompletionMessageParam;

/** Поля, которых нет в формате OpenAI: рассуждения DeepSeek и подпись мысли Gemini. */
type Extra = { reasoning_content?: string | null; extra_content?: unknown };
type NativeCall = {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
  extra_content?: unknown;
};

const toTool = ({ name, description, schema }: ToolDefinition): OpenAI.Chat.ChatCompletionFunctionTool => ({
  type: 'function',
  function: { name, description, parameters: simplifySchema(schema) },
});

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

type Options = {
  effort?: 'low';
  /** Запасные модели на случай, если выбранная перегружена. */
  fallbacks?: string[];
  /** Сколько ждать следующую часть ответа: перегруженный Gemini может молчать минутами. */
  silenceMs?: number;
  maxTokens?: number;
  headers?: Record<string, string>;
  /** Полное имя модели для запроса, если оно отличается от имени в каталоге. */
  modelName?: (id: string) => string;
  /** Своя проверка ключа вместо запроса списка моделей. */
  check?: (client: OpenAI) => Promise<void>;
};

const LAST_SILENCE_MS = 90_000;
const BUSY_MS = 5 * 60_000;
/** До какого времени не трогать перегруженную модель, чтобы не ждать её на каждом шаге. */
const busyUntil = new Map<string, number>();

/** Стоит ли пробовать другую модель. Плохой ключ или запрос она не исправит. */
function worthSwitching(error: unknown): boolean {
  if (!(error instanceof OpenAI.APIError)) return true;
  return error.status === undefined || [404, 408, 429].includes(error.status) || error.status >= 500;
}

/** Gemini, DeepSeek и Алиса: все поддерживают Chat Completions в формате OpenAI. */
export function compatibleProvider(
  baseURL: string,
  apiKey: string,
  fetchImpl?: typeof fetch,
  { effort, fallbacks = [], silenceMs, maxTokens = 16_000, headers, modelName = (id) => id, check }: Options = {},
): Provider {
  const client = new OpenAI({
    apiKey,
    baseURL,
    fetch: fetchImpl,
    defaultHeaders: headers,
    dangerouslyAllowBrowser: true,
  });

  async function attempt(options: StepOptions, model: string, last: boolean): Promise<Reply> {
    const { signal } = options;
    const limit = silenceMs && (last ? LAST_SILENCE_MS : silenceMs);
    const request = new AbortController();
    const stop = () => request.abort();
    let silent = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listen = () => {
      clearTimeout(timer);
      if (limit) timer = setTimeout(() => ((silent = true), stop()), limit);
    };
    signal.addEventListener('abort', stop);
    listen();
    try {
      return await read(options, model, request.signal, last, listen);
    } catch (error) {
      if (silent)
        throw new ChatError('Нейросеть слишком долго не отвечает: похоже, она перегружена. Попробуйте позже.');
      throw error;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
    }
  }

  async function read(
    { messages, onText, onActivity, system = SYSTEM, tools = toolDefinitions }: StepOptions,
    model: string,
    signal: AbortSignal,
    last: boolean,
    onChunk: () => void,
  ): Promise<Reply> {
    let text = '';
    let finish: string | null = null;
    const extra: Extra = {};
    const native: NativeCall[] = [];
    const byIndex = new Map<number, NativeCall>();

    const stream = await client.chat.completions.create(
      {
        model: modelName(model),
        messages: [{ role: 'system', content: system }, ...messages.flatMap(toParams)],
        tools: tools.map(toTool),
        ...(effort && { reasoning_effort: effort }),
        max_tokens: maxTokens,
        stream: true,
      },
      // Пока есть запасная модель, переключиться быстрее, чем повторять.
      { signal, ...(!last && { maxRetries: 0 }) },
    );
    for await (const chunk of stream) {
      onChunk();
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
    const schemas = new Map(tools.map((t) => [t.name, t.schema]));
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
  }

  return {
    async check() {
      await (check ? check(client) : client.models.list());
    },
    async step(options) {
      const all = [options.model, ...fallbacks.filter((id) => id !== options.model)];
      const free = all.filter((id) => (busyUntil.get(id) ?? 0) < Date.now());
      const queue = free.length ? free : all;
      for (const [index, model] of queue.entries()) {
        const last = index === queue.length - 1;
        try {
          return await attempt(options, model, last);
        } catch (error) {
          if (options.signal.aborted || last || !worthSwitching(error)) throw error;
          // Обрыв связи не говорит о самой модели, а отказ и долгое молчание — говорят.
          const overloaded =
            error instanceof ChatError ||
            (error instanceof OpenAI.APIError && !(error instanceof OpenAI.APIConnectionError));
          if (overloaded) busyUntil.set(model, Date.now() + BUSY_MS);
          options.onText('');
          options.onActivity('switching');
        }
      }
      throw new Error('Нет ни одной модели');
    },
  };
}
