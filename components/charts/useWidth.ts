'use client';
import { useEffect, useRef, useState } from 'react';

/** Measured width of the chart's box; 720 until the browser reports it. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(([e]) => { if (e && e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width)); });
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}
