import { produce } from "immer";
import { ANIMES } from "../donnees/animes";
import { SORTES } from "../donnees/fois";
import { poser, rattraper, tendreLeFilet } from "./filet";
import { creerMagasin } from "./magasin";
import type { ChoixDeReserve } from "./reserve";
import { lireLAncienJournal, retenir, seRappeler } from "./memoire";

export type Reponse = string | number | boolean | string[];
export type Reponses = Record<string, Reponse>;
type ParJour<T> = Record<string, T>;

/** Deux personnes ensemble, ou qui l'ont été ; noté chez l'une des deux seulement. Voir outils/famille.ts. */
export interface Couple {
  avec: string;
  /** Les années, si on les connaît. */
  de?: number;
  a?: number;
  /** Séparés. */
  fini?: boolean;
}
export interface Personne {
  name: string;
  /** Nom de famille, nom de naissance, lieu de naissance, métier. */
  nom?: string;
  nn?: string;
  lieu?: string;
  metier?: string;
  /** L'année de naissance, quand le jour n'est pas connu. */
  ne?: number;
  /** Sa mort : « 2015 » ou « 2015-03-02 ». */
  mort?: string;
  /** « f » ou « h », pour dire tante ou oncle. Sans lui, son rôle le dit souvent. */
  g?: "f" | "h";
  /** Ses parents, par leur nom dans le Cercle ; MOI pour moi. */
  parents?: string[];
  couples?: Couple[];
  /** Ses frères et sœurs, tant que leurs parents ne sont pas connus ; ensuite, ce sont les parents qui le disent. */
  freres?: string[];
  /** « Léo est aussi l'enfant de Thomas ? » Non : on ne le redemande pas. */
  pas?: string[];
  /** Hors de la carte : sa fiche, son anniversaire et sa place dans l'arbre restent. */
  cache?: boolean;
  rel?: string;
  role?: string;
  since?: string;
  ctx?: string;
  marks?: string;
  /** Photo réduite, ou petit symbole. */
  img?: string;
  ico?: string;
  /** Priorité, qui fait la taille de la bulle : 1 petite, 2 normale, 3 grande. */
  prio?: number;
  /** Ne pas la citer dans les rappels personnels. */
  tait?: boolean;
  /** Naissance : voir outils/anniversaires.ts. */
  anniv?: string;
}
export interface Rencontre {
  name: string;
  /** « En vrai », « Appel » ou « Message ». */
  how?: string;
  at?: string;
  /** La fiche est repliée. */
  ok?: boolean;
  /** Notée en disant avec qui l'on a vu une œuvre : elle repart avec elle. */
  o?: boolean;
}
/** Une fois parmi d'autres dans la même journée : voir outils/fois.ts. */
export interface Fois {
  id: string;
  /** La réponse qu'elle précise : « Appel », « Échecs »… Absente quand la question n'a que « Oui ». */
  o?: string;
  /** L'œuvre qu'elle accompagne : « Livre|Dune ». */
  w?: string;
  avec?: string[];
  h?: string;
  /** « Appel » ou « Message », quand la réponse ne le dit pas ; sans rien, en vrai. */
  c?: string;
  /** Ses détails, sous les noms des champs du thème. */
  r: Reponses;
}
/** Un instrument à soi. */
export interface Instrument {
  id: string;
  /** Sa sorte : « Guitare électrique », « Basse », ou un mot à soi. */
  s: string;
  nom?: string;
  cordes?: number;
  img?: string;
}
/** Une façon de jouer un morceau. */
export interface Jeu {
  /** L'instrument, ou "" quand il a été supprimé ou jamais dit. */
  i: string;
  /** 0 envie, 1 j'apprends, 2 je le joue, 3 par cœur. */
  n: number;
  /** L'accordage, de la corde grave à l'aiguë : « D A D G B E ». */
  a?: string;
  capo?: number;
}
export interface Morceau {
  id: string;
  t: string;
  par?: string;
  alb?: string;
  an?: string;
  /** Ma propre image ; sinon celle trouvée en ligne. */
  img?: string;
  /** Dans « J'écoute ». */
  e?: boolean;
  note?: number;
  top?: number;
  /** Ce qu'il me rappelle. */
  x?: string;
  /** Dans « Je joue », une fois par instrument. */
  j?: Jeu[];
  /** Le tempo atteint, et celui visé. */
  bpm?: number;
  vise?: number;
  coince?: string;
  tab?: string;
  /** Les jours où je l'ai joué, et combien de minutes ; 0 si je ne l'ai pas dit. */
  log?: ParJour<number>;
}
/** Vaut aussi pour un livre à lire : le mot est rangé dans le journal, l'écran l'adapte. */
export const A_VOIR = "À voir";
export interface Oeuvre {
  type: string;
  title: string;
  /** « En cours », « Terminé », « Arrêté » ou « À voir » (À_VOIR). */
  status: string;
  /** Ce qui a été coché, jour par jour. */
  log: ParJour<string>;
  img?: string;
  /** Année de sortie, et note sur 5, quand Letterboxd les donne. */
  an?: string;
  note?: number;
  /** Qui l'a fait, quand la personne ou nos listes l'ont dit. */
  par?: string;
  /** Son numéro chez TMDB, quand elle a été choisie dans la recherche en ligne. */
  ref?: string;
  /** Le jour où elle est entrée ici, ou a été finie. */
  le?: string;
  /** Sa place dans le top 5 de son rayon. */
  top?: number;
  /** Ce qui m'a marqué : des noms de ressentis séparés par des virgules, et quelques mots. */
  emo?: string;
  avis?: string;
  /** La réponse par laquelle elle est entrée, quand un rayon en réunit plusieurs : « BD », « Documentaire »… */
  k?: string;
  /** Quand je l'ai vue, lue ou écoutée, si je l'ai dit moi-même : « 2019 », « 2019-03 » ou « 2019-03-12 ». */
  quand?: string;
  /** Le jour où elle est entrée ici depuis « Loisirs ». */
  cree?: string;
  /** Où et avec qui, jour par jour ; sans date connue, à SANS_DATE. */
  vu?: ParJour<{ ou?: string; avec?: string[] }>;
}
/** Une idée de film, notée avant qu'elle ne s'envole. */
export interface Graine {
  id: string;
  x: string;
  /** Où elle en est : 0 graine, 1 en écriture, 2 tournée. */
  e?: number;
  /** Le jour où elle a été semée. */
  j?: string;
  img?: string;
  /** Sa sorte ; sans rien, un film : voir outils/graines.ts. */
  k?: string;
}
export interface Habitude {
  id: string;
  nom: string;
  ico: string;
  /** Nombre de jours par semaine, de 1 à 7. */
  fois: number;
  /** Quantité à atteindre dans la journée, son unité, et ce qu'ajoute un appui. */
  but?: number;
  unite?: string;
  pas?: number;
  /** Jour où elle a été arrêtée ; ce qui était fait reste compté. */
  fin?: string;
  /** Jour où elle a été mise en pause : elle ne se montre plus, et reprend où elle en était. */
  pause?: string;
}
/** Un nom et deux dates, « AAAA-MM-JJ » : voir outils/voyages.ts. */
export interface Voyage {
  id: string;
  nom: string;
  du: string;
  au: string;
}
/** Un objectif du Planner : pourquoi, et des étapes à cocher. */
export interface Objectif {
  id: string;
  nom: string;
  quand?: string;
  pourquoi?: string;
  /** « Quand ce sera fait, je me sentirai… » */
  senti?: string;
  /** le : le jour où l'étape a été cochée. */
  etapes: { x: string; ok?: boolean; le?: string }[];
  /** Ce que j'ai fait, jour par jour ; "" : j'ai avancé, sans rien en dire. */
  log?: Record<string, string>;
  /** « p » en pause, « f » fini. */
  e?: string;
}
export interface Depense {
  id: string;
  j: string;
  /** Quoi, combien, et dans quelle enveloppe ; "" : aucune. */
  x: string;
  n: number;
  c: string;
  /** Vient du relevé de la banque, et duquel : voir « releves ». */
  r?: boolean;
  de?: string;
  /** C'est une rentrée d'argent. */
  g?: boolean;
  /** Mise au curseur, à la louche : une seule par enveloppe et par mois. */
  l?: boolean;
}
/** Ce qui revient tous les mois, du mois « depuis » au mois « fin » : voir outils/budget.ts. */
export interface Fixe {
  id: string;
  x: string;
  n: number;
  c: string;
  g?: boolean;
  jour: number;
  depuis: string;
  fin?: string;
}
export interface Enveloppe {
  nom: string;
  max: number;
  ico?: string;
}
/** Un relevé entré dans le budget, et ce qu'il y a changé : de quoi le retirer sans laisser de trace. */
export interface ReleveGarde {
  id: string;
  /** Les mois qu'il couvre, et le jour où il est entré. */
  mois: string[];
  le: string;
  /** Ce qu'il a pris à « la louche » d'une catégorie, [mois, catégorie, montant], et à « Ce que j'ai », par mois. */
  louches: [string, string, number][];
  avoirs: Record<string, number>;
}
/** Un widget composé par la personne : voir widget/mien.ts. */
export interface MonWidget {
  id: string;
  forme: string;
  dans: string[];
  fond: string;
  /** Fond « perso » : teinte de 0 à 360, puis clarté de 0 à 100, « 210,30 ». */
  teinte?: string;
  phrase?: string;
  /** Le micro, en bas à droite, qui ouvre « Raconte » : « non » l'enlève. */
  micro?: string;
}
/** Tout l'onglet Planner : voir outils/planner.ts. */
export interface Planner {
  obj?: Objectif[];
  /** La roue de la vie, par mois : huit notes au début (a), huit à la fin (b). */
  roue?: Record<string, { a?: number[]; b?: number[] }>;
  /** Par numéro de pays : « r » rêvé, « v » visité. */
  pays?: Record<string, string>;
  /** Les régions, « pays-région » : « r » rêvée, « v » visitée. */
  regions?: Record<string, string>;
  /** Les pays dont on veut lire les curiosités, dans l'ordre où on les a choisis. */
  suivis?: string[];
  /** Mes propres affirmations, celle du moment, et si elle remplace l'adage du matin. */
  mots?: string[];
  mot?: string;
  reveil?: boolean;
  /** Le japonais de mes phrases, coupé en deux : « haut/bas ». */
  ja?: Record<string, string>;
  /** Naissance : jour, heure, ville, sa place, et le fuseau du téléphone ce jour-là. */
  ne?: { j: string; h?: string; v?: string; la?: number; lo?: number; f?: string };
  /** Ce qu'on ne veut pas voir dans « Ciel et nombres ». */
  sans?: string[];
  env?: Enveloppe[];
  /** Ce que j'ai, à partir de chaque mois où le montant a changé. */
  avoirs?: Record<string, number>;
  fixes?: Fixe[];
  ops?: Depense[];
  releves?: ReleveGarde[];
  /** La catégorie que j'ai donnée à chaque commerçant. */
  regles?: Record<string, string>;
  /** Le carnet de santé, et les rendez-vous de l'agenda à ne pas proposer : voir outils/carnet.ts. */
  /** Le bingo de chaque année : vingt-cinq cases, voir outils/bingo.ts. */
  bingo?: Record<string, { t: string; ok?: boolean }[]>;
  soins?: Soin[];
  pasSoins?: string[];
}
/** Un rendez-vous de santé, passé ou à venir. */
export interface Soin {
  id: string;
  /** Le jour et l'heure. */
  j: string;
  h?: string;
  /** Le domaine, et la personne vue. */
  d: string;
  p?: string;
  /** Payé, et remboursé. */
  n?: number;
  r?: number;
  /** À retenir. */
  x?: string;
  /** À refaire dans tant de mois. */
  dans?: number;
  /** Compté dans le budget. */
  b?: boolean;
  /** L'événement de l'agenda qu'il suit. */
  a?: string;
}
export interface Ville {
  name: string;
  lat: number;
  lon: number;
}
interface Extrait {
  /** Thème où l'extrait est rangé. */
  t: string;
  x: string;
}

