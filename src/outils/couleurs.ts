import { THEMES, TUILES } from "../donnees/themes";
import type { Habitude, Journal } from "./journal";

const PALETTES: Record<string, string[]> = {
  nord: ["#5e81ac", "#88c0d0", "#b48ead", "#bf616a", "#a3be8c", "#81a1c1", "#ebcb8b", "#7b8496"],
  braise: ["#b23a48", "#e4572e", "#f08a24", "#d1495b", "#c9a227", "#9c4f2f", "#e0a458", "#7d5a50"],
  aurore: ["#3a86ff", "#06d6a0", "#8338ec", "#ff006e", "#00b4d8", "#4cc9a0", "#ffbe0b", "#7209b7"],
  pastel: ["#8fa8e8", "#f2b28c", "#c3a9e6", "#eea3bb", "#9fd3c0", "#a9c4e0", "#e8d08a", "#c9bfae"],
};
/** Couleurs propres à un style, tant qu'aucune palette n'est choisie. */
const COULEURS_DU_STYLE: Record<string, string[]> = {
  papier: ["#3f5f8a", "#b4512e", "#6b4f86", "#a63d52", "#2f7564", "#4d6675", "#94701d", "#6d6455"],
  cyber: ["#00e5ff", "#ff2a6d", "#b967ff", "#ff5fd2", "#05ffa1", "#3d9bff", "#fcee0a", "#ff8a1f"],
};
const OR = "#d4af61";
/** Teinte (0 à 360) et vivacité (0 à 100) de départ : le rouge du logo. */
export const TEINTE_DE_DEPART = [9, 84];

export const estClair = (j: Journal) => j.mode == "light" || j.skin == "japan" || j.skin == "papier";

function enHexa(teinte: number, vivacite: number, clarte: number) {
  const ecart = (vivacite / 100) * Math.min(clarte / 100, 1 - clarte / 100),
    part = (n: number) => {
      const k = (n + teinte / 30) % 12;
      return Math.round(255 * (clarte / 100 - ecart * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
  return "#" + [part(0), part(8), part(4)].map(x => x.toString(16).padStart(2, "0")).join("");
}

/** Clarté perçue d'une couleur, de 0 à 1 (luminance relative des règles d'accessibilité). */
function luminance(couleur: string) {
  const [r, v, b] = couleur
    .match(/\w\w/g)!
    .map(x => parseInt(x, 16) / 255)
    .map(x => (x > 0.04045 ? ((x + 0.055) / 1.055) ** 2.4 : x / 12.92));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

export const encreSur = (couleur: string) => (luminance(couleur) > 0.179 ? "#0b0d10" : "#fff");

/** Blanc tant qu'il reste lisible (contraste d'au moins 3), sinon presque noir. */
export const texteSur = (couleur: string) =>
  /^#[0-9a-f]{6}$/i.test(couleur) && luminance(couleur) > 0.3 ? "#0b0d10" : "#fff";

export function couleurDeTeinte([teinte, vivacite]: number[], clair: boolean) {
  if (!clair) return enHexa(teinte, vivacite, 62);
  // Un jaune se perd sur fond clair : on le fonce jusqu'à ce qu'il se voie.
  let clarte = 38;
  while (luminance(enHexa(teinte, vivacite, clarte)) > 0.19) clarte--;
  return enHexa(teinte, vivacite, clarte);
}

/** La couleur unique de l'app, s'il y en a une. */
export function couleurUnique(j: Journal) {
  if (j.pal == "mono") return couleurDeTeinte(j.hue ?? TEINTE_DE_DEPART, estClair(j));
  if (j.skin == "deco" && !j.pal) return estClair(j) ? "#8a6516" : OR;
  return null;
}

/** Les pastilles montrées pour une palette dans les réglages. */
export const apercuDePalette = (j: Journal, palette: string) =>
  palette == "mono"
    ? [couleurDeTeinte(j.hue ?? TEINTE_DE_DEPART, estClair(j))]
    : (PALETTES[palette] ?? COULEURS_DU_STYLE[j.skin ?? ""] ?? (j.skin == "deco" ? [OR] : TUILES.map(t => t.couleur)));

const paletteActive = (j: Journal) => PALETTES[j.pal ?? ""] ?? (j.pal ? undefined : COULEURS_DU_STYLE[j.skin ?? ""]);

export const couleurDeTuile = (j: Journal, nom: string) => {
  const i = TUILES.findIndex(t => t.nom == nom);
  return paletteActive(j)?.[i] ?? TUILES[i].couleur;
};
export const couleurDeTheme = (j: Journal, id: string) =>
  paletteActive(j)?.[TUILES.findIndex(t => t.themes.includes(id))] ?? THEMES.find(t => t.id == id)!.couleur;

/** Chaque habitude prend la couleur d'une tuile, dans l'ordre où elle a été créée. */
export function couleurDHabitude(j: Journal, { id }: Habitude) {
  const place = (j.hab ?? []).findIndex(h => h.id == id);
  return couleurDeTuile(j, TUILES[(place + TUILES.length) % TUILES.length].nom);
}

/** Des couleurs qui ne se confondent pas d'une voisine à l'autre. */
const VOISINES = ["#5b7fd6", "#2a9d8f", "#ee5a3f", "#c9973f", "#3fa9c9", "#8b6fc0", "#d0607e", "#7d9a4f"];
/** La couleur d'une chose d'après son rang : celles de la palette choisie, ou des nuances de la couleur unique. */
export function couleurDeRang(j: Journal, rang: number) {
  const unique = couleurUnique(j),
    couleurs = paletteActive(j) ?? VOISINES;
  return unique
    ? `color-mix(in srgb, ${unique} ${100 - (rang % 6) * 14}%, var(--bg))`
    : couleurs[rang % couleurs.length];
}
