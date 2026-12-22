import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/lib/theme';

type Dish = 'pan' | 'pot' | 'bowl';

/** Посуда по названию блюда: сковорода, кастрюля или миска. */
export function dishFor(title: string): Dish {
  const name = title.toLowerCase();
  if (/салат|тест|торт|пирог|кекс|печень|хлеб|пицц|крем|соус|смузи|десерт/.test(name)) return 'bowl';
  if (/суп|борщ|щи|каш|плов|рис|паст|макарон|спагетти|рагу|туш|компот|пельмен|вареник|варен|бульон|греч/.test(name))
    return 'pot';
  return 'pan';
}

const VIEW = '-20 0 360 180';
const native = Platform.OS !== 'web';

/** Бесконечное движение от 0 до 1 и обратно; стоит на месте, если в телефоне отключена анимация. */
function useLoop(duration: number, moving: boolean, back = true) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!moving) {
      value.setValue(0);
      return;
    }
    const to = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing: back ? Easing.inOut(Easing.sin) : Easing.linear,
        useNativeDriver: native,
      });
    const loop = Animated.loop(back ? Animated.sequence([to(1), to(0)]) : to(1));
    loop.start();
    return () => loop.stop();
  }, [back, duration, moving, value]);
  return value;
}

/** Котик-повар на кухне: помешивает блюдо, виляет хвостом и моргает. */
export function CatChef({ title }: { title: string }) {
  const t = useTheme();
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => setMoving(!reduced));
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => setMoving(!reduced));
    return () => listener.remove();
  }, []);
  const stir = useLoop(650, moving);
  const tail = useLoop(1100, moving);
  const steam = useLoop(2200, moving, false);
  const blink = useLoop(3600, moving, false);
  const dish = dishFor(title);

  const gray = t.look === 'nothing';
  const fur = gray ? '#9A9A9C' : '#F2A24E';
  const stripe = gray ? '#6B6B6E' : '#D77F2A';
  const cream = gray ? '#E9E9EA' : '#FFE9CF';
  const line = '#2B2320';
  const wall = t.tint;
  const tile = t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  const counter = t.dark ? '#4A4A4D' : '#C9CACD';
  const front = t.dark ? '#37373A' : '#E3E4E6';
  const metal = t.dark ? '#8C8D92' : '#5C5E64';

  const layer = (node: React.ReactNode, style?: object) => (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox={VIEW}>
        {node}
      </Svg>
    </Animated.View>
  );

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Котик в поварском колпаке готовит на кухне"
      style={{
        width: '100%',
        maxWidth: 520,
        aspectRatio: 2,
        alignSelf: 'center',
        borderRadius: t.radius - 4,
        backgroundColor: wall,
        overflow: 'hidden',
      }}
    >
      {layer(
        <>
          {[40, 80, 120].map((y) => (
            <Line key={y} x1={-400} x2={720} y1={y} y2={y} stroke={tile} strokeWidth={2} />
          ))}
          {[-40, 0, 40, 80, 120, 160, 200, 240, 280, 320, 360].map((x) => (
            <Line key={x} x1={x} x2={x} y1={0} y2={140} stroke={tile} strokeWidth={2} />
          ))}
          {/* Полка с банками и растением */}
          <Rect x={14} y={62} width={76} height={5} rx={2.5} fill={metal} />
          <Rect x={20} y={42} width={16} height={20} rx={4} fill={t.primary} />
          <Rect x={22} y={38} width={12} height={5} rx={2} fill={metal} />
          <Rect x={41} y={46} width={14} height={16} rx={4} fill={t.accent} />
          <Rect x={43} y={42} width={10} height={5} rx={2} fill={metal} />
          <Path d="M66 50 h16 l-2 12 h-12 z" fill={stripe} />
          <Path d="M74 50 q-10 -4 -9 -14 q8 2 9 14 q0 -14 9 -16 q2 11 -9 16" fill={gray ? stripe : '#4E9B57'} />
          {/* Поварёшка и лопатка на крючках */}
          <Line x1={228} x2={300} y1={30} y2={30} stroke={metal} strokeWidth={4} strokeLinecap="round" />
          <Path d="M244 30 v24" stroke={metal} strokeWidth={3} strokeLinecap="round" />
          <Circle cx={244} cy={59} r={7} fill={metal} />
          <Path d="M266 30 v20" stroke={metal} strokeWidth={3} strokeLinecap="round" />
          <Rect x={260} y={49} width={12} height={16} rx={3} fill={metal} />
          <Path d="M288 30 v14" stroke={metal} strokeWidth={3} strokeLinecap="round" />
          <Path d="M281 44 h14 v12 q-7 8 -14 0 z" fill={t.accent} />
        </>,
      )}
      {layer(
        <Path
          d="M108 140 C70 140 62 112 76 98 C84 90 94 98 86 105 C80 114 92 122 116 120"
          fill={fur}
          stroke={line}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />,
        {
          transformOrigin: '37.5% 78%',
          transform: [{ rotate: tail.interpolate({ inputRange: [0, 1], outputRange: ['-7deg', '8deg'] }) }],
        },
      )}
      {layer(
        <>
          {/* Туловище и фартук */}
          <Path
            d="M104 150 C100 118 116 104 138 104 C160 104 176 118 172 150 Z"
            fill={fur}
            stroke={line}
            strokeWidth={2.5}
          />
          <Path
            d="M119 150 C117 128 122 118 138 118 C154 118 159 128 157 150 Z"
            fill={t.primary}
            stroke={line}
            strokeWidth={2}
          />
          <Path d="M126 119 L119 107 M150 119 L157 107" stroke={line} strokeWidth={3} strokeLinecap="round" />
          {/* Уши и голова */}
          <Path d="M104 64 L101 38 L122 50 Z" fill={fur} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M172 64 L175 38 L154 50 Z" fill={fur} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M107 57 L105.5 45 L116 51 Z M169 57 L170.5 45 L160 51 Z" fill="#F4A6A6" />
          <Ellipse cx={138} cy={78} rx={38} ry={31} fill={fur} stroke={line} strokeWidth={2.5} />
          <Path
            d="M101 78 h12 M102 87 h9 M175 78 h-12 M174 87 h-9"
            stroke={stripe}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Ellipse cx={138} cy={91} rx={18} ry={13} fill={cream} />
          {/* Колпак */}
          <Path
            d="M117 50 C100 46 102 24 119 25 C122 10 154 10 157 25 C174 24 176 46 159 50 Z"
            fill="#FFFFFF"
            stroke={line}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Rect x={115} y={46} width={46} height={11} rx={4} fill="#FFFFFF" stroke={line} strokeWidth={2.5} />
          <Path d="M128 30 v11 M138 27 v14 M148 30 v11" stroke="#C9C9CE" strokeWidth={2} strokeLinecap="round" />
          {/* Мордочка */}
          <Circle cx={123} cy={76} r={5} fill={line} />
          <Circle cx={153} cy={76} r={5} fill={line} />
          <Circle cx={124.8} cy={74.2} r={1.7} fill="#FFFFFF" />
          <Circle cx={154.8} cy={74.2} r={1.7} fill="#FFFFFF" />
          <Path d="M134.5 84 h7 l-3.5 4 z" fill="#E5777B" stroke={line} strokeWidth={1} strokeLinejoin="round" />
          <Path
            d="M138 88 q-1 6 -8 5 M138 88 q1 6 8 5"
            fill="none"
            stroke={line}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Path
            d="M116 87 L92 83 M116 91 L93 94 M160 87 L184 83 M160 91 L183 94"
            stroke={line}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </>,
      )}
      {layer(
        <>
          <Rect x={116} y={69} width={14} height={13} fill={fur} />
          <Rect x={146} y={69} width={14} height={13} fill={fur} />
          <Path
            d="M118 77 q5 4 10 0 M148 77 q5 4 10 0"
            fill="none"
            stroke={line}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </>,
        {
          opacity: blink.interpolate({ inputRange: [0, 0.93, 0.94, 0.98, 0.99, 1], outputRange: [0, 0, 1, 1, 0, 0] }),
        },
      )}
      {layer(
        <>
          {/* Стол с плитой */}
          <Rect x={-400} y={140} width={1120} height={9} fill={counter} />
          <Rect x={-400} y={149} width={1120} height={40} fill={front} />
          <Rect x={180} y={136} width={94} height={5} rx={2} fill={line} />
          {[200, 218, 236, 254].map((x) => (
            <Circle key={x} cx={x} cy={163} r={4.5} fill={metal} />
          ))}
          <Rect x={26} y={132} width={52} height={8} rx={3} fill={gray ? '#B9B9BB' : '#C68B55'} />
          <Circle cx={42} cy={126} r={8} fill={t.accent} />
          <Path d="M42 118 l3 -4" stroke={gray ? metal : '#4E9B57'} strokeWidth={2.5} strokeLinecap="round" />
          <Ellipse cx={62} cy={128} rx={9} ry={5} fill={gray ? '#D6D6D8' : '#F4D35E'} />
        </>,
      )}
      {layer(
        <G
          stroke={t.dark ? '#FFFFFF' : '#8A8A90'}
          strokeOpacity={0.55}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        >
          <Path d="M212 98 q-7 -8 0 -16 q7 -8 0 -15" />
          <Path d="M230 95 q-7 -8 0 -16 q7 -8 0 -15" />
          <Path d="M248 98 q-7 -8 0 -16 q7 -8 0 -15" />
        </G>,
        dish === 'bowl'
          ? { opacity: 0 }
          : {
              opacity: steam.interpolate({
                inputRange: [0, 0.3, 0.75, 1],
                outputRange: [moving ? 0 : 0.8, 0.9, 0.5, 0],
              }),
              transform: [
                { translateY: steam.interpolate({ inputRange: [0, 1], outputRange: [moving ? 12 : 0, -12] }) },
              ],
            },
      )}
      {/* Лапа с ложкой */}
      {layer(
        <>
          <Path d="M200 88 L228 130" stroke={gray ? '#D6D6D8' : '#B9783F'} strokeWidth={6} strokeLinecap="round" />
          <Path d="M166 122 Q190 122 206 101" stroke={line} strokeWidth={19} strokeLinecap="round" fill="none" />
          <Path d="M166 122 Q190 122 206 101" stroke={fur} strokeWidth={14} strokeLinecap="round" fill="none" />
          <Circle cx={207} cy={100} r={8} fill={cream} stroke={line} strokeWidth={2.2} />
        </>,
        {
          transformOrigin: '51.7% 68%',
          transform: [
            { translateX: stir.interpolate({ inputRange: [0, 1], outputRange: [-3, 7] }) },
            { rotate: stir.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '5deg'] }) },
          ],
        },
      )}
      {layer(
        dish === 'pot' ? (
          <>
            <Path d="M194 108 h72 v22 q0 7 -8 7 h-56 q-8 0 -8 -7 z" fill={metal} stroke={line} strokeWidth={2.5} />
            <Path d="M194 116 h-9 v8 h9 M266 116 h9 v8 h-9" fill="none" stroke={line} strokeWidth={3} />
            <Rect
              x={190}
              y={105}
              width={80}
              height={6}
              rx={3}
              fill={t.dark ? '#B5B6BB' : '#7B7D84'}
              stroke={line}
              strokeWidth={2}
            />
          </>
        ) : dish === 'pan' ? (
          <>
            <Path d="M264 124 L308 116" stroke={line} strokeWidth={8} strokeLinecap="round" />
            <Path
              d="M192 120 h76 q-3 17 -14 17 h-48 q-11 0 -14 -17 z"
              fill={metal}
              stroke={line}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            <Ellipse
              cx={246}
              cy={119}
              rx={12}
              ry={5}
              fill={gray ? '#D6D6D8' : '#F4D35E'}
              stroke={line}
              strokeWidth={1.5}
            />
            <Circle cx={216} cy={118} r={4} fill={t.accent} />
          </>
        ) : (
          <>
            <Path
              d="M190 112 h80 q-3 25 -26 25 h-28 q-23 0 -26 -25 z"
              fill="#FFFFFF"
              stroke={line}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            <Path d="M193 119 h74" stroke={t.primary} strokeWidth={4} />
            <Path
              d="M196 112 q8 -10 18 -4 q10 -9 20 -1 q12 -6 28 5 z"
              fill={gray ? '#D6D6D8' : '#FFF1C9'}
              stroke={line}
              strokeWidth={2}
            />
          </>
        ),
      )}
    </View>
  );
}
