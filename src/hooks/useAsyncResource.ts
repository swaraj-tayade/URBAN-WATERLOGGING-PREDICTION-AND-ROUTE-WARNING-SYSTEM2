import { useCallback, useEffect, useState } from 'react';
import type { DataSource } from '../types/jalpath';
import type { ServiceResult } from '../types/jalpath';

interface AsyncState<T> {
  data: T | null;
  source: DataSource | null;
  fetchedAt: string | null;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
}

export function useAsyncResource<T>(
  loader: () => Promise<ServiceResult<T>>,
  deps: unknown[] = [],
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    loader()
      .then((result) => {
        if (cancelled) return;
        setData(result.data);
        setSource(result.source);
        setFetchedAt(result.fetchedAt);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load data right now. Please try again.';
        setError(message);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadToken]);

  return { data, source, fetchedAt, isLoading, error, reload };
}
