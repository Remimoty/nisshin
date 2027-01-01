import { autresDe, contenu, type Membre } from "./ensembles";
import { journal } from "./journal";
import { frEn } from "./langue";
import { proposer, type Proposition } from "./propositions";
import { simplifier } from "./recit";
import { ressemblance } from "./titres";

/* « Il faut que j'écoute l'album d'Alter Bridge », « je veux voir le film Dune 3 » : dans un récit, ce que j'ai envie de voir, de lire ou
   d'écouter. Il faut une envie ET une œuvre : « je veux voir ma sœur » n'en est pas une. Dans le doute, rien n'est proposé. */

export interface Envie {
  /** Tel que dit : un titre, ou un nom (« Alter Bridge »). */
  dit: string;
  type: string;
  /** « L'album d'Alter Bridge », « un film de Nolan » : reste à choisir lequel. */
  de?: boolean;
  /** Qui l'a fait, quand c'est dit avec le titre. */
  par?: string;
  /** La phrase ne dit rien d'autre : elle n'a pas besoin d'être aussi un souvenir. */
  entiere: boolean;
  /** La phrase d'où elle vient. */
  phrase: number;
  garde: boolean;
  /** brut : pas encore cherchée. sur : trouvée. doute : pas certain que ce soit elle. rien : introuvable. */
  etat: "brut" | "sur" | "doute" | "rien";
  /** Ce qu'on en a trouvé, ou ce qu'on a choisi ; plusieurs albums parfois. */
  choix: Proposition[];
}

/** Même longueur que le texte : une place trouvée ici vaut dans l'original. */
const plat = (t: string) =>
  [...t]
    .map(
      c =>
        c
          .toLowerCase()
          .replace("œ", "o")
          .replace("’", "'")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")[0] ?? " ",
    )
    .join("");

