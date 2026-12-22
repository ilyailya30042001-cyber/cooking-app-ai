export type ProviderId = 'anthropic' | 'openai' | 'gemini' | 'deepseek';

export type ModelInfo = { id: string; name: string; note: string; vision?: false };

export type ProviderInfo = {
  name: string;
  company: string;
  keyUrl: string;
  keyPlaceholder: string;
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
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export const DEFAULT_MODELS = Object.fromEntries(PROVIDER_IDS.map((id) => [id, PROVIDERS[id].models[0].id])) as Record<
  ProviderId,
  string
>;

export const seesPhotos = (provider: ProviderId, model: string) =>
  PROVIDERS[provider].models.find((m) => m.id === model)?.vision !== false;
