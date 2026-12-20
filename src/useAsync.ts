import { useCallback, useEffect, useState } from "react";

interface AsyncState<T> {
  key: string;
  data: T | null;
  error: string | null;
}

interface UseAsyncOptions {
  pollMs?: number;
}

export function useAsync<T>(load: () => Promise<T>, deps: unknown[], options: UseAsyncOptions = {}) {
  const depsKey = deps.map((dep) => String(dep)).join("|");
  const { pollMs } = options;
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<AsyncState<T>>({ key: "", data: null, error: null });

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then((data) => {
        if (active) setState({ key: depsKey, data, error: null });
      })
      .catch((reason) => {
        if (active) {
          setState((current) => ({
            key: depsKey,
            data: current.key === depsKey ? current.data : null,
            error: reason instanceof Error ? reason.message : String(reason),
          }));
        }
      });
    return () => {
      active = false;
    };
    // The key encodes the caller-owned dependency list; tick triggers refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, tick]);

  useEffect(() => {
    if (!pollMs) return;
    const refresh = () => {
      if (!document.hidden) setTick((value) => value + 1);
    };
    const timer = window.setInterval(refresh, pollMs);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pollMs, depsKey]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  // Keep the previous data visible while refreshing the same dependencies.
  const hasState = state.key === depsKey;
  return {
    data: hasState ? state.data : null,
    error: hasState ? state.error : null,
    loading: !hasState,
    reload,
  };
}
