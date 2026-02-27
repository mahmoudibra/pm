import { useEffect, useRef } from "react";

/**
 * Hook to prevent unnecessary re-renders of expensive components.
 * Only updates when dependencies actually change (deep equality).
 */
export function useMemoCompare<T>(
  value: T,
  compare: (prev: T | undefined, next: T) => boolean
): T {
  const ref = useRef<T>();
  const isEqual = compare(ref.current, value);

  useEffect(() => {
    if (!isEqual) {
      ref.current = value;
    }
  });

  return isEqual ? (ref.current as T) : value;
}

/**
 * Hook for lazy loading data with intersection observer.
 * Useful for infinite scroll or loading images on demand.
 */
export function useLazyLoad(callback: () => void, options?: IntersectionObserverInit) {
  const targetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          callback();
        }
      },
      options || { threshold: 0.1 }
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [callback, options]);

  return targetRef;
}
