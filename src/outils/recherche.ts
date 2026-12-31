import { THEMES, themeDe } from "../donnees/themes";
import { resumeDuJour } from "./bilan";
import type { Journal } from "./journal";
import { frEn, tr } from "./langue";
import { simplifier } from "./recit";

/* Chercher dans le carnet. Les fiches du Cercle n'y sont pas : elles restent derrière leur verrou. */

export interface Passage {
  theme: string;
  /** La question à laquelle ce texte répond, ou rien pour un récit. */
  question: string;
  texte: string;
}
interface JourLisible {
  jour: string;
  passages: (Passage & { simple: string })[];
}

/** Tout le carnet en texte, du jour le plus récent au plus ancien. */
export function enTexte(j: Journal): JourLisible[] {
  const jours = new Set([j.d, j.told, j.meet].flatMap(parJour => Object.keys(parJour ?? {})));
  return [...jours]
    .sort()
    .reverse()
    .map(jour => {
      const passages: Passage[] = [
        ...(j.told?.[jour] ?? []).map(({ t, x }) => ({ theme: t, question: "", texte: x })),
        // Sans les prénoms : ils ont leur propre ligne, juste après.
        ...resumeDuJour(j, jour, false).flatMap(({ id, lignes }) =>
          lignes.map(([question, texte]) => ({ theme: id, question, texte })),
        ),
        ...Object.entries(j.why?.[jour] ?? {}).flatMap(([theme, pourquoi]) =>
          Object.entries(pourquoi).map(([quoi, texte]) => ({
            theme,
            question: tr(quoi) + frEn(" : pourquoi", ": why"),
            texte,
          })),
        ),
        ...(j.meet?.[jour] ?? []).map(({ name }) => ({ theme: "soc", question: tr("Vu ou contacté"), texte: name })),
      ];
      return {
        jour,
        passages: passages
          .filter(({ theme }) => THEMES.some(({ id }) => id == theme))
          .map(p => ({ ...p, simple: simplifier([tr(themeDe(p.theme).nom), p.question, p.texte].join(" ")) })),
      };
    });
}

/** Autour du premier mot trouvé, dans un texte trop long pour tenir. */
function extraire(texte: string, mots: string[]) {
  const LARGEUR = 140;
  if (texte.length <= LARGEUR) return texte;
  const ou = Math.max(
      0,
      Math.min(...mots.map(m => simplifier(texte).indexOf(m)).filter(i => i >= 0), texte.length) - 50,
    ),
    debut = ou ? texte.indexOf(" ", ou) + 1 : 0;
  return (debut ? "…" : "") + texte.slice(debut, debut + LARGEUR).trim() + (debut + LARGEUR < texte.length ? "…" : "");
}

/** Les jours qui contiennent tous les mots, avec les passages les plus parlants. */
export function chercher(carnet: JourLisible[], voulu: string): { jour: string; passages: Passage[] }[] {
  const mots = simplifier(voulu).trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  return carnet.flatMap(({ jour, passages }) => {
    if (!mots.every(mot => passages.some(p => p.simple.includes(mot)))) return [];
    const compte = (simple: string) => mots.filter(mot => simple.includes(mot)).length;
    return [
      {
        jour,
        passages: passages
          .filter(p => compte(p.simple))
          .sort((a, b) => compte(b.simple) - compte(a.simple))
          .slice(0, 2)
          .map(p => ({ ...p, texte: extraire(p.texte, mots) })),
      },
    ];
  });
}
