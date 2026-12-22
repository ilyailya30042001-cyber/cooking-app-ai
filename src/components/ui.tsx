import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Button(props: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'primary' | 'soft';
  disabled?: boolean;
  grow?: boolean;
}) {
  const t = useTheme();
  const primary = props.kind !== 'soft';
  const color = primary ? t.onPrimary : t.primary;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? t.primary : t.tint, opacity: props.disabled ? 0.45 : pressed ? 0.75 : 1 },
        props.grow && { flexGrow: 1 },
      ]}
    >
      {props.icon && <Ionicons name={props.icon} size={18} color={color} />}
      <Text style={[styles.buttonText, { color }]}>{props.title}</Text>
    </Pressable>
  );
}

export function IconButton(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.icon,
        { backgroundColor: props.background, opacity: props.disabled ? 0.4 : pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={props.icon} size={24} color={props.color ?? t.primary} />
    </Pressable>
  );
}

export function Stepper(props: { value: number; onChange: (value: number) => void; label: string }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <IconButton
        icon="remove"
        label="Меньше порций"
        disabled={props.value <= 1}
        onPress={() => props.onChange(Math.max(1, Math.ceil(props.value) - 1))}
        background={t.sunken}
      />
      <Text style={[styles.stepperText, { color: t.text }]}>{props.label}</Text>
      <IconButton
        icon="add"
        label="Больше порций"
        disabled={props.value >= 50}
        onPress={() => props.onChange(Math.floor(props.value) + 1)}
        background={t.sunken}
      />
    </View>
  );
}

export function Empty(props: { icon: IconName; title: string; text: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={props.icon} size={44} color={t.primary} />
      <Text style={[styles.emptyTitle, { color: t.text }]}>{props.title}</Text>
      <Text style={[styles.emptyText, { color: t.muted }]}>{props.text}</Text>
      {props.children}
    </View>
  );
}

export function confirm(title: string, message: string, action: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Отмена', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  button: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepperText: { fontSize: 16, fontWeight: '600', minWidth: 84, textAlign: 'center' },
  empty: { alignItems: 'center', padding: 32, gap: 10 },
  emptyTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  emptyText: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 },
});
