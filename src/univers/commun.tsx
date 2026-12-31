import { useEffect, useRef, type KeyboardEvent, type SVGProps } from "react";
import { Icone } from "../composants/Base";
import { tr } from "../outils/langue";
import type { EntreeDeMenu } from "./contrat";

/* Les outils de dessin que les univers partagent. */

const n1 = (n: number) => +n.toFixed(1);
/** Un point à cette distance et à cet angle ; 0 en haut, dans le sens des aiguilles. */
export const polaire = (cx: number, cy: number, r: number, angle: number): [number, number] => {
  const a = ((angle - 90) * Math.PI) / 180;
  return [n1(cx + r * Math.cos(a)), n1(cy + r * Math.sin(a))];
};
export const arcDe = (cx: number, cy: number, r: number, de: number, a: number) =>
  `M${polaire(cx, cy, r, de)}A${r} ${r} 0 ${a - de > 180 ? 1 : 0} 1 ${polaire(cx, cy, r, a)}`;

/** Un contour fermé et un peu irrégulier : une pierre, une île, une tache d'encre. La même graine donne le même. */
export function contour(cx: number, cy: number, rayon: number, graine: number, ampleur = 0.12, points = 14) {
  const p = Array.from({ length: points }, (_, i) => {
      const a = (i / points) * 2 * Math.PI,
        r =
          rayon *
          (1 +
            ampleur * Math.sin(a * 2 + graine) +
            ampleur * 0.7 * Math.sin(a * 3 + graine * 2.3) +
            ampleur * 0.35 * Math.sin(a * 5 + graine));
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }),
    milieu = (i: number) => {
      const [a, b] = [p[i % points], p[(i + 1) % points]];
      return `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`;
    };
  return (
    "M" +
    milieu(0) +
    Array.from({ length: points }, (_, i) => {
      const q = p[(i + 1) % points];
      return `Q${n1(q[0])} ${n1(q[1])} ${milieu(i + 1)}`;
    }).join("") +
    "Z"
  );
}
/** Un nombre stable tiré d'un mot, pour que chacun garde sa forme. */
export const graineDe = (mot: string) => [...mot].reduce((s, c) => (s * 31 + c.codePointAt(0)!) % 9973, 7);
/** Le hasard, toujours le même : entre 0 et 1. */
export const alea = (i: number, sel = 12.9898) => Math.abs(Math.sin((i + 1) * sel) * 43_758.5453) % 1;

/** Un dessin qui se touche comme un bouton, au doigt comme au clavier. */
export const toucher = (nom: string, agir: () => void): SVGProps<SVGGElement> => ({
  role: "button",
  tabIndex: 0,
  "aria-label": nom,
  onClick: agir,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key != "Enter" && e.key != " ") return;
    e.preventDefault();
    agir();
  },
});

/** Un prénom ou un titre trop long pour sa place. */
export const couper = (x: string, n: number) => (x.length > n ? x.slice(0, n - 1).trimEnd() + "…" : x);

/** Les noms courts du menu : celui de la page, sauf quand il ne tient pas. */
const COURTS: Record<string, string> = { Bibliothèque: "Biblio", Calendrier: "Mois" };
export const nomCourt = (cle: string) => tr(COURTS[cle] ?? cle);

/** Ce que tout bouton de menu porte, quel que soit son dessin. */
export const entree = ({ cle, actif, aller }: EntreeDeMenu) =>
  ({
    type: "button",
    "aria-label": tr(cle),
    "aria-current": actif ? "page" : undefined,
    onClick: aller,
  }) as const;

/** Un menu plus long que l'écran : la page en cours vient au milieu. */
export function useCentre() {
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = menu.current,
      ici = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && ici) nav.scrollTo({ left: ici.offsetLeft - nav.clientWidth / 2 + ici.offsetWidth / 2 });
  });
  return menu;
}
export { Icone };
