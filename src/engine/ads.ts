import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus } from '@capacitor-community/admob';

export type AdPlacement = 'shards' | 'shields';

// ============================================================================
// [PRODUCTION REPLACEMENT GUIDE]
// Before releasing to Google Play / App Store:
// 1. Set testMode: false
// 2. Replace androidRewardedId & iosRewardedId with your real AdMob Ad Unit IDs
// 3. Replace AdMob App IDs in android/app/src/main/AndroidManifest.xml & ios/App/App/Info.plist
// ============================================================================
export const AD_CONFIG = {
  enabled: true,
  testMode: true,
  // Official Google AdMob Test Rewarded Ad Unit IDs
  androidRewardedId: 'ca-app-pub-3940256099942544/5224354917',
  iosRewardedId: 'ca-app-pub-3940256099942544/1712485313',
  shardCooldownMs: 5 * 60 * 1000, // 5 minutes
  shieldDailyLimit: 5,            // Max 5 times per day
};

export interface RewardedAdResult {
  rewarded: boolean;
  simulated?: boolean;
  errorMessage?: string;
}

const UNAVAILABLE_MSG = '현재 광고를 불러올 수 없습니다';

let initialized = false;
let initPromise: Promise<void> | null = null;

export function isRewardedAdAvailable(): boolean {
  if (!AD_CONFIG.enabled) return false;
  return Capacitor.isNativePlatform() || AD_CONFIG.testMode;
}

export async function initializeAds(): Promise<void> {
  if (!AD_CONFIG.enabled || !Capacitor.isNativePlatform()) return;
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // 1. Initialize Google Mobile Ads SDK
      await AdMob.initialize({
        initializeForTesting: AD_CONFIG.testMode,
      });

      // 2. iOS App Tracking Transparency (ATT) prompt when not yet determined
      if (Capacitor.getPlatform() === 'ios') {
        try {
          const tracking = await AdMob.trackingAuthorizationStatus();
          if (tracking.status === 'notDetermined') {
            await AdMob.requestTrackingAuthorization();
          }
        } catch {
          // Non-fatal on unsupported OS versions
        }
      }

      // 3. UMP (User Messaging Platform) consent check stub
      try {
        const consent = await AdMob.requestConsentInfo({
          tagForUnderAgeOfConsent: false,
        });
        if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
          await AdMob.showConsentForm();
        }
      } catch {
        // Safely ignore when offline or UMP form is not configured yet
      }

      initialized = true;
    } catch {
      // Never block offline gameplay if AdMob initialization fails
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

function getRewardedUnitId(): string {
  return Capacitor.getPlatform() === 'ios'
    ? AD_CONFIG.iosRewardedId
    : AD_CONFIG.androidRewardedId;
}

export async function showRewardedAd(_placement: AdPlacement): Promise<RewardedAdResult> {
  if (!AD_CONFIG.enabled) {
    return { rewarded: false, errorMessage: UNAVAILABLE_MSG };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { rewarded: false, errorMessage: UNAVAILABLE_MSG };
  }

  // Native Android / iOS AdMob Rewarded Video
  if (Capacitor.isNativePlatform()) {
    try {
      await initializeAds();
      const adId = getRewardedUnitId();
      await AdMob.prepareRewardVideoAd({
        adId,
        isTesting: AD_CONFIG.testMode,
      });
      const reward = await AdMob.showRewardVideoAd();
      if (reward && typeof reward.amount === 'number' && reward.amount >= 0) {
        return { rewarded: true };
      }
      return { rewarded: true };
    } catch {
      return { rewarded: false, errorMessage: UNAVAILABLE_MSG };
    }
  }

  // Web browser test-mode simulation (automatically disabled when testMode is false)
  if (AD_CONFIG.testMode) {
    await new Promise((resolve) => window.setTimeout(resolve, 650));
    return { rewarded: true, simulated: true };
  }

  return { rewarded: false, errorMessage: UNAVAILABLE_MSG };
}
