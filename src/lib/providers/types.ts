import type Anthropic from '@anthropic-ai/sdk';

import type { ToolDefinition } from '../tools';

/**
 * Переписка хранится в формате Claude: по нему рисуется экран.
 * native — тот же ответ в исходном формате другой нейросети. Его возвращают без изменений,
 * потому что в нём подписи и рассуждения, без которых запрос отклоняют.
 */
export type ChatMessage = Anthropic.Beta.BetaMessageParam & { native?: unknown };

/** switching — модель перегружена, пробуем запасную. */
export type Activity = 'thinking' | 'writing' | 'switching' | { tool: string };

export type ToolCall = { id: string; name: string; input: unknown };

export type Reply = {
  message: ChatMessage;
  calls: ToolCall[];
  /** complete — ответ закончен; paused — попросить продолжить; остальное — ответ использовать нельзя. */
  status: 'complete' | 'paused' | 'refused' | 'truncated';
};

export type StepOptions = {
  model: string;
  messages: ChatMessage[];
  signal: AbortSignal;
  /** Для отдельных задач вроде поиска рецептов; по умолчанию — помощник и его инструменты. */
  system?: string;
  tools?: ToolDefinition[];
  onText: (textSoFar: string) => void;
  onActivity: (activity: Activity) => void;
};

export type Provider = {
  /** Один запрос к нейросети. */
  step: (options: StepOptions) => Promise<Reply>;
  /** Бесплатный запрос, который проверяет ключ. */
  check: () => Promise<void>;
};

export class ChatError extends Error {}
