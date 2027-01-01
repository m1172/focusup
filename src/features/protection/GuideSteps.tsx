import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { FocusLogo } from '../../components/FocusLogo';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { useAppTheme } from '../../theme';
import { appCatalog } from '../apps/catalog';
import type { GuidePicture, GuideStep } from './accessPrompt';

/** The part to tap, ringed in the app's colour. */
function Target({ children, round = 12 }: { children: ReactNode; round?: number }) {
  const c = useAppTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingHorizontal: 10, paddingVertical: 6, borderRadius: round, borderWidth: 2, borderColor: c.accent, backgroundColor: c.card }}>{children}</View>;
}

function Picture({ picture }: { picture: GuidePicture }) {
  const c = useAppTheme();
  const title = (text: string) => <Text style={{ flex: 1, minWidth: 0, color: c.text, fontSize: 13, lineHeight: 17, fontWeight: '600' }}>{text}</Text>;
  const small = (text: string) => <Text numberOfLines={1} style={{ color: c.text2, fontSize: 11, lineHeight: 15, fontWeight: '600' }}>{text}</Text>;
  switch (picture.kind) {
    case 'row': return <View style={{ gap: 6 }}>
      {picture.heading ? small(picture.heading) : null}
      <Target>
        {picture.plain ? null : <FocusLogo size={24} glow={false} />}
        {title(picture.title)}
        {picture.note ? small(picture.note) : null}
        <Icon name="chevron" size={13} color={c.text3} strokeWidth={2.4} />
      </Target>
    </View>;
    case 'switch': return <Target round={20}>
      {title(picture.title)}
      <View style={{ width: 38, height: 22, borderRadius: 11, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 3, backgroundColor: c.accent }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF' }} /></View>
    </Target>;
    case 'choice': return <Target>
      <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} /></View>
      {title(picture.title)}
    </Target>;
    case 'buttons': return <View style={{ gap: 6 }}>
      <Target><Text style={{ flex: 1, color: c.ink, fontSize: 13, lineHeight: 17, fontWeight: '700', textAlign: 'center' }}>{picture.yes}</Text></Target>
      <Text style={{ color: c.text3, fontSize: 12, lineHeight: 16, fontWeight: '600', textAlign: 'center' }}>{picture.no}</Text>
    </View>;
    case 'appleList': return <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: c.text3 }} />
        {title(picture.group)}
        <View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={13} color={c.text3} strokeWidth={2.4} /></View>
      </View>
      <View style={{ marginLeft: 18 }}><Target>
        <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}><Icon name="check" size={11} color="#FFFFFF" strokeWidth={3.4} /></View>
        <AppIcon appId={picture.appId} size={22} />
        {title(appCatalog[picture.appId].name)}
      </Target></View>
    </View>;
    case 'appleSave': return <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }} />
      <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>OwnMinute</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}><Target round={20}><Text style={{ color: c.ink, fontSize: 13, lineHeight: 17, fontWeight: '700' }}>{picture.save}</Text></Target></View>
    </View>;
  }
}

/** Numbered steps, each with a drawing of what the phone shows. Screen readers get the sentences only. */
export function GuideSteps({ steps }: { steps: GuideStep[] }) {
  const c = useAppTheme();
  return <View style={{ gap: 14 }}>
    {steps.map((step, index) => <View key={step.text} style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primarySoft }}>
        <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700' }}>{index + 1}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <Text style={{ marginTop: 2, color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '600' }}>{step.text}</Text>
        {step.picture ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ padding: 10, borderRadius: 14, backgroundColor: c.card2 }}><Picture picture={step.picture} /></View> : null}
        {step.note ? <Text style={{ color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{step.note}</Text> : null}
      </View>
    </View>)}
  </View>;
}
