import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaRegistrationCallbacks {
  onNeedRefresh?: (applyUpdate: (reloadPage?: boolean) => Promise<void>) => void;
  onOfflineReady?: () => void;
  onRegisterError?: (error: unknown) => void;
}

export interface ServiceWorkerEligibilityInput {
  hasWindow: boolean;
  hasNavigator: boolean;
  hasServiceWorker: boolean;
  protocol: string;
  isDev: boolean;
  isNativePlatform: boolean;
}

export function isCapacitorNativePlatform(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getCapacitorPlatform(): 'web' | 'android' | 'ios' {
  try {
    const platform = Capacitor.getPlatform();
    if (platform === 'android' || platform === 'ios') {
      return platform;
    }
  } catch {
    // Fallback to web
  }
  return 'web';
}

export function shouldRegisterDayFlowServiceWorker(input: ServiceWorkerEligibilityInput): boolean {
  if (!input.hasWindow || !input.hasNavigator || !input.hasServiceWorker) return false;
  if (input.protocol === 'file:') return false;
  if (input.isNativePlatform) return false;
  if (input.isDev) return false;
  return true;
}

async function purgeAllDayFlowCaches(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const keys = await caches.keys();
    if (keys.length === 0) return false;
    await Promise.all(keys.map((key) => caches.delete(key)));
    return true;
  } catch {
    return false;
  }
}

export async function cleanupDevServiceWorkers(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (!('serviceWorker' in navigator)) return false;

  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    const regs = await navigator.serviceWorker.getRegistrations();
    let unregistered = false;
    for (const reg of regs) {
      const ok = await reg.unregister();
      if (ok) unregistered = true;
    }
    const purged = await purgeAllDayFlowCaches();
    if ((hadController || unregistered || purged) && typeof sessionStorage !== 'undefined') {
      const reloadFlag = 'dayflow_dev_sw_purged_v5';
      if (!sessionStorage.getItem(reloadFlag)) {
        sessionStorage.setItem(reloadFlag, '1');
        window.location.reload();
      }
    }
    return unregistered || purged;
  } catch {
    return false;
  }
}

export async function registerDayFlowServiceWorker(
  callbacks?: PwaRegistrationCallbacks
): Promise<boolean> {
  const hasWindow = typeof window !== 'undefined';
  const hasNavigator = typeof navigator !== 'undefined';
  const hasServiceWorker = hasNavigator && 'serviceWorker' in navigator;
  const isDev = Boolean(
    typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV
  );
  const isNativePlatform = isCapacitorNativePlatform();
  const protocol = hasWindow ? window.location.protocol : '';

  if (isDev && !isNativePlatform) {
    await cleanupDevServiceWorkers();
    return false;
  }

  if (
    !shouldRegisterDayFlowServiceWorker({
      hasWindow,
      hasNavigator,
      hasServiceWorker,
      protocol,
      isDev,
      isNativePlatform,
    })
  ) {
    return false;
  }

  try {
    const { registerSW } = await import('virtual:pwa-register');
    let updateFn: (reloadPage?: boolean) => Promise<void> = async () => {};

    updateFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        callbacks?.onNeedRefresh?.(updateFn);
      },
      onOfflineReady() {
        callbacks?.onOfflineReady?.();
      },
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          window.setInterval(() => {
            void registration.update().catch(() => {});
          }, 60 * 60 * 1000);
        }
      },
      onRegisterError(error) {
        callbacks?.onRegisterError?.(error);
      },
    });

    return true;
  } catch (error) {
    callbacks?.onRegisterError?.(error);
    return false;
  }
}

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const matchMediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return matchMediaStandalone || iosStandalone || isCapacitorNativePlatform();
}

function detectIOSSafariBrowser(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream;
  return isIOS;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandaloneMode());
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const isNativeApp = isCapacitorNativePlatform();
  const isIOS = detectIOSSafariBrowser();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (detectStandaloneMode()) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIOSGuide(false);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'ios-guide' | 'unavailable'> => {
    if (isInstalled || isNativeApp) return 'unavailable';
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      return outcome;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return 'ios-guide';
    }
    return 'unavailable';
  }, [deferredPrompt, isInstalled, isNativeApp, isIOS]);

  const canPromptInstall = !isInstalled && !isNativeApp && (Boolean(deferredPrompt) || isIOS);

  return {
    canPromptInstall,
    hasNativeInstallPrompt: Boolean(deferredPrompt),
    isInstalled,
    isNativeApp,
    isIOS,
    showIOSGuide,
    setShowIOSGuide,
    promptInstall,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
