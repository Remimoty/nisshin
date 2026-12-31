// Les jours sont écrits « AAAA-MM-JJ », à l'heure du téléphone.

export const enJour = (date: Date) => new Date(+date - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
export const aujourdhui = () => enJour(new Date());

/** Le jour situé n jours plus tard, ou plus tôt si n est négatif. */
export function decaler(jour: string, n: number) {
  const date = new Date(jour + "T12:00");
  date.setDate(date.getDate() + n);
  return enJour(date);
}

export const moisDe = (jour: string) => jour.slice(0, 7);

export function moisPrecedent(jour: string) {
  return moisPlusTot(jour, 1);
}

/** Le mois situé n mois plus tôt, « AAAA-MM ». */
export function moisPlusTot(jour: string, n: number) {
  const date = new Date(moisDe(jour) + "-15T12:00");
  date.setMonth(date.getMonth() - n);
  return moisDe(enJour(date));
}

/** « 28/12 » */
export const jourEtMois = (jour: string) => jour.slice(8) + "/" + jour.slice(5, 7);

/** « Mardi 29 décembre » */
export function jourEcrit(jour: string) {
  const nom = new Date(jour + "T12:00").toLocaleDateString(document.documentElement.lang || "fr", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return nom[0].toUpperCase() + nom.slice(1);
}

/** « 29 décembre 2026 » */
export const dateEntiere = (jour: string) =>
  new Date(jour + "T12:00").toLocaleDateString(document.documentElement.lang || "fr", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

/** « 5 – 13 septembre 2026 » */
export const periode = (du: string, au: string) =>
  new Intl.DateTimeFormat(document.documentElement.lang || "fr", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatRange(new Date(du + "T12:00"), new Date(au + "T12:00"));

/** « Décembre 2026 » */
export function nomDuMois(mois: string, court = false) {
  const nom = new Date(mois + "-15T12:00").toLocaleDateString(document.documentElement.lang || "fr", {
    month: "long",
    ...(!court && { year: "numeric" }),
  });
  return nom[0].toUpperCase() + nom.slice(1);
}

const deuxChiffres = (n: number) => String(n).padStart(2, "0");

/** « 09:05 » */
export function heureEtMinute(instant: number) {
  const date = new Date(instant);
  return deuxChiffres(date.getHours()) + ":" + deuxChiffres(date.getMinutes());
}

/** « 1 h 05 » ou « 45 min » */
export const enDuree = (minutes: number) =>
  minutes >= 60
    ? Math.floor(minutes / 60) + " h " + deuxChiffres(Math.round(minutes % 60))
    : Math.round(minutes) + " min";

export const arrondi = (n: number) => +n.toFixed(1);
