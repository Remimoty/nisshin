import { lireCsv } from "./csv";
import { nouvelIdentifiant } from "./planner";
import { chargesDu, operationsDu } from "./budget";
import { moisDe } from "./dates";
import type { Depense, Planner } from "./journal";

/* Le relevé de la banque, en CSV. Chaque banque a sa façon : on devine le séparateur, la ligne des titres et les colonnes.
   Tout se lit sur le téléphone. */

const simple = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Beaucoup de banques écrivent encore à l'ancienne, avec d'autres codes pour les accents. */
export function decoder(octets: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    return new TextDecoder("windows-1252").decode(octets);
  }
}

/** « -1 234,56 € », « 1.234,56 » ou « 12.5 ». */
export function lireMontant(x = "") {
  const propre = x.replace(/[^\d,.\-+−]/g, "").replace("−", "-"),
    // Le dernier signe est la virgule, s'il laisse un ou deux chiffres.
    decimales = /[.,](\d{1,2})$/.exec(propre),
    entier = (decimales ? propre.slice(0, decimales.index) : propre).replace(/[.,]/g, ""),
    n = parseFloat(entier + "." + (decimales?.[1] ?? "0"));
  // « -0,50 » : le signe se perdrait avec un entier nul.
  return Number.isNaN(n) ? null : propre.includes("-") ? -Math.abs(n) : n;
}

/** « 05/01/2027 », « 05/01/27 » ou « 2027-01-05 ». */
function lireDate(x = "") {
  const iso = /(\d{4})-(\d\d)-(\d\d)/.exec(x),
    francaise = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d\d)(?!\d)/.exec(x),
    [a, m, j] = iso
      ? iso.slice(1)
      : francaise
        ? [francaise[3].padStart(4, "20"), francaise[2].padStart(2, "0"), francaise[1].padStart(2, "0")]
        : [];
  return a && +m >= 1 && +m <= 12 && +j >= 1 && +j <= 31 ? `${a}-${m}-${j}` : null;
}

/** Ce qu'on reconnaît d'une enveloppe à son nom, et des dépenses qui lui vont. */
const GENRES: [RegExp, RegExp, string][] = [
  [
    /course|aliment|grocer|food/,
    /carrefour|leclerc|lidl|aldi|auchan|intermarche|super u|hyper u|u express|monoprix|casino|picard|biocoop|marche|boulangerie|franprix|netto|grand frais/,
    "repas",
  ],
  [
    /sortie|resto|loisir|cafe|going|fun/,
    /resto|restaurant|bistro|brasserie|cafe|mcdo|burger|kebab|pizz|sushi|uber ?eats|deliveroo|cinema|pathe|ugc|karting|musee|theatre/,
    "ballon",
  ],
  [
    /voyage|vacances|travel|trip/,
    /sncf|airbnb|booking|ryanair|easyjet|air france|volotea|hotel|flixbus|trainline/,
    "avion",
  ],
  [
    /transport|voiture|essence|car\b/,
    /total|esso|shell|\bbp\b|station|autoroute|vinci|\basf\b|sncf|ratp|tisseo|parking|garage|uber|blablacar/,
    "voiture",
  ],
  [/materiel|video|photo|tech|gear/, /digit|fnac|darty|boulanger|amazon|ldlc|thomann|photo|camera|sony/, "photo"],
  [
    /logement|maison|loyer|home|rent/,
    /loyer|\bedf\b|engie|veolia|ikea|leroy merlin|castorama|orange|free|sfr|bouygues/,
    "maison",
  ],
  [/sante|health/, /pharmacie|docteur|medecin|doctolib|mutuelle|dentiste/, "medicament"],
  [/abonnement|subscription/, /netflix|spotify|disney|prime|google|apple|adobe|canal/, "boucle"],
  [/epargne|saving/, /epargne|livret/, "trefle"],
];