/** Les réglages d'apparence, regroupés pour « Mon style ». */
export interface Style {
  mode?: string;
  skin?: string;
  pal?: string;
  font?: string;
  rad?: string;
  side?: string;
  anim?: string;
  mouv?: string;
  inv?: string;
  /** Épaisseur des bordures, opacité, taille et épaisseur du texte. */
  bw?: number;
  op?: number;
  fs?: number;
  fw?: number;
  /** Cadres peints de Nisshin : "" avec le style Givre seulement, "1" toujours, "0" jamais. */
  cad?: string;
  /** Quantité, taille et vitesse des particules, de l'encre ou des gouttes, en pour cent. */
  pn?: number;
  pe?: number;
  pv?: number;
  /** Emblème de l'app : "" l'éveil, « daruma » ou « origine » ; et la couleur du daruma. */
  logo?: string;
  dar?: string;
  /** Teinte et vivacité de « Une seule couleur ». */
  hue?: number[];
  /** « 1 » : contraste renforcé. */
  ct?: string;
}
export const CLES_DE_STYLE: (keyof Style)[] = [
  ...([
    "mode",
    "skin",
    "pal",
    "font",
    "rad",
    "bw",
    "op",
    "inv",
    "fs",
    "fw",
    "side",
    "anim",
    "mouv",
    "cad",
    "logo",
    "dar",
    "pn",
    "pe",
    "pv",
    "hue",
    "ct",
  ] as const),
];

