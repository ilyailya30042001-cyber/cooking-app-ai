import { type ReactNode, useEffect, useState } from 'react';
import {
  Animated,
  type GestureResponderEvent,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { type Feel, feel } from '@/lib/haptics';
import { useMotion } from '@/lib/motion';

const useNativeDriver = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  haptic?: Feel;
  /** До какого размера сжимается под пальцем. */
  scale?: number;
};

/** Всё, на что можно нажать: пружинит под пальцем и отвечает вибрацией. */
export function Press({ style, haptic = 'tap', scale = 0.95, onPress, onPressIn, onPressOut, ...props }: Props) {
  const moving = useMotion();
  const [size] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const spring = (toValue: number) =>
    Animated.spring(size, { toValue, speed: 40, bounciness: toValue === 1 ? 10 : 0, useNativeDriver }).start();
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event: GestureResponderEvent) => {
        setPressed(true);
        if (moving) spring(scale);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        setPressed(false);
        spring(1);
        onPressOut?.(event);
      }}
      onPress={(event: GestureResponderEvent) => {
        feel(haptic);
        onPress?.(event);
      }}
      style={[typeof style === 'function' ? style({ pressed }) : style, { transform: [{ scale: size }] }]}
    />
  );
}

/** Плавное появление. Чтобы повторить, смените key. */
export function Appear({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const moving = useMotion();
  const [shown] = useState(() => new Animated.Value(moving ? 0 : 1));
  useEffect(() => {
    const animation = Animated.timing(shown, { toValue: 1, duration: 260, useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [shown]);
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });
  return <Animated.View style={[style, { opacity: shown, transform: [{ translateY }] }]}>{children}</Animated.View>;
}
