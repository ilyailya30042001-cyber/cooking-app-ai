import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/lib/theme';

/** Показывает **жирный** и списки: другой разметки помощник не использует. */
export function RichText({ text }: { text: string }) {
  const t = useTheme();
  const lines = text.split('\n').filter((line) => line.trim());
  return (
    <View style={{ gap: 6 }}>
      {lines.map((line, index) => {
        const bullet = /^\s*[-•*]\s+/.test(line);
        const content = line.replace(/^\s*[-•*]\s+/, '').replace(/^#+\s*/, '');
        return (
          <View key={index} style={styles.line}>
            {bullet && <Text style={[styles.text, { color: t.primary }]}>•</Text>}
            <Text selectable style={[styles.text, styles.content, { color: t.text }]}>
              {content.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
                part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                  <Text key={i} style={{ fontWeight: '700' }}>
                    {part.slice(2, -2)}
                  </Text>
                ) : (
                  part
                ),
              )}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: 8 },
  text: { fontSize: 16, lineHeight: 23 },
  content: { flex: 1 },
});
