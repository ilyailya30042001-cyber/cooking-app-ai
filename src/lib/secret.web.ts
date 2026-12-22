import type { ProviderId } from './providers/catalog';

// В браузере защищённого хранилища нет: ключи живут только в памяти вкладки.
const memory = new Map<ProviderId, string>();

export const loadApiKey = async (provider: ProviderId) => memory.get(provider) ?? null;
export const saveApiKey = async (provider: ProviderId, key: string) => {
  memory.set(provider, key);
};
export const deleteApiKey = async (provider: ProviderId) => {
  memory.delete(provider);
};