/** Tout le journal. Les noms courts viennent de la version 1 : ils permettent d'en relire les sauvegardes. */
export interface Journal extends Style {
  /** Réponses par jour, puis par thème, puis par champ. */
  d: ParJour<Record<string, Reponses>>;
  /** Poids par mois. */
  w: Record<string, number>;
  /** Ordre dans lequel les champs principaux ont été remplis, « thème|champ ». */
  o?: ParJour<string[]>;
  /** Le matin, puis l'après-midi, quand on a répondu en deux fois : « thème|champ ». La réponse du jour réunit les deux. */
  demi?: ParJour<Record<string, string[][]>>;
  /** Ce qui est arrivé plusieurs fois, par question. La réponse du jour en est la somme. */
  fois?: ParJour<Record<string, Fois[]>>;
  told?: ParJour<Extrait[]>;
  meet?: ParJour<Rencontre[]>;
  /** Pourquoi cette émotion, par jour, thème et émotion. */
  why?: ParJour<Record<string, Record<string, string>>>;
  /** Tuiles marquées terminées. */
  end?: ParJour<Record<string, boolean>>;
  quiz?: ParJour<{ ok: boolean }>;
  /** La quête de chaque jour : voir outils/quetes.ts. */
  quetes?: ParJour<{ q: string; e: "vue" | "oui" | "fait" | "non"; n?: number }>;
  /** Les pastilles NFC, et l'heure de la dernière lecture rangée : voir outils/pastilles.ts. */
  nfc?: { id: string; nom: string; s: string; h?: string }[];
  nfcLu?: number;
  /** Les notifications ludiques : la clé de chaque question (outils/questions.ts), la réponse donnée, et si c'était la bonne. */
  appris?: ParJour<{ c: string; r: string; ok: boolean }[]>;
  like?: Record<string, number>;
  mem?: Record<string, string[]>;
  people?: Personne[];
  /** Mes parents et mes couples, pour l'arbre, et comment on parle de moi. */
  moi?: { parents?: string[]; couples?: Couple[]; freres?: string[]; pas?: string[]; g?: "f" | "h" };
  /** Mes artistes, par leur nom simplifié : voir outils/artistes.ts. */
  artistes?: Record<string, { n: string; note?: number; top?: number; s?: boolean }>;
  /** Ce que j'ai décidé de ma réserve (Tidal) : voir outils/reserve.ts. */
  reserve?: ChoixDeReserve;
  /** Les étagères du Hall of Fame qu'on ne montre pas. */
  vitrine?: string[];
  /** Les morceaux qu'on écoute et ceux qu'on joue, et ses instruments : voir outils/morceaux.ts. */
  morceaux?: Morceau[];
  instruments?: Instrument[];
  /** Les prénoms repérés dans un récit qu'on ne veut pas dans le Cercle. */
  pasProches?: string[];
  /** Ce qu'on est en train de dire de ses proches : voir pages/MesProches.tsx. */
  presente?: string;
  /** Les titres qu'on est en train de dire : voir pages/MesTitres.tsx. */
  titres?: string;
  lib?: Oeuvre[];
  /** Mes habitudes, ce qui en a été fait jour par jour, et la découverte gagnée chaque jour. */
  hab?: Habitude[];
  graines?: Graine[];
  /** Les sortes de graines que la personne fait pousser. */
  sortes?: string[];
  /** L'œuvre tirée au sort à la place de celle prévue ce jour-là, par son nom de rangement. */
  autre?: ParJour<string>;
  /** Mon top 5 des tableaux : le rang de chacun. */
  tops?: Record<string, number>;
  hd?: ParJour<Record<string, number>>;
  dec?: ParJour<string>;
  /** Jours de travail ou libres, et les événements d'agenda qui veulent dire « travail » : voir outils/journee.ts. */
  jours?: ParJour<"t" | "e" | "l">;
  boulot?: string[];
  /** Ce que je garde d'une semaine, rangé à son lundi. */
  sem?: ParJour<string>;
  /** Écrite « le », lisible à partir de « ouvre » : voir outils/capsule.ts. */
  capsule?: { x: string; le: string; ouvre: string };
  /** L'expérience en cours : l'habitude, ce qu'on regarde, le début, le nombre de jours. Voir outils/essai.ts. */
  essai?: { h: string; m: string; debut: string; n: number };
  /** Mon mot de l'année, par année : choisi une fois, caché, rendu fin décembre. Voir outils/annee.ts. */
  annees?: Record<string, { x: string; vu?: boolean }>;
  /** L'atlas des rêves : les motifs à ne pas montrer, et les mots que je suis. */
  reves?: { non?: string[]; mots?: string[] };
  wid?: MonWidget[];
  voyages?: Voyage[];
  plan?: Planner;
  /** Ce que la montre a rempli, par jour et par champ : voir outils/sante.ts. */
  montre?: ParJour<Record<string, string | number>>;
  /** Ce qui est caché ou raccourci : voir outils/panneaux.ts. */
  pan?: Record<string, string>;
  name: string;
  draft?: string;
  playlist?: string;
  mus?: string;
  /** Morceau de la musique Nisshin. */
  air?: string;
  /** Sons au toucher : « non » les coupe. */
  clic?: string;
  /** Le son de l'ouverture : « non » le coupe. */
  intro?: string;
  city?: Ville;
  lang?: string;
  /** Prénoms de la carte du Cercle : « 1 » les écrit toujours tous. */
  noms?: string;
  /** Heures sur « 24 » ou « 12 ». */
  hr?: string;
  /** Ce que l'accueil accroche au mur : « t » tableaux, « f » films, « a » albums, ou plusieurs. */
  mur?: string;
  /** Cases du calendrier : photo ou œuvre (rien d'écrit), « photo », « art » ou « couleur ». */
  cases?: string;
  preset?: Style;
  /** L'univers choisi, et s'il est allumé (« 1 ») : voir outils/univers.ts. */
  univ?: string;
  univOn?: string;
}

