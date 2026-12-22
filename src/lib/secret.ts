import * as SecureStore from 'expo-secure-store';

// Ключ лежит в Keychain (iOS) / Keystore (Android), не попадает в обычную базу
// приложения и не переносится в резервной копии на другое устройство.
const NAME = 'anthropic_api_key';
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const loadApiKey = () => SecureStore.getItemAsync(NAME, OPTIONS);
export const saveApiKey = (key: string) => SecureStore.setItemAsync(NAME, key, OPTIONS);
export const deleteApiKey = () => SecureStore.deleteItemAsync(NAME, OPTIONS);
