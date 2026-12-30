/* Le ciel et les nombres : des calculs, jamais une prédiction. Les formules du soleil et de la lune sont abrégées ; elles
   tombent juste à une fraction de degré près, ce qui suffit pour un signe, sauf à quelques minutes d'un changement. */

const RADIAN = Math.PI / 180,
  tour = (x: number) => ((x % 360) + 360) % 360,
  /** Jours écoulés depuis le 1er janvier 2000 à midi. */
  depuis2000 = (instant: number) => instant / 86_400_000 - 10_957.5;

/** Longitude du soleil, de 0 à 360. */
export function soleil(instant: number) {
  const d = depuis2000(instant),
    g = tour(357.529 + 0.98560028 * d) * RADIAN;
  return tour(280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
}
export function lune(instant: number) {
  const d = depuis2000(instant),
    m = (134.963 + 13.064993 * d) * RADIAN,
    e = (297.85 + 12.190749 * d) * RADIAN,
    s = (357.529 + 0.98560028 * d) * RADIAN,
    f = (93.272 + 13.22935 * d) * RADIAN;
  return tour(
    218.316 +
      13.176396 * d +
      6.289 * Math.sin(m) +
      1.274 * Math.sin(2 * e - m) +
      0.658 * Math.sin(2 * e) +
      0.214 * Math.sin(2 * m) -
      0.186 * Math.sin(s) -
      0.114 * Math.sin(2 * f),
  );
}
/** Le point du ciel qui se levait à l'est, à cet endroit. */
export function ascendant(instant: number, latitude: number, longitude: number) {
  const heure = tour(280.46061837 + 360.98564736629 * depuis2000(instant) + longitude) * RADIAN,
    penche = 23.4367 * RADIAN;
  return tour(
    Math.atan2(
      Math.cos(heure),
      -(Math.sin(heure) * Math.cos(penche) + Math.tan(latitude * RADIAN) * Math.sin(penche)),
    ) / RADIAN,
  );
}

export const SIGNES: [string, string][] = [
  ["Bélier", "direct, premier"],
  ["Taureau", "calme, solide"],
  ["Gémeaux", "curieux, vif"],
  ["Cancer", "fidèle, protecteur"],
  ["Lion", "généreux, visible"],
  ["Vierge", "précis, exigeant"],
  ["Balance", "juste, diplomate"],
  ["Scorpion", "intense, entier"],
  ["Sagittaire", "voyageur, franc"],
  ["Capricorne", "patient, tenace"],
  ["Verseau", "libre, à part"],
  ["Poissons", "rêveur, sensible"],
];
export const signe = (longitude: number) => Math.floor(longitude / 30);

const PHASES = [
  "Nouvelle lune",
  "Premier croissant",
  "Premier quartier",
  "Lune gibbeuse croissante",
  "Pleine lune",
  "Lune gibbeuse décroissante",
  "Dernier quartier",
  "Dernier croissant",
];
export const phase = (instant: number) => PHASES[Math.round(tour(lune(instant) - soleil(instant)) / 45) % 8];

/** Les animaux japonais. Au Japon, l'année commence le 1er janvier. */
const ANIMAUX: [string, string][] = [
  ["Rat", "子"],
  ["Bœuf", "丑"],
  ["Tigre", "寅"],
  ["Lapin", "卯"],
  ["Dragon", "辰"],
  ["Serpent", "巳"],
  ["Cheval", "午"],
  ["Chèvre", "未"],
  ["Singe", "申"],
  ["Coq", "酉"],
  ["Chien", "戌"],
  ["Sanglier", "亥"],
];
export const animal = (annee: number) => ANIMAUX[(((annee - 4) % 12) + 12) % 12];

/** L'instant d'une date et d'une heure lues sur l'horloge de ce fuseau, heure d'été de l'époque comprise. */
export function instantDe(jour: string, heure: string, fuseau?: string) {
  const voulu = Date.parse(`${jour}T${heure}Z`);
  if (!fuseau) return +new Date(`${jour}T${heure}`);
  try {
    const horloge = new Intl.DateTimeFormat("en-GB", {
        ...{ timeZone: fuseau, hourCycle: "h23", hour: "numeric", minute: "numeric" },
        ...{ year: "numeric", month: "numeric", day: "numeric" },
      }),
      lue = (instant: number) => {
        const p = Object.fromEntries(horloge.formatToParts(instant).map(x => [x.type, +x.value]));
        return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
      };
    const premier = voulu - (lue(voulu) - voulu);
    return premier - (lue(premier) - voulu);
  } catch {
    // Fuseau inconnu de ce téléphone.
    return +new Date(`${jour}T${heure}`);
  }
}

/* Les nombres : on additionne les chiffres jusqu'à n'en garder qu'un. */
const reduire = (n: number): number => (n > 9 ? reduire([...String(n)].reduce((s, c) => s + +c, 0)) : n),
  morceaux = (jour: string) => jour.split("-").map(Number);
export function cheminDeVie(naissance: string) {
  const [a, m, j] = morceaux(naissance);
  return reduire(reduire(a) + reduire(m) + reduire(j));
}
export function anneePersonnelle(naissance: string, annee: number) {
  const [, m, j] = morceaux(naissance);
  return reduire(reduire(m) + reduire(j) + reduire(annee));
}
export const moisPersonnel = (naissance: string, mois: string) => {
  const [a, m] = morceaux(mois);
  return reduire(anneePersonnelle(naissance, a) + m);
};

/** Un mot par nombre, de 1 à 9 : pour le chemin de vie, puis pour une année ou un mois, avec un conseil. */
export const CHEMINS = [
  "",
  "Ouvrir la voie",
  "Relier",
  "Créer",
  "Construire",
  "Bouger",
  "Prendre soin",
  "Chercher",
  "Réussir",
  "Transmettre",
];
export const PERIODES: [string, string][] = [
  ["", ""],
  ["Commencer", "Lance ce que tu repousses. Même mal, même petit."],
  ["Laisser venir", "Écoute, attends, réponds plus tard."],
  ["S'exprimer", "Montre ce que tu fais, avant de le trouver prêt."],
  ["Poser les bases", "Un travail discret, qui servira longtemps."],
  ["Changer d'air", "Dis oui à ce qui n'était pas prévu."],
  ["S'occuper des siens", "Appelle quelqu'un qui te manque."],
  ["Ralentir", "Lis, marche, cherche. Rien ne presse."],
  ["Récolter", "Finis, et demande ce qui t'est dû."],
  ["Faire le tri", "Laisse partir ce qui est terminé."],
];
