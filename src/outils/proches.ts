import LISTE from "../donnees/prenoms.txt?raw";

/* Lire les prénoms dans un texte, et ce que chacun est pour la personne. Tout se fait dans le téléphone. Une liste de prénoms courants,
   la majuscule et les mots d'à côté décident ; dans le doute, on demande. */

const PRENOMS = new Set(LISTE.split(/\s+/).filter(Boolean)),
  /** Ceux qui sont aussi des mots : sans majuscule, ils ne comptent pas. */
  AUSSI_DES_MOTS = new Set(
    "ange aurore blanche claire clement constance constant desire france innocent lou luce marin marine noel olive parfait perle pierre prudence prune reine rose victoire violette ben bob colline fleur line lise loup max sam tim colin robin manu martin stan celeste eve iris jade ambre luna melodie capucine carole guy maria nour alan jordan".split(
      " ",
    ),
  ),
  /** Des majuscules qui ne sont pas des gens. */
  PAS_DES_GENS = new Set(
    "je j ok noel paques france paris lyon marseille toulouse bordeaux nantes montpellier nice lille espagne italie japon portugal angleterre allemagne europe internet whatsapp instagram facebook google youtube netflix spotify amazon doctolib sms sncf monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december i".split(
      " ",
    ),
  ),
  /** Ces petits mots annoncent un lieu, pas quelqu'un. */
  AVANT_UN_LIEU = new Set("a de d en au aux vers habite vit sur dans depuis in from to near at".split(" ")),
  /** Et ceux-là, quelqu'un. */
  AVANT_QUELQU_UN = new Set(
    "avec appele appelle rejoint retrouve invite croise embrasse et with called met visited texted".split(" "),
  ),
  DEBUTS = new Set(
    "elle il on nous vous ils elles ce c ca cela mon ma mes ton ta son sa ses leur leurs le la les un une des et ou mais donc puis apres ensuite aussi alors voila bon ben euh oui non tout tous chez avec dans pour par sinon enfin bref au aux a de du en y lui moi toi qui que quand comme si she he they we it my our his her their the then also and but so there this that with at yes no".split(
      " ",
    ),
  );

interface Mot {
  t: string;
  s: string;
  grand: boolean;
  debut: boolean;
  /** Une virgule, deux points ou une parenthèse juste avant. */
  coupe: boolean;
}
const simple = (t: string) =>
  t
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** Les phrases, mot à mot. « Marie-Claire » reste un seul mot, « grand-mère » en fait deux. */
const enPhrases = (texte: string): Mot[][] =>
  texte
    .split(/[.!?…\n;]+/)
    .map(phrase =>
      [...phrase.matchAll(/([^\p{L}]*)(\p{L}+(?:-\p{Lu}\p{Ll}+)*)/gu)].map(([, avant, t], i) => ({
        ...{ t, s: simple(t), grand: /^\p{Lu}/u.test(t), debut: i == 0, coupe: /[,:()]/.test(avant) },
      })),
    )
    .filter(m => m.length);

const connu = (m: Mot) => PRENOMS.has(m.s) || (m.t.includes("-") && PRENOMS.has(m.s.split("-")[0]));
interface Nomme {
  nom: string;
  de: number;
  a: number;
  /** Le mot d'avant annonce quelqu'un, ou c'est un prénom courant. */
  sur: boolean;
}

/** Les prénoms d'une phrase, composés compris. */
function nommes(mots: Mot[]): Nomme[] {
  const vus: Nomme[] = [];
  for (let i = 0; i < mots.length; i++) {
    const m = mots[i],
      avant = mots[i - 1]?.s ?? "",
      courant = connu(m),
      annonce = AVANT_QUELQU_UN.has(avant) || avant == "appelle" || avant == "named",
      dit = mots[i + 1]?.s,
      presente = (dit == "c" || dit == "est" || dit == "is" || !!mots[i + 1]?.coupe) && !DEBUTS.has(m.s);
    if (PAS_DES_GENS.has(m.s) || ROLES_SEULS.has(m.s) || (m.t.length > 1 && m.t == m.t.toUpperCase())) continue;
    const bon = courant
      ? m.grand || !AUSSI_DES_MOTS.has(m.s) || annonce
      : m.grand && m.s.length > 1 && (m.debut ? presente && !!mots[i + 1] : !AVANT_UN_LIEU.has(avant) || annonce);
    if (!bon) continue;
    let fin = i,
      nom = m.grand ? m.t : m.t[0].toUpperCase() + m.t.slice(1);
    // « Jean Paul », « Marie Durand » : la suite avec sa majuscule fait partie du nom.
    while (m.grand && mots[fin + 1]?.grand && !mots[fin + 1].coupe && !PAS_DES_GENS.has(mots[fin + 1].s))
      nom += " " + mots[++fin].t;
    vus.push({ nom, de: i, a: fin, sur: courant || annonce });
    i = fin;
  }
  return vus;
}