/** Les journaux d'avant le choix du prénom sont ceux de Rémi. */
export const avecPrenom = (o: Omit<Journal, "name"> & { name?: string }): Journal => ({
  ...o,
  // Les animés ont maintenant leur rayon : ceux que l'app proposait parmi les séries y passent.
  ...(Array.isArray(o.lib) && {
    lib: o.lib.map(x => (x?.type == "Série" && ANIMES.has(x.title) ? { ...x, type: "Animé" } : x)),
  }),
  name: o.name ?? (Object.keys(o.d).length ? "Rémi" : ""),
});

function lire(texte: string | null): Journal | null {
  try {
    const lu = JSON.parse(texte ?? "null");
    return lu?.d ? avecPrenom(lu) : null;
  } catch {
    return null;
  }
}

/** Des données fictives pour essayer l'app. Elles ont leur propre place : le vrai journal n'est ni lu ni changé. */
export const FICTIF = !!seRappeler("fictif");
const CLE = FICTIF ? "journalFictif" : "journal";

function charger(): Journal {
  if (FICTIF) return lire(seRappeler(CLE)) ?? { d: {}, w: {}, name: "" };
  const texte = seRappeler("journal"),
    actuel = lire(texte);
  // Illisible : on met l'original de côté au lieu de l'écraser.
  if (texte && !actuel) retenir("journalAbime", texte);
  if (actuel && Object.keys(actuel.d).length) return actuel;
  // Rien d'écrit ici : sur iPhone, reprendre le journal de la version 1, qu'on laisse en place par prudence.
  return lire(lireLAncienJournal()) ?? actuel ?? { d: {}, w: {}, name: "" };
}

