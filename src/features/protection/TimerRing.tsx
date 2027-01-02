import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useAppTheme } from '../../theme';

const STROKE = 10;

/** The Focus Mode dial. `share` (0 to 1) is how much of the ring is filled. `onHero`: white, for the violet card. */
export function TimerRing({ share, size = 168, onHero = false, children }: { share: number; size?: number; onHero?: boolean; children: ReactNode }) {
  const radius = (size - STROKE) / 2;
  const length = 2 * Math.PI * radius;
  const c = useAppTheme();
  const filled = Math.min(1, Math.max(0, share));
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={onHero ? 'rgba(255,255,255,0.2)' : c.card2} strokeWidth={STROKE} fill="none" />
      {filled > 0 ? <Circle cx={size / 2} cy={size / 2} r={radius} stroke={onHero ? '#FFFFFF' : c.accent} strokeWidth={STROKE} strokeLinecap="round" fill="none"
        strokeDasharray={`${length * filled} ${length}`} /> : null}
    </Svg>
    {children}
  </View>;
}
