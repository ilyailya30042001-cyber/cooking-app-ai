import { useEffect } from 'react';
import { Appearance, Platform, type TextStyle, useColorScheme } from 'react-native';

import { type Look, settingsStore } from './kitchen';

type Colors = {
  background: string;
  surface: string;
  sunken: string;
  /** Бегунок переключателя. */
  thumb: string;
  onThumb: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  onPrimary: string;
  tint: string;
  accent: string;
  onAccent: string;
  /** Подложка панелей там, где нет настоящего стекла. */
  bar: string;
};

const COLORS: Record<Look, { light: Colors; dark: Colors }> = {
  ios: {
    light: {
      background: '#F2F2F7',
      surface: '#FFFFFF',
      sunken: '#E4E4EA',
      thumb: '#FFFFFF',
      onThumb: '#000000',
      text: '#000000',
      muted: '#66666E',
      border: '#D6D6DB',
      primary: '#1C7F3A',
      onPrimary: '#FFFFFF',
      tint: '#DDF1E2',
      accent: '#C93400',
      onAccent: '#FFFFFF',
      bar: 'rgba(250,250,252,0.94)',
    },
    dark: {
      background: '#000000',
      surface: '#1C1C1E',
      sunken: '#2C2C2E',
      thumb: '#636366',
      onThumb: '#FFFFFF',
      text: '#FFFFFF',
      muted: '#A1A1A8',
      border: '#38383A',
      primary: '#30D158',
      onPrimary: '#00210B',
      tint: '#12351D',
      accent: '#FF9F0A',
      onAccent: '#2A1800',
      bar: 'rgba(30,30,32,0.94)',
    },
  },
  nothing: {
    light: {
      background: '#EDEDED',
      surface: '#FFFFFF',
      sunken: '#DEDEDE',
      thumb: '#0B0B0B',
      onThumb: '#FFFFFF',
      text: '#0B0B0B',
      muted: '#626262',
      border: '#D2D2D2',
      primary: '#0B0B0B',
      onPrimary: '#FFFFFF',
      tint: '#E2E2E2',
      accent: '#D71921',
      onAccent: '#FFFFFF',
      bar: '#EDEDED',
    },
    dark: {
      background: '#000000',
      surface: '#1A1A1B',
      sunken: '#2A2A2B',
      thumb: '#FFFFFF',
      onThumb: '#0B0B0B',
      text: '#FFFFFF',
      muted: '#A0A0A0',
      border: '#333334',
      primary: '#FFFFFF',
      onPrimary: '#0B0B0B',
      tint: '#2A2A2B',
      accent: '#FF4A50',
      onAccent: '#0B0B0B',
      bar: '#000000',
    },
  },
};

export type TextKind = 'hero' | 'title' | 'headline' | 'body' | 'note' | 'label' | 'button' | 'clock' | 'step';

const geist = (weight: 'Regular' | 'Medium' | 'SemiBold') => ({ fontFamily: `Geist-${weight}` });
const DOTS = { fontFamily: 'CookingDots' };
const MONO: TextStyle = { fontFamily: 'GeistMono-Medium', textTransform: 'uppercase' };

/** Точечный шрифт — только для крупного: заголовков и цифр. Мелкий текст им не набираем. */
const TEXT: Record<Look, Record<TextKind, TextStyle>> = {
  ios: {
    hero: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
    title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
    headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
    body: { fontSize: 17, lineHeight: 23 },
    note: { fontSize: 14, lineHeight: 19 },
    label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
    button: { fontSize: 16, fontWeight: '600' },
    clock: { fontSize: 40, lineHeight: 46, fontWeight: '300', fontVariant: ['tabular-nums'] },
    step: { fontSize: 26, lineHeight: 35, fontWeight: '600' },
  },
  nothing: {
    hero: { ...DOTS, fontSize: 46, lineHeight: 48 },
    title: { ...DOTS, fontSize: 31, lineHeight: 34 },
    headline: { ...geist('SemiBold'), fontSize: 16, lineHeight: 22 },
    body: { ...geist('Regular'), fontSize: 16, lineHeight: 23 },
    note: { ...geist('Regular'), fontSize: 14, lineHeight: 20 },
    label: { ...MONO, fontSize: 12, lineHeight: 18, letterSpacing: 0.4 },
    button: { ...MONO, fontSize: 13 },
    clock: { ...DOTS, fontSize: 54, lineHeight: 54 },
    step: { ...geist('Medium'), fontSize: 25, lineHeight: 34 },
  },
};

/** Полужирный внутри строки: у Geist каждое начертание — отдельный файл. */
const BOLD: Record<Look, TextStyle> = { ios: { fontWeight: '600' }, nothing: geist('SemiBold') };

export function useTheme() {
  const system = useColorScheme();
  const { look, scheme } = settingsStore.use();
  const dark = scheme === 'system' ? system === 'dark' : scheme === 'dark';
  return {
    look,
    dark,
    ...COLORS[look][dark ? 'dark' : 'light'],
    font: TEXT[look],
    bold: BOLD[look],
    radius: look === 'ios' ? 26 : 22,
    gap: look === 'ios' ? 28 : 24,
  };
}

/** Передаёт выбор темы системе, чтобы клавиатура и окна подтверждения совпадали с приложением. */
export function useSystemScheme() {
  const { scheme } = settingsStore.use();
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(scheme === 'system' ? 'auto' : scheme);
  }, [scheme]);
}