/** Vrai si ce téléphone n'a encore jamais eu de journal. À lire avant la première écriture. */
export const JAMAIS_OUVERT = !seRappeler("journal") && !lireLAncienJournal();

const magasin = creerMagasin<Journal>(charger());
export const journal = magasin.lire;
export const useJournal = magasin.utiliser;

/** Appelé après chaque enregistrement ; la copie de sauvegarde s'y branche. */
let apresEnregistrement = () => {};
export const quandEnregistre = (fn: () => void) => (apresEnregistrement = fn);

/** Ce qui vit à côté du journal, comme les photos, a changé lui aussi. */
export const signalerUnChangement = () => apresEnregistrement();

let memoirePleine = () => {};
export const quandMemoirePleine = (fn: () => void) => (memoirePleine = fn);

/** Le texte de chaque morceau déjà écrit. Une lettre tapée ne change qu'un jour : les autres se reprennent tels quels, ce qui
 *  coûte dix fois moins au bout de trois ans. Le journal n'est jamais modifié sur place, donc un morceau gardé reste juste. */
const dejaEcrits = new WeakMap<object, string>();
function enTexte(x: object, profondeur = 0): string {
  const garde = dejaEcrits.get(x);
  if (garde) return garde;
  const texte =
    profondeur == 2 || Array.isArray(x)
      ? JSON.stringify(x)
      : "{" +
        Object.entries(x)
          .filter(([, v]) => v !== undefined)
          .map(
            ([cle, v]) =>
              JSON.stringify(cle) + ":" + (v && typeof v == "object" ? enTexte(v, profondeur + 1) : JSON.stringify(v)),
          )
          .join(",") +
        "}";
  if (profondeur) dejaEcrits.set(x, texte);
  return texte;
}

