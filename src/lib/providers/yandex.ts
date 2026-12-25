import OpenAI from 'openai';

import { PROVIDERS, splitKey } from './catalog';
import { compatibleProvider } from './compatible';
import { ChatError, type Provider } from './types';

/** Алиса в Yandex AI Studio: формат OpenAI, но модель и заголовок привязаны к каталогу Yandex Cloud. */
export function yandexProvider(stored: string, fetchImpl?: typeof fetch): Provider {
  const { folder, key } = splitKey(stored);
  const modelName = (id: string) => `gpt://${folder}/${id}`;
  return compatibleProvider('https://ai.api.cloud.yandex.net/v1', key, fetchImpl, {
    headers: { Authorization: `Api-Key ${key}`, 'OpenAI-Project': folder },
    modelName,
    maxTokens: 8_000,
    silenceMs: 60_000,
    // Список моделей не показал бы неверный каталог или нехватку прав, поэтому спрашиваем одно слово.
    async check(client) {
      try {
        await client.chat.completions.create({
          model: modelName(PROVIDERS.yandex.models[0].id),
          messages: [{ role: 'user', content: 'Ответь одним словом: да' }],
          max_tokens: 10,
        });
      } catch (error) {
        const status = error instanceof OpenAI.APIError ? error.status : undefined;
        if (status === 400 || status === 403 || status === 404)
          throw new ChatError(
            'Яндекс не принял запрос. Проверьте идентификатор каталога, оплату в Yandex Cloud и роль ai.languageModels.user у ключа.',
          );
        throw error;
      }
    },
  });
}
