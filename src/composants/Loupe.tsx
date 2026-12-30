import { useRef, useState, type PointerEvent, type ReactNode } from "react";

interface Point {
  x: number;
  y: number;
}
const MAX = 6,
  DEPART = { k: 1, x: 0, y: 0 };

/** Un cadre où l'on agrandit l'image à deux doigts, ou de deux petits coups. Le reste de l'app, lui, ne zoome pas. */
export function Loupe({ children }: { children: ReactNode }) {
  const [vue, setVue] = useState(DEPART),
    doigts = useRef(new Map<number, Point>()),
    dernierCoup = useRef(0);
  /** Le milieu des doigts, depuis le centre du cadre, et leur écart. */
  const mesurer = (cadre: Element) => {
    const { left, top, width, height } = cadre.getBoundingClientRect(),
      [a, b = a] = [...doigts.current.values()];
    return {
      x: (a.x + b.x) / 2 - left - width / 2,
      y: (a.y + b.y) / 2 - top - height / 2,
      ecart: Math.hypot(a.x - b.x, a.y - b.y),
    };
  };
  /** Agrandit en gardant sous les doigts le même point de l'image, sans jamais découvrir le bord. */
  const placer = (cadre: Element, k: number, avant: Point, apres: Point) =>
    setVue(v => {
      const juste = Math.min(MAX, Math.max(1, k * v.k)),
        borner = (n: number, taille: number) => {
          const max = ((juste - 1) * taille) / 2;
          return Math.min(max, Math.max(-max, n));
        };
      return {
        k: juste,
        x: borner(apres.x - ((avant.x - v.x) / v.k) * juste, cadre.clientWidth),
        y: borner(apres.y - ((avant.y - v.y) / v.k) * juste, cadre.clientHeight),
      };
    });
  const bouger = (e: PointerEvent) => {
    if (!doigts.current.has(e.pointerId)) return;
    const cadre = e.currentTarget,
      avant = mesurer(cadre);
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const apres = mesurer(cadre);
    placer(cadre, avant.ecart ? apres.ecart / avant.ecart : 1, avant, apres);
  };
  const lever = (e: PointerEvent) => void doigts.current.delete(e.pointerId);
  return (
    <div
      className="loupe"
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerMove={bouger}
      onPointerUp={lever}
      onPointerCancel={lever}
      onClick={e => {
        const deuxieme = e.timeStamp - dernierCoup.current < 300;
        dernierCoup.current = deuxieme ? 0 : e.timeStamp;
        if (!deuxieme) return;
        if (vue.k > 1) return setVue(DEPART);
        const { left, top, width, height } = e.currentTarget.getBoundingClientRect(),
          ici = { x: e.clientX - left - width / 2, y: e.clientY - top - height / 2 };
        placer(e.currentTarget, 2.5, ici, ici);
      }}
    >
      <div style={{ transform: `translate(${vue.x}px, ${vue.y}px) scale(${vue.k})` }}>{children}</div>
    </div>
  );
}