/** Combien de fois le journal a été enregistré : voir filet.ts. */
const numero = () => Number(seRappeler("numero")) || 0;
/** Au démarrage : si l'app a été tuée avant d'écrire sur le disque, reprend ce que le filet a retenu. */
export async function rattraperLeJournal() {
  if (FICTIF) return;
  const sauve = lire(await rattraper(numero()));
  if (sauve) remplacer(sauve);
}

/* Une phrase tapée ne s'enregistre pas à chaque lettre, mais quand la main s'arrête. Une case cochée, un curseur lâché, l'app qui passe
   derrière : tout de suite. */
const PAUSE = 600,
  /** Qui écrit sans jamais s'arrêter est enregistré quand même. */
  AU_PLUS_TARD = 4000;
let enFrappe = false,
  attente: ReturnType<typeof setTimeout> | undefined,
  enRetardDepuis = 0;
addEventListener(
  "input",
  e => {
    const { type } = e.target as HTMLInputElement;
    enFrappe = type != "range" && type != "checkbox" && type != "file";
    // La recette de React passe pendant cet évènement ; après lui, ce n'est plus de la frappe.
    queueMicrotask(() => setTimeout(() => (enFrappe = false)));
  },
  true,
);
/** Écrit ce qui attend, sans attendre. */
export function enregistrerMaintenant() {
  if (!attente) return;
  enregistrer();
}
/** Avant de tout effacer : ce qui attend ne doit pas se réécrire derrière. */
export function oublierLAttente() {
  clearTimeout(attente);
  attente = undefined;
}
const partir = () => {
  enregistrerMaintenant();
  poser();
};
document.addEventListener("visibilitychange", () => document.hidden && partir());
addEventListener("pagehide", partir);
// En quittant un champ aussi : la suite peut relire la mémoire.
addEventListener("focusout", enregistrerMaintenant);

