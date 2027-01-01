import type { Age } from "../donnees/fictif";
import { CLES_DE_STYLE, journal, type Journal } from "./journal";
import { oublier, retenir } from "./memoire";

/** Ouvre l'app sur un faux journal d'un an, au style de la personne. Le vrai reste à sa place, sans être lu ni changé. */
/** Vrai sur l'adresse d'aperçu : la page d'un changement en cours, à regarder avant de fabriquer l'app. */
export const APERCU = !!import.meta.env.VITE_APERCU;

export async function essayerLeFictif(age: Age = "unAn") {
  const { inventer } = await import("../donnees/fictif"),
    vrai = journal(),
    garde = Object.fromEntries(
      (
        [
          ...CLES_DE_STYLE,
          "name",
          "city",
          "lang",
          "hr",
          "noms",
          "mus",
          "air",
          "clic",
          "intro",
          "playlist",
        ] as (keyof Journal)[]
      )
        .filter(cle => vrai[cle] != null)
        .map(cle => [cle, vrai[cle]]),
    );
  retenir("journalFictif", JSON.stringify({ ...inventer(age), ...garde }));
  retenir("fictif", 1);
  location.reload();
}

export function quitterLeFictif() {
  oublier("fictif");
  oublier("journalFictif");
  location.reload();
}
