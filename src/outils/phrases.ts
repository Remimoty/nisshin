import { telephone } from "./telephone";
import { adageDe } from "../donnees/affirmations";
import adages from "../donnees/adages.txt?raw";
import { aujourdhui, decaler } from "./dates";
import { journal, reponses, sommeil, type Journal } from "./journal";
import { sorteDeJour } from "./journee";
import { anglais, tr } from "./langue";
import { garder, useGarde } from "./magasin";
import { oublier, retenir, seRappeler } from "./memoire";
import { affirmationAuReveil } from "./planner";

/* La phrase du matin : un adage japonais qui s'écrit au pinceau après « Commencer la journée », une fois par jour.
   Il est choisi d'après la nuit, la veille et la sorte de journée. Elle se relit ensuite sous l'ampoule. */

export interface Phrase {
  texte: string;
  /** L'adage en japonais, en deux morceaux, et comment il se lit. */
  haut?: string;
  bas?: string;
  lu?: string;
}

/** Une ligne par adage : numéro|moment|japonais, coupé en deux|lecture|français|anglais. Ne pas changer les numéros. */
const ADAGES = adages
  .trim()
  .split("\n")
  .map(ligne => {
    const [cle, moment, japonais, lu, fr, en] = ligne.split("|"),
      [haut, bas] = japonais.split("/");
    return { cle, moment, haut, bas, lu, fr, en };
  });

/** Le japonais d'un adage, et comment il se lit. */
export function japonais(cle: string | undefined) {
  const a = ADAGES.find(a => a.cle == cle);
  return a && { haut: a.haut, bas: a.bas, lu: a.lu };
}

/** La phrase d'un widget : la mienne si je l'ai choisie, celle du matin si elle a été dite, sinon l'adage suivant de la liste. */
export function adageDuWidget(jour: string) {
  const dit = laMienne() ?? phraseDuJour(jour),
    a = ADAGES[Math.floor(Date.parse(jour) / 86_400_000) % ADAGES.length];
  return dit
    ? { haut: dit.haut ?? "", bas: dit.bas ?? "", texte: dit.texte }
    : { haut: a.haut, bas: a.bas, texte: anglais() ? a.en : a.fr };
}

/** L'affirmation choisie, avec son japonais : celui de l'adage qui dit la même chose, ou sa traduction. */
function laMienne(): Phrase | null {
  const mienne = affirmationAuReveil();
  if (!mienne) return null;
  return { texte: tr(mienne), ...(japonais(adageDe(mienne)) ?? traduite(journal().plan?.ja?.[mienne])) };
}
/** « haut/bas », tel que le journal le garde. */
export function traduite(ja: string | undefined) {
  const [haut, bas = ""] = (ja ?? "").split("/");
  return haut ? { haut, bas } : undefined;
}

/** Comment on se sent sans doute ce matin. Ce qui a été dur passe avant ce qui a été bien. */
export function etatDuMatin(j: Journal, jour: string) {
  const nuit = sommeil(reponses(j, jour, "som")),
    note = reponses(j, decaler(jour, -1), "bil")["Note de la journée"];
  if (nuit != null && nuit < 360) return "nuit";
  if (typeof note == "number" && note <= 4) return "dure";
  if (sorteDeJour(j, jour) != "l") return "travail";
  if (typeof note == "number" && note >= 8) return "belle";
  return "libre";
}

/** Les phrases déjà dites, [jour, numéro], de la plus ancienne à la plus récente. Hors du journal : ce n'est pas une donnée. */
function dites(): [string, string][] {
  try {
    const lues = JSON.parse(seRappeler("phrases") ?? "[]");
    return Array.isArray(lues) ? lues : [];
  } catch {
    return [];
  }
}
const MIENNE = "mienne";

