import { useId } from 'react';

/** The OwnMinute app icon (same shape as the app's FocusLogo and assets/icon.png). */
export function Logo({ size = 36 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flex: 'none', borderRadius: size * (19 / 64) }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7A6DFF" /><stop offset="1" stopColor="#4338CA" /></linearGradient>
      </defs>
      <rect width="64" height="64" rx="19" fill={`url(#${id})`} />
      <path d="M47.9 25A18.7 18.7 0 1 1 39 16.1L33.18 21.91A11.3 11.3 0 1 0 42.09 30.82Z" fill="#fff" />
      <path d="M31 33L47 17" fill="none" stroke="#6EF0C8" strokeWidth={6.8} strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ size = 34 }: { size?: number }) {
  return <><Logo size={size} /><span>Own<b>Minute</b></span></>;
}
