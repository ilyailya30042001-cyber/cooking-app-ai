import { View } from 'react-native';

import { useTheme } from '@/lib/theme';

// Кастрюля с паром: # — точка, o — красная точка.
const POT = [
  '.....o...o...o.....',
  '....o...o...o......',
  '.....o...o...o.....',
  '...................',
  '.......#####.......',
  '..###############..',
  '...................',
  '..###############..',
  '###################',
  '#.###############.#',
  '###.###########.###',
  '..###############..',
  '..###############..',
  '...#############...',
];

/** Рисунок из точек для пустого экрана в стиле Nothing. */
export function DotPot() {
  const t = useTheme();
  return (
    <View accessible={false} style={{ gap: 4 }}>
      {POT.map((row, y) => (
        <View key={y} style={{ flexDirection: 'row', gap: 4 }}>
          {[...row].map((dot, x) => (
            <View
              key={x}
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: dot === '#' ? t.text : dot === 'o' ? t.accent : t.border,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Прогресс от 0 до 1: сплошная полоса в iOS, ряд точек в Nothing. */
export function Progress({ value, color }: { value: number; color: string }) {
  const t = useTheme();
  const part = Math.min(1, Math.max(0, value));
  if (t.look === 'ios') {
    return (
      <View style={{ height: 5, borderRadius: 3, backgroundColor: t.sunken, overflow: 'hidden' }}>
        <View style={{ width: `${part * 100}%`, height: 5, borderRadius: 3, backgroundColor: color }} />
      </View>
    );
  }
  const count = 28;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i < Math.ceil(part * count) ? color : t.sunken }}
        />
      ))}
    </View>
  );
}
