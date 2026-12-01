import { type Analytics, getAnalytics, isSupported } from "firebase/analytics";
import { AD_APPROVAL_KEY } from "@/lib/remote-config";
import { type FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import {
  type RemoteConfig,
  fetchAndActivate,
  getRemoteConfig,
  isSupported as isRemoteConfigSupported,
} from "firebase/remote-config";

/**
 * Public Firebase web config. These values are meant for the browser;
 * access rules live in the Firebase console, not in hiding the API key.
 * Next inlines NEXT_PUBLIC_* only when each name is read statically.
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  );
}

/** One app per browser tab. Safe to call from client components only. */
export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Firebase is not configured. Set NEXT_PUBLIC_FIREBASE_* in .env.local.",
    );
  }
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

let analyticsPromise: Promise<Analytics | null> | null = null;

/** Analytics only runs in a supported browser. Returns null on the server. */
export function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined" || !isFirebaseConfigured()) {
    return Promise.resolve(null);
  }
  if (!analyticsPromise) {
    analyticsPromise = isSupported().then((supported) =>
      supported ? getAnalytics(getFirebaseApp()) : null,
    );
  }
  return analyticsPromise;
}

let remoteConfigPromise: Promise<RemoteConfig | null> | null = null;

/**
 * Remote Config is browser-only. In development the cache is one minute so
 * a publish in the Firebase console shows up on the next reload. Production
 * keeps the SDK default of 12 hours; real-time updates still arrive sooner.
 */
export function getFirebaseRemoteConfig(): Promise<RemoteConfig | null> {
  if (typeof window === "undefined" || !isFirebaseConfigured()) {
    return Promise.resolve(null);
  }
  if (!remoteConfigPromise) {
    remoteConfigPromise = isRemoteConfigSupported().then((supported) => {
      if (!supported) return null;
      const remoteConfig = getRemoteConfig(getFirebaseApp());
      remoteConfig.defaultConfig = { [AD_APPROVAL_KEY]: true };
      if (process.env.NODE_ENV === "development") {
        remoteConfig.settings.minimumFetchIntervalMillis = 60_000;
      }
      return remoteConfig;
    });
  }
  return remoteConfigPromise;
}

/** Fetches the published template and activates it. Null when unavailable. */
export async function activateRemoteConfig(): Promise<RemoteConfig | null> {
  const remoteConfig = await getFirebaseRemoteConfig();
  if (!remoteConfig) return null;
  try {
    await fetchAndActivate(remoteConfig);
  } catch (error) {
    console.error("Firebase Remote Config fetch failed", error);
  }
  return remoteConfig;
}
