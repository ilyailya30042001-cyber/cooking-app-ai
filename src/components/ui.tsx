import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, type ComponentProps, Fragment, type ReactNode, useEffect, useState } from 'react';
import {
  Alert,
  Keyboard,
  Platform,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Feel } from '@/lib/haptics';
import { type TextKind, useTheme } from '@/lib/theme';

import { DotPot } from './dots';
import { Press } from './Press';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type TxtProps = TextProps & { kind?: TextKind; color?: string; style?: StyleProp<TextStyle> };

/** Текст в шрифтах выбранного оформления. */
export function Txt({ kind = 'body', color, style, ...props }: TxtProps) {
  const t = useTheme();
  return <Text {...props} style={[t.font[kind], { color: color ?? t.text }, style]} />;
}

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** Большой заголовок вкладки. */
export function ScreenTitle({ title, children }: { title: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <Txt kind="hero" accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

/** Карточка со строками, разделёнными тонкой линией. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const rows = Children.toArray(children);
  if (t.look === 'android') {
    // В Android строки списка — отдельные плитки с маленьким зазором.
    return (
      <View style={[{ borderRadius: t.radius, overflow: 'hidden', gap: 3 }, style]}>
        {rows.map((row, index) => (
          <View key={index} style={{ backgroundColor: t.surface, borderRadius: 6, overflow: 'hidden' }}>
            {row}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: t.radius, overflow: 'hidden' }, style]}>
      {rows.map((row, index) => (
        <Fragment key={index}>
          {index > 0 && <View style={[styles.line, { backgroundColor: t.border }]} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

export function Button(props: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'primary' | 'soft';
  disabled?: boolean;
  grow?: boolean;
  haptic?: Feel;
}) {
  const t = useTheme();
  const primary = props.kind !== 'soft';
  const color = primary ? t.onPrimary : t.ink;
  return (
    <Press
      accessibilityRole="button"
      disabled={props.disabled}
      haptic={props.haptic}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? t.primary : t.tint, opacity: props.disabled ? 0.45 : pressed ? 0.7 : 1 },
        props.grow && { flexGrow: 1 },
      ]}
    >
      {props.icon && <Ionicons name={props.icon} size={18} color={color} />}
      <Txt kind="button" color={color}>
        {props.title}
      </Txt>
    </Press>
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
    <Press
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.icon,
        { backgroundColor: props.background, opacity: props.disabled ? 0.4 : pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={props.icon} size={23} color={props.color ?? t.ink} />
    </Press>
  );
}

export function Stepper(props: { value: number; onChange: (value: number) => void; label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.stepper, { backgroundColor: t.sunken }]}>
      <IconButton
        icon="remove"
        label="Меньше порций"
        disabled={props.value <= 1}
        color={t.text}
        onPress={() => props.onChange(Math.max(1, Math.ceil(props.value) - 1))}
      />
      <Txt kind="label" style={{ minWidth: 84, textAlign: 'center' }}>
        {props.label}
      </Txt>
      <IconButton
        icon="add"
        label="Больше порций"
        disabled={props.value >= 50}
        color={t.text}
        onPress={() => props.onChange(Math.floor(props.value) + 1)}
      />
    </View>
  );
}

export function Segments<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; title: string }[];
  onChange: (value: T) => void;
}) {
  const t = useTheme();
  const android = t.look === 'android';
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={props.label}
      style={[styles.segments, android ? styles.connected : { backgroundColor: t.sunken }]}
    >
      {props.options.map(({ value, title }) => {
        const selected = value === props.value;
        return (
          <Press
            key={value}
            accessibilityRole="radio"
            haptic="select"
            accessibilityState={{ checked: selected }}
            onPress={() => props.onChange(value)}
            style={[
              styles.segment,
              android && { minHeight: 44, borderRadius: selected ? 22 : 10, backgroundColor: t.tint },
              selected && { backgroundColor: t.thumb },
            ]}
          >
            <Txt
              kind="label"
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              color={selected ? t.onThumb : t.text}
              style={{ fontSize: t.look === 'nothing' ? 12 : 14, letterSpacing: 0 }}
            >
              {title}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}

/** Оценка звёздами: с onChange — кнопки, без него — просто показ. */
export function Stars({
  value,
  size = 18,
  onChange,
}: {
  value: number;
  size?: number;
  onChange?: (value: number) => void;
}) {
  const t = useTheme();
  const stars = [1, 2, 3, 4, 5].map((n) => {
    const icon = value >= n - 0.25 ? 'star' : value >= n - 0.75 ? 'star-half' : 'star-outline';
    const star = <Ionicons name={icon} size={size} color={value >= n - 0.75 ? t.accent : t.muted} />;
    if (!onChange) return <Fragment key={n}>{star}</Fragment>;
    return (
      <Press
        key={n}
        accessibilityRole="radio"
        haptic="select"
        accessibilityState={{ checked: value === n }}
        accessibilityLabel={`${n} из 5`}
        onPress={() => onChange(n)}
        style={{ padding: 6 }}
      >
        {star}
      </Press>
    );
  });
  return (
    <View
      accessible={!onChange}
      accessibilityLabel={onChange ? undefined : `Оценка ${value.toFixed(1)} из 5`}
      style={{ flexDirection: 'row', gap: onChange ? 0 : 2 }}
    >
      {stars}
    </View>
  );
}

export function Empty(props: { icon: IconName; title: string; text: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      {t.look === 'nothing' ? <DotPot /> : <Ionicons name={props.icon} size={46} color={t.muted} />}
      <Txt kind="title" style={{ textAlign: 'center', marginTop: 8 }}>
        {props.title}
      </Txt>
      <Txt color={t.muted} style={{ textAlign: 'center', maxWidth: 320, marginBottom: 8 }}>
        {props.text}
      </Txt>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingBottom: 10 },
  line: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: 22 },
  connected: { padding: 0, gap: 3 },
  segments: { flexDirection: 'row', borderRadius: 22, padding: 3 },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  empty: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 48, gap: 8 },
});
