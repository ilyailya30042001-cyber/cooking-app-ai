import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { settingsStore } from '@/lib/kitchen';
import { useMotion } from '@/lib/motion';
import { sceneUri } from '@/lib/sceneFiles';
import { BUILT_IN } from '@/lib/scenes';
import { useTheme } from '@/lib/theme';

import { CatChef } from './CatChef';

const WIDE = 16 / 9;

/** Картинка по её id; если своя не открылась, вместо неё показывается котик. */
export function SceneImage({ id, ratio }: { id: string; ratio?: number }) {
  const mine = settingsStore.use().scenes.find((s) => s.id === id);
  const moving = useMotion();
  const [broken, setBroken] = useState<string | null>(null);
  const builtIn = BUILT_IN.find((s) => s.id === id) ?? BUILT_IN[0];
  if (!mine && builtIn.source === null) return <CatChef />;

  const own = mine && broken !== mine.id ? mine : null;
  const source = own ? { uri: sceneUri(own.file) } : (builtIn.source ?? BUILT_IN[0].source);
  // Слишком высокие и слишком узкие картинки обрезаются по краям, чтобы не занять весь экран.
  const aspectRatio = ratio ?? (own ? Math.min(2.4, Math.max(1, own.ratio)) : WIDE);
  return (
    <View style={{ width: '100%', aspectRatio }}>
      {moving !== null && (
        <Image
          key={`${id}-${moving}`}
          source={source}
          autoplay={moving}
          contentFit="cover"
          style={{ flex: 1 }}
          onError={() => own && setBroken(own.id)}
        />
      )}
    </View>
  );
}

/** Выбранная в профиле картинка над рецептом. */
export function Scene() {
  const t = useTheme();
  const { scene } = settingsStore.use();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={BUILT_IN.some((s) => s.id === scene) ? 'Котик-повар готовит на кухне' : 'Ваша картинка'}
      style={{
        width: '100%',
        maxWidth: 520,
        alignSelf: 'center',
        overflow: 'hidden',
        borderRadius: t.radius - 4,
        backgroundColor: t.tint,
      }}
    >
      <SceneImage id={scene} />
    </View>
  );
}
