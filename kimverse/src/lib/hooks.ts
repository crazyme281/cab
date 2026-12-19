import { useEffect, useRef, useState } from 'react';
import { useIonViewWillEnter } from '@ionic/react';
import { errMsg } from './format';

/**
 * Small data-loading hook. With `refreshOnEnter`, the data is re-fetched whenever
 * the Ionic page is re-entered (Ionic keeps pages mounted in a stack).
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], refreshOnEnter = false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const first = useRef(true);

  useEffect(() => {
    let off = false;
    setLoading(true);
    fn()
      .then((d) => { if (!off) { setData(d); setError(null); } })
      .catch((e) => { if (!off) setError(errMsg(e)); })
      .finally(() => { if (!off) setLoading(false); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  useIonViewWillEnter(() => {
    if (first.current) { first.current = false; return; }
    if (refreshOnEnter) setTick((t) => t + 1);
  });

  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
