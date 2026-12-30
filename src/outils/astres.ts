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

/* Les planètes, d'après les éléments d'orbite publiés par Paul Schlyter : nœud, inclinaison, périhélie, demi-grand axe,
   excentricité, anomalie moyenne. Les couples sont [valeur, dérive par jour]. */
type Orbite = [[number, number], number, [number, number], number, number, [number, number]];
const ORBITES: Record<string, Orbite> = {
  Mercure: [[48.3313, 3.24587e-5], 7.0047, [29.1241, 1.01444e-5], 0.387098, 0.205635, [168.6562, 4.0923344368]],
  Vénus: [[76.6799, 2.4659e-5], 3.3946, [54.891, 1.38374e-5], 0.72333, 0.006773, [48.0052, 1.6021302244]],
  Mars: [[49.5574, 2.11081e-5], 1.8497, [286.5016, 2.92961e-5], 1.523688, 0.093405, [18.6021, 0.5240207766]],
  Jupiter: [[100.4542, 2.76854e-5], 1.303, [273.8777, 1.64505e-5], 5.20256, 0.048498, [19.895, 0.0830853001]],
  Saturne: [[113.6634, 2.3898e-5], 2.4886, [339.3939, 2.97661e-5], 9.55475, 0.055546, [316.967, 0.0334442282]],
};
const sin = (degres: number) => Math.sin(degres * RADIAN),
  cos = (degres: number) => Math.cos(degres * RADIAN),
  angle = (y: number, x: number) => Math.atan2(y, x) / RADIAN;

/** Distance au centre, et angle depuis le périhélie. */
function surSonOrbite(anomalie: number, axe: number, excentricite: number): [number, number] {
  let e = anomalie + (excentricite / RADIAN) * sin(anomalie) * (1 + excentricite * cos(anomalie));
  for (let i = 0; i < 6; i++) e -= (e - (excentricite / RADIAN) * sin(e) - anomalie) / (1 - excentricite * cos(e));
  const x = axe * (cos(e) - excentricite),
    y = axe * Math.sqrt(1 - excentricite ** 2) * sin(e);
  return [Math.hypot(x, y), angle(y, x)];
}

/** Longitude d'une planète vue de la Terre. */
export function planete(nom: string, instant: number) {
  const d = depuis2000(instant) + 1.5,
    [noeud, incline, perihelie, axe, excentricite, anomalie] = ORBITES[nom],
    n = noeud[0] + noeud[1] * d,
    mj = 19.895 + 0.0830853001 * d,
    ms = 316.967 + 0.0334442282 * d,
    [r, v] = surSonOrbite(tour(anomalie[0] + anomalie[1] * d), axe, excentricite),
    u = v + perihelie[0] + perihelie[1] * d,
    latitude = Math.asin(sin(u) * sin(incline)) / RADIAN,
    // Jupiter et Saturne se tirent l'une l'autre.
    tiree =
      nom == "Jupiter"
        ? -0.332 * sin(2 * mj - 5 * ms - 67.6) -
          0.056 * sin(2 * mj - 2 * ms + 21) +
          0.042 * sin(3 * mj - 5 * ms + 21) -
          0.036 * sin(mj - 2 * ms) +
          0.022 * cos(mj - ms) +
          0.023 * sin(2 * mj - 3 * ms + 52)
        : nom == "Saturne"
          ? 0.812 * sin(2 * mj - 5 * ms - 67.6) -
            0.229 * cos(2 * mj - 4 * ms - 2) +
            0.119 * sin(mj - 2 * ms - 3) +
            0.046 * sin(2 * mj - 6 * ms - 69) +
            0.014 * sin(mj - 3 * ms + 32)
          : 0,
    longitude =
      angle(sin(n) * cos(u) + cos(n) * sin(u) * cos(incline), cos(n) * cos(u) - sin(n) * sin(u) * cos(incline)) + tiree,
    [rs] = surSonOrbite(tour(356.047 + 0.9856002585 * d), 1, 0.016709),
    s = soleil(instant);
  return tour(
    angle(r * cos(latitude) * sin(longitude) + rs * sin(s), r * cos(latitude) * cos(longitude) + rs * cos(s)),
  );
}

/** La carte du ciel à cet instant : la longitude de chaque astre. */
export const carteDuCiel = (instant: number): Record<string, number> => ({
  Soleil: soleil(instant),
  Lune: lune(instant),
  ...Object.fromEntries(Object.keys(ORBITES).map(nom => [nom, planete(nom, instant)])),
});

