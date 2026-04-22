import { useEffect } from 'react';

export function useAutoDismiss(value, onDismiss, delay = 2200) {
  useEffect(() => {
    if (!value) return undefined;
    const timer = setTimeout(onDismiss, delay);
    return () => clearTimeout(timer);
  }, [value, onDismiss, delay]);
}