/** Celle du jour, une fois dite ; null avant. Changer d'affirmation, ou revenir à l'adage, se voit aussitôt. */
export function phraseDuJour(jour = aujourdhui()): Phrase | null {
  const dite = dites().find(([j]) => j == jour)?.[1];
  if (!dite) return null;
  const mienne = jour == aujourdhui() && laMienne();
  if (mienne) return mienne;
  const cle = dite == MIENNE ? adageQuiVient(jour) : dite,
    a = ADAGES.find(a => a.cle == cle);
  return a ? { texte: anglais() ? a.en : a.fr, ...japonais(cle) } : null;
}
/** Celle qu'un univers montre dès la page de bienvenue : la même que « Commencer la journée » écrira. */
export function phraseDuSeuil(jour = aujourdhui()): Phrase {
  const a = () => ADAGES.find(a => a.cle == adageQuiVient(jour))!;
  return laMienne() ?? phraseDuJour(jour) ?? { texte: anglais() ? a().en : a().fr, haut: a().haut, bas: a().bas };
}
/** L'adage qui va à ce matin-là : parmi eux, celui qui attend depuis le plus longtemps. */
function adageQuiVient(jour: string) {
  const passees = dites(),
    etat = etatDuMatin(journal(), jour);
  return ADAGES.filter(a => a.moment == etat)
    .map(({ cle }) => ({ cle, vu: passees.findLastIndex(([, c]) => c == cle) }))
    .sort((x, y) => x.vu - y.vu)[0].cle;
}

const VISIBLE = "phrase du matin visible";
export const usePhraseVisible = () => useGarde(VISIBLE, false);
export const revoirLaPhrase = () => garder(VISIBLE, true);

/** Une fois par jour, au lieu de chaque ouverture ; propre à ce téléphone. */
const RARE = "phraseRare";
export const phraseRare = () => !!seRappeler(RARE);
export const reglerLaPhrase = (rare: boolean) => (rare ? retenir(RARE, 1) : oublier(RARE));
/** Déjà dite depuis que l'app est ouverte : revenir à l'accueil ne la répète pas. */
let diteIci = false;

/** Dit la phrase du jour, la même à chaque ouverture : c'est en la relisant qu'on la retient. Avec un lecteur d'écran, pas de voile : il
 *  bloquerait la page cinq secondes, sans rien montrer d'utile. */
export function direLaPhrase() {
  if (telephone?.lecteurDEcran?.() || diteIci) return;
  const jour = aujourdhui(),
    passees = dites(),
    deja = passees.find(([j]) => j == jour)?.[1];
  if (deja && phraseRare()) return;
  diteIci = true;
  // L'affirmation a pu être choisie, ou quittée, depuis ce matin.
  if (affirmationAuReveil() ? deja != MIENNE : !deja || deja == MIENNE)
    retenir(
      "phrases",
      JSON.stringify([
        ...passees.filter(([j]) => j != jour).slice(-99),
        [jour, affirmationAuReveil() ? MIENNE : adageQuiVient(jour)],
      ]),
    );
  revoirLaPhrase();
}

/** Les traits d'un signe : son contour, puis le chemin du pinceau. Tracés d'animCJK, voir public/pinceau. */
type Traits = Record<string, [string, [number, number][]][]>;
const traits: Traits = {};
let demande: Promise<void> | null = null,
  lus = false;
export const lesTraits = () => (lus ? traits : null);
const chercher = (nom: string) =>
  fetch(`pinceau/${nom}.json`)
    .then(r => r.json())
    .then(ceux => void Object.assign(traits, ceux));
/** Les adages d'abord ; puis, par paquets, les signes d'une phrase à soi. Sans eux, on écrit avec la police du téléphone. */
export async function preparerLesTraits(mots = "") {
  await (demande ??= chercher("traits")
    .then(() => void (lus = true))
    .catch(() => void (demande = null)));
  const manquent = [...mots, ...(laMienne()?.haut ?? ""), ...(laMienne()?.bas ?? "")].filter(
    s => !traits[s] && /[\u3040-\u30ff\u4e00-\u9fff]/.test(s),
  );
  await Promise.all([...new Set(manquent.map(s => s.codePointAt(0)! % 96))].map(paquet));
}
/** Vrai si tout ce mot peut s'écrire au pinceau. */
export const traitsPrets = (mots: string) => lus && [...mots].every(s => traits[s]);
const paquets = new Map<number, Promise<void>>();
/** Un signe trop rare n'est dans aucun paquet : on ne le redemande pas. */
const paquet = (n: number) => {
  if (!paquets.has(n))
    paquets.set(
      n,
      chercher("tous/" + n).catch(() => void paquets.delete(n)),
    );
  return paquets.get(n)!;
};
