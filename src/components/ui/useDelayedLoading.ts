import { useEffect, useState } from 'react';

export function useDelayedLoading(loading: boolean, delayMs = 300): boolean {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setShow(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShow(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [loading, delayMs]);

  return loading && show;
}
