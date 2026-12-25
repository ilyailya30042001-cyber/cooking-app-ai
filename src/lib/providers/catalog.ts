export type ProviderId = 'anthropic' | 'openai' | 'gemini' | 'deepseek' | 'yandex';

export type ModelInfo = { id: string; name: string; note: string; vision?: false };

export type ProviderInfo = {
  name: string;
  /** Название в родительном падеже, если оно склоняется. */
  nameOf?: string;
  company: string;
  keyUrl: string;
  keyPlaceholder: string;
  /** Своя подсказка под полем ключа. */
  keyHint?: string;
  /** Нужен ещё идентификатор каталога: он хранится вместе с ключом, см. joinKey. */
  folder?: true;
  /** Первая модель выбрана по умолчанию. */
  models: ModelInfo[];
};

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    name: 'Claude',
    company: 'Anthropic',
    keyUrl: 'https://platform.claude.com/settings/keys',
    keyPlaceholder: 'sk-ant-…',
    models: [
      { id: 'claude-opus-5-6', name: 'Opus 5.6', note: 'самые точные ответы' },
      { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', note: 'вдвое дешевле' },
    ],
  },
  openai: {
    name: 'ChatGPT',
    company: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-…',
    models: [
      { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', note: 'средняя' },
      { id: 'gpt-6-luna', name: 'GPT-6 Luna', note: 'лёгкая' },
      { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra', note: 'старшая' },
    ],
  },
  gemini: {
    name: 'Gemini',
    company: 'Google',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'Ключ из Google AI Studio',
    models: [
      { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', note: 'быстрая' },
      { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite', note: 'самая быстрая, ответы проще' },
      { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', note: 'умнее, но часто перегружена' },
    ],
  },
  deepseek: {
    name: 'DeepSeek',
    company: 'DeepSeek',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    keyPlaceholder: 'sk-…',
    models: [
      { id: 'deepseek-flash', name: 'DeepSeek Flash', note: 'быстрая, понимает фото' },
      { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro', note: 'без фото', vision: false },
    ],
  },
  yandex: {
    name: 'Алиса',
    nameOf: 'Алисы',
    company: 'Яндекс',
    keyUrl: 'https://aistudio.yandex.ru/',
    keyPlaceholder: 'Секретный ключ, AQVN…',
    keyHint:
      'Нужен аккаунт Yandex Cloud с оплатой: обычная Алиса и подписка на неё не подойдут. В Yandex AI Studio создайте API-ключ и скопируйте секретный ключ. Идентификатор каталога написан рядом с названием каталога в консоли.',
    folder: true,
    models: [
      { id: 'aliceai-llm-flash', name: 'Alice AI Flash', note: 'быстрая и дешёвая, без фото', vision: false },
      { id: 'aliceai-llm', name: 'Alice AI', note: 'старшая, дороже, без фото', vision: false },
    ],
  },
};

/** Каталог и ключ Яндекса лежат в защищённом хранилище одной строкой. */
export const joinKey = (folder: string, key: string) => `${folder.trim()}:${key.trim()}`;
export function splitKey(stored: string) {
  const at = stored.indexOf(':');
  return { folder: stored.slice(0, Math.max(0, at)), key: stored.slice(at + 1) };
}

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export const DEFAULT_MODELS = Object.fromEntries(PROVIDER_IDS.map((id) => [id, PROVIDERS[id].models[0].id])) as Record<
  ProviderId,
  string
>;

export const seesPhotos = (provider: ProviderId, model: string) =>
  PROVIDERS[provider].models.find((m) => m.id === model)?.vision !== false;
