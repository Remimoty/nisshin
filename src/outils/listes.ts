import { lireCsv } from "./csv";
import { aujourdhui, decaler } from "./dates";
import { A_VOIR } from "./journal";
import { simplifier } from "./recit";
import { decoder } from "./releve";
import { lireLesTitres, type TitreConnu } from "./titres";
import { lireLeZip } from "./zip";

/* Lire la liste qu'une plateforme ou une appli sait donner, quelle qu'elle soit : le séparateur, puis la colonne des titres, des dates,
   des notes et des états se trouvent seuls. Rien ne part en ligne. */

export interface Lu {
  titre: string;
  type: string;
  etat: string;
  an?: string;
  /** Sur cinq, seulement si le fichier la donne. */
  note?: number;
  /** La dernière fois, si le fichier le dit. */
  quand?: string;
  /** Combien d'épisodes ont été vus. */
  eps?: number;
  par?: string;
}
export type Rate = "pdf" | "tableur" | "vide";

/** Une ligne telle quelle, avant d'être comprise. */
interface Brut {
  titre: string;
  serie?: boolean;
  type?: string;
  etat?: string;
  an?: string;
  note?: number;
  date?: string;
  par?: string;
}

const COLONNES = {
    titre:
      /^(?:title|titre|name|nom|movie|film|book|livre|serie|series|show|album|game|jeu|titles?|titres?|(?:show|series|movie|book|game|program|content|video|item|album|anime)[ _]?(?:title|name)|titre (?:de la serie|du film|du livre)|series[ _]animedb[ _]title)$/,
    serie: /^(?:show|series|serie|(?:show|series)[ _]?(?:title|name)|titre de la serie)$/,
    an: /^(?:year|annee|release[ _]?year|original publication year|annee de (?:sortie|publication)|release[ _]?date|date de sortie|year published)$/,
    note: /^(?:rating|note|ma note|my[ _]rating|your[ _]rating|score|my[ _]score|etoiles|stars|star rating)$/,
    date: /^(?:date|last[ _]date|(?:last[ _])?(?:watched|read|viewed|played|finished)(?:[ _]?(?:date|at|on))?|date[ _](?:watched|read|finished|viewed|played|vue?|lue?)|start[ _]time|(?:vue?|lue?|fini) le|date de (?:lecture|visionnage|fin)|utc time|timestamp)$/,
    etat: /^(?:status|statut|etat|state|exclusive shelf|read status|etagere|list|liste|shelf|my[ _]status)$/,
    type: /^(?:type|title[ _]type|media[ _]?type|content[ _]type|kind|categorie|category|genre de contenu)$/,
    par: /^(?:author|authors|auteur|auteurs|artist|artiste|album artist|primary author)$/,
    /** Les bandes-annonces de Netflix ont quelque chose ici. */
    extrait: /^supplemental video type$/,
  },
  SAISON =
    /^(.+?)\s*[:–—-]\s*(?:(?:the )?(?:complete )?(?:saison|season|staffel|temporada|partie|part|volume|vol\.?|livre|book|chapitre|chapter|collection|episode|épisode)\s*[\divx]+\b|(?:mini-?s[ée]rie|limited series|s[ée]rie limit[ée]e|s0?\d+e\d+|s0?\d+\b)).*$/i,
  NUMERO = /^(.+?)[\s,._-]+s\d{1,2}\s?e\d{1,3}\b.*$/i;

