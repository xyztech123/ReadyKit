"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const LOCAL_STORAGE_EVENT = "aapda-local-storage";

function subscribeToKey(key: string, onStoreChange: () => void) {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === key) {
      onStoreChange();
    }
  };
  const handleCustom = (e: Event) => {
    const custom = e as CustomEvent<string>;
    if (custom.detail === key) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(LOCAL_STORAGE_EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(LOCAL_STORAGE_EVENT, handleCustom);
  };
}

/**
 * SSR-safe, React 19 lint-clean localStorage hook backed by useSyncExternalStore.
 */
export function useLocalStorageState<T>(
  key: string,
  defaultValue: T
): [T, (updater: T | ((prev: T) => T)) => void] {
  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeToKey(key, onStoreChange),
    [key]
  );

  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }, [key]);

  const rawValue = useSyncExternalStore(subscribe, getSnapshot, () => null);

  const value = useMemo<T>(() => {
    if (rawValue === null) return defaultValue;
    try {
      return JSON.parse(rawValue) as T;
    } catch {
      return defaultValue;
    }
  }, [rawValue, defaultValue]);

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      let current = defaultValue;
      try {
        const raw = window.localStorage.getItem(key);
        if (raw !== null) {
          current = JSON.parse(raw) as T;
        }
      } catch {
        current = defaultValue;
      }

      const next =
        typeof updater === "function"
          ? (updater as (prev: T) => T)(current)
          : updater;

      try {
        window.localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent(LOCAL_STORAGE_EVENT, { detail: key }));
      } catch {
        // Ignore quota / privacy mode storage failures
      }
    },
    [key, defaultValue]
  );

  return [value, setValue];
}
