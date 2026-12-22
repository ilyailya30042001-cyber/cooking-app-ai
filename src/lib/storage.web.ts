// Веб-версия нужна только для предпросмотра при разработке.
const ok = typeof localStorage !== 'undefined';

export const storage = {
  get: (key: string): string | null => (ok ? localStorage.getItem(key) : null),
  set: (key: string, value: string): void => {
    if (ok) localStorage.setItem(key, value);
  },
  remove: (key: string): void => {
    if (ok) localStorage.removeItem(key);
  },
};
