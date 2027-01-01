import { A_VOIR } from "./journal";
import { simplifier } from "./recit";

/* Trouver des titres dans ce qu'on raconte, ou dans une liste collée. On découpe, on enlève les mots autour, et l'état se lit dans la
   phrase : vu, en cours, arrêté, à voir. Rien ici ne va en ligne ; aucune note n'est devinée. */

export interface Cite {
  /** Tel qu'on l'a dit. */
  dit: string;
  etat: string;
  /** Son titre exact, quand il est dans les listes de l'app. */
  connu?: string;
  an?: string;
  type?: string;
  /** Décrit, pas nommé. */
  vague?: boolean;
  /** « Toutes les séries Marvel » : un ensemble à ouvrir, pas un titre. */
  groupe?: Groupe;
  /** « … de Metallica, Slipknot » : sans doute un autre artiste, peut-être un titre. */
  peutEtre?: boolean;
}
export interface Groupe {
  nom: string;
  /** « de Nolan », « avec Tom Cruise » : quelqu'un, sans doute, et pas une saga. */
  lien?: "de" | "avec";
  /** « sauf Echo » */
  sauf: string[];
  /** « L'album d'Alter Bridge » : un seul, à choisir parmi les siens. */
  un?: boolean;
}

/** La même longueur que le texte, sans accents ni majuscules : une place trouvée ici vaut dans l'original. */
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

