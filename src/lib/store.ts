import { useSyncExternalStore } from 'react';

import { storage } from './storage';

/** Маленькое хранилище: состояние в памяти, копия на диске, подписка для React. */
export function createStore<T>(key: string, initial: T) {
  let state = initial;
  try {
    const saved = storage.get(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = Array.isArray(initial) ? parsed : { ...initial, ...parsed };
    }
  } catch (error) {
    console.warn(`Не удалось прочитать ${key}`, error);
  }
  const listeners = new Set<() => void>();
  const get = () => state;

  return {
    get,
    set(update: T | ((previous: T) => T)) {
      state = typeof update === 'function' ? (update as (previous: T) => T)(state) : update;
      storage.set(key, JSON.stringify(state));
      listeners.forEach((listener) => listener());
    },
    use: () =>
      useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        get,
        get,
      ),
  };
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
