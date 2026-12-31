import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/apiClient.js';

/**
 * Loads data from the API: const { data, error, loading, reload, setData } = useApiQuery('/admin/brands');
 * - `loading` is true while the current request (first load or reload) is running;
 *   the previous `data` stays available meanwhile.
 * - Old answers that arrive late (e.g. after typing another search) are ignored.
 * - setData lets a page show the result of a change without loading again.
 * Pass `null` as the path to load nothing (yet).
 */
export function useApiQuery(path) {
  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = path ? `${path}#${reloadCount}` : null;
  const [result, setResult] = useState({ key: null, data: undefined, error: null });

  useEffect(() => {
    if (!path) return undefined;
    let current = true;
    api.get(path).then(
      (data) => current && setResult({ key: requestKey, data, error: null }),
      (error) =>
        current && setResult((previous) => ({ key: requestKey, data: previous.data, error })),
    );
    return () => {
      current = false;
    };
  }, [path, requestKey]);

  const loading = requestKey !== null && result.key !== requestKey;
  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  const setData = useCallback(
    (update) =>
      setResult((previous) => ({
        ...previous,
        data: typeof update === 'function' ? update(previous.data) : update,
      })),
    [],
  );

  return { data: result.data, error: loading ? null : result.error, loading, reload, setData };
}
