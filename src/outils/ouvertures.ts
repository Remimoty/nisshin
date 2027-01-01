import { aujourdhui, decaler } from "./dates";
import { FICTIF } from "./journal";
import { retenir, seRappeler } from "./memoire";

/* Les jours où l'app a été ouverte, sur ce téléphone. C'est à eux qu'on compte ce qui ne sert plus : deux semaines de vacances ne veulent
   pas dire qu'on n'aime plus rien. */

const GARDES = 120;
let jours: string[] | undefined;
function lire(): string[] {
  if (jours) return jours;
  // Un faux journal n'a pas de vraies ouvertures : il fait comme si l'on était venu chaque jour.
  if (FICTIF) return (jours = Array.from({ length: GARDES }, (_, i) => decaler(aujourdhui(), i - GARDES + 1)));
  try {
    const lus = JSON.parse(seRappeler("joursOuverts") ?? "[]");
    jours = Array.isArray(lus) ? lus.filter(d => typeof d == "string") : [];
  } catch {
    jours = [];
  }
  return jours;
}
/** À chaque ouverture, et au retour dans l'app. */
export function noterLOuverture() {
  const jour = aujourdhui();
  if (FICTIF || lire().includes(jour)) return;
  jours = [...lire(), jour].sort().slice(-GARDES);
  retenir("joursOuverts", JSON.stringify(jours));
}
/** Combien de jours on est venu depuis celui-là, sans compter aujourd'hui, qui n'est pas fini. */
export const ouverturesDepuis = (jour: string) => lire().filter(d => d > jour && d < aujourdhui()).length;
/** Le premier jour connu. */
export const premiereOuverture = () => lire()[0] ?? aujourdhui();
