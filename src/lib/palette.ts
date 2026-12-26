/** Цветовые палитры для стилей iOS и Android. У Nothing палитра своя. */
export const PALETTES = [
  { id: 'mono', title: 'Чёрно-бело-красная', hue: 0, chroma: 0 },
  { id: 'pink', title: 'Розовая', hue: 12, chroma: 0.13 },
  { id: 'purple', title: 'Фиолетовая', hue: 300, chroma: 0.2 },
  { id: 'green', title: 'Зелёная', hue: 150, chroma: 0.15 },
  { id: 'yellow', title: 'Жёлтая', hue: 92, chroma: 0.17 },
  { id: 'orange', title: 'Оранжевая', hue: 55, chroma: 0.17 },
  { id: 'blue', title: 'Синяя', hue: 257, chroma: 0.19 },
] as const;

export type PaletteId = (typeof PALETTES)[number]['id'];

export type Colors = {
  background: string;
  surface: string;
  sunken: string;
  /** Бегунок переключателя. */
  thumb: string;
  onThumb: string;
  text: string;
  muted: string;
  border: string;
  /** Заливка главных кнопок. */
  primary: string;
  onPrimary: string;
  /** Цветной текст и значки на обычном фоне: у жёлтой палитры заливка для них слишком светлая. */
  ink: string;
  tint: string;
  /** Таймеры, счётчики и ошибки. */
  accent: string;
  onAccent: string;
  bar: string;
};

type Rgb = [number, number, number];

function toRgb(l: number, c: number, h: number): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}

/** OKLCH: одинаковая яркость выглядит одинаково у любого оттенка. Лишнюю насыщенность убавляет. */
export function oklch(l: number, c: number, h: number): string {
  let rgb = toRgb(l, c, h);
  while (c > 0.002 && rgb.some((v) => v < -0.0005 || v > 1.0005)) {
    c -= 0.002;
    rgb = toRgb(l, c, h);
  }
  const hex = rgb.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    const s = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(s * 255)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${hex.join('').toUpperCase()}`;
}

/** Контраст двух цветов по WCAG. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const RED = 27;
/** Точные цвета розовой палитры: кнопки и плитки. */
const PINK = { primary: '#FF91A4', tint: '#F4C2C2' };

export function makeColors(look: 'ios' | 'android', id: PaletteId, dark: boolean): Colors {
  const { hue, chroma } = PALETTES.find((p) => p.id === id) ?? PALETTES[3];
  const mono = id === 'mono';
  // Пудровый розовый: фон и плитки бледнее, чем у других палитр, а красный мягче.
  const pink = id === 'pink';
  const soft = pink ? 0.65 : 1;
  const android = look === 'android';
  /** Серые тона с примесью цвета палитры: в Android её заметно больше. */
  const gray = (l: number, share: number) => oklch(l, mono ? 0 : share * (android ? soft : 0.35), hue);
  const accent = dark ? oklch(0.74, pink ? 0.12 : 0.16, RED) : oklch(0.52, pink ? 0.15 : 0.2, RED);
  const onAccent = dark ? '#1A0000' : '#FFFFFF';

  const bright = id === 'yellow' ? 0.86 : id === 'orange' ? 0.76 : 0.52;
  const primary = pink
    ? PINK.primary
    : mono
      ? dark
        ? '#FFFFFF'
        : '#111111'
      : dark
        ? oklch(android ? 0.83 : 0.78, android ? 0.11 : chroma, hue)
        : oklch(bright, chroma, hue);
  const onPrimary = contrast(primary, '#FFFFFF') >= 4.5 ? '#FFFFFF' : mono ? '#111111' : oklch(0.22, 0.05, hue);
  const ink = mono
    ? accent
    : dark
      ? pink
        ? PINK.tint
        : primary
      : oklch(pink ? 0.42 : 0.47, Math.min(chroma, 0.16), id === 'yellow' ? 75 : hue);
  const shared = { primary, onPrimary, ink, accent, onAccent };

  if (android) {
    const chip = { thumb: primary, onThumb: onPrimary };
    return dark
      ? {
          ...shared,
          ...chip,
          background: gray(0.17, 0.014),
          surface: gray(0.235, 0.02),
          sunken: gray(0.31, 0.03),
          text: gray(0.93, 0.012),
          muted: gray(0.76, 0.025),
          border: gray(0.36, 0.025),
          tint: gray(0.35, 0.06),
          bar: gray(0.21, 0.02),
        }
      : {
          ...shared,
          ...chip,
          background: gray(0.95, 0.022),
          surface: gray(0.988, 0.008),
          sunken: gray(0.875, 0.05),
          text: gray(0.2, 0.02),
          muted: gray(0.45, 0.03),
          border: gray(0.84, 0.03),
          tint: pink ? PINK.tint : gray(0.91, 0.06),
          bar: gray(0.925, 0.028),
        };
  }
  const tint = mono
    ? dark
      ? '#2C2C2E'
      : '#ECECEE'
    : dark
      ? oklch(0.29, 0.06 * soft, hue)
      : pink
        ? PINK.tint
        : oklch(0.94, 0.045, hue);
  return dark
    ? {
        ...shared,
        tint,
        background: '#000000',
        surface: gray(0.225, 0.015),
        sunken: gray(0.295, 0.02),
        thumb: gray(0.48, 0.03),
        onThumb: '#FFFFFF',
        text: '#FFFFFF',
        muted: gray(0.72, 0.03),
        border: gray(0.34, 0.02),
        bar: 'rgba(30,30,32,0.94)',
      }
    : {
        ...shared,
        tint,
        background: gray(0.963, 0.022),
        surface: '#FFFFFF',
        sunken: gray(0.915, 0.03),
        thumb: '#FFFFFF',
        onThumb: '#000000',
        text: '#000000',
        muted: gray(0.5, 0.04),
        border: gray(0.875, 0.025),
        bar: 'rgba(250,250,252,0.94)',
      };
}
