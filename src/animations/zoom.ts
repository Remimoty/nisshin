import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";
import { garder, useGarde } from "../outils/magasin";

interface Vue {
  echelle: number;
  x: number;
  y: number;
}
const ENTIERE: Vue = { echelle: 1, x: 0, y: 0 };
export const PLUS_PRES = 6;
export const vueEntiere = () => garder("vue de la carte", ENTIERE);

/** Pincer zoome là où sont les doigts ; un seul doigt déplace la carte une fois zoomée. La page, elle, ne bouge pas. */
export function useZoom(
  dessin: RefObject<SVGSVGElement | null>,
  demiLargeur: number,
  demiHauteur: number,
  {
    cle = "vue de la carte",
    plusPres = PLUS_PRES,
    entiere = ENTIERE,
    etendue,
    glissement,
    crans,
  }: {
    cle?: string;
    plusPres?: number;
    entiere?: Vue;
    /** Jusqu'où l'on peut aller à cette échelle, si le dessin change de forme en s'approchant. */
    etendue?: (echelle: number) => readonly [number, number];
    /** De combien bouge, entre ces deux échelles, ce qui est sous ce point : il doit rester sous les doigts. */
    glissement?: (avant: Vue, echelle: number, foyer: { x: number; y: number }) => readonly [number, number];
    /** De loin ou de près, jamais entre les deux une fois les doigts levés : [milieu, de près]. */
    crans?: readonly [number, number];
  } = {},
) {
  const [vue, setVue] = useGarde(cle, entiere),
    // Pendant un geste, plusieurs mouvements arrivent avant que React ne redessine.
    courante = useRef(vue),
    doigts = useRef(new Map<number, { x: number; y: number; x0: number; y0: number }>()),
    ecart = useRef(0),
    aBouge = useRef(false),
    /** Le milieu du dernier pincement. */
    dernier = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => void (courante.current = vue));

  const placer = ({ echelle, x, y }: Vue) => {
    const [mx, my] = etendue?.(echelle) ?? [demiLargeur * (echelle - 1) + 1, demiHauteur * (echelle - 1) + 1];
    courante.current = { echelle, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
    setVue(courante.current);
  };
  /** foyer : le point qui ne bouge pas, dans le repère du dessin. */
  const zoomer = (facteur: number, foyer = { x: 0, y: 0 }) => {
    const { echelle, x, y } = courante.current,
      k = Math.max(1, Math.min(plusPres, echelle * facteur)) / echelle;
    const [dx, dy] = glissement?.(courante.current, echelle * k, foyer) ?? [0, 0];
    placer({ echelle: echelle * k, x: foyer.x - (foyer.x - x) * k - dx, y: foyer.y - (foyer.y - y) * k - dy });
  };
  /** Un point de l'écran, dans le repère du dessin. */
  const surLeDessin = (x: number, y: number) => {
    const { x: dx, y: dy } = new DOMPoint(x, y).matrixTransform(dessin.current!.getScreenCTM()!.inverse());
    return { x: dx, y: dy };
  };
  const pince = () => {
    const [a, b] = [...doigts.current.values()];
    return { ecart: Math.hypot(a.x - b.x, a.y - b.y), milieu: surLeDessin((a.x + b.x) / 2, (a.y + b.y) / 2) };
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!doigts.current.size) aBouge.current = false;
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (doigts.current.size == 2) {
      ecart.current = pince().ecart;
      aBouge.current = true;
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    const doigt = doigts.current.get(e.pointerId);
    if (!doigt) return;
    const avant = surLeDessin(doigt.x, doigt.y),
      apres = surLeDessin(e.clientX, e.clientY);
    doigt.x = e.clientX;
    doigt.y = e.clientY;
    if (Math.hypot(doigt.x - doigt.x0, doigt.y - doigt.y0) > 8) aBouge.current = true;
    if (doigts.current.size == 2) {
      const { ecart: nouvel, milieu } = pince();
      if (ecart.current) zoomer(nouvel / ecart.current, milieu);
      ecart.current = nouvel;
      dernier.current = milieu;
    } else if (courante.current.echelle > 1) {
      const { echelle, x, y } = courante.current;
      placer({ echelle, x: x + apres.x - avant.x, y: y + apres.y - avant.y });
    }
  };
  const fin = (e: PointerEvent) => {
    doigts.current.delete(e.pointerId);
    ecart.current = 0;
    const { echelle } = courante.current;
    if (crans && dernier.current && echelle > 1 && echelle < crans[1])
      zoomer((echelle < crans[0] ? 1 : crans[1]) / echelle, dernier.current);
    dernier.current = null;
  };
  return {
    vue,
    zoomer,
    /** Vrai si le doigt a glissé : ce n'était pas un appui sur une personne. */
    aBouge,
    /** Vrai pendant qu'on pince : on ne tire alors aucune bulle. */
    onPince: () => doigts.current.size > 1,
    /** Un doigt est posé : tout doit le suivre sans retard. */
    touche: () => doigts.current.size > 0,
    gestes: { onPointerDown, onPointerMove, onPointerUp: fin, onPointerCancel: fin, onPointerLeave: fin },
  };
}
