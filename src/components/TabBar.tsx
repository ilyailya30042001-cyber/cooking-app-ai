import Ionicons from '@expo/vector-icons/Ionicons';
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { shoppingStore, timersStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';

import { Press } from './Press';
import { Glass } from './Glass';
import { type IconName, useKeyboardOpen } from './ui';

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const HEIGHT = 62;

const ICONS: Record<string, [active: IconName, idle: IconName]> = {
  index: ['chatbubble-ellipses', 'chatbubble-ellipses-outline'],
  recipes: ['book', 'book-outline'],
  shopping: ['cart', 'cart-outline'],
  timers: ['timer', 'timer-outline'],
  settings: ['person', 'person-outline'],
};

/** Сколько места оставить внизу экрана под парящую панель. В Nothing панель занимает своё место сама. */
export function useBarSpace(): number {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return t.look === 'ios' ? HEIGHT + Math.max(insets.bottom, 12) + 10 : 0;
}

export function TabBar({ state, descriptors, emitter, navigateToTab }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardOpen();
  const badges: Record<string, number> = {
    shopping: shoppingStore.use().filter((i) => !i.checked).length,
    timers: timersStore.use().length,
  };
  const ios = t.look === 'ios';
  const android = t.look === 'android';
  if (ios && keyboard) return null;

  const items = state.routes.map((route, index) => {
    const focused = state.index === index;
    const badge = badges[route.name];
    const title = descriptors[route.key].options.title ?? route.name;
    const color = ios && focused ? t.ink : focused ? t.text : t.muted;
    const [active, idle] = ICONS[route.name];
    return (
      <Press
        key={route.key}
        accessibilityRole="tab"
        haptic="select"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={badge ? `${title}, ${badge}` : title}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={[
          styles.item,
          ios && focused && { backgroundColor: t.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)' },
        ]}
      >
        <View style={android && [styles.pill, focused && { backgroundColor: t.sunken }]}>
          <Ionicons name={focused ? active : idle} size={23} color={color} />
          {!!badge && (
            <View style={[styles.badge, android && { left: 34, top: -2 }, { backgroundColor: t.accent }]}>
              <Text style={[styles.badgeText, { color: t.onAccent }]}>{badge}</Text>
            </View>
          )}
        </View>
        {ios || android ? (
          <Text
            maxFontSizeMultiplier={1.2}
            numberOfLines={1}
            style={[styles.label, android && { fontSize: 12, lineHeight: 16 }, { color }]}
          >
            {title}
          </Text>
        ) : (
          <View style={[styles.dot, { backgroundColor: focused ? t.accent : 'transparent' }]} />
        )}
      </Press>
    );
  });

  if (ios) {
    return (
      <View pointerEvents="box-none" style={[styles.floating, { bottom: Math.max(insets.bottom, 12) }]}>
        <Glass style={styles.capsule}>{items}</Glass>
      </View>
    );
  }
  return (
    <View
      style={[
        styles.docked,
        android && { borderTopWidth: 0 },
        { backgroundColor: t.bar, borderColor: t.border, paddingBottom: Math.max(insets.bottom, 6) },
      ]}
    >
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: 16, right: 16 },
  capsule: { height: HEIGHT, borderRadius: HEIGHT / 2, flexDirection: 'row', padding: 4 },
  docked: { flexDirection: 'row', paddingTop: 6, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, minHeight: 50, borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: 3 },
  pill: { width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, lineHeight: 13, fontWeight: '600' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badge: {
    position: 'absolute',
    top: -5,
    left: 15,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
});
