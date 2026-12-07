"use client";

import { useCallback, useState } from "react";

export function useBusySet<T extends string | number>() {
  const [keys, setKeys] = useState<Set<T>>(() => new Set());

  const add = useCallback((key: T) => {
    setKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const remove = useCallback((key: T) => {
    setKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const has = useCallback((key: T) => keys.has(key), [keys]);

  return { keys, has, add, remove };
}
