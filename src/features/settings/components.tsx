import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { GroupLabel, ListCard } from '../../components/ui';

/** White rounded panel with an optional label above it. `padded={false}` is for lists of rows. */
export function Panel({ label, children, padded = true }: PropsWithChildren<{ label?: string; padded?: boolean }>): ReactNode {
  return <View style={{ gap: 6 }}>
    {label ? <GroupLabel title={label} /> : null}
    <ListCard style={padded ? { paddingVertical: 14, gap: 10 } : undefined}>{children}</ListCard>
  </View>;
}
