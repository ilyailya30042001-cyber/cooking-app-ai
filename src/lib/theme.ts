import { useEffect } from 'react';
import { Appearance, Platform, type TextStyle, useColorScheme } from 'react-native';

import { type Look, settingsStore } from './kitchen';
import { type Colors, makeColors, type PaletteId } from './palette';

const NOTHING: { light: Colors; dark: Colors } = {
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
    ink: '#0B0B0B',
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
    ink: '#FFFFFF',
    tint: '#2A2A2B',
    accent: '#FF4A50',
    onAccent: '#0B0B0B',
    bar: '#000000',
  },
};

const made = new Map<string, Colors>();

function colorsFor(look: Look, palette: PaletteId, dark: boolean): Colors {
  if (look === 'nothing') return NOTHING[dark ? 'dark' : 'light'];
  const key = `${look} ${palette} ${dark}`;
  let colors = made.get(key);
  if (!colors) made.set(key, (colors = makeColors(look, palette, dark)));
  return colors;
}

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
  android: {
    hero: { fontSize: 38, lineHeight: 46, fontWeight: '500', letterSpacing: -0.5 },
    title: { fontSize: 24, lineHeight: 31, fontWeight: '500' },
    headline: { fontSize: 17, lineHeight: 23, fontWeight: '600' },
    body: { fontSize: 16, lineHeight: 23 },
    note: { fontSize: 14, lineHeight: 20 },
    label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
    button: { fontSize: 15, fontWeight: '600' },
    clock: { fontSize: 44, lineHeight: 50, fontWeight: '500', letterSpacing: -1, fontVariant: ['tabular-nums'] },
    step: { fontSize: 26, lineHeight: 35, fontWeight: '500' },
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
const BOLD: Record<Look, TextStyle> = {
  ios: { fontWeight: '600' },
  android: { fontWeight: '600' },
  nothing: geist('SemiBold'),
};

export function useTheme() {
  const system = useColorScheme();
  const { look, scheme, palette } = settingsStore.use();
  const dark = scheme === 'system' ? system === 'dark' : scheme === 'dark';
  return {
    look,
    dark,
    ...colorsFor(look, palette, dark),
    font: TEXT[look],
    bold: BOLD[look],
    radius: look === 'nothing' ? 22 : look === 'ios' ? 26 : 28,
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
