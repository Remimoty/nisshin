import { lireCsv } from "./csv";
import { CATEGORIES, NEUTRE } from "../donnees/categories";
import { nouvelIdentifiant } from "./planner";
import { chargesDu, operationsDu } from "./budget";
import { moisDe } from "./dates";
import { tr } from "./langue";
import type { Depense, Enveloppe, Planner } from "./journal";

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

/** Ce que la banque ajoute autour du nom, et la forme d'une société. */
const BRUIT =
    /^(cb|carte|paiement|paiements|achat|achats|prlv|prelevement|prelevements|sepa|vir|virement|virt|inst|instantane|recu|emis|du|le|par|vers|pour|de|des|facture|fact|ref|europeen|recurrent|permanent|sas|sarl|sasu|eurl|sa|paypal|sumup|sum|up|zettle|stripe|google pay|fr|eu|france|www|com|internet|sans|contact|en|a|au|date|no|num|clt|client|votre|faveur|benefice|web|mobile|distributeur)$/,
  /** Trop courant pour désigner quelqu'un à lui seul : on garde aussi le mot qui suit. */
  VAGUE =
    /^(la|les|l|chez|aux|grand|grande|petit|petite|saint|st|ste|super|hyper|bon|bonne|mr|mme|m|the|au|aux|city|my|mon|ma|big|new|uber|air|feu|just|too|leroy)$/;

/** Les mots qui nomment un commerçant dans un intitulé de banque, sans les dates, les numéros ni les formules. */
function motsUtiles(x: string) {
  const mots = x
      .replace(/[*/_,;:.()|-]+/g, " ")
      .split(/\s+/)
      .filter(m => m && !/\d/.test(m) && !/^[xX]+$/.test(m)),
    bons = mots.filter(m => !BRUIT.test(simple(m)));
  return bons.length ? bons : mots;
}
/** Le même pour toutes les opérations d'un commerçant, quels que soient la date et le numéro qui l'entourent. */
export function commercant(x: string) {
  const mots = motsUtiles(x).map(m => simple(m).replace(/[^a-z&]/g, "")),
    combien = mots.findIndex(m => !VAGUE.test(m) && m.length > 2) + 1;
  return mots.slice(0, Math.min(3, combien || 2)).join(" ");
}
/** Son nom tel qu'on le montre : « Vinci Autoroutes » pour « CB VINCI AUTOROUTES 0412 ». */
export function nomDuCommercant(intitules: string[]) {
  const tous = intitules.map(motsUtiles),
    // Les premiers mots communs à toutes ses opérations.
    communs = tous[0].filter((m, i) => i < 3 && tous.every(t => simple(t[i] ?? "") == simple(m))),
    nom = (communs.length ? communs : tous[0].slice(0, 2)).join(" ");
  return nom ? nom.toLowerCase().replace(/(?<![\p{L}'])\p{L}/gu, l => l.toUpperCase()) : intitules[0];
}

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
  ico ??
  CATEGORIES.find(([c]) => simple(c) == simple(nom) || simple(tr(c)) == simple(nom))?.[1] ??
  GENRES.find(([noms]) => noms.test(simple(nom)))?.[2] ??
  "argent";

const racine = (x: string) => simple(x).replace(/s$/, "");
/** La catégorie d'un intitulé : ce que la personne a déjà décidé, puis ses propres catégories, puis celles de l'app. */
export function devinerLEnveloppe(x: string, { env = [], ops = [], regles = {} }: Planner, rentree = false) {
  const qui = commercant(x),
    regle = Object.hasOwn(regles, qui) ? regles[qui] : undefined;
  if (rentree) return regle == NEUTRE ? NEUTRE : "";
  if (regle) return regle;
  const connue = ops.findLast(o => o.c && qui && commercant(o.x) == qui && env.some(e => e.nom == o.c));
  if (connue) return connue.c;
  const mots = simple(x),
    sienne = env.find(e => GENRES.some(([nom, achats]) => nom.test(simple(e.nom)) && achats.test(mots))),
    connu = CATEGORIES.find(([, , motif]) => motif.test(mots))?.[0],
    // Sous le nom qu'elle lui donne : « Transport » vaut « Transports ».
    trouvee = connu && (env.find(e => racine(e.nom) == racine(tr(connu)))?.nom ?? tr(connu));
  // Une catégorie large à qui elle a fixé un montant garde ce qui lui va ; sinon, la plus précise.
  return (sienne?.max ? sienne.nom : trouvee) || sienne?.nom || "";
}

/** Les catégories à proposer : les siennes, puis celles de l'app qu'elle n'a pas encore, et leur dessin. */
export function categoriesDe(env: Enveloppe[] = []): { nom: string; ico: string }[] {
  return [
    ...env.map(e => ({ nom: e.nom, ico: pictoDEnveloppe(e) })),
    ...CATEGORIES.map(([c, ico]) => ({ nom: tr(c), ico })).filter(c => !env.some(e => racine(e.nom) == racine(c.nom))),
  ];
}

export interface Releve {
  /** Les neuves ; « c » porte la catégorie devinée. */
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
          l.length > 2 &&
          l.some(c => /^"?date|date$/.test(simple(c))) &&
          l.some(c => /montant|debit|amount/.test(simple(c))),
      );
    if (titres < 0) continue;
    const noms = lignes[titres].map(simple),
      ou = (...essais: RegExp[]) => essais.map(e => noms.findIndex(n => e.test(n))).find(i => i >= 0) ?? -1,
      // Revolut en anglais dit « Started Date ».
      date = ou(/^date/, /date$/),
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
          ...{ c: devinerLEnveloppe(x, plan, rentree) },
          ...(rentree && { g: true }),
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
