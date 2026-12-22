import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme';

const LIQUID = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * Парящая панель. На iOS 26 и новее — системное Liquid Glass, на старых iOS — размытие,
 * на Android — почти непрозрачная подложка: размытие там заметно тормозит прокрутку.
 */
export function Glass({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme();
  if (LIQUID) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={t.dark ? 'dark' : 'light'} style={style}>
        {children}
      </GlassView>
    );
  }
  const edge = {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.dark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.9)',
    boxShadow: t.dark ? '0 6px 24px rgba(0,0,0,0.5)' : '0 6px 24px rgba(0,0,0,0.12)',
  };
  if (Platform.OS === 'android') return <View style={[style, edge, { backgroundColor: t.bar }]}>{children}</View>;
  return (
    <View style={[style, edge]}>
      <BlurView
        intensity={60}
        tint={t.dark ? 'systemThickMaterialDark' : 'systemThickMaterialLight'}
        style={[StyleSheet.absoluteFill, { borderRadius: 40, overflow: 'hidden', zIndex: -1 }]}
      />
      {children}
    </View>
  );
}