const net = (x = "") => simplifier(x).trim();
/** « MM/JJ » ou « JJ/MM » : tout le fichier suit la même règle, et un nombre au-dessus de 12 la trahit. */
function lireLesDates(dates: string[]) {
  const morceaux = dates.map(d => /^\s*(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4})/.exec(d)?.slice(1).map(Number)),
    courtes = morceaux.filter(m => m && m[0] < 32) as number[][],
    moisDabord =
      courtes.some(m => m[1] > 12) || (!courtes.some(m => m[0] > 12) && dates.some(d => /\b[AP]M\b/i.test(d))),
    deux = (n: number) => String(n).padStart(2, "0"),
    auPlus = aujourdhui();
  return dates.map((d, i) => {
    const m = morceaux[i];
    let jour: string | undefined;
    if (m) {
      const [a, mois, j] =
        m[0] > 31 ? m : [m[2] < 100 ? 2000 + m[2] : m[2], ...(moisDabord ? [m[0], m[1]] : [m[1], m[0]])];
      if (mois > 0 && mois < 13 && j > 0 && j < 32) jour = `${a}-${deux(mois)}-${deux(j)}`;
    } else if (/\d{4}/.test(d)) {
      // « Jan 3, 2024 », « 2024-01-03T20:11:05Z »
      const lue = new Date(d);
      if (!isNaN(+lue)) jour = `${lue.getFullYear()}-${deux(lue.getMonth() + 1)}-${deux(lue.getDate())}`;
    }
    return jour && jour > "1950" && jour <= auPlus ? jour : undefined;
  });
}
const lireLEtat = (x?: string) => {
  const e = net(x);
  if (!e) return undefined;
  if (
    /to.?(?:read|watch|play)|plan|want|watchlist|wish|backlog|souhait|envie|^a (?:voir|lire|jouer|ecouter)|pile/.test(e)
  )
    return A_VOIR;
  if (/abandon|drop|arret|dnf|gave|stopp|unfinished/.test(e)) return "Arrêté";
  if (/current|reading|watching|playing|en cours|progress|started|hold/.test(e)) return "En cours";
  if (/read|lu|vu|watch|finish|fini|termine|complet|done|played|joue|ecout/.test(e)) return "Terminé";
};
/** false : une ligne à sauter, comme un épisode isolé d'IMDb. */
const lireLeType = (x?: string) => {
  const t = net(x);
  if (/anime/.test(t)) return "Animé";
  if (/episode/.test(t)) return false;
  if (/serie|show|^tv(?! movie)/.test(t)) return "Série";
  if (/movie|film/.test(t)) return "Film";
  if (/book|livre|manga|roman/.test(t)) return "Livre";
  if (/game|jeu/.test(t)) return "Jeu";
  if (/album/.test(t)) return "Album";
};
/** Toutes les notes ramenées sur cinq, à une demie près. maximum : l'échelle, quand on la connaît. */
function surCinq(lignes: Brut[], maximum?: number) {
  const plus = Math.max(0, ...lignes.map(l => l.note ?? 0)),
    sur = maximum ?? [5, 10, 20, 100].find(n => plus <= n) ?? plus;
  for (const l of lignes) l.note = l.note ? Math.max(0.5, Math.round((l.note / sur) * 10) / 2) : undefined;
  return lignes;
}

function lireLeTableau(contenu: string): Brut[] | null {
  const debut = contenu.replace(/^\uFEFF/, "").split(/\r?\n/, 12),
    compter = (s: string) =>
      Math.min(
        ...debut
          .slice(0, -1)
          .filter(l => l.trim())
          .map(l => l.split(s).length - 1),
      ),
    separateur = [",", ";", "\t", "|"].map(s => [compter(s), s] as const).sort((a, b) => b[0] - a[0])[0],
    lignes = lireCsv(contenu, separateur[1]).filter(l => l.some(c => c.trim()));
  // L'en-tête est parfois précédé de quelques lignes de présentation.
  const rang = lignes
      .slice(0, 8)
      .findIndex(l => l.some(c => COLONNES.titre.test(net(c))) && (l.length > 1 || lignes.length > 1)),
    entete = lignes[rang]?.map(net),
    ou = (c: keyof typeof COLONNES) => entete?.findIndex(x => COLONNES[c].test(x)) ?? -1;
  let titre = ou("titre");
  const col = {
    serie: ou("serie"),
    an: ou("an"),
    note: ou("note"),
    date: ou("date"),
    etat: ou("etat"),
    type: ou("type"),
    par: ou("par"),
    extrait: ou("extrait"),
  };
  let corps = lignes.slice(rang + 1);
  if (titre < 0) {
    if (separateur[0] < 1 || lignes.length < 2 || lignes[0].length > 40) return null;
    // Pas d'en-tête : les titres sont la colonne où l'on lit le plus de mots différents.
    corps = lignes;
    const largeur = Math.max(...lignes.slice(0, 50).map(l => l.length)),
      valeur = (c: number) => {
        const cases = corps.map(l => l[c] ?? "").filter(x => /\p{L}{2}/u.test(x) && !/^https?:|@/.test(x));
        return new Set(cases).size + cases.join("").length / 1000;
      };
    titre = Array.from({ length: largeur }, (_, c) => c).sort((a, b) => valeur(b) - valeur(a))[0];
    col.date = Array.from({ length: largeur }, (_, c) => c).findIndex(c =>
      corps.every(l => /^\s*\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4}/.test(l[c] ?? "")),
    );
  } else if (corps.length && corps.every(l => l.length <= 1) && lignes[rang].length > 1) return null;
  // Une série suivie épisode par épisode : son nom est dans une colonne, celui de l'épisode dans une autre.
  const parEpisode =
    col.serie >= 0 &&
    (col.serie != titre || entete!.some(x => /^(?:season|saison|episode)(?: number| title)?$/.test(x)));
  // L'année de l'œuvre, plutôt que celle de l'édition.
  const premiere = entete?.indexOf("original publication year") ?? -1;
  const dates = lireLesDates(corps.map(l => l[col.date] ?? ""));
  return surCinq(
    corps.flatMap((l, i) => {
      const type = lireLeType(l[col.type]),
        nom = (parEpisode && l[col.serie]?.trim()) || l[titre]?.trim();
      if (!nom || type === false || l[col.extrait]?.trim()) return [];
      const an = /\b(1[5-9]|20)\d\d\b/.exec(l[premiere] || l[col.an] || "")?.[0];
      return [
        {
          titre: nom,
          ...{ type, an, date: dates[i], etat: lireLEtat(l[col.etat]), par: l[col.par]?.trim() || undefined },
          note: parseFloat((l[col.note] ?? "").replace(",", ".")) || undefined,
          ...(parEpisode && l[col.serie]?.trim() && { serie: true }),
        },
      ];
    }),
    entete?.includes("const") || entete?.includes("title type") ? 10 : undefined,
  );
}

