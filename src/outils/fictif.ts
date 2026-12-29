import { CLES_DE_STYLE, journal, type Journal } from "./journal";
import { oublier, retenir } from "./memoire";

/** Ouvre l'app sur un faux journal d'un an, au style de la personne. Le vrai reste à sa place, sans être lu ni changé. */
export async function essayerLeFictif() {
  const { inventer } = await import("../donnees/fictif"),
    vrai = journal(),
    garde = Object.fromEntries(
      ([...CLES_DE_STYLE, "name", "city", "lang", "hr", "noms", "mus", "air", "clic", "playlist"] as (keyof Journal)[])
        .filter(cle => vrai[cle] != null)
        .map(cle => [cle, vrai[cle]]),
    );
  retenir("journalFictif", JSON.stringify({ ...inventer(), ...garde }));
  retenir("fictif", 1);
  location.reload();
}

export function quitterLeFictif() {
  oublier("fictif");
  oublier("journalFictif");
  location.reload();
}