/** Le début d'un intitulé, sans les numéros ni les mots de la banque : de quoi reconnaître le même commerçant. */
const commercant = (x: string) =>
  simple(x)
    .replace(/\b(cb|carte|paiement|achat|prlv|prelevement|sepa|vir|virement|du|le|par|facture)\b|[\d*/.:-]+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(" ");

/** Les charges fixes les plus courantes, à poser d'un toucher : leur dessin, et comment on les reconnaît. */
export const CHARGES: [string, string, RegExp][] = [
  ["Loyer", "maison", /loyer|\brent\b|copropriete|credit immo/],
  ["Électricité", "eclair", /electricite|\bedf\b|engie|\bgaz\b|electric/],
  ["Eau", "eau", /\beau\b|veolia|\bwater\b/],
  ["Internet", "wifi", /internet|\bbox\b|fibre|wifi/],
  ["Téléphone", "telephone", /telephone|mobile|forfait|phone/],
  ["Assurance", "bouclier", /assurance|insurance|\bmaif\b|\bmacif\b|\baxa\b/],
  ["Mutuelle", "medicament", /mutuelle|health cover/],
  ["Parking", "parking", /parking|garage/],
  ["Transports", "voiture", /transport|navigo|\bbus\b|\btrain\b/],
  ["Abonnement", "boucle", /abonnement|netflix|spotify|disney|subscription/],
  ["Musique", "casque", /musique|music|deezer/],
  ["Salle de sport", "muscu", /sport|\bgym\b|fitness/],
  ["Crédit", "argent", /credit|\bpret\b|\bloan\b/],
  ["Impôts", "bilan", /impot|taxe|\btax/],
];
/** Le dessin qui va à une charge fixe, d'après son nom. */
export const pictoDeCharge = (x: string) =>
  (CHARGES.find(([, , motif]) => motif.test(simple(x))) ??
    GENRES.map(([, achats, p]) => ["", p, achats] as const).find(([, , motif]) => motif.test(simple(x))))?.[1] ??
  "boucle";
/** Le dessin qui va à une enveloppe, d'après son nom. */
export const pictoDEnveloppe = ({ nom, ico }: { nom: string; ico?: string }) =>
  ico ?? GENRES.find(([noms]) => noms.test(simple(nom)))?.[2] ?? "argent";

export function devinerLEnveloppe(x: string, { env = [], ops = [] }: Planner) {
  const qui = commercant(x),
    // Déjà rangé une fois : la personne sait mieux que nous.
    connue = ops.findLast(o => o.c && qui && commercant(o.x) == qui && env.some(e => e.nom == o.c));
  if (connue) return connue.c;
  const mots = simple(x);
  return env.find(e => GENRES.some(([nom, achats]) => nom.test(simple(e.nom)) && achats.test(mots)))?.nom ?? "";
}

export interface Releve {
  lignes: Depense[];
  /** Combien étaient déjà notées, donc laissées de côté. */
  deja: number;
}
/** null si ce n'est pas un relevé que l'on sait lire. */
export function lireLeReleve(contenu: string, plan: Planner): Releve | null {
  for (const separateur of [";", ",", "\t"]) {
    const lignes = lireCsv(contenu, separateur),
      // Des lignes de présentation précèdent souvent les titres.
      titres = lignes.findIndex(
        l =>
          l.length > 2 && l.some(c => /^"?date/.test(simple(c))) && l.some(c => /montant|debit|amount/.test(simple(c))),
      );
    if (titres < 0) continue;
    const noms = lignes[titres].map(simple),
      ou = (...essais: RegExp[]) => essais.map(e => noms.findIndex(n => e.test(n))).find(i => i >= 0) ?? -1,
      date = ou(/^date/),
      debit = ou(/debit/),
      credit = ou(/credit/),
      montant = debit >= 0 ? debit : ou(/montant|amount/),
      libelle = ou(/libelle simplifie|^libelle$/, /libelle|label|description|intitule/, /operation|detail|nom|payee/);
    if (libelle < 0) continue;
    const lues = lignes.slice(titres + 1).flatMap((l): Depense[] => {
      const j = lireDate(l[date]),
        n = lireMontant(l[montant]);
      // Une colonne « débit » se remplit avec ou sans le signe ; un montant seul est une dépense s'il est négatif.
      const rentree = debit >= 0 ? !n : n! > 0,
        combien = rentree && debit >= 0 ? lireMontant(l[credit]) : n;
      if (!j || !combien) return [];
      const x = l[libelle].replace(/\s+/g, " ").trim().slice(0, 60);
      return [
        {
          ...{ id: nouvelIdentifiant(), j, x: x || "?", n: Math.abs(combien), r: true },
          ...(rentree ? { c: "", g: true } : { c: devinerLEnveloppe(x, plan) }),
        },
      ];
    });
    // Ce qui revient tous les mois est déjà compté, lui aussi.
    const mois = [...new Set(lues.map(o => moisDe(o.j)))];
    return sansLesDoublons(
      lues,
      mois.flatMap(m => [...operationsDu(plan, m).filter(o => !o.l), ...chargesDu(plan, m)]),
    );
  }
  return null;
}

/** Deux relevés se recouvrent souvent, et une dépense a pu être notée à la main quelques jours plus tôt ou plus tard. */
function sansLesDoublons(lues: Depense[], connues: Depense[]): Releve {
  const restantes = [...connues],
    proche = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) <= 3 * 86_400_000,
    lignes = lues.filter(o => {
      const place = restantes.findIndex(
        c => c.n == o.n && !c.g == !o.g && (c.r ? c.j == o.j && c.x == o.x : proche(c.j, o.j)),
      );
      if (place >= 0) restantes.splice(place, 1);
      return place < 0;
    });
  return { lignes, deja: lues.length - lignes.length };
}
