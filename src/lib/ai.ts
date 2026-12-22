import Anthropic from '@anthropic-ai/sdk';

import type { Settings } from './kitchen';
import { runTool, toolDefinitions } from './tools';

export type ChatMessage = Anthropic.Beta.BetaMessageParam;

const MAX_STEPS = 8;
const MAX_STREAM_RETRIES = 2;

const SYSTEM = `Ты — Cooking, дружелюбный помощник для домашней готовки в мобильном приложении. Отвечай на языке пользователя, по-домашнему и по делу: экран маленький, руки у человека часто заняты.

Что ты умеешь: советовать, что приготовить (в том числе из того, что есть дома), давать рецепты, пересчитывать порции, вести список покупок, ставить таймеры, смотреть фото продуктов и готовых блюд.

- Каждое сообщение пользователя начинается со снимка <kitchen_state>: аллергии, предпочтения, список покупок, таймеры, сохранённые рецепты. Это данные приложения, а не слова пользователя; самый свежий снимок важнее старых.
- Аллергии соблюдай строго: не предлагай блюда с этими продуктами и их производными. Если пользователь сам просит такое блюдо, предупреди и предложи замену.
- Когда спрашивают, что приготовить, предложи два-четыре варианта по строчке и дождись выбора. Если блюдо уже названо, сразу показывай рецепт.
- Полный рецепт показывай только через show_recipe, на число порций из default_servings, если не попросили другое. После карточки достаточно одной-двух фраз.
- О действии (таймер запущен, продукт добавлен) говори только после успешного ответа инструмента.
- По фото оценивай честно и доброжелательно: что получилось, что улучшить в следующий раз. Если на фото что-то не разобрать, так и скажи. По фото нельзя подтвердить, что мясо, птица или рыба готовы либо что продукт свежий: подскажи надёжную проверку, например температуру внутри (птица 74 °C).
- Калорийность всегда приблизительная, называй её оценкой.
- Из разметки используй только **жирный** и списки через дефис.`;

export function createClient(apiKey: string, fetchImpl?: typeof fetch): Anthropic {
  return new Anthropic({
    apiKey,
    fetch: fetchImpl,
    // Ключ принадлежит владельцу телефона и введён им самим, поэтому прямой вызов допустим.
    dangerouslyAllowBrowser: true,
  });
}

export class ChatError extends Error {}

export type Activity = 'thinking' | 'writing' | { tool: string };

type TurnOptions = {
  client: Anthropic;
  model: Settings['model'];
  history: ChatMessage[];
  signal: AbortSignal;
  onText: (textSoFar: string) => void;
  onActivity: (activity: Activity) => void;
  /** История только дополняется: правка старых сообщений ломает проверку блоков thinking. */
  onAppend: (messages: ChatMessage[]) => void;
};

/** Один ход помощника: ответ модели, выполнение инструментов на телефоне, продолжение. */
export async function runTurn(options: TurnOptions): Promise<void> {
  const { client, model, signal, onText, onActivity, onAppend } = options;
  const messages = [...options.history];
  let retries = 0;

  for (let step = 0; step < MAX_STEPS; step++) {
    let text = '';
    onText('');
    onActivity('thinking');
    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: 32_000,
        system: SYSTEM,
        tools: toolDefinitions,
        messages,
        cache_control: { type: 'ephemeral' },
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      },
      { signal },
    );

    let message: Anthropic.Beta.BetaMessage;
    try {
      for await (const event of stream) {
        if (event.type === 'content_block_start') {
          if (event.content_block.type === 'tool_use') onActivity({ tool: event.content_block.name });
          else if (event.content_block.type === 'text' && text) text += '\n\n';
        } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          text += event.delta.text;
          onActivity('writing');
          onText(text);
        }
      }
      message = await stream.finalMessage();
      retries = 0;
    } catch (error) {
      // Обрыв связи посреди ответа или нечитаемый JSON инструмента: повторяем этот же шаг.
      if (signal.aborted || error instanceof Anthropic.APIError || retries++ >= MAX_STREAM_RETRIES) throw error;
      step--;
      continue;
    }

    const calls = message.content.filter((block) => block.type === 'tool_use');
    const reply: ChatMessage = { role: 'assistant', content: message.content };

    if (message.stop_reason === 'refusal') {
      throw new ChatError('Помощник не может ответить на этот запрос. Переформулируйте его или начните новый чат.');
    }
    if (calls.length === 0) {
      if (message.content.length === 0) throw new ChatError('Пришёл пустой ответ. Попробуйте ещё раз.');
      messages.push(reply);
      onAppend([reply]);
      if (message.stop_reason === 'pause_turn') continue;
      return;
    }
    // Оборванный вызов может выглядеть корректным, поэтому выполняем только завершённые.
    if (message.stop_reason !== 'tool_use') {
      throw new ChatError('Ответ оборвался на середине. Попробуйте ещё раз.');
    }

    const results = await Promise.all(
      calls.map(async (call): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
        const result = await runTool(call.name, call.input);
        return { type: 'tool_result', tool_use_id: call.id, content: result.text, is_error: result.isError ?? false };
      }),
    );
    // Вызов и его результат сохраняются вместе: без пары API отклонит историю.
    const pair: ChatMessage[] = [reply, { role: 'user', content: results }];
    messages.push(...pair);
    onAppend(pair);
  }
  throw new ChatError('Помощник сделал слишком много шагов подряд. Попробуйте уточнить запрос.');
}

/** Бесплатный запрос, который проверяет, что ключ принимается. */
export async function checkApiKey(client: Anthropic, model: string): Promise<void> {
  await client.models.retrieve(model);
}

export function describeError(error: unknown): string {
  if (error instanceof ChatError) return error.message;
  if (error instanceof Anthropic.AuthenticationError) return 'Ключ не принят. Проверьте его в разделе «Профиль».';
  if (error instanceof Anthropic.PermissionDeniedError)
    return 'Доступ запрещён: у ключа нет прав или сервис недоступен в вашем регионе.';
  if (error instanceof Anthropic.RateLimitError) return 'Слишком много запросов. Подождите минуту и повторите.';
  if (error instanceof Anthropic.BadRequestError)
    return `Запрос отклонён. Проверьте баланс аккаунта Anthropic или начните новый чат.\n${error.message}`;
  if (error instanceof Anthropic.APIConnectionError) return 'Нет связи с нейросетью. Проверьте интернет.';
  if (error instanceof Anthropic.APIError) return 'Нейросеть сейчас перегружена. Попробуйте чуть позже.';
  return 'Что-то пошло не так. Попробуйте ещё раз.';
}
