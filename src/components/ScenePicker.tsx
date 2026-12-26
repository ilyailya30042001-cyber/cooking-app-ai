import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { settingsStore } from '@/lib/kitchen';
import { addScene, BUILT_IN, removeScene, SceneError, selectScene } from '@/lib/scenes';
import { useTheme } from '@/lib/theme';

import { Press } from './Press';
import { SceneImage } from './Scene';
import { Button, confirm, Txt } from './ui';

/** Выбор картинки над рецептами и загрузка своей. */
export function ScenePicker() {
  const t = useTheme();
  const { scene, scenes } = settingsStore.use();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = scenes.map(({ id }, index) => ({ id, title: scenes.length > 1 ? `Своя ${index + 1}` : 'Своя' }));

  const add = async (from: 'gallery' | 'files') => {
    setBusy(true);
    setError(null);
    try {
      await addScene(from);
    } catch (e) {
      console.warn(e);
      setError(e instanceof SceneError ? e.message : 'Не получилось открыть этот файл. Выберите другую картинку.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Картинка у рецептов" style={styles.grid}>
        {[...BUILT_IN, ...mine].map(({ id, title }) => {
          const selected = id === scene;
          return (
            <Press
              key={id}
              accessibilityRole="radio"
              haptic="select"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={title}
              onPress={() => selectScene(id)}
              style={styles.item}
            >
              <View
                style={[styles.frame, { borderRadius: t.radius - 4, borderColor: selected ? t.text : 'transparent' }]}
              >
                <View style={[styles.picture, { borderRadius: t.radius - 8, backgroundColor: t.tint }]}>
                  <SceneImage id={id} ratio={16 / 9} />
                </View>
              </View>
              <Txt kind="note" color={selected ? t.text : t.muted} style={{ textAlign: 'center' }}>
                {title}
              </Txt>
            </Press>
          );
        })}
      </View>
      {error && (
        <Txt accessibilityRole="alert" color={t.accent}>
          {error}
        </Txt>
      )}
      <View style={styles.actions}>
        <Button
          grow
          kind="soft"
          icon="images-outline"
          title={busy ? 'Загружаю…' : 'Из галереи'}
          disabled={busy}
          onPress={() => void add('gallery')}
        />
        {Platform.OS !== 'web' && (
          <Button
            grow
            kind="soft"
            icon="folder-outline"
            title="Из файлов"
            disabled={busy}
            onPress={() => void add('files')}
          />
        )}
      </View>
      {mine.some((s) => s.id === scene) && (
        <Button
          kind="soft"
          icon="trash-outline"
          title="Удалить свою картинку"
          onPress={() =>
            confirm('Удалить картинку?', 'Она пропадёт из приложения. Оригинал в телефоне останется.', 'Удалить', () =>
              removeScene(scene),
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, justifyContent: 'space-between' },
  item: { width: '48.5%', gap: 4 },
  frame: { borderWidth: 2, padding: 2 },
  picture: { aspectRatio: 16 / 9, overflow: 'hidden', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
