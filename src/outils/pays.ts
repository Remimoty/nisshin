import { useEffect, useState } from "react";
import curiosites from "../donnees/pays.txt?raw";
import { ECOSSE } from "../donnees/ecosse";
import { aujourdhui } from "./dates";
import type { Planner } from "./journal";
import { anglais } from "./langue";

/** Numéro, nom français, nom anglais, tracé ; et le centre d'un pays trop petit pour être touché. */
export type Pays = [string, string, string, string, [number, number]?];
let monde: Pays[] | null = null;

/** Les pays et leurs contours, lus une seule fois. */
export function useMonde() {
  const [pays, setPays] = useState(monde),
    [echec, setEchec] = useState(false);
  useEffect(() => {
    if (!monde)
      void fetch("monde/pays.json")
        .then(r => r.json())
        .then(lue => setPays((monde = lue)))
        .catch(() => setEchec(true));
  }, []);
  return { pays, echec };
}
export const nomDuPays = (p: Pays) => p[anglais() ? 2 : 1];

/** L'Écosse n'est pas un pays de la carte, mais on peut la suivre. */
const L_ECOSSE: Pays = ["ECO", "Écosse", "Scotland", ECOSSE];
export const aSuivre = (pays: Pays[]) => [...pays, L_ECOSSE];

const simple = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Les pays dont le nom contient ce mot ; ceux qui commencent par lui d'abord. */
export function chercherUnPays(pays: Pays[], mot: string) {
  const m = simple(mot.trim());
  if (m.length < 2) return [];
  return pays
    .filter(p => simple(nomDuPays(p)).includes(m))
    .sort((a, b) => +simple(nomDuPays(b)).startsWith(m) - +simple(nomDuPays(a)).startsWith(m))
    .slice(0, 8);
}

/** Une ligne par curiosité : pays|dessin|titre|texte|titre anglais|texte anglais|page de Wikipédia|page en anglais. */
const TOUTES = curiosites
  .trim()
  .split("\n")
  .map(ligne => ligne.split("|"));
export const AVEC_CURIOSITES = [...new Set(TOUTES.map(([cle]) => cle))];
/** Celle du jour d'abord, puis celles des trois jours d'avant : chaque matin, une nouvelle entre et la plus vieille sort. */
export function curiositesDe(cle: string, jour = aujourdhui()) {
  const siennes = TOUTES.filter(([de]) => de == cle),
    n = siennes.length,
    rang = Math.floor(Date.parse(jour) / 86_400_000);
  return Array.from({ length: Math.min(4, n) }, (_, i) => siennes[(((rang - i) % n) + n) % n]).map(
    ([, picto, titre, texte, title, text, page, pageEn]) =>
      anglais() ? { picto, titre: title, texte: text, page: pageEn } : { picto, titre, texte, page },
  );
}

/** Tant qu'on n'a rien choisi. */
export const suivisDe = ({ suivis }: Planner = {}) => suivis ?? ["392", "578", "352", "ECO", "752"];

/** Le cadre d'un contour : le plus gros morceau et ce qui l'entoure, sans les îles du bout du monde. */
export function cadrer(trace: string): string {
  const morceaux = (trace.match(/M[^M]+/g) ?? []).map(m => {
      const points = (m.match(/-?[\d.]+,-?[\d.]+/g) ?? []).map(p => p.split(",").map(Number)),
        [xs, ys] = [0, 1].map(i => points.map(p => p[i]));
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }),
    taille = ([a, b, c, d]: number[]) => (c - a) * (d - b),
    [gros, ...autres] = morceaux.sort((a, b) => taille(b) - taille(a)),
    marge = Math.max(gros[2] - gros[0], gros[3] - gros[1]) * 0.25,
    cadre = autres
      .filter(m => m[2] > gros[0] - marge && m[3] > gros[1] - marge && m[0] < gros[2] + marge && m[1] < gros[3] + marge)
      .reduce((c, m) => [Math.min(c[0], m[0]), Math.min(c[1], m[1]), Math.max(c[2], m[2]), Math.max(c[3], m[3])], gros);
  return [cadre[0], cadre[1], cadre[2] - cadre[0], cadre[3] - cadre[1]].map(n => +n.toFixed(2)).join(" ");
}
