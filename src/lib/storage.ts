import kv from 'expo-sqlite/kv-store';

export const storage = {
  get: (key: string): string | null => kv.getItemSync(key),
  set: (key: string, value: string): void => kv.setItemSync(key, value),
  remove: (key: string): void => {
    kv.removeItemSync(key);
  },
};
