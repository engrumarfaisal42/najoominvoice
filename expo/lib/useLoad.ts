import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { isSignInExpired, useAuth } from "./auth";

/**
 * Loads a screen's data when it gains focus and again on `reload`. The last data stays on screen while it refreshes;
 * `failed` is true only when there is nothing to show.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const { expire } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;

  const run = useCallback(
    async (showRefresh: boolean) => {
      if (showRefresh) setRefreshing(true);
      try {
        setData(await loadRef.current());
        setFailed(false);
      } catch (error) {
        if (isSignInExpired(error)) expire();
        else setFailed(true);
      } finally {
        setRefreshing(false);
      }
    },
    [expire],
  );

  useFocusEffect(
    useCallback(() => {
      void run(false);
    }, [run]),
  );

  return { data, failed: failed && data === null, refreshing, reload: () => run(true), retry: () => run(false) };
}