/** Un chien n'entre pas dans le Cercle tout seul. */
const ANIMAL = "animal";
/** Ce qu'un mot dit d'un lien : comment le reconnaître, le rôle à écrire, le lien du Cercle. « seul » : il se passe de « mon ». */
const ROLES: [RegExp, string, string, string?][] = [
  [/beaux? (?:parents|peres?)|fathers? in law/, "Beau-père", "Famille éloignée"],
  [/belles? meres?|mothers? in law/, "Belle-mère", "Famille éloignée"],
  [/beaux? freres?|brothers? in law/, "Beau-frère", "Famille éloignée"],
  [/belles? soeurs?|sisters? in law/, "Belle-sœur", "Famille éloignée"],
  [/demi freres?|half brothers?/, "Demi-frère", "Famille proche"],
  [/demi soeurs?|half sisters?/, "Demi-sœur", "Famille proche"],
  [/grands? meres?|mamies?|mamy|mamie|grandmothers?|grandma|granny/, "Grand-mère", "Famille proche", "seul"],
  [/grands? peres?|papis?|papy|pepe|grandfathers?|grandpa/, "Grand-père", "Famille proche", "seul"],
  [/grands? parents|grandparents/, "Grand-parent", "Famille proche"],
  [/parents/, "Parent", "Famille proche"],
  [/mere|maman|mother|mom|mum/, "Mère", "Famille proche", "seul"],
  [/pere|papa|father|dad/, "Père", "Famille proche", "seul"],
  [/soeurs?|frangines?|sisters?/, "Sœur", "Famille proche"],
  [/freres?|frangins?|brothers?/, "Frère", "Famille proche"],
  [/meilleure?s? (?:amie?s?|potes?|copains?|copines?)|best (?:friends?|mates?)/, "", "Meilleurs amis"],
  [/petites? amies?|compagne|fiancee|conjointe|girlfriend/, "Compagne", "Relations spéciales"],
  [/petits? amis?|compagnon|fiance|conjoint|boyfriend/, "Compagnon", "Relations spéciales"],
  [/femme|epouse|wife/, "Femme", "Famille proche"],
  [/mari|epoux|husband/, "Mari", "Famille proche"],
  [/filles?|daughters?/, "Fille", "Famille proche"],
  [/fils|garcons?|sons?/, "Fils", "Famille proche"],
  [/enfants?|children|kids?/, "Enfant", "Famille proche"],
  [/oncles?|tontons?|uncles?/, "Oncle", "Famille éloignée", "seul"],
  [/tantes?|tatas?|taties?|aunts?|auntie/, "Tante", "Famille éloignée", "seul"],
  [/cousins?/, "Cousin", "Famille éloignée"],
  [/cousines?/, "Cousine", "Famille éloignée"],
  [/neveux?|nephews?/, "Neveu", "Famille éloignée"],
  [/nieces?/, "Nièce", "Famille éloignée"],
  [/parrain|godfather/, "Parrain", "Famille éloignée"],
  [/marraine|godmother/, "Marraine", "Famille éloignée"],
  [/filleule?s?|godson|goddaughter/, "Filleul", "Famille éloignée"],
  [
    /amie?s? d enfance|childhood friends?|(?:tres )?bonne?s? (?:amie?s?|potes?|copains?|copines?)|amie?s? proches?|(?:good|close) friends?/,
    "",
    "Amis proches",
    "un",
  ],
  [/amie?s?|potes?|copains?|copines?|camarades?|friends?|mates?|buddy/, "", "Amis", "un"],
  [/collegues?|colleagues?|coworkers?/, "Collègue", "Connaissances", "un"],
  [/au travail|au boulot|at work/, "Collègue", "Connaissances", "lieu"],
  [/voisine?s?|neighbou?rs?/, "Voisin", "Connaissances", "un"],
  [/patrons?|patronne|chef|cheffe|manager|boss/, "Responsable", "Connaissances", "un"],
  [/profs?|professeure?s?|teachers?/, "Prof", "Connaissances", "un"],
  [/coachs?/, "Coach", "Connaissances", "un"],
  [/connaissances?|acquaintances?/, "", "Connaissances", "un"],
  [/chiens?|chiennes?|chats?|chattes?|lapins?|dogs?|cats?/, "", ANIMAL, "un"],
];
/** « Tonton Marc » : ces mots-là entrent dans le nom. */
const TITRES = new Set("tonton tata tatie mamie mamy papi papy uncle aunt auntie".split(" ")),
  ROLES_SEULS = new Set("maman papa mamie papi papy mamy tonton tata tatie mom mum dad grandma grandpa".split(" ")),
  A_MOI = /(?:^| )(?:mon|ma|mes|notre|nos|my|our)(?: [a-z]+)?(?: [a-z]+)? $/,
  J_AI =
    /(?:j ai|i have|i ve got|i got)(?: aussi| also| encore)? (?:une?|deux|trois|quatre|cinq|six|des|plein de|a|two|three|four|five|some) (?:petits? |petites? |grande?s? |little |big |older |younger )*$/,
  UN = /(?:^| )(?:une?|des|deux|trois|les|a|an|some|two|three) (?:[a-z]+ )?$/,
  A_UN_AUTRE = /(?:^| )(?:son|sa|ses|leurs?|ton|ta|tes|his|her|their|your)(?: [a-z]+)? $/;

