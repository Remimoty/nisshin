import { useRef, type TouchEvent } from "react";

/** Glisser le doigt vers la gauche avance, vers la droite recule. À poser sur l'élément concerné. */
export function useBalayage(avancer: (sens: 1 | -1) => void) {
  const depart = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      depart.current = e.touches.length == 1 ? { x, y } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const { clientX, clientY } = e.changedTouches[0];
      if (!depart.current) return;
      const dx = clientX - depart.current.x,
        dy = clientY - depart.current.y;
      depart.current = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) avancer(dx < 0 ? 1 : -1);
    },
  };
}