/** Ce qui change l'état des titres qui suivent, le plus précis d'abord. */
const ETATS: [RegExp, string][] = [
  [
    /\b(?:voudrais|aimerais|veux|envie|prevu|pense|compte|faut|faudrait|conseillee?|recommandee?|a voir|a lire|a jouer|a ecouter|pas encore (?:vu|lu|joue|ecoute|regarde)|want to|would like|plan to)\b/,
    A_VOIR,
  ],
  [/\b(?:arrete|abandonne|lache|laisse tomber|gave up|stopped|dropped)\b/, "Arrêté"],
  [
    /\b(?:en train|en ce moment|en cours|pas (?:encore )?(?:fini|termine)|je (?:regarde|suis|lis|joue|ecoute|continue)|j'ai commence|currently|watching|reading|playing|started)\b/,
    "En cours",
  ],
  [/\b(?:j'ai|on a|je l'ai|vue?s?|lue?s?|fini|termine|watched|finished|read|played|seen|saw|i've)\b/, "Terminé"],
];
const VERBES =
  "vue?s?|revue?s?|lue?s?|relue?s?|regardee?s?|finie?s?|terminee?s?|adoree?s?|aimee?s?|devoree?s?|binge|commencee?s?|arretee?s?|abandonnee?s?|lachee?s?|detestee?s?|jouee?|ecoutee?s?|suivie?s?|prefere";
/** Les mots qui viennent avant un titre. On les ôte tant qu'il en reste. */
const AVANT = RegExp(
  "^(?:" +
    [
      `(?:et |mais |puis |ensuite |apres |aussi )?(?:j'ai|on a|je l'ai|nous avons) (?:(?:aussi|bien|deja|enfin|tout|toute|beaucoup|vraiment|trop|pas encore|pas|jamais|re) )*(?:${VERBES})(?: a| aux?)?(?= |$)`,
      "(?:et |mais )?(?:je suis|on est|je me suis)(?: (?:aussi|encore|toujours))? en train de (?:re)?(?:regarder|voir|lire|jouer(?: aux?| a)?|ecouter|finir|suivre)",
      "(?:et |mais )?(?:je|on) (?:regarde|lis|lit|joue|ecoute|suis|continue|finis|recommence)(?: (?:aussi|encore|toujours|en ce moment))*(?: aux?| a)?(?= |$)",
      "(?:et |mais )?(?:j'aimerais|je voudrais|je veux|j'ai envie de|j'ai prevu de|il (?:me )?faut que je|il faudrait que je|je compte|je pense)(?: bien| aussi)*(?: (?:re)?(?:voir|regarder?|lire|lise|voie|jouer(?: aux?| a)?|ecouter?|commencer|tester))?(?= |$)",
      "(?:et |mais )?il (?:me )?(?:faut|faudrait|faudra) (?:absolument |vraiment )?que (?:je |j')(?:re)?(?:voie|regarde|lise|ecoute|joue(?: aux?| a)?|commence|teste|finisse)(?= |$)",
      "(?:i've|i have|i) (?:also |just |already )?(?:watched|seen|finished|read|played|loved|started|saw)",
      "(?:i'm|i am) (?:currently )?(?:watching|reading|playing)",
      "(?:i'd like to|i want to) (?:watch|see|read|play)",
      "(?:et )?la(?= (?:je|j'ai|on)\\b)|et|puis|ensuite|apres|aussi|alors|donc|euh|ben|bon|ah|oui|y a|il y a|il y avait|il y a eu|voila|sinon|egalement|pareil pour|comme|dont|surtout|notamment|and|then|also",
      "(?:mon|ma|mes|un|une|on) (?:\\S+ )?(?:m'a|m'ont) (?:conseille|recommande|parle de)",
      "(?:toute|tout|toutes|tous)(?: (?:la|le|les))?(?= (?:\\d+ )?(?:saisons?|series?|films?|episodes?|livres?|tomes?)(?: |$))",
      "(?:la |une |les |le |un |l')(?:serie|film|livre|roman|anime|manga|jeu|album|series|films|livres)(?: (?:qui s'appelle|intitulee?|de|:))?",
      "(?:la |les )?(?:premiere|deuxieme|troisieme|derniere|\\d+) saisons?(?: de)?",
      "sur (?:netflix|disney ?\\+?|disney plus|prime(?: video)?|canal ?\\+?|apple tv ?\\+?|max|crunchyroll|arte)",
      "en ce moment|maintenant|en cours|a voir|a lire|deja vue?s?|vue?s?|lue?s?",
    ].join("|") +
    ")(?=[ ,:]|$)[ ,:]*",
);
/** Ce qui suit un titre sans en faire partie. */
const APRES =
    /\s+(?:(?:que |et )?(?:j'ai|je l'ai|je n'ai|on a|je suis|c'est|c'etait|ca)\b|mais\b|parce que\b|qui (?:est|etait|m'a)\b|trop bien|en entier|en ce moment|en cours|la semaine|l'annee|hier|cette annee|il y a (?:un|une|deux|trois|\d)|but\b|which\b|because\b).*$/,
  /** Un morceau qui commence ainsi donne un avis, pas un titre. */
  AVIS =
    /^(?:(?:la|que|et|sur \S+)$|mais|c'est|c'etait|c'|trop|super|genial|excellent|nul|pas (?:mal|terrible|fini|termine)|la fin|le debut|parce|car|je (?:sais|crois|trouve|l'ai|n'ai|ne|m'en)|j'ai (?:tout|bien|pas|vraiment|trop|beaucoup)?\s*$|ca|tres|vraiment|et tout|etc|voila|plein|beaucoup|quelques|des trucs|tous les (?:jours|soirs|matins|week-ends?|dimanches)$|je$|it was|i think)\b/,
  /** « Un prof de chimie, je sais plus » : une description, que personne ne trouvera. */
  VAGUE = /^(?:une?|des|plein de|quelques) .*\b(?:avec|sur|ou|qui|dont|about|with)\b/;

/** Un titre de la liste, à sa place dans le texte, entouré de blancs. */
interface Place {
  de: number;
  a: number;
  titre: string;
  an?: string;
  type?: string;
  groupe?: Groupe;
  par?: string;
}
export interface TitreConnu {
  titre: string;
  autre?: string;
  an?: string;
  /** Son rayon, s'il n'est pas celui où l'on est. */
  type?: string;
  /** Qui l'a fait : un album porte parfois le nom du groupe. */
  par?: string;
}
/** Trop courants pour être pris sans majuscule : « Lost », « You », « Elle ». */
const COURT = 5;
function reperer(texte: string, connus: TitreConnu[]): Place[] {
  const bas = plat(texte),
    places: Place[] = [];
  for (const c of connus)
    for (const nom of [c.titre, c.autre]) {
      if (!nom) continue;
      // « The Wire (Sur écoute) » se dit de deux façons.
      const noms = [nom, ...nom.split(/\s*[()]\s*/).filter(n => n.length > 3), nom.split(/ ?: /)[0]];
      for (const n of new Set(noms)) {
        const cherche = plat(n)
          .replace(/[^a-z0-9]+/g, " ")
          .trim();
        if (cherche.length < 2) continue;
        const motif = RegExp("(?<![a-z0-9])" + cherche.split(" ").join("[^a-z0-9\\n.,;]{1,3}") + "(?![a-z0-9])", "g");
        for (const vu of bas.matchAll(motif)) {
          const de = vu.index,
            a = de + vu[0].length,
            court = cherche.length <= COURT || !cherche.includes(" ");
          // Un seul mot, sans majuscule : sans doute le mot, pas le titre.
          if (court && !/\p{Lu}|\d/u.test(texte[de]) && bas.slice(Math.max(0, de - 1), de) != "\n" && de > 0) continue;
          places.push({ de, a, titre: c.titre, an: c.an, type: c.type, par: c.par });
        }
      }
    }
  // Le plus long l'emporte : « Le Petit Prince » avant « Le Prince ».
  places.sort((x, y) => y.a - y.de - (x.a - x.de));
  const gardees: Place[] = [];
  for (const p of places) if (!gardees.some(g => p.de < g.a && g.de < p.a)) gardees.push(p);
  return gardees.sort((x, y) => x.de - y.de);
}

/** Le rayon que désigne un mot. */
const GENRES: [RegExp, string][] = [
  [/^(?:serie|show)/, "Série"],
  [/^(?:film|movie|filmographie)/, "Film"],
  [/^(?:livre|roman|bouquin|tome|bd|manga|book|novel|bibliographie)/, "Livre"],
  [/^(?:album|disque|discographie|record)/, "Album"],
  [/^anime/, "Animé"],
  [/^(?:jeu|game)/, "Jeu"],
];
const SORTE =
    "series|films|livres|romans|bouquins|tomes|bd|mangas|albums|disques|animes|jeux|shows|movies|books|novels|records|games",
  SAGA = "saga|trilogie|discographie|integrale|integralite|filmographie|bibliographie|franchise|trilogy|discography",
  QUI =
    "groupe|chanteu(?:r|se)|artiste|rappeu(?:r|se)|realisat(?:eur|rice)|aut(?:eur|rice)|ecrivaine?|romanci(?:er|ere)",
  PAS_UN_ARTISTE =
    "mon|ma|mes|son|sa|ses|ce|cette|ces|ca|la|le|l|les|rock|rap|metal|jazz|pop|folk|blues|soul|funk|techno|electro|reggae|classique|musique|cette|20\\d\\d|19\\d\\d|annees?|noel|hard|punk|variete|moment",
  /** « Toutes les saisons de Friends », « tous les soirs » : pas un ensemble d'œuvres. */
  PAS_UN_ENSEMBLE =
    "saisons?|seasons?|episodes?|jours?|soirs?|matins?|week|deux|trois|quatre|fois|gens|dimanches|samedis|semaines|mois|ans|annees|vieux|vieilles|meilleure?s|plus|derniere?s?|nouve|premiere?s?|autres|autre|ca|cela|genres|trucs|trois",
  FIN_DU_NOM =
    "(?=\\s*(?:[,.;:!?\\n]|$)|\\s+(?:sauf|a part|excepte|hormis|a l'exception|mais|et|puis|ensuite|que|qui|j'ai|j'aimerais|je|on a|c'est|en|deux fois|plusieurs fois|au cinema|la semaine|cette annee|l'annee|except|but|and|i)(?:\\s|$))",
  ENSEMBLE = RegExp(
    "(?<![a-z'])(?:" +
      [
        `(?:toute?s?|tous) (?:les|mes|ses) (?:(?<a>${SORTE}) )?(?!(?:${PAS_UN_ENSEMBLE})\\b)`,
        `les (?<b>${SORTE}) (?=(?:(?:de |d'|du )(?:${QUI} )?)?\\u0002)`,
        // Dicté, un nom de groupe n'a pas toujours sa majuscule.
        `les (?<f>albums|disques) (?=(?:de |d'|du )(?!(?:${PAS_UN_ARTISTE})\\b))`,
        `(?:toute? )?(?:la |l')(?<c>${SAGA}) (?:(?:des|de tous les|de toutes les) (?<e>${SORTE}) )?`,
        "(?:lu|vu|ecoute|regarde) tout (?=(?:de |d'|\\u0002))",
        "tout (?:lu|vu|ecoute|regarde) (?=(?:de |d'))",
        // « Tout Slipknot », mais pas le titre « Tout Autour ».
        "(?<!\\u0002)tout (?=\\u0002)",
        `(?:all (?:of )?(?:the )?|every )(?:(?<d>${SORTE}) )?(?!(?:${PAS_UN_ENSEMBLE})\\b)`,
      ].join("|") +
      ")" +
      `(?<lien>(?:de la |de l'|des |du |de |d'|avec |by |with |from )?)(?<qui>(?:la |l'|le )?(?:${QUI}) )?(?<coeur>(?:la |l'|les )?(?:saga|serie|trilogie|franchise|collection|univers)(?: des?| du| d')? )?` +
      `(?<nom>\\S.*?)${FIN_DU_NOM}` +
      `(?:,? (?:sauf|a part|excepte|hormis|a l'exception de|mais pas|except|but not)(?: pour)? (?<sauf>[^.;!?\\n]+?)(?=\\s*(?:[.;!?\\n]|$)|,? (?:et |mais )?(?:j'ai|j'aimerais|je|on a|toutes?|tous)\\s))?`,
    "g",
  );
/** « Toutes les séries Marvel sauf Echo ». Les majuscules comptent : « les films Marvel », mais pas « les films du soir ». */
function lesEnsembles(texte: string): Place[] {
  const bas = plat(texte),
    // Une marque devant chaque majuscule, pour que le motif la voie ; on retient de combien elle décale.
    places: number[] = [];
  let marque = "";
  [...bas].forEach((c, i) => {
    if (/\p{Lu}/u.test(texte[i]) && (i == 0 || /[\s'’]/.test(texte[i - 1]))) {
      marque += "\u0002";
      places.push(i);
    }
    marque += c;
    places.push(i);
  });
  const sansMarque = (x: string) => x.replaceAll("\u0002", ""),
    // Sans les marques, sauf là où le motif en demande une : « les films Marvel ».
    utile = marque.replace(/\u0002(?!.)/g, "");
  return [...utile.matchAll(ENSEMBLE)].flatMap(vu => {
    const { a, b, c, d, e, f, lien = "", qui, coeur, nom, sauf } = vu.groups!,
      de = places[vu.index],
      fin = vu.index + vu[0].length,
      bout = fin < places.length ? places[fin] : texte.length,
      ou = (morceau: string) => {
        // Le nom tel qu'il a été écrit, avec ses accents et ses majuscules.
        const la = utile.indexOf(morceau, vu.index);
        return texte.slice(places[la], places[la + morceau.length - 1] + 1);
      },
      // « All the Marvel series » : en anglais, la sorte vient après.
      apres = / (series|shows?|movies?|films?|books?|novels?|albums?|records?|games?)$/.exec(nom)?.[1],
      entier = ou(apres ? nom.slice(0, -apres.length - 1) : nom).trim(),
      sorte = a ?? b ?? d ?? e ?? f ?? apres ?? (c && !/^(?:saga|trilog|franchise|integral)/.test(c) ? c : undefined),
      // « J'ai lu tout Stephen King » : le verbe dit le rayon.
      verbe = [
        ...bas
          .slice(Math.max(0, de - 20), bout)
          .matchAll(/\b(lue?s?|lire|lis|ecoutee?s?|ecouter?|jouee?|jouer|vue?s?|voir|regardee?s?)\b/g),
      ].at(-1)?.[1],
      parLeVerbe =
        verbe && (/^li|^lu/.test(verbe) ? "Livre" : /^eco/.test(verbe) ? "Album" : /^jou/.test(verbe) && "Jeu"),
      type = (sorte ? GENRES.find(([motif]) => motif.test(sorte))?.[1] : parLeVerbe) || undefined;
    if (entier.length < 2 || /^(?:mon|ma|mes|son|sa|ses|ce|cette|ces|ca)\b/.test(sansMarque(nom))) return [];
    return [
      {
        ...{ de, a: bout, titre: entier, type },
        groupe: {
          nom: entier,
          ...(!coeur && (qui || /^(?:de |d'|by |from )$/.test(lien)) && { lien: "de" as const }),
          ...(/^(?:avec|with) $/.test(lien) && { lien: "avec" as const }),
          sauf: sauf
            ? ou(sauf)
                .split(/\s*,\s*(?:et |and )?|\s+(?:et|ou|and|or)\s+/)
                .map(x => x.trim())
                .filter(Boolean)
            : [],
        },
      },
    ];
  });
}

/** Là où un titre finit et où l'autre commence. Dicté d'un souffle, rien ne les sépare que « j'ai vu » ou « je regarde ». */
const COUPES =
  /\s*,\s*|\s+(?:et puis|puis|et aussi|et ensuite|ensuite)\s+|\s+mais pas\s+(?=\p{Lu})|(?<!(?:^|\s)(?:que|là|et|mais|moment|maintenant|actuellement|alors|sur \S+))\s+(?=(?:et |mais |et là |là )?(?:j['’](?:ai|aimerais)|je (?:regarde|lis|joue|suis|[ée]coute|veux|voudrais|l['’]ai)|on a|(?:mon|ma|mes) \S+ m['’](?:a|ont))(?:\s|$))/u;

/** Une marque qui ne se dit pas, à la place d'un titre déjà reconnu. */
const MARQUE = "\u0001";

/** Les titres cités, dans l'ordre. connus : ceux des listes de l'app, pour ce rayon. */
export function lireLesTitres(texte: string, connus: TitreConnu[]): Cite[] {
  const ensembles = lesEnsembles(texte),
    places = [...ensembles, ...reperer(texte, connus).filter(p => !ensembles.some(e => p.de < e.a && e.de < p.a))].sort(
      (x, y) => x.de - y.de,
    );
  let masque = "",
    fin = 0;
  places.forEach((p, i) => {
    masque += texte.slice(fin, p.de) + MARQUE + i + MARQUE;
    fin = p.a;
  });
  masque += texte.slice(fin);
  const cites: Cite[] = [],
    lignes = masque.split("\n").filter(l => l.trim()),
    // Une liste collée : un titre par ligne, et pas de phrases.
    enListe = lignes.length > 3 && lignes.every(l => l.length < 90);
  // « loki » dicté sans majuscule : trop court pour être repéré dans une phrase, mais seul dans son morceau, c'est bien le titre.
  const parNom = new Map(
    connus.flatMap(c =>
      [c.titre, c.autre].flatMap(n => (n ? [n, n.split(" : ")[0]] : [])).map(n => [simplifier(n).trim(), c]),
    ),
  );
  let etat = "Terminé";
  /** Le groupe qu'on vient de citer : « … de Metallica, Slipknot et Gojira » continue avec lui. */
  let avant: Place | undefined;
  for (const ligne of lignes)
    for (const phrase of ligne.split(enListe ? /$^/ : /(?<!\b(?:dr|mr|mrs|st|vs))[.!?;…]+(?=\s|$)/i)) {
      avant = undefined;
      const morceaux = phrase.split(enListe ? /$^/ : COUPES);
      for (const brut of morceaux) {
        // « Breaking Bad et Dark » : deux titres. « Astérix et Obélix » reste entier s'il est connu ; sinon il se corrige à la main.
        for (const bout of enListe ? [brut] : brut.split(/\s+(?:et|and)\s+(?=\S)/)) {
          let m = bout.trim().replace(/^[\s\-–—•*·\d]+[.)\]]\s+|^[-–—•*·]\s*/, "");
          const bas = plat(m),
            dit = ETATS.find(([motif]) => motif.test(bas))?.[1];
          if (dit) {
            etat = dit;
            avant = undefined;
          }
          // Sans « j'ai vu », mais avec « une série » : ce qu'on garde d'une description.
          let entiere = m,
            lAlbum = false;
          for (let n = 0; n < 8; n++) {
            const vu = AVANT.exec(plat(m));
            if (!vu || !vu[0].length) break;
            m = m.slice(vu[0].length);
            lAlbum = /\b(?:l'|un )album(?: de)?[ ,:]*$/.test(vu[0]) && (/ de[ ,:]*$/.test(vu[0]) || /^d['’]/i.test(m));
            if (/'|\bje\b|^et\b/.test(vu[0])) entiere = m;
          }
          const reste = plat(m).trim();
          const marque = RegExp(MARQUE + "(\\d+)" + MARQUE).exec(m);
          if (!marque && (!reste || AVIS.test(reste) || reste.length < 2)) {
            // « Lost, j'ai arrêté » : ce qui est dit après vaut pour le titre d'avant.
            if (dit && dit != "Terminé" && cites.length) cites.at(-1)!.etat = dit;
            if (dit) etat = "Terminé";
            continue;
          }
          if (marque) {
            for (const [, i] of m.matchAll(RegExp(MARQUE + "(\\d+)" + MARQUE, "g"))) {
              const p = places[+i];
              // « … et Slipknot » : le groupe, pas l'album du même nom.
              if (avant && p.par && simplifier(p.par) == simplifier(p.titre)) {
                const groupe: Groupe = { nom: p.par, lien: "de", sauf: [] };
                cites.push({ dit: p.par, etat, type: avant.type, groupe });
                continue;
              }
              if (p.groupe) {
                avant = p.groupe.lien == "de" ? p : undefined;
                const dit = texte.slice(p.de, p.a).trim();
                cites.push({ dit: dit[0].toUpperCase() + dit.slice(1), etat, type: p.type, groupe: p.groupe });
                continue;
              }
              cites.push({ dit: p.titre, etat, connu: p.titre, an: p.an, type: p.type });
            }
            // « Lost j'ai arrêté », sans virgule.
            const apres = plat(m.slice(m.lastIndexOf(MARQUE) + 1)),
              suite = ETATS.find(([motif]) => motif.test(apres))?.[1];
            if (suite && suite != "Terminé") {
              cites.at(-1)!.etat = suite;
              etat = "Terminé";
            }
            continue;
          }
          // « Une série avec un prof de chimie » : une description, gardée entière, que la personne précisera.
          if (/^(?:avec|sur|ou|qui|dont|about|with) /.test(reste)) {
            cites.push({ dit: entiere[0].toUpperCase() + entiere.slice(1), etat, vague: true });
            continue;
          }
          const coupe = APRES.exec(plat(m)),
            an = /\s*[([]?\b((?:19|20)\d\d)[)\]]?\s*$/.exec(coupe ? m.slice(0, coupe.index) : m),
            titre = (coupe ? m.slice(0, coupe.index) : m)
              .replace(/\s*[([]((?:19|20)\d\d)[)\]]\s*$/, "")
              .replace(/^["«“\s]+|["»”\s:,]+$/g, "");
          if (titre.length < 2 || VAGUE.test(plat(titre))) {
            if (titre.length > 1) cites.push({ dit: titre, etat, vague: true });
            continue;
          }
          if (lAlbum) {
            const nom = titre.replace(/^d['’]/i, "").replace(/^(?:la |du |des )?(?:groupe )?/i, "");
            cites.push({
              dit: nom[0].toUpperCase() + nom.slice(1),
              etat,
              type: "Album",
              groupe: { nom, lien: "de", sauf: [], un: true },
            });
            continue;
          }
          if (avant) {
            const sur = /^(?:(?:de la|du|des|de) |de l'|d')/i.exec(titre.replaceAll("’", "'"))?.[0] ?? "",
              nom = titre.slice(sur.length).replace(RegExp(`^(?:${QUI}) `, "i"), "");
            cites.push({
              dit: nom[0].toUpperCase() + nom.slice(1),
              etat,
              type: avant.type,
              groupe: { nom, lien: "de", sauf: [] },
              ...(!sur && { peutEtre: true }),
            });
            continue;
          }
          const connu = parNom.get(simplifier(titre).trim());
          if (connu) {
            cites.push({ dit: titre, etat, connu: connu.titre, an: connu.an, type: connu.type });
            continue;
          }
          cites.push({
            dit: titre[0].toUpperCase() + titre.slice(1),
            etat,
            ...(an && /[([]/.test(an[0]) && { an: an[1] }),
          });
        }
      }
    }
  const vus = new Set<string>();
  return cites.filter(c => {
    const cle = simplifier(c.connu ?? c.dit).trim();
    return !vus.has(cle) && vus.add(cle);
  });
}

/** De 0 à 1 : deux titres qui se ressemblent, à l'oreille de la dictée près. */
export function ressemblance(a: string, b: string) {
  const net = (x: string) =>
      plat(x)
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\b(?:the|le|la|les|l|a|an|un|une)\b/g, "")
        .replace(/\s+/g, ""),
    [x, y] = [net(a), net(b)];
  if (!x || !y) return 0;
  if (x == y) return 1;
  const paires = (t: string) => Array.from({ length: Math.max(1, t.length - 1) }, (_, i) => t.slice(i, i + 2)),
    reste = paires(y);
  let communes = 0;
  const miennes = paires(x);
  for (const p of miennes) {
    const i = reste.indexOf(p);
    if (i < 0) continue;
    reste.splice(i, 1);
    communes++;
  }
  return (2 * communes) / (miennes.length + paires(y).length);
}
