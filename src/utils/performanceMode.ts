import { useEffect, useState } from 'react';
import { GameSettings, PerformanceMode, ScreenDisplayMode } from '../types/game';

export interface ResolvedPerformanceProfile {
  requestedMode: PerformanceMode;
  isPhoneContext: boolean;
  isPoorHardware: boolean;
  ecoActive: boolean;
  ultraEco: boolean;
  lowDataCoop: boolean;
  reason: string;
}

const listeners = new Set<() => void>();

let currentSettingsSnapshot: Partial<GameSettings> = {
  screenSize: undefined,
  performanceMode: 'AUTO',
  lowDataCoop: false,
};

function detectPoorHardware(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
  const mem = typeof (navigator as unknown as { deviceMemory?: number }).deviceMemory === 'number'
    ? (navigator as unknown as { deviceMemory?: number }).deviceMemory!
    : 8;
  return cores <= 4 || mem <= 4;
}

function detectPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const shortestSide = Math.min(window.innerWidth, window.innerHeight);
  const smallViewport = shortestSide <= 540 || window.innerHeight <= 500;
  const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return smallViewport || coarsePointer || reducedMotion;
}

export function computePerformanceProfile(settings?: Partial<GameSettings>): ResolvedPerformanceProfile {
  const s = settings || currentSettingsSnapshot;
  const requestedMode: PerformanceMode = s.performanceMode || 'AUTO';
  const screenSize: ScreenDisplayMode | undefined = s.screenSize;
  const isPhoneSetting = screenSize === 'COMPACT';
  const isPhoneViewport = detectPhoneViewport();
  const isPoorHardware = detectPoorHardware();
  const isPhoneContext = isPhoneSetting || isPhoneViewport;

  let ecoActive = false;
  let ultraEco = false;
  let reason = 'Full PC visuals';

  if (requestedMode === 'ECO') {
    ecoActive = true;
    ultraEco = true;
    reason = 'Phone / Ultra-Light Saver enabled';
  } else if (requestedMode === 'HIGH') {
    ecoActive = false;
    ultraEco = false;
    reason = 'Full visual FX forced';
  } else {
    // AUTO: Applying Phone / Compact settings or running on a mobile/low-spec device activates Eco Mode automatically
    if (isPhoneSetting) {
      ecoActive = true;
      ultraEco = isPoorHardware || isPhoneViewport;
      reason = 'Phone screen setting active (Eco Saver)';
    } else if (isPhoneViewport || isPoorHardware) {
      ecoActive = true;
      ultraEco = isPoorHardware && isPhoneViewport;
      reason = isPhoneViewport ? 'Mobile device detected (Auto Eco)' : 'Low-spec hardware detected (Auto Eco)';
    }
  }

  return {
    requestedMode,
    isPhoneContext,
    isPoorHardware,
    ecoActive,
    ultraEco,
    lowDataCoop: Boolean(s.lowDataCoop),
    reason,
  };
}

let cachedProfile: ResolvedPerformanceProfile =
  typeof window !== 'undefined'
    ? computePerformanceProfile()
    : {
        requestedMode: 'AUTO',
        isPhoneContext: false,
        isPoorHardware: false,
        ecoActive: false,
        ultraEco: false,
        lowDataCoop: false,
        reason: 'SSR',
      };

function applyDomClasses(profile: ResolvedPerformanceProfile) {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('eco-mode', profile.ecoActive);
  document.body.classList.toggle('ultra-eco-mode', profile.ultraEco);
}

export function syncPerformanceSettings(settings?: Partial<GameSettings>): ResolvedPerformanceProfile {
  if (settings) {
    currentSettingsSnapshot = {
      screenSize: settings.screenSize ?? currentSettingsSnapshot.screenSize,
      performanceMode: settings.performanceMode ?? currentSettingsSnapshot.performanceMode ?? 'AUTO',
      lowDataCoop: settings.lowDataCoop ?? currentSettingsSnapshot.lowDataCoop ?? false,
    };
  }
  const next = computePerformanceProfile(currentSettingsSnapshot);
  const changed =
    next.ecoActive !== cachedProfile.ecoActive ||
    next.ultraEco !== cachedProfile.ultraEco ||
    next.requestedMode !== cachedProfile.requestedMode ||
    next.lowDataCoop !== cachedProfile.lowDataCoop ||
    next.isPhoneContext !== cachedProfile.isPhoneContext;

  cachedProfile = next;
  applyDomClasses(next);
  if (changed) {
    listeners.forEach(fn => fn());
  }
  return next;
}

export function getPerformanceProfile(): ResolvedPerformanceProfile {
  return cachedProfile;
}

export function isEcoModeActive(): boolean {
  return cachedProfile.ecoActive;
}

export function subscribePerformanceMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePerformanceProfile(): ResolvedPerformanceProfile {
  const [profile, setProfile] = useState<ResolvedPerformanceProfile>(getPerformanceProfile);
  useEffect(() => {
    setProfile(getPerformanceProfile());
    return subscribePerformanceMode(() => {
      setProfile(getPerformanceProfile());
    });
  }, []);
  return profile;
}

if (typeof window !== 'undefined') {
  applyDomClasses(cachedProfile);
  const handleViewportChange = () => {
    syncPerformanceSettings();
  };
  window.addEventListener('resize', handleViewportChange, { passive: true });
  window.addEventListener('orientationchange', handleViewportChange, { passive: true });
}