/** Remplace tout le journal, par exemple par une sauvegarde. */
export function remplacer(nouveau: Journal) {
  magasin.ecrire(nouveau);
  if (!enFrappe) return enregistrer();
  if (!attente) enRetardDepuis = Date.now();
  clearTimeout(attente);
  attente = setTimeout(enregistrer, Math.max(0, Math.min(PAUSE, enRetardDepuis + AU_PLUS_TARD - Date.now())));
}
function enregistrer() {
  oublierLAttente();
  const nouveau = journal();
  try {
    const texte = enTexte(nouveau);
    retenir(CLE, texte);
    if (!FICTIF) {
      const n = numero() + 1;
      retenir("numero", n);
      tendreLeFilet(texte, n);
    }
  } catch {
    memoirePleine();
    return;
  }
  if (!FICTIF) apresEnregistrement();
}

/** Change le journal et l'enregistre : modifier(j => { j.name = "Alix" }). */
export const modifier = (recette: (j: Journal) => void) =>
  remplacer(
    produce(journal(), brouillon => {
      recette(brouillon);
    }),
  );

export const reponses = (j: Journal, jour: string, theme: string): Reponses => j.d[jour]?.[theme] ?? {};

/** Les thèmes où la personne a répondu elle-même : une journée que seule la montre a remplie n'est pas une journée écrite. */
export const themesEcrits = (j: Journal, jour: string) =>
  Object.values(j.d[jour] ?? {}).filter(r => Object.entries(r).some(([champ, x]) => x !== j.montre?.[jour]?.[champ]));

const estVide = (x: unknown) => x === "" || x == null || x === false || (Array.isArray(x) && !x.length);

/** Enregistre une réponse, ou l'efface si elle est vide. principal : champ compté dans « Revoir les remplis ». */
export function repondre(
  jour: string,
  theme: string,
  champ: string,
  valeur: Reponse | null | undefined,
  principal = false,
) {
  modifier(j => {
    const duTheme = ((j.d[jour] ??= {})[theme] ??= {});
    if (estVide(valeur)) delete duTheme[champ];
    else duTheme[champ] = valeur!;
    if (!principal) return;
    const cle = theme + "|" + champ,
      ordre = ((j.o ??= {})[jour] ?? []).filter(c => c != cle);
    if (!estVide(valeur)) ordre.push(cle);
    j.o[jour] = ordre;
  });
}

/** Cocher n'y suffit pas, il reste un titre ou un prénom à donner : repliées trop tôt, on ne pourrait plus l'écrire. */
const neSeRepliePas = (cle: string) => cle in SORTES || cle == "obj|Avancée sur un objectif";
/** Champs principaux déjà remplis, sauf les deux derniers : ils se replient pour laisser voir la suite. */
export const champsReplies = (j: Journal, jour: string, theme: string) =>
  (j.o?.[jour] ?? []).slice(0, -2).filter(c => c.startsWith(theme + "|") && !neSeRepliePas(c));

/** Durée du sommeil en minutes, d'après l'heure du coucher et celle du réveil. */
export function sommeil(r: Reponses): number | null {
  const coucher = r["Heure du coucher"],
    reveil = r["Heure du réveil"];
  if (!coucher || !reveil) return null;
  const minutes = (heure: Reponse) => +String(heure).slice(0, 2) * 60 + +String(heure).slice(3);
  return (minutes(reveil) - minutes(coucher) + 1440) % 1440;
}
