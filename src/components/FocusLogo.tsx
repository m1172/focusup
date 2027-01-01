import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useAppTheme } from '../theme';

/** OwnMinute app mark: an O with a minute hand breaking out of it, on the brand gradient. */
export function FocusLogo({ size = 112, glow = true }: { size?: number; glow?: boolean }) {
  const c = useAppTheme();
  const id = `fuLogo${size}`;
  return <View style={{ width: size, height: size, borderRadius: size * (19 / 64), boxShadow: glow ? c.glow : undefined }}>
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#7A6DFF" /><Stop offset="1" stopColor="#4338CA" /></LinearGradient></Defs>
      <Rect width="64" height="64" rx="19" fill={`url(#${id})`} />
      {/* The ring is cut where the mint hand (the minute you get back) leaves it. Same shape as assets/icon.png. */}
      <Path d="M47.9 25A18.7 18.7 0 1 1 39 16.1L33.18 21.91A11.3 11.3 0 1 0 42.09 30.82Z" fill="#fff" />
      <Path d="M31 33L47 17" fill="none" stroke="#6EF0C8" strokeWidth={6.8} strokeLinecap="round" />
    </Svg>
  </View>;
}
