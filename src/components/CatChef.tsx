import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/lib/theme';

const FRAMES = 8;
const FRAME_MS = 240;

/** Номер кадра; стоит на первом, если в телефоне отключена анимация. */
function useFrame() {
  const [frame, setFrame] = useState(0);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => setMoving(!reduced));
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => setMoving(!reduced));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setFrame((value) => (value + 1) % FRAMES), FRAME_MS);
    return () => clearInterval(timer);
  }, [moving]);
  return moving ? frame : 0;
}

/** Котик-повар: лента из восьми кадров, видно один. */
function Cat() {
  const frame = useFrame();
  return (
    <View style={styles.window}>
      <Image
        source={require('../../assets/cat-chef.png')}
        fadeDuration={0}
        resizeMode="stretch"
        style={[styles.strip, { left: `${-100 * frame}%` }]}
      />
    </View>
  );
}

/** Котик в поварском колпаке готовит на кухне, кухня окрашена в тон палитры. */
export function CatChef() {
  const t = useTheme();
  const gray = t.look === 'nothing';
  const tile = t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  const counter = t.dark ? '#5A5A5E' : '#C9CACD';
  const front = t.dark ? '#37373A' : '#E3E4E6';
  const metal = t.dark ? '#8C8D92' : '#5C5E64';
  const green = gray ? metal : '#4E9B57';

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Котик в поварском колпаке готовит на кухне"
      style={[styles.scene, { borderRadius: t.radius - 4, backgroundColor: t.tint }]}
    >
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 180">
        {[30, 60, 90, 120].map((y) => (
          <Line key={y} x1={0} x2={360} y1={y} y2={y} stroke={tile} strokeWidth={2} />
        ))}
        {[30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((x) => (
          <Line key={x} x1={x} x2={x} y1={0} y2={129} stroke={tile} strokeWidth={2} />
        ))}
        {/* Полка с банками и растением */}
        <G x={6} y={0}>
          <Rect x={14} y={62} width={76} height={5} rx={2.5} fill={metal} />
          <Rect x={20} y={42} width={16} height={20} rx={4} fill={t.primary} />
          <Rect x={22} y={38} width={12} height={5} rx={2} fill={metal} />
          <Rect x={41} y={46} width={14} height={16} rx={4} fill={t.accent} />
          <Rect x={43} y={42} width={10} height={5} rx={2} fill={metal} />
          <Path d="M66 50 h16 l-2 12 h-12 z" fill={gray ? '#6B6B6E' : '#D77F2A'} />
          <Path d="M74 50 q-10 -4 -9 -14 q8 2 9 14 q0 -14 9 -16 q2 11 -9 16" fill={green} />
        </G>
        {/* Поварёшка и лопатка на крючках */}
        <G x={26} y={0}>
          <Line x1={228} x2={300} y1={30} y2={30} stroke={metal} strokeWidth={4} strokeLinecap="round" />
          <Path d="M244 30 v24 M266 30 v20 M288 30 v14" stroke={metal} strokeWidth={3} strokeLinecap="round" />
          <Circle cx={244} cy={59} r={7} fill={metal} />
          <Rect x={260} y={49} width={12} height={16} rx={3} fill={metal} />
          <Path d="M281 44 h14 v12 q-7 8 -14 0 z" fill={t.accent} />
        </G>
        {/* Столешница, доска с овощами и миска */}
        <Rect x={0} y={129} width={360} height={8} fill={counter} />
        <Rect x={0} y={137} width={360} height={43} fill={front} />
        <Path d="M58 137 V180 M300 137 V180" stroke={counter} strokeWidth={2} />
        <Path
          d="M42 150 v10 M74 150 v10 M284 150 v10 M316 150 v10"
          stroke={metal}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Rect x={26} y={122} width={58} height={7} rx={3} fill={gray ? '#B9B9BB' : '#C68B55'} />
        <Circle cx={43} cy={115} r={8} fill={t.accent} />
        <Path d="M43 107 l3 -4" stroke={green} strokeWidth={2.5} strokeLinecap="round" />
        <Ellipse cx={65} cy={117} rx={9} ry={5} fill={gray ? '#D6D6D8' : '#F4D35E'} />
        <Path d="M274 110 h44 q-2 19 -16 19 h-12 q-14 0 -16 -19 z" fill={t.primary} />
      </Svg>
      <Cat />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', maxWidth: 520, aspectRatio: 2, alignSelf: 'center', overflow: 'hidden' },
  // Кадр 312×457; низ плиты совпадает с низом сцены.
  window: {
    position: 'absolute',
    left: '34%',
    bottom: 0,
    height: '95%',
    aspectRatio: 312 / 457,
    overflow: 'hidden',
  },
  strip: { position: 'absolute', top: 0, width: '800%', height: '100%' },
});
