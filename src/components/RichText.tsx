import { View } from 'react-native';

import { useTheme } from '@/lib/theme';

import { Txt } from './ui';

/** Показывает **жирный** и списки: другой разметки помощник не использует. */
export function RichText({ text }: { text: string }) {
  const t = useTheme();
  const lines = text.split('\n').filter((line) => line.trim());
  return (
    <View style={{ gap: 6, paddingHorizontal: 4 }}>
      {lines.map((line, index) => {
        const bullet = /^\s*[-•*]\s+/.test(line);
        const content = line.replace(/^\s*[-•*]\s+/, '').replace(/^#+\s*/, '');
        return (
          <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
            {bullet && <Txt color={t.look === 'ios' ? t.primary : t.accent}>•</Txt>}
            <Txt selectable style={{ flex: 1 }}>
              {content.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
                part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                  <Txt key={i} style={t.bold}>
                    {part.slice(2, -2)}
                  </Txt>
                ) : (
                  part
                ),
              )}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}