/** Ce que Trakt et d'autres donnent en JSON : des listes d'objets, parfois rangés dans « movie » ou « show ». */
function lireLeJson(contenu: string): Brut[] | null {
  type Objet = Record<string, unknown>;
  let tout: unknown;
  try {
    tout = JSON.parse(contenu);
  } catch {
    return null;
  }
  const liste = Array.isArray(tout)
    ? tout
    : Object.values((tout ?? {}) as Objet).find((x): x is unknown[] => Array.isArray(x) && !!x.length);
  if (!liste) return null;
  const mot = (o: Objet, noms: RegExp) => {
    const v = Object.entries(o).find(([cle, v]) => noms.test(net(cle)) && ["string", "number"].includes(typeof v))?.[1];
    return v == null ? undefined : String(v);
  };
  const lues = liste.flatMap((x): (Brut & { brute: string })[] => {
    if (typeof x == "string") return [{ titre: x, brute: "" }];
    if (!x || typeof x != "object") return [];
    const o = x as Objet,
      dedans = (["show", "movie", "anime", "book", "album"] as const).find(k => o[k] && typeof o[k] == "object"),
      oeuvre = (dedans ? o[dedans] : o) as Objet,
      titre = mot(oeuvre, COLONNES.titre)?.trim(),
      type = dedans ? lireLeType(dedans) : lireLeType(mot(o, COLONNES.type));
    if (!titre || type === false) return [];
    return [
      {
        ...{ titre, type, serie: dedans == "show", brute: mot(o, COLONNES.date) ?? "" },
        an: /\b(1[5-9]|20)\d\d\b/.exec(mot(oeuvre, COLONNES.an) ?? "")?.[0],
        note: +(mot(o, COLONNES.note) ?? 0) || undefined,
        etat: lireLEtat(mot(o, COLONNES.etat)),
      },
    ];
  });
  const dates = lireLesDates(lues.map(l => l.brute));
  return surCinq(
    lues.map(({ brute: _, ...l }, i) => ({ ...l, date: dates[i] })),
    lues.some(l => l.serie || l.type) ? 10 : undefined,
  );
}

/** Un mois sans y revenir : sans doute finie. */
const RECENT = 30;

