import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Можно ли анимировать: null, пока телефон не ответил, false, если анимации отключены в настройках. */
export function useMotion(): boolean | null {
  const [moving, setMoving] = useState<boolean | null>(null);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => setMoving(!reduced));
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => setMoving(!reduced));
    return () => listener.remove();
  }, []);
  return moving;
}
