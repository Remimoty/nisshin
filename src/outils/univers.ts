import type { Journal, Style } from "./journal";
import { creerMagasin } from "./magasin";

/* Les cinq univers : cinq façons de redessiner toute l'app. Un seul interrupteur les allume ; éteint, rien ne se charge et l'app est
   celle de tous les jours. Ils ne changent que l'allure : le journal est le même. Leurs écrans sont dans src/univers. */

export type CleDUnivers = "sumi" | "veille" | "generique" | "courbes" | "pedalier";

interface Allure {
  nom: string;
  dit: string;
  /** Le fond, l'encre et l'accent, pour l'aperçu des réglages. */
  apercu: [string, string, string];
  /** Ce que l'univers impose aux réglages de style, le temps qu'il est là. */
  style: Style;
  /** Une couleur par tuile, dans l'ordre des tuiles. */
  couleurs: string[];
}

export const UNIVERS: Record<CleDUnivers, Allure> = {
  sumi: {
    nom: "Sumi",
    dit: "Une estampe, de l'encre et des sceaux",
    apercu: ["#eee3cb", "#1c1916", "#c42f1c"],
    style: { mode: "light", mouv: "encre", anim: "vague" },
    couleurs: ["#2a4263", "#a8432a", "#5b4a63", "#c42f1c", "#56694a", "#46565e", "#80611c", "#3b3630"],
  },
  veille: {
    nom: "Veille",
    dit: "Un ordinateur de bord qui veille sur toi",
    apercu: ["#050b11", "#9fe0f7", "#ffb04d"],
    style: { mode: "", mouv: "jarvis", anim: "fade" },
    couleurs: ["#9fe0f7", "#8fe3c8", "#ffb04d", "#9fe0f7", "#ffb04d", "#9fe0f7", "#8fe3c8", "#b9c9d6"],
  },
  generique: {
    nom: "Générique",
    dit: "Ta journée est un film, et tu en fais le montage",
    apercu: ["#000000", "#ffffff", "#ffe14a"],
    style: { mode: "", mouv: "classique", anim: "fade" },
    couleurs: ["#a7bfd8", "#8fd0c4", "#ffe14a", "#f2a29a", "#b9a7e8", "#e8b36a", "#d9d6cb", "#f1f0ec"],
  },
  courbes: {
    nom: "Courbes",
    dit: "Une carte de randonnée de ta vie",
    apercu: ["#c6dba6", "#1d2b26", "#cf1467"],
    style: { mode: "light", mouv: "organique", anim: "slide" },
    couleurs: ["#1c5a80", "#2f6b2a", "#cf1467", "#b02a1c", "#8a4b14", "#5b3a86", "#46743a", "#3d5550"],
  },
  pedalier: {
    nom: "Pédalier",
    dit: "Tes journées se branchent comme une guitare",
    apercu: ["#5c1420", "#fbeed8", "#e0b252"],
    style: { mode: "light", mouv: "classique", anim: "slide" },
    couleurs: ["#2f4f9e", "#b5500f", "#6a4aa8", "#b83b5e", "#187a5f", "#3a4046", "#8a6410", "#7a2a1c"],
  },
};
export const CLES_DES_UNIVERS = Object.keys(UNIVERS) as CleDUnivers[];

/** L'univers voulu ; "" : aucun. */
export const universChoisi = ({ univOn, univ }: Pick<Journal, "univ" | "univOn">): CleDUnivers | "" =>
  univOn != "1" ? "" : univ && Object.hasOwn(UNIVERS, univ) ? (univ as CleDUnivers) : "sumi";

/** Celui dont les écrans sont là. Tant que le premier arrive, ou s'il ne vient pas, l'app garde son allure habituelle ; quand on en change,
 *  l'ancien reste jusqu'à ce que le nouveau soit prêt. */
export const enPlace = creerMagasin({ cle: "" as CleDUnivers | "" });
export const universActif = (j: Pick<Journal, "univ" | "univOn">) => (universChoisi(j) ? enPlace.lire().cle : "");

/** Teinte et vivacité d'une couleur « #rrggbb ». */
function teinteDe(couleur: string) {
  const [r, v, b] = couleur.match(/\w\w/g)!.map(x => parseInt(x, 16) / 255),
    haut = Math.max(r, v, b),
    ecart = haut - Math.min(r, v, b),
    t = !ecart ? 0 : haut == r ? ((v - b) / ecart + 6) % 6 : haut == v ? (b - r) / ecart + 2 : (r - v) / ecart + 4;
  return { teinte: t * 60, vivacite: haut ? ecart / haut : 0 };
}
const accordees = new Map<string, string>();
/** Une couleur écrite dans l'app, rendue par la plus proche de l'univers en cours : rien n'y jure. */
export function accorder(couleur: string) {
  const { cle } = enPlace.lire();
  if (!cle || !/^#[0-9a-f]{6}$/i.test(couleur)) return couleur;
  const { couleurs } = UNIVERS[cle],
    nom = cle + couleur;
  if (couleurs.includes(couleur)) return couleur;
  let trouvee = accordees.get(nom);
  if (!trouvee) {
    const { teinte, vivacite } = teinteDe(couleur),
      ecart = (c: string) => {
        const d = Math.abs(teinteDe(c).teinte - teinte);
        return Math.min(d, 360 - d) + (teinteDe(c).vivacite < 0.25 ? 90 : 0);
      };
    // La dernière est la plus neutre : elle prend les gris.
    trouvee = vivacite < 0.3 ? couleurs.at(-1)! : couleurs.toSorted((a, b) => ecart(a) - ecart(b))[0];
    accordees.set(nom, trouvee);
  }
  return trouvee;
}

/** Les styles, palettes et formes de l'app se taisent dans un univers, et reviennent intacts quand on l'éteint. */
const NEUTRE: Style = {
  ...{ skin: "", cad: "0", font: "", rad: "", side: "", inv: "" },
  ...{ pal: undefined, bw: undefined, op: undefined, fw: undefined },
};
const habits = new WeakMap<object, { cle: string; habit: object }>();
/** Le journal, avec les réglages de style de l'univers en cours. Le même objet tant que rien ne change. */
export function habiller<T extends Style>(j: T): T {
  const cle = universActif(j as unknown as Journal);
  if (!cle) return j;
  const garde = habits.get(j);
  if (garde?.cle == cle) return garde.habit as T;
  const habit = { ...j, ...NEUTRE, ...UNIVERS[cle].style };
  habits.set(j, { cle, habit });
  return habit;
}
