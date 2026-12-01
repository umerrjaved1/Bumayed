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
import {
  activate,
  getBoolean,
  getNumber,
  getString,
  onConfigUpdate,
  type RemoteConfig,
} from "firebase/remote-config";
import { activateRemoteConfig } from "@/lib/firebase";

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
 * Loads Firebase Remote Config once, then keeps values current when the
 * console publishes an update.
 */
export function FirebaseRemoteConfig({ children }: { children: ReactNode }) {
  const remoteConfigRef = useRef<RemoteConfig | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let unsubscribe = () => {};
    let cancelled = false;

    void (async () => {
      const remoteConfig = await activateRemoteConfig();
      if (cancelled || !remoteConfig) {
        if (!cancelled) setVersion((n) => n + 1);
        return;
      }
      remoteConfigRef.current = remoteConfig;
      setVersion((n) => n + 1);
      unsubscribe = onConfigUpdate(remoteConfig, {
        next: () => {
          void activate(remoteConfig).then(() => {
            if (!cancelled) setVersion((n) => n + 1);
          });
        },
        error: (error) => {
          console.error("Firebase Remote Config update failed", error);
        },
        complete: () => {},
      });
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const getStringValue = useCallback(
    (key: string) => {
      void version;
      const remoteConfig = remoteConfigRef.current;
      return remoteConfig ? getString(remoteConfig, key) : "";
    },
    [version],
  );
  const getBooleanValue = useCallback(
    (key: string) => {
      void version;
      const remoteConfig = remoteConfigRef.current;
      return remoteConfig ? getBoolean(remoteConfig, key) : false;
    },
    [version],
  );
  const getNumberValue = useCallback(
    (key: string) => {
      void version;
      const remoteConfig = remoteConfigRef.current;
      return remoteConfig ? getNumber(remoteConfig, key) : 0;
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
