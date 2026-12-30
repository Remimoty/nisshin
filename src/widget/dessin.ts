import { arc, galet } from "../animations/formes";
import { TRAITS } from "../animations/kanji";
import { point } from "../animations/particules";
import { DEPART, enso, hasard, TOUR } from "../animations/pinceau";
import type { Mouvement } from "../animations/reglage";

/* Les images du widget, au style de « Mouvements ». Des textes SVG : envoi.ts en fait des photos. */

interface Teintes {
  encre: string;
  accent: string;
  surAccent: string;
}
interface Demande extends Teintes {
  mouvement: Mouvement;
  /** Part de la journée remplie, de 0 à 1. */
  part: number;
  quantite: number;
  taille: number;
  /** Emblème à mettre au centre, à la place du soleil. */
  embleme?: string;
}

/** Même à zéro, un premier trait invite à continuer. */
const AMORCE = 0.05;

/** L'anneau, puis le soleil en son centre. */
type Dessin = (d: Demande, k: number) => [anneau: string, soleil: string];
const ANNEAUX: Record<Mouvement, Dessin> = {
  /** L'ensō, brossé jusqu'où en est la journée ; le reste se devine. */
  encre({ encre, accent, taille }, k) {
    const traits = enso(taille)
      .map((d, i) => `<path d="${d}" stroke-width="${1.7 * taille}" opacity="${[0.95, 0.85, 0.7][i]}"/>`)
      .join("");
    return [
      `<mask id="fait" maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260"><path d="${arc(100, DEPART - 4, TOUR + 6)}"
      pathLength="1" stroke-dasharray="${k} 3" fill="none" stroke="#fff" stroke-width="${46 * Math.max(1, taille)}"/></mask>
      <g transform="scale(.8)" fill="none" stroke="${encre}" stroke-linecap="round"><g opacity=".13">${traits}</g><g mask="url(#fait)">${traits}</g></g>`,
      `<path d="${galet(37, 0.6, 3, 0.05)}" fill="${accent}"/>`,
    ];
  },
  /** Des anneaux de grains qui s'allument l'un après l'autre. */
  jarvis({ encre, accent, quantite, taille }, k) {
    let allumes = "",
      eteints = "",
      soleil = "";
    [
      { rayon: 92, nombre: 80, epais: 3 },
      { rayon: 80, nombre: 190, epais: 8 },
      { rayon: 66, nombre: 74, epais: 3 },
    ].forEach(({ rayon, nombre, epais }, anneau) => {
      const n = Math.round(nombre * Math.max(0.5, quantite));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2,
          alea = hasard(i + anneau * 300),
          r = rayon + (alea - 0.5) * epais + (alea > 0.95 ? 8 : 0),
          grain = point(Math.cos(a) * r, Math.sin(a) * r);
        if (i / n < k) allumes += grain;
        else eteints += grain;
      }
    });
    for (let i = 0; i < 170; i++) {
      const r = 42 * Math.sqrt((i + 0.5) / 170);
      soleil += point(Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r);
    }
    const trait = (d: string, couleur: string, epais: number, opacite = 1) =>
      `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${epais * taille}" stroke-linecap="square" opacity="${opacite}"/>`;
    return [trait(eteints, encre, 1.7, 0.22) + trait(allumes, encre, 2.5), trait(soleil, accent, 3.4)];
  },
  /** Un galet souple entouré d'un trait qui s'épaissit en avançant. */
  organique({ encre, accent, taille }, k) {
    const epais = 13 * Math.min(1.5, taille);
    let trait = "";
    for (let i = 0; i <= 120 * k; i++) {
      const a = (i / 120) * 2 * Math.PI - Math.PI / 2,
        r = 80 + 3 * Math.sin(3 * a);
      trait += `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="${(epais * (0.28 + 0.24 * (i / 120))).toFixed(1)}"/>`;
    }
    return [
      `<circle r="80" fill="none" stroke="${encre}" stroke-width="${epais * 0.5}" opacity=".12"/><g fill="${encre}">${trait}</g>`,
      `<path d="${galet(56, 1, 2, 0.09)}" fill="${accent}" opacity=".22"/><path d="${galet(47, 2, 4, 0.07)}" fill="${accent}" opacity=".35"/><path d="${galet(38, 0, 1, 0.05)}" fill="${accent}"/>`,
    ];
  },
  /** Le logo. */
  classique: ({ encre, accent }, k) => [
    `<g fill="none" stroke="${encre}" stroke-width="13" stroke-linecap="round"><circle r="82" opacity=".12"/>
      <path pathLength="1" stroke-dasharray="${k} 3" d="M0-82A82 82 0 1 1-.1-82"/></g>`,
    `<circle r="46" fill="${accent}"/>`,
  ],
};

/** L'anneau du jour. Journée bouclée : 日新 apparaît sur le soleil, ou l'emblème s'éveille. */
export function anneau(demande: Demande) {
  const { mouvement, part, accent, surAccent, embleme } = demande,
    [tour, soleil] = ANNEAUX[mouvement](demande, Math.max(AMORCE, part)),
    signature = TRAITS.map(d => `<path d="${d}"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -104 208 208" width="480" height="480">` +
    tour +
    (embleme ?? soleil) +
    // Un emblème a sa propre façon de dire que la journée est bouclée.
    (part < 1 || embleme
      ? ""
      : `<circle r="38" fill="${accent}"/><g transform="translate(-30 -15) scale(.3)" fill="none" stroke="${surAccent}" stroke-width="7" stroke-linecap="round">${signature}</g>`) +
    "</svg>"
  );
}

/** Ce qui habille le fond : fibres de papier, grains épars, ou rien. */
export function decor({ mouvement, encre }: Pick<Demande, "mouvement" | "encre">) {
  let d = "";
  if (mouvement == "encre")
    for (let i = 0; i < 26; i++) {
      const a = hasard(i + 200) * 6.28,
        l = 14 + hasard(i + 300) * 30;
      d += `M${hasard(i) * 500} ${hasard(i + 100) * 300}q${Math.cos(a) * l * 0.5 + 8} ${Math.sin(a) * l * 0.5} ${Math.cos(a) * l} ${Math.sin(a) * l}`;
    }
  if (mouvement == "jarvis") for (let i = 0; i < 60; i++) d += point(hasard(i) * 500, hasard(i + 100) * 300);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 300" width="500" height="300">` +
    `<path d="${d}" fill="none" stroke="${encre}" stroke-width="${mouvement == "jarvis" ? 1.8 : 0.9}" stroke-linecap="square" opacity=".2"/></svg>`
  );
}
