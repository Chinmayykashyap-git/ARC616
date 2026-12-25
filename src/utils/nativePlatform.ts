import { Capacitor } from '@capacitor/core';

export const ARC616_APP_BUILD_TAG = 'v2.1';

/**
 * Reliable native Android detection even when loading remote assets via Capacitor `server.url`.
 */
export function isNativeAndroidPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() || Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function getRuntimePlatformBadge(): { isNative: boolean; label: string } {
  try {
    const platform = Capacitor.getPlatform();
    const isNative = Capacitor.isNativePlatform() || platform === 'android';
    if (isNative) {
      return {
        isNative: true,
        label: `Android Native · ${ARC616_APP_BUILD_TAG}`,
      };
    }
    return {
      isNative: false,
      label: `Web · ${ARC616_APP_BUILD_TAG}`,
    };
  } catch {
    return { isNative: false, label: `Web · ${ARC616_APP_BUILD_TAG}` };
  }
}