interface Role {
  de: number;
  a: number;
  nom: string;
  lien: string;
  /** « mes sœurs Julie et Anna » : il vaut pour tous ceux qui suivent. */
  plusieurs: boolean;
  /** Le rôle de quelqu'un pour un autre : on ne sait pas qui c'est pour la personne. */
  autrui: boolean;
  lieu: boolean;
}
function rolesDe(mots: Mot[]): Role[] {
  const phrase = mots.map(m => m.s).join(" ") + " ",
    /** Le mot qui commence à cette lettre. */
    place = (lettre: number) => phrase.slice(0, lettre).split(" ").length - 1,
    pris = new Set<number>(),
    roles: Role[] = [];
  for (const [motif, nom, lien, forme] of ROLES)
    for (const vu of phrase.matchAll(RegExp(`(?<![a-z])(?:${motif.source})(?![a-z])`, "g"))) {
      const de = place(vu.index),
        a = de + vu[0].split(" ").length - 1,
        avant = phrase.slice(0, vu.index);
      if (pris.has(de) || pris.has(a)) continue;
      const mien =
        forme == "seul" ||
        forme == "lieu" ||
        A_MOI.test(avant) ||
        J_AI.test(avant) ||
        (forme == "un" && UN.test(avant));
      // « son fils Léo », « la mère de Paul » : ce n'est pas le mien, ni la mienne.
      const autrui = A_UN_AUTRE.test(avant) || !mien || (forme == "seul" && /(?:^| )(?:la|le|une?|the) $/.test(avant));
      for (let i = de; i <= a; i++) pris.add(i);
      const dernier = vu[0].split(" ").at(-1)!;
      roles.push({
        ...{ de, a, nom, lien, autrui, lieu: forme == "lieu" },
        plusieurs: forme == "lieu" || (/[sx]$/.test(dernier) && !/^(?:fils|epoux|boss)$/.test(dernier)),
      });
    }
  return roles.sort((a, b) => a.de - b.de);
}

export interface Presente {
  nom: string;
  role: string;
  /** Un lien du Cercle ; "" : à demander. */
  rel: string;
  since?: string;
}
const RELIE = /^(?:c|est|ce|qui|et|mon|ma|mes|un|une|aussi|vraiment|petite?|grande?|is|s|who|my|a|an|lui|elle|il)$/,
  DEPUIS: [RegExp, string][] = [
    [/\benfance\b|\bchildhood\b|tout petits?/, "Enfance"],
    [/\b(?:ecole|college|lycee|primaire|school)\b/, "École"],
    [/\b(?:fac|etudes|universite|university|bts|licence)\b/, "Études"],
  ];

