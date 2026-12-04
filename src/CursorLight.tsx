import { useEffect, useRef } from 'react';

/** A small light that trails the mouse over the whole page. Touch screens never see it. */
export default function CursorLight() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const light = ref.current!;
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      light.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      light.style.opacity = '1';
    };
    const hide = () => {
      light.style.opacity = '0';
    };
    window.addEventListener('pointermove', follow, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      window.removeEventListener('pointermove', follow);
      document.documentElement.removeEventListener('pointerleave', hide);
    };
  }, []);

  return <div ref={ref} className="rv-cursor" aria-hidden="true" />;
}
