import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

/* Prendre quelqu'un du bout du doigt et le lâcher sur quelqu'un d'autre. Ce qui peut recevoir porte `data-cible` ; le reste est ignoré.
   La bulle tenue se montre au-dessus du doigt, et c'est elle qu'on vise. */

/** aussitot : dès que le doigt bouge. haut : s'il part vers le haut ou le bas, le côté fait défiler. long : après un appui long. */
type Prise = "aussitot" | "haut" | "long";
const APPUI = 420,
  TREMBLE = 8,
  AU_DESSUS = 36;

export function useGlisser(
  lacher: (id: string, cible: string) => void,
  accepte: (id: string, cible: string) => boolean,
) {
  const [tenu, setTenu] = useState<{ id: string; x: number; y: number } | null>(null),
    [cible, setCible] = useState<string | null>(null),
    /** Un glissement finit souvent par un clic : il ne doit rien ouvrir. */
    vientDeGlisser = useRef(false),
    arreter = useRef(() => {}),
    actuel = useRef({ lacher, accepte });
  useEffect(() => {
    actuel.current = { lacher, accepte };
  });
  useEffect(() => () => arreter.current(), []);

  const sous = (id: string, x: number, y: number) => {
    for (const haut of [AU_DESSUS, 0])
      for (const e of document.elementsFromPoint(x, y - haut)) {
        const c = e.closest<HTMLElement | SVGElement>("[data-cible]")?.dataset.cible;
        if (c != null && actuel.current.accepte(id, c)) return c;
      }
    return null;
  };
  const prendre = (id: string, prise: Prise, e: PointerEvent, quandTenu?: () => void) => {
    if (!e.isPrimary || e.button) return;
    arreter.current();
    vientDeGlisser.current = false;
    const depart = { x: e.clientX, y: e.clientY };
    let pris = false,
      vise: string | null = null;
    const commencer = (x: number, y: number) => {
      pris = true;
      vientDeGlisser.current = true;
      quandTenu?.();
      setTenu({ id, x, y });
    };
    const minuterie = prise == "long" ? setTimeout(() => commencer(depart.x, depart.y), APPUI) : undefined;
    const bouger = (e: globalThis.PointerEvent) => {
      if (!e.isPrimary) return arreter.current();
      const [dx, dy] = [e.clientX - depart.x, e.clientY - depart.y];
      if (!pris) {
        if (Math.hypot(dx, dy) < TREMBLE) return;
        if (prise == "long" || (prise == "haut" && Math.abs(dx) > Math.abs(dy))) return arreter.current();
        commencer(e.clientX, e.clientY);
      }
      setTenu({ id, x: e.clientX, y: e.clientY });
      vise = sous(id, e.clientX, e.clientY);
      setCible(vise);
    };
    const finir = () => {
      const la = pris ? vise : null;
      arreter.current();
      if (la != null) actuel.current.lacher(id, la);
    };
    const annuler = () => arreter.current();
    arreter.current = () => {
      clearTimeout(minuterie);
      removeEventListener("pointermove", bouger);
      removeEventListener("pointerup", finir);
      removeEventListener("pointercancel", annuler);
      arreter.current = () => {};
      // Le clic qui suit vient aussitôt ; passé ce moment, un toucher est un vrai toucher.
      setTimeout(() => (vientDeGlisser.current = false), 60);
      setTenu(null);
      setCible(null);
    };
    addEventListener("pointermove", bouger);
    addEventListener("pointerup", finir);
    addEventListener("pointercancel", annuler);
  };
  return {
    tenu,
    cible,
    /** À étaler sur ce qui se prend. */
    saisir: (id: string, prise: Prise, quandTenu?: () => void) => ({
      onPointerDown: (e: PointerEvent) => prendre(id, prise, e, quandTenu),
      onClickCapture: (e: MouseEvent) => {
        if (!vientDeGlisser.current) return;
        vientDeGlisser.current = false;
        e.stopPropagation();
        e.preventDefault();
      },
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
    }),
  };
}

/** Ce qu'on tient, par-dessus tout le reste. */
export const Fantome = ({ tenu, children }: { tenu: { x: number; y: number } | null; children: ReactNode }) =>
  tenu &&
  createPortal(
    <div className="fantome" style={{ left: tenu.x, top: tenu.y - AU_DESSUS }} aria-hidden="true">
      {children}
    </div>,
    document.body,
  );