/** Réunit les épisodes d'une même série, et range chaque titre dans son rayon. */
function reunir(brutes: Brut[], rayon: string, animes: string[]): Lu[] {
  const ecran = ["Film", "Série", "Animé"].includes(rayon),
    japonais = new Set(animes.map(net)),
    debuts = new Map<string, number>(),
    /** « Dark: Saison 1: Secrets » → « Dark ». */
    decouper = (titre: string): [string, boolean] => {
      const vu = SAISON.exec(titre) ?? NUMERO.exec(titre);
      if (vu) return [vu[1].trim(), true];
      const parts = titre.split(/: /);
      return parts.length > 2 || (parts.length == 2 && debuts.get(parts[0])! > 3) ? [parts[0], true] : [titre, false];
    };
  if (ecran)
    for (const { titre } of brutes) {
      const debut = (SAISON.exec(titre)?.[1] ?? titre.split(/: /)[0]).trim();
      // Une série déjà reconnue : ses épisodes sans numéro de saison la suivent.
      debuts.set(debut, (debuts.get(debut) ?? 0) + (SAISON.test(titre) ? 9 : 1));
    }
  const parTitre = new Map<string, Lu>(),
    hier = decaler(aujourdhui(), -RECENT);
  // Un fichier d'épisodes dit tout de ses séries : ce qui n'en est pas une est un film.
  const melange = ecran && brutes.some(b => !b.type && !b.serie && decouper(b.titre)[1]);
  for (const b of brutes) {
    // Goodreads écrit la collection derrière le titre.
    const brut = b.titre.replace(/\s*\([^()]*#\s?[\d.-]+[^()]*\)$/, ""),
      [titre, serie] = b.serie ? [brut, true] : ecran && b.type != "Film" ? decouper(brut) : [brut, false],
      type =
        ecran && (serie || b.type == "Série")
          ? japonais.has(net(titre))
            ? "Animé"
            : "Série"
          : (b.type ?? (melange ? "Film" : rayon)),
      cle = [type, net(titre), type == "Film" ? (b.an ?? "") : ""].join("|"),
      deja = parTitre.get(cle);
    if (!net(titre)) continue;
    if (deja) {
      if (serie) deja.eps = (deja.eps ?? 1) + 1;
      if (b.date && b.date > (deja.quand ?? "")) deja.quand = b.date;
      deja.note ??= b.note;
      if (deja.etat == A_VOIR && b.etat != A_VOIR) deja.etat = b.etat ?? "Terminé";
      continue;
    }
    parTitre.set(cle, {
      ...{ titre, type, etat: b.etat ?? "" },
      ...(b.an && { an: b.an }),
      ...(b.note && { note: b.note }),
      ...(b.date && { quand: b.date }),
      ...(serie && { eps: 1 }),
      ...(b.par && ["Livre", "Album"].includes(type) && { par: b.par }),
    });
  }
  const uneFois = (type: string) => type == "Film" || type == "Album";
  return [...parTitre.values()].map(l => ({
    ...l,
    etat:
      l.etat == "En cours" && uneFois(l.type)
        ? "Terminé"
        : l.etat || (!uneFois(l.type) && l.eps && l.quand && l.quand > hier ? "En cours" : "Terminé"),
  }));
}

/** Parmi les documents d'un ZIP, ceux qui parlent de ce qu'on a vu ou lu. */
const UTILES = /watch|view|history|rating|librar|book|movie|film|show|serie|album|game|biblioth|read/i,
  INUTILES = /search|device|profile|billing|comment|review|message|like|follow|collection|deleted|orphaned|__macosx/i,
  ENVIES = /watchlist|wishlist|to-?read|a-?voir/i;

function lireUnTexte(texte: string, connus: TitreConnu[]): Brut[] {
  if (/^\s*[[{]/.test(texte)) {
    const json = lireLeJson(texte);
    if (json?.length) return json;
  }
  return (
    lireLeTableau(texte) ??
    lireLesTitres(texte, connus).map(c => ({
      titre: c.connu ?? c.dit,
      type: c.type,
      an: c.an,
      ...(c.etat != "Terminé" && { etat: c.etat }),
    }))
  );
}

/** Tout ce qu'un fichier contient de titres. rayon : celui d'où l'on vient, quand le fichier ne dit pas ce que c'est. */
export async function lireUneListe(
  fichier: File,
  rayon: string,
  connus: TitreConnu[],
  animes: string[],
): Promise<Lu[] | Rate> {
  const debut = await fichier.slice(0, 5).text();
  if (debut.startsWith("%PDF")) return "pdf";
  let brutes: Brut[] = [];
  if (debut.startsWith("PK")) {
    const noms: string[] = [],
      documents = await lireLeZip(fichier, nom => {
        noms.push(nom);
        const court = nom.split("/").at(-1)!;
        return /\.(?:csv|json|txt|tsv)$/i.test(court) && UTILES.test(court) && !INUTILES.test(nom);
      });
    if (noms.some(n => n.startsWith("xl/") || n == "content.xml")) return "tableur";
    const un = (nom: string) => documents.find(d => d.nom.split("/").at(-1) == nom)?.texte;
    if (un("watched.csv")) {
      // Letterboxd : les notes et les dates sont à part.
      const lire = (nom: string) => lireLeTableau(un(nom) ?? "Name") ?? [],
        cle = (b: Brut) => b.titre + "|" + b.an,
        // La date de watched.csv est celle où le film a été coché, pas celle où il a été vu.
        journal = lireCsv(un("diary.csv") ?? ""),
        [nom, an, vu] = ["Name", "Year", "Watched Date"].map(c => journal[0].indexOf(c)),
        vus = new Map(journal.slice(1).map(l => [l[nom] + "|" + l[an], l[vu]])),
        notes = new Map(lire("ratings.csv").map(b => [cle(b), b.note]));
      brutes = [
        ...lire("watched.csv").map(b => ({
          ...b,
          type: "Film",
          note: notes.get(cle(b)),
          date: vus.get(cle(b)) || undefined,
        })),
        ...lire("watchlist.csv").map(b => ({ ...b, type: "Film", date: undefined, etat: A_VOIR })),
      ];
    } else
      for (const { nom, texte } of documents) {
        const lues = lireUnTexte(texte, connus);
        brutes.push(...(ENVIES.test(nom) ? lues.map(l => ({ ...l, date: undefined, etat: A_VOIR })) : lues));
      }
  } else {
    brutes = lireUnTexte(decoder(await fichier.arrayBuffer()), connus);
    if (ENVIES.test(fichier.name)) for (const b of brutes) b.etat ??= A_VOIR;
  }
  const lues = reunir(brutes, rayon, animes);
  return lues.length ? lues : "vide";
}
