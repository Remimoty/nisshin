import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";
import { garder, useGarde } from "../outils/magasin";

interface Vue {
  echelle: number;
  x: number;
  y: number;
}
const ENTIERE: Vue = { echelle: 1, x: 0, y: 0 };
export const vueEntiere = () => garder("vue de la carte", ENTIERE);

/** Un doigt fait défiler la page tant que la carte est entière ; deux doigts, ou les boutons, zooment. */
export function useZoom(dessin: RefObject<SVGSVGElement | null>, demiLargeur: number, demiHauteur: number) {
  const [vue, setVue] = useGarde("vue de la carte", ENTIERE),
    // Pendant un geste, plusieurs mouvements arrivent avant que React ne redessine.
    courante = useRef(vue),
    doigts = useRef(new Map<number, { x: number; y: number; x0: number; y0: number }>()),
    ecart = useRef(0),
    aBouge = useRef(false);
  useLayoutEffect(() => void (courante.current = vue));

  const placer = ({ echelle, x, y }: Vue) => {
    const mx = demiLargeur * (echelle - 1) + 1,
      my = demiHauteur * (echelle - 1) + 1;
    courante.current = { echelle, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
    setVue(courante.current);
  };
  const zoomer = (facteur: number) => {
    const { echelle, x, y } = courante.current,
      k = Math.max(1, Math.min(4, echelle * facteur)) / echelle;
    placer({ echelle: echelle * k, x: x * k, y: y * k });
  };
  const ecartDesDoigts = () => {
    const [a, b] = [...doigts.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!doigts.current.size) aBouge.current = false;
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (doigts.current.size == 2) ecart.current = ecartDesDoigts();
  };
  const onPointerMove = (e: PointerEvent) => {
    const doigt = doigts.current.get(e.pointerId);
    if (!doigt) return;
    const dx = e.clientX - doigt.x,
      dy = e.clientY - doigt.y;
    doigt.x = e.clientX;
    doigt.y = e.clientY;
    if (Math.hypot(doigt.x - doigt.x0, doigt.y - doigt.y0) > 8) aBouge.current = true;
    if (doigts.current.size == 2) {
      const nouvel = ecartDesDoigts();
      if (ecart.current) zoomer(nouvel / ecart.current);
      ecart.current = nouvel;
    } else if (courante.current.echelle > 1) {
      const { echelle, x, y } = courante.current,
        unite = (demiLargeur * 2) / dessin.current!.getBoundingClientRect().width;
      placer({ echelle, x: x + dx * unite, y: y + dy * unite });
    }
  };
  const fin = (e: PointerEvent) => {
    doigts.current.delete(e.pointerId);
    ecart.current = 0;
  };
  return {
    vue,
    zoomer,
    /** Vrai si le doigt a glissé : ce n'était pas un appui sur une personne. */
    aBouge,
    gestes: { onPointerDown, onPointerMove, onPointerUp: fin, onPointerCancel: fin, onPointerLeave: fin },
  };
}
