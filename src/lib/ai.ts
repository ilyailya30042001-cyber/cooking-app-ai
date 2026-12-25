import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

import { anthropicProvider } from './providers/anthropic';
import { type ProviderId, PROVIDERS } from './providers/catalog';
import { compatibleProvider } from './providers/compatible';
import { openaiProvider } from './providers/openai';
import { yandexProvider } from './providers/yandex';
import { ChatError, type ChatMessage, type Provider, type Reply, type StepOptions } from './providers/types';
import { runTool } from './tools';

export type { Activity, ChatMessage } from './providers/types';

const MAX_STEPS = 8;
const MAX_STREAM_RETRIES = 2;

export function createProvider(id: ProviderId, apiKey: string, fetchImpl?: typeof fetch): Provider {
  switch (id) {
    case 'anthropic':
      return anthropicProvider(apiKey, fetchImpl);
    case 'openai':
      return openaiProvider(apiKey, fetchImpl);
    case 'gemini':
      return compatibleProvider('https://generativelanguage.googleapis.com/v1beta/openai/', apiKey, fetchImpl, {
        effort: 'low',
        fallbacks: PROVIDERS.gemini.models.map((m) => m.id),
        silenceMs: 20_000,
      });
    case 'deepseek':
      return compatibleProvider('https://api.deepseek.com', apiKey, fetchImpl);
    case 'yandex':
      return yandexProvider(apiKey, fetchImpl);
  }
}

type TurnOptions = Omit<StepOptions, 'messages'> & {
  provider: Provider;
  history: ChatMessage[];
  /** История только дополняется: правка старых сообщений ломает проверку рассуждений. */
  onAppend: (messages: ChatMessage[]) => void;
};

const isConnectionError = (error: unknown) =>
  error instanceof Anthropic.APIConnectionError || error instanceof OpenAI.APIConnectionError;
const isApiError = (error: unknown) => error instanceof Anthropic.APIError || error instanceof OpenAI.APIError;

/** Один ход помощника: ответ модели, выполнение инструментов на телефоне, продолжение. */
export async function runTurn({ provider, history, onAppend, ...options }: TurnOptions): Promise<void> {
  const messages = [...history];
  let retries = 0;

  for (let step = 0; step < MAX_STEPS; step++) {
    options.onText('');
    options.onActivity('thinking');
    let reply: Reply;
    try {
      reply = await provider.step({ ...options, messages });
      retries = 0;
    } catch (error) {
      // Обрыв связи посреди ответа или нечитаемый JSON инструмента: повторяем этот же шаг.
      const final = options.signal.aborted || isApiError(error) || error instanceof ChatError;
      if (final || retries++ >= MAX_STREAM_RETRIES) throw error;
      step--;
      continue;
    }

    const { message, calls, status } = reply;
    if (status === 'refused') {
      throw new ChatError('Помощник не может ответить на этот запрос. Переформулируйте его или начните новый чат.');
    }
    // Оборванный вызов может выглядеть корректным, поэтому выполняем только завершённые.
    if (status === 'truncated') throw new ChatError('Ответ оборвался на середине. Попробуйте ещё раз.');

    if (calls.length === 0) {
      if (!message.content?.length) throw new ChatError('Пришёл пустой ответ. Попробуйте ещё раз.');
      messages.push(message);
      onAppend([message]);
      if (status === 'paused') continue;
      return;
    }

    const results = await Promise.all(
      calls.map(async (call): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
        const result = await runTool(call.name, call.input);
        return { type: 'tool_result', tool_use_id: call.id, content: result.text, is_error: result.isError ?? false };
      }),
    );
    // Вызов и его результат сохраняются вместе: без пары API отклонит историю.
    const pair: ChatMessage[] = [message, { role: 'user', content: results }];
    messages.push(...pair);
    onAppend(pair);
    // Карточка рецепта сама и есть ответ: второй запрос ради прощальной фразы только тянет время.
    if (calls.every((c) => c.name === 'show_recipe') && results.every((r) => !r.is_error)) return;
  }
  throw new ChatError('Помощник сделал слишком много шагов подряд. Попробуйте уточнить запрос.');
}

export function describeError(error: unknown): string {
  if (error instanceof ChatError) return error.message;
  if (!(error instanceof Anthropic.APIError || error instanceof OpenAI.APIError))
    return 'Что-то пошло не так. Попробуйте ещё раз.';
  if (isConnectionError(error)) return 'Нет связи с нейросетью. Проверьте интернет.';
  const quota = error instanceof OpenAI.APIError && error.code === 'insufficient_quota';
  if (error.status === 402 || quota) return 'На балансе ключа закончились деньги. Пополните его на сайте нейросети.';
  switch (error.status) {
    case 401:
      return 'Ключ не принят. Проверьте его в разделе «Профиль».';
    case 403:
      return 'Доступ запрещён: у ключа нет прав или сервис недоступен в вашем регионе.';
    case 404:
      return 'Эта модель недоступна для вашего ключа. Выберите другую в разделе «Профиль».';
    case 429:
      return 'Слишком много запросов или исчерпан лимит. Подождите минуту и повторите.';
  }
  // Без кода приходят ошибки посреди ответа: связь есть, отказала сама нейросеть.
  if (error.status !== undefined && error.status < 500)
    return `Запрос отклонён. Проверьте ключ и баланс или начните новый чат.\n${error.message}`;
  return 'Нейросеть сейчас перегружена. Попробуйте чуть позже.';
}