/** L'angle entre la lune et le soleil : 0 nouvelle lune, 180 pleine lune. */
export const age = (instant: number) => tour(lune(instant) - soleil(instant));
/** Dans combien de jours la lune sera pleine. */
export function avantLaPleineLune(instant: number) {
  const HEURE = 3_600_000;
  let t = instant;
  // On avance d'heure en heure jusqu'à dépasser 180 degrés.
  while (age(t) >= 180) t += HEURE;
  while (age(t) < 180) t += HEURE;
  return (t - instant) / (24 * HEURE);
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
/** Comment un astre s'exprime dans chaque signe ; se lit après « Ta façon de penser : ». */
export const MANIERES = [
  "en fonçant, sans attendre qu'on te le demande.",
  "lentement, sûrement, avec tes mains.",
  "en parlant, en testant, en changeant d'idée.",
  "en protégeant ce qui compte.",
  "au grand jour, avec chaleur.",
  "dans le détail, jusqu'à ce que ce soit juste.",
  "en cherchant l'équilibre, et la beauté.",
  "à fond, ou pas du tout.",
  "en partant loin, pour voir.",
  "avec patience, et un plan.",
  "à ta manière, pas comme les autres.",
  "au feeling, les yeux à moitié dans un rêve.",
];
/** Selon l'élément le plus présent : feu, terre, air, eau. */
export const TEMPERAMENTS = [
  "Le feu domine : tu avances à l'élan. Pense à garder des braises pour demain.",
  "La terre domine : tu avances pas à pas, et ce que tu bâtis tient.",
  "L'air domine : tu avances par les idées et les rencontres. Choisis-en une, et pose-la.",
  "L'eau domine : tu avances au ressenti. Ce que tu devines est souvent juste.",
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
export const phase = (instant: number) => PHASES[Math.round(age(instant) / 45) % 8];

/** L'élément d'une année japonaise : chacun dure deux ans. */
export const elementDeLAnnee = (annee: number) =>
  ["métal", "eau", "bois", "feu", "terre"][Math.floor((annee % 10) / 2)];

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
export const EQUILIBRE = "Aucun ne domine : tu changes de façon de faire selon le moment.";
/** Ce que l'on prête à chacun, au Japon. */
export const CARACTERES: Record<string, string> = {
  子: "Malin et prévoyant, il trouve toujours un passage.",
  丑: "Lent et solide, il arrive où il voulait aller.",
  寅: "Courageux, il préfère le risque à l'ennui.",
  卯: "Doux et attentif, il évite les disputes inutiles.",
  辰: "Ambitieux et généreux, il voit grand.",
  巳: "Calme et profond, il observe avant de parler.",
  午: "Libre et vif, il a besoin d'espace.",
  未: "Paisible et créatif, il aime la beauté et les siens.",
  申: "Curieux et habile, il apprend en s'amusant.",
  酉: "Précis et franc, il ne laisse rien au hasard.",
  戌: "Fidèle et juste, il ne supporte pas la triche.",
  亥: "Sincère et entier, il va droit au but.",
};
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

export const jourPersonnel = (naissance: string, jour: string) =>
  reduire(moisPersonnel(naissance, jour.slice(0, 7)) + +jour.slice(8));
export const jourDeNaissance = (naissance: string) => reduire(+naissance.slice(8));
/** Le nombre d'un prénom : A vaut 1, B vaut 2… I vaut 9, puis on recommence. Rien si aucune lettre ne se compte. */
export function nombreDuPrenom(nom: string) {
  const lettres = nom
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  return lettres ? reduire([...lettres].reduce((s, l) => s + ((l.charCodeAt(0) - 65) % 9) + 1, 0)) : null;
}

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
/** Ce que chacun veut dire quand il ne change pas. */
export const VOIES = [
  "",
  "Tu commences sans attendre l'accord des autres.",
  "Tu écoutes, et tu fais tenir les gens ensemble.",
  "Tu t'exprimes, et tu montres ce que tu fais.",
  "Tu poses les bases, avec patience.",
  "Tu as besoin de mouvement et d'imprévu.",
  "Tu t'occupes des tiens avant toi.",
  "Tu vas au fond des choses, souvent en solitaire.",
  "Tu vises haut, et tu sais finir.",
  "Tu donnes ce que tu as appris.",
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
