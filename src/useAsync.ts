import { useCallback, useEffect, useState } from "react";

interface AsyncState<T> {
  token: string;
  data: T | null;
  error: string | null;
}

export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [tick, setTick] = useState(0);
  const token = `${tick}:${deps.map((dep) => String(dep)).join("|")}`;
  const [state, setState] = useState<AsyncState<T>>({ token: "", data: null, error: null });

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then((data) => {
        if (active) setState({ token, data, error: null });
      })
      .catch((reason) => {
        if (active) {
          setState({
            token,
            data: null,
            error: reason instanceof Error ? reason.message : String(reason),
          });
        }
      });
    return () => {
      active = false;
    };
    // The token encodes the caller-owned dependency list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const loading = state.token !== token;
  return {
    data: loading ? null : state.data,
    error: loading ? null : state.error,
    loading,
    reload,
  };
}