/** Tous ceux qu'un texte présente, dans l'ordre. deja : ceux du Cercle, à ne pas proposer deux fois. */
export function lireLesProches(texte: string, deja: string[] = []): Presente[] {
  const gens = new Map<string, Presente>(),
    connus = new Set(deja.map(simple)),
    sansNom: Role[] = [];
  let attend = null as Role | null;
  for (const mots of enPhrases(texte)) {
    const roles = rolesDe(mots),
      noms = nommes(mots),
      ceux: { n: Nomme; role: Role | null }[] = [];
    // « J'ai une sœur. Elle s'appelle Léa. »
    if (!/^(?:elle|il|lui|son|sa|ils|elles|she|he|they|her|his)$/.test(mots[0].s)) attend = null;
    let role = attend as Role | null,
      servi = false;
    const suite = [...roles.map(r => ({ r, de: r.de })), ...noms.map(n => ({ n, de: n.de }))].sort(
      (a, b) => a.de - b.de,
    );
    suite.forEach((x, i) => {
      if ("r" in x) {
        const dernier = ceux.at(-1),
          entre = dernier ? mots.slice(dernier.n.a + 1, x.r.de).map(m => m.s) : [],
          apres = suite[i + 1],
          // « mon frère Marc », « ma mère s'appelle Hélène » : le nom vient juste après.
          colle =
            !!apres &&
            "n" in apres &&
            mots
              .slice(x.r.a + 1, apres.n.de)
              .every(m => /^(?:s|appelle|c|est|se|prenomme|is|called|named)$/.test(m.s)) &&
            !mots[apres.n.de].coupe;
        if (dernier && !dernier.role && !colle && entre.length < 6 && entre.every(m => RELIE.test(m))) {
          dernier.role = x.r;
          role = null;
          return;
        }
        if (role && !servi && !role.plusieurs) sansNom.push(role);
        role = x.r;
        servi = false;
        return;
      }
      const sien = role && (!servi || role.plusieurs) && x.n.de - role.a < 10 ? role : null;
      if (sien) servi = true;
      // « Tonton Marc »
      const titre = mots[x.n.de - 1];
      if (titre && TITRES.has(titre.s) && !titre.coupe)
        x.n.nom = titre.t[0].toUpperCase() + titre.t.slice(1) + " " + x.n.nom;
      ceux.push({ n: x.n, role: sien });
    });
    attend = role && !servi ? role : null;
    if (attend && !attend.plusieurs) sansNom.push(attend);
    const phrase = mots.map(m => m.s).join(" "),
      since = ceux.length == 1 ? DEPUIS.find(([motif]) => motif.test(phrase))?.[1] : undefined;
    for (const { n, role: r } of ceux) {
      const cle = simple(n.nom),
        avant = gens.get(cle);
      if (connus.has(cle) || r?.lien == ANIMAL) continue;
      const neuf: Presente = {
        nom: n.nom,
        role: r && !r.autrui ? r.nom : "",
        rel: r && !r.autrui ? r.lien : "",
        ...(since && { since }),
      };
      if (!avant) gens.set(cle, neuf);
      else if (!avant.rel && neuf.rel) gens.set(cle, { ...avant, ...neuf, nom: avant.nom });
      else if (since && !avant.since) avant.since = since;
      if (r) {
        const i = sansNom.indexOf(r);
        if (i >= 0) sansNom.splice(i, 1);
      }
    }
  }
  // « ma grand-mère », sans prénom : elle compte quand même, sous ce nom.
  const pris = new Set([...gens.values()].map(p => p.role));
  for (const r of sansNom) {
    if (r.autrui || r.lieu || !r.nom || !r.lien.startsWith("Famille") || pris.has(r.nom) || connus.has(simple(r.nom)))
      continue;
    pris.add(r.nom);
    gens.set(simple(r.nom), { nom: r.nom, role: r.nom, rel: r.lien });
  }
  return [...gens.values()];
}

/** Les prénoms d'un récit qui ne sont pas dans le Cercle. Plus prudent : une ville ou un titre de film ne sont pas des gens. */
export function prenomsInconnus(texte: string, connus: string[], ignores: string[]): Presente[] {
  const sus = new Set([...connus, ...ignores].flatMap(n => [simple(n), ...simple(n).split(/[ -]/)])),
    gens = new Map(lireLesProches(texte, [...connus, ...ignores]).map(p => [simple(p.nom), p]));
  return enPhrases(texte)
    .flatMap(nommes)
    .filter((n, i, tous) => n.sur && tous.findIndex(x => simple(x.nom) == simple(n.nom)) == i)
    .filter(n => !sus.has(simple(n.nom)) && !sus.has(simple(n.nom).split(" ")[0]))
    .map(n => gens.get(simple(n.nom)) ?? { nom: n.nom, role: "", rel: "" });
}
