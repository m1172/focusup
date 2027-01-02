import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ActionButton, Sheet } from '../../components/ui';
import { androidBackground } from '../../services/device-background/androidBackground';
import { batterySteps } from './accessPrompt';
import { keepRunningStep, makerName } from './blockingHealth';
import { GuideSteps } from './GuideSteps';

// Once per app run: "Later" is respected, and the card on Home keeps reminding.
let shown = false;

/**
 * Android setup: right after an app is added, one step that keeps the phone from closing OwnMinute to save battery.
 * Call `offer()` after a successful add and render `sheet` once.
 */
export function useKeepRunningStep() {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const [step, setStep] = useState<{ maker: string; hasAutoStart: boolean } | null>(null);

  // The status check itself can outlast the connection. Keep the next step waiting too.
  const checking = useRef(false);
  const [pending, setPending] = useState(false);
  const offer = useCallback(() => {
    if (Platform.OS !== 'android' || shown || checking.current) return;
    checking.current = true;
    setPending(true);
    void androidBackground.status().then((background) => {
      const next = keepRunningStep({ android: true, background, shown });
      if (!next) return;
      shown = true;
      setStep(next);
    }).finally(() => {
      checking.current = false;
      setPending(false);
    });
  }, []);

  // Back from Settings: close the step once the battery setting is fixed.
  useEffect(() => {
    if (!step) return undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void androidBackground.status().then((background) => { if (background && !background.batteryRestricted) setStep(null); });
    });
    return () => sub.remove();
  }, [step]);

  const maker = step ? makerName(step.maker) : '';
  const sheet = <Sheet visible={Boolean(step)} onClose={() => setStep(null)} title={t('androidHealth.setupTitle')}
    message={maker ? t('androidHealth.batteryBody', { maker }) : t('androidHealth.batteryBodyGeneric')}>
    {/* The pictures scroll on small phones, so the buttons below stay on screen. */}
    <ScrollView style={{ flexGrow: 0, maxHeight: Math.max(160, height - 400) }} alwaysBounceVertical={false}><GuideSteps steps={batterySteps()} /></ScrollView>
    <ActionButton compact title={t('androidHealth.battery')} onPress={() => { void androidBackground.openBattery(); }} />
    {step?.hasAutoStart ? <ActionButton compact secondary title={t('androidHealth.autoStart')} onPress={() => { void androidBackground.openAutoStart(); }} /> : null}
    <ActionButton compact ghost title={t('androidHealth.later')} onPress={() => setStep(null)} />
  </Sheet>;

  return { offer, sheet, open: pending || Boolean(step) };
}