const SORTES: [RegExp, string][] = [
    [/^(?:serie|show)/, "Série"],
    [/^(?:film|movie)/, "Film"],
    [/^(?:livre|roman|bouquin|bd|manga|book|novel)/, "Livre"],
    [/^(?:album|disque|record)/, "Album"],
    [/^anime/, "Animé"],
    [/^(?:jeu|game)/, "Jeu"],
  ],
  /** Le rayon que dit le verbe ; « voir » en a plusieurs. */
  VERBES: [RegExp, string][] = [
    [/^(?:re)?(?:eco|listen)/, "Album"],
    [/^(?:re)?(?:li|read)/, "Livre"],
    [/^(?:re)?(?:jou|play)/, "Jeu"],
  ],
  VERBE =
    "(?:re)?(?:voir|voie|regarder?|regarde|lire|lise|ecouter?|joue(?:r)?(?: aux?| a)?|decouvrir|decouvre|watch|see|read|listen to|play)",
  ENVIE = [
    `il (?:me )?(?:faut|faudrait|faudra)(?: absolument| vraiment| bien| aussi)*(?: que (?:je |j'))?(?:me )?`,
    `(?:je |j')(?:veux|voudrais|aimerais|dois|devrais|vais|compte|pense|prevois de|ai envie de |ai hate de |ai prevu de |ai tres envie de |ai trop envie de |ai trop hate de |ai vraiment envie de |ai vraiment hate de )(?: ?(?:bien|vraiment|aussi|trop|absolument|enfin|me))*`,
    `(?:i want to|i'd like to|i would like to|i need to|i have to|i can't wait to|i must)`,
  ].join("|"),
  /** « Théo m'a conseillé le film Dune » : là, la sorte d'œuvre est obligatoire. */
  CONSEIL = "(?:m'a|m'ont|nous a) (?:conseille|recommande|parle)(?: du| de)?|recommended(?: me)?|told me about",
  SORTE =
    "(?:(?:le|la|l'|un|une|les|des|du|ce|cet|cette|the|an?|that) ?)?(?:(?:tout )?(?:dernier|derniere|nouvel|nouveau|nouvelle|premier|premiere|prochain|prochaine|latest|new|last|first) )?(?<sorte>films?|series?|romans?|livres?|bouquins?|bd|mangas?|albums?|disques?|animes?|jeux?(?: video)?|movies?|shows?|books?|novels?|games?|records?)(?= |$)",
  MOTIF = RegExp(`(?:(?<envie>${ENVIE}) ?(?<verbe>${VERBE})|(?<conseil>${CONSEIL})) (?:${SORTE} ?)?(?<reste>.*)$`),
  /** Après le titre : quand, avec qui, pourquoi. */
  SUITE =
    /(?:\s+(?:ce soir|cette semaine|ce week-?end|demain|bientot|un jour|un de ces|le plus vite|des que|quand|avant|apres|depuis|parce|car|mais|qui (?:est|vient|sort|a|m)|que (?:j|m|tu|on|il|elle)|au cine|au cinema|sur (?:netflix|disney|prime|canal|arte|spotify|deezer)|avec (?:ma|mon|mes|toi|lui|elle)|il parait|ca a l'air|c'est|on m'a|this |tonight|tomorrow|soon|because|with my|when )|\s*[,;:(]|\s*[.!?…]+\s*$).*$/,
  /** Pas une œuvre. « Mon corps », « plus de musique », « un peu », « ça ». */
  PAS_UNE_OEUVRE =
    /^(?:qu|qui|que|moment|soir|jour|week|mois|siecle|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|leur|leurs|ca|cela|plus|moins|un peu|beaucoup|davantage|tous?|toutes?|quelque|quelqu|autre|si|ce que|comment|pourquoi|des|du|de la|avec|pour|et|ou|en|un|une|dans|my|more|less|some|how|what|if|it|them|him|her)\b/,
  PETITS = /^(?:de|du|des|la|le|les|l'|d'|et|au|aux|the|of|a|an|and|in|to)$/;

/** Assez de majuscules pour un nom : « Alter Bridge », « Le Comte de Monte-Cristo ». */
const estNomme = (t: string) => /^(?:[lL]['’]|[dD]['’])?\p{Lu}|^\d/u.test(t) || /\s\p{Lu}/u.test(t);

/** connu : ce titre est-il dans les listes de l'app ? Il se reconnaît alors même dicté sans majuscule. */
export function lireLesEnvies(
  phrases: string[],
  connu: (titre: string) => { type: string; titre: string; an?: string; par?: string } | undefined,
  gens: string[] = [],
): Envie[] {
  const noms = new Set(gens.map(g => simplifier(g).trim()));
  return phrases.flatMap((phrase, place) => {
    const vu = MOTIF.exec(plat(phrase));
    if (!vu) return [];
    const { verbe, sorte, conseil, reste = "" } = vu.groups!,
      debut = phrase.length - reste.length,
      parLaSorte = sorte && SORTES.find(([m]) => m.test(sorte))?.[1],
      parLeVerbe = verbe && VERBES.find(([m]) => m.test(verbe))?.[1],
      type = parLaSorte || parLeVerbe || "";
    // « Il me faut un film » n'est pas un titre ; « on m'a conseillé Lyon » non plus.
    if (conseil && !sorte) return [];
    const coupe = SUITE.exec(reste),
      fin = coupe ? coupe.index : reste.length,
      net = (t: string) => t.replace(/^["«“\s]+|["»”\s.!?…]+$/g, "");
    let titre = net(phrase.slice(debut, debut + fin));
    titre = titre.replace(/^(?:qui s['’]appelle|intitulée?|called|named) /i, "");
    const du =
        /^(?:d['’]|de l['’]|(?:de la|de|du|des|by|from) )(?:(?:groupe|chanteu(?:r|se)|rappeu(?:r|se)|réalisat(?:eur|rice)|auteure?|autrice) )?/i.exec(
          titre,
        ),
      queDit = coupe ? net(coupe[0]) : "",
      entiere = vu.index < 14 && queDit.length < 28;
    const faire = (e: Partial<Envie> & { dit: string; type: string }): Envie => ({
      ...{ entiere, phrase: place, garde: true, etat: "brut", choix: [], ...e },
    });
    // « L'album d'Alter Bridge » : un nom, pas un titre.
    if (sorte && du && type) {
      const nom = titre.slice(du[0].length).trim();
      if (nom.length < 2 || PAS_UNE_OEUVRE.test(plat(nom))) return [];
      const dit = nom[0].toUpperCase() + nom.slice(1);
      return ["Album", "Film", "Livre"].includes(type) ? [faire({ dit, type, de: true })] : [];
    }
    if (titre.length < 2) return [];
    // « Dune et Avatar » : deux titres, sauf si l'ensemble en est un.
    const bouts = connu(titre) ? [titre] : titre.split(/\s+(?:et|and)\s+(?=(?:[lL]['’])?\p{Lu})/u);
    return bouts.flatMap(t => {
      const dedans = connu(t) ?? connu(t.replace(/\s+\d$/, "")),
        bas = plat(t);
      if (noms.has(simplifier(t).trim())) return [];
      if (!dedans && (PAS_UNE_OEUVRE.test(bas) || (!sorte && !estNomme(t)) || t.split(" ").length > 9)) return [];
      // « Je veux voir Paris » : sans « film » ni titre connu, « voir » ne suffit pas.
      if (!type && !dedans) return [];
      const rayon = type || dedans!.type,
        // « Blackbird d'Alter Bridge » : le titre, puis qui l'a fait. Un livre ou un film garde son titre entier.
        deux = rayon == "Album" && !connu(t) ? /^(.+?)\s+(?:de |d['’]|by )(\p{Lu}.*)$/u.exec(t) : null,
        mots = (deux ? deux[1] : t).trim();
      if (PETITS.test(plat(mots))) return [];
      return [faire({ dit: mots[0].toUpperCase() + mots.slice(1), type: rayon, ...(deux && { par: deux[2].trim() }) })];
    });
  });
}

const SUR = 0.72,
  PEUT_ETRE = 0.4,
  ROMAINS = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

const sansAuteur = (dit: string, par: string[]) => {
  const vu = /^(.+?)\s+(?:de |d['’]|by )(.+)$/i.exec(dit);
  return vu && par.some(p => simplifier(p).includes(simplifier(vu[2]).trim())) ? vu[1] : dit;
};

/** Le titre exact, ou rien. « Dune 3 » ne s'appelle pas ainsi : on prend alors le troisième de la saga. */
export async function verifierLEnvie(e: Envie): Promise<Pick<Envie, "etat" | "choix" | "type">> {
  const rayons = e.type == "Série" ? ["Série", "Animé"] : [e.type];
  let mieux: [number, Proposition, string] | undefined;
  for (const type of rayons)
    for (const p of await proposer(type, [e.dit, e.par].filter(Boolean).join(" "))) {
      const note = Math.max(
        ...[p.titre, p.origine ?? ""].flatMap(nom => [
          ressemblance(e.dit, nom),
          // « L'Étranger de Camus » : le nom de l'auteur ne compte que si c'est bien lui.
          ressemblance(sansAuteur(e.dit, p.par), nom),
          ressemblance(e.dit, nom.split(/ ?: /)[0]) * 0.95,
        ]),
      );
      if (note > (mieux?.[0] ?? 0)) mieux = [note, p, type];
    }
  const suite = /^(.+?)\s+(\d{1,2}|[ivx]{1,4})$/i.exec(e.dit);
  // « Dune » répond presque à « Dune 3 » : le chiffre compte, sauf s'il est vraiment dans le titre trouvé.
  const memeNumero =
    !suite ||
    (mieux &&
      plat(mieux[1].titre + " " + (mieux[1].origine ?? ""))
        .split(/[^a-z0-9]+/)
        .includes(suite[2].toLowerCase()));
  if (suite && !memeNumero && e.type == "Film") {
    const n = +suite[2] || ROMAINS.indexOf(suite[2].toLowerCase()),
      saga = await contenu("Film", { nom: suite[1], sauf: [] }).catch((): Membre[] => []);
    if (n > 0 && saga[n - 1]) return { etat: "doute", choix: [saga[n - 1]], type: "Film" };
  }
  if (!mieux || mieux[0] < PEUT_ETRE) return { etat: "rien", choix: [], type: e.type };
  return { etat: mieux[0] >= SUR && memeNumero ? "sur" : "doute", choix: [mieux[1]], type: mieux[2] };
}
export const lesSiens = (e: Envie) => autresDe(e.type, e.dit);

/** « Un album d'Alter Bridge », quand on n'a pas encore choisi lequel. */
export function titreEnAttente({ type, dit }: Envie) {
  const de = (/^[aeiouyhéèêàâîôûœ]/i.test(dit) ? "d'" : "de ") + dit;
  return type == "Album"
    ? frEn("Un album " + de, "An album by " + dit)
    : type == "Film"
      ? frEn("Un film " + de, "A film by " + dit)
      : frEn("Un livre " + de, "A book by " + dit);
}
export const dejaDans = (type: string, titre: string) =>
  journal().lib?.find(o => o.type == type && simplifier(o.title).trim() == simplifier(titre).trim());
