import { journal, remplacer } from "./journal";
import { retenir } from "./memoire";
import { lireSauvegarde } from "./nettoyage";

/** Le même texte pour le même contenu, dans quelque ordre qu'il soit rangé. */
const empreinte = (x: unknown): string =>
  JSON.stringify(x, (_, v) =>
    v && typeof v == "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

let essaye = false;
/** Une page vient de planter. Si le journal contient quelque chose que l'app ne sait pas lire, on l'écarte comme dans une sauvegarde, et
 *  l'original est gardé à part. Une seule fois : vrai si quelque chose a été réparé, faux si le journal n'y est pour rien. */
export function reparer() {
  if (essaye) return false;
  essaye = true;
  const avant = JSON.stringify(journal()),
    propre = lireSauvegarde(avant);
  if (!propre || empreinte(propre) == empreinte(JSON.parse(avant))) return false;
  try {
    retenir("journalAbime", avant);
  } catch {
    // Plus de place pour l'original : mieux vaut laisser le journal tel quel que d'en perdre un morceau.
    return false;
  }
  remplacer(propre);
  return true;
}
