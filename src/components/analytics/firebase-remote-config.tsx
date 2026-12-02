"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { RemoteConfig } from "firebase/remote-config";
import { whenIdle } from "@/components/analytics/when-idle";

type RemoteConfigModule = typeof import("firebase/remote-config");

type RemoteConfigContextValue = {
  /** True after the first fetch attempt, including a failed fetch. */
  ready: boolean;
  getString: (key: string) => string;
  getBoolean: (key: string) => boolean;
  getNumber: (key: string) => number;
};

const RemoteConfigContext = createContext<RemoteConfigContextValue | null>(
  null,
);

/**
 * Loads Firebase Remote Config once the browser is idle, then keeps values
 * current when the console publishes an update. The SDK is imported lazily
 * so it never competes with the first paint or first interaction.
 */
export function FirebaseRemoteConfig({ children }: { children: ReactNode }) {
  const remoteConfigRef = useRef<RemoteConfig | null>(null);
  const sdkRef = useRef<RemoteConfigModule | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let unsubscribe = () => {};
    let cancelled = false;

    const cancelIdle = whenIdle(async () => {
      const [sdk, { activateRemoteConfig }] = await Promise.all([
        import("firebase/remote-config"),
        import("@/lib/firebase"),
      ]);
      const remoteConfig = await activateRemoteConfig();
      if (cancelled) return;
      if (!remoteConfig) {
        setVersion((n) => n + 1);
        return;
      }
      sdkRef.current = sdk;
      remoteConfigRef.current = remoteConfig;
      setVersion((n) => n + 1);
      unsubscribe = sdk.onConfigUpdate(remoteConfig, {
        next: () => {
          void sdk.activate(remoteConfig).then(() => {
            if (!cancelled) setVersion((n) => n + 1);
          });
        },
        error: (error) => {
          console.error("Firebase Remote Config update failed", error);
        },
        complete: () => {},
      });
    });

    return () => {
      cancelled = true;
      cancelIdle();
      unsubscribe();
    };
  }, []);

  const getStringValue = useCallback(
    (key: string) => {
      void version;
      const rc = remoteConfigRef.current;
      const sdk = sdkRef.current;
      return rc && sdk ? sdk.getString(rc, key) : "";
    },
    [version],
  );
  const getBooleanValue = useCallback(
    (key: string) => {
      void version;
      const rc = remoteConfigRef.current;
      const sdk = sdkRef.current;
      return rc && sdk ? sdk.getBoolean(rc, key) : false;
    },
    [version],
  );
  const getNumberValue = useCallback(
    (key: string) => {
      void version;
      const rc = remoteConfigRef.current;
      const sdk = sdkRef.current;
      return rc && sdk ? sdk.getNumber(rc, key) : 0;
    },
    [version],
  );

  const value = useMemo(
    () => ({
      ready: version > 0,
      getString: getStringValue,
      getBoolean: getBooleanValue,
      getNumber: getNumberValue,
    }),
    [version, getStringValue, getBooleanValue, getNumberValue],
  );

  return (
    <RemoteConfigContext.Provider value={value}>
      {children}
    </RemoteConfigContext.Provider>
  );
}

/** Read published Remote Config values. Safe before the first fetch. */
export function useRemoteConfig(): RemoteConfigContextValue {
  const value = useContext(RemoteConfigContext);
  if (!value) {
    throw new Error("useRemoteConfig must be used within FirebaseRemoteConfig");
  }
  return value;
}
