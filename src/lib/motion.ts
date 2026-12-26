import { settingsStore } from './kitchen';

/** Включены ли анимации. Решает переключатель в профиле: Android сам гасит их ради экономии заряда. */
export const useMotion = (): boolean => settingsStore.use().motion;
