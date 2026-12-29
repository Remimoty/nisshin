import { heureEtMinute } from "./dates";
import { journal, type Journal } from "./journal";

/** 24 h, ou matin et soir (AM et PM). Sans choix, selon la langue. */
export const surDouze = ({ hr, lang }: Journal) => (hr ? hr == "12" : lang == "en");

/** Une heure gardée « 21:05 », écrite comme la personne le préfère. */
export function direHeure(heure: string) {
  if (!surDouze(journal()) || !/^\d\d:\d\d$/.test(heure)) return heure;
  const h = +heure.slice(0, 2);
  return `${h % 12 || 12}${heure.slice(2)} ${h < 12 ? "AM" : "PM"}`;
}
export const heureDite = (instant: number) => direHeure(heureEtMinute(instant));
