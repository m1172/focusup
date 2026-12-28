import type { TextStyle } from 'react-native';

/**
 * Android cuts off the bottom of "g", "y" and "p" when a line is shorter than the font's own: it takes the
 * difference from both ends of the line and draws nothing below the text box. In Manrope a line is 1.366 of the
 * text size, 0.3 of it below the baseline, and the lowest letter needs 0.255. This returns the missing room as
 * padding, with an equal negative margin so nothing around the text moves.
 */
export function descenderRoom(style: TextStyle | null | undefined, fontScale: number): Pick<TextStyle, 'paddingBottom' | 'marginBottom'> | null {
  const fontSize = style?.fontSize, lineHeight = style?.lineHeight;
  if (!style || typeof fontSize !== 'number' || typeof lineHeight !== 'number' || style.height !== undefined) return null;
  const missing = 0.255 * fontSize - (0.3 * fontSize + (lineHeight - 1.366 * fontSize) / 2);
  // Half a point more, because Android rounds a line's parts to whole pixels.
  const room = Math.ceil(missing * Math.max(1, fontScale) + 0.5);
  if (room <= 0) return null;
  const padding = style.paddingBottom ?? style.paddingVertical ?? style.padding ?? 0;
  const margin = style.marginBottom ?? style.marginVertical ?? style.margin ?? 0;
  if (typeof padding !== 'number' || typeof margin !== 'number') return null;
  return { paddingBottom: padding + room, marginBottom: margin - room };
}
