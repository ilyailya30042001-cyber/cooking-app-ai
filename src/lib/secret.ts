import * as SecureStore from 'expo-secure-store';

import type { ProviderId } from './providers/catalog';

// Ключи лежат в Keychain (iOS) / Keystore (Android), не попадают в обычную базу
// приложения и не переносятся в резервной копии на другое устройство.
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const name = (provider: ProviderId) => `${provider}_api_key`;

export const loadApiKey = (provider: ProviderId) => SecureStore.getItemAsync(name(provider), OPTIONS);
export const saveApiKey = (provider: ProviderId, key: string) =>
  SecureStore.setItemAsync(name(provider), key, OPTIONS);
export const deleteApiKey = (provider: ProviderId) => SecureStore.deleteItemAsync(name(provider), OPTIONS);
