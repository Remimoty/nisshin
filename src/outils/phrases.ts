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

/** L'adage d'un widget : celui du matin s'il a été dit, sinon le suivant de la liste, jour après jour. */
export function adageDuWidget(jour: string) {
  const dit = phraseDuJour(jour),
    a = ADAGES[Math.floor(Date.parse(jour) / 86_400_000) % ADAGES.length];
  return dit?.haut && dit.bas
    ? { haut: dit.haut, bas: dit.bas, texte: dit.texte }
    : { haut: a.haut, bas: a.bas, texte: anglais() ? a.en : a.fr };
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

/** Celle du jour, une fois dite ; null avant. */
export function phraseDuJour(jour = aujourdhui()): Phrase | null {
  const cle = dites().find(([j]) => j == jour)?.[1];
  if (!cle) return null;
  if (cle == MIENNE) {
    const mienne = affirmationAuReveil();
    return mienne ? { texte: tr(mienne), ...japonais(adageDe(mienne)) } : null;
  }
  const a = ADAGES.find(a => a.cle == cle);
  return a ? { texte: anglais() ? a.en : a.fr, ...japonais(cle) } : null;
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
  if (affirmationAuReveil() ? deja != MIENNE : !deja || deja == MIENNE) {
    const etat = etatDuMatin(journal(), jour),
      // La dernière place où chaque adage a été dit : on reprend celui qui attend depuis le plus longtemps.
      choisi = ADAGES.filter(a => a.moment == etat)
        .map(a => ({ a, vu: passees.findLastIndex(([, cle]) => cle == a.cle) }))
        .sort((x, y) => x.vu - y.vu)[0].a;
    retenir(
      "phrases",
      JSON.stringify([
        ...passees.filter(([j]) => j != jour).slice(-99),
        [jour, affirmationAuReveil() ? MIENNE : choisi.cle],
      ]),
    );
  }
  revoirLaPhrase();
}

/** Les traits d'un signe : son contour, puis le chemin du pinceau. Tracés d'animCJK, voir public/pinceau. */
type Traits = Record<string, [string, [number, number][]][]>;
let traits: Traits | null = null,
  demande: Promise<void> | null = null;
export const lesTraits = () => traits;
/** Une fois lus, ils restent. Sans eux, l'adage s'affiche avec la police du téléphone. */
export const preparerLesTraits = () =>
  (demande ??= fetch("pinceau/traits.json")
    .then(r => r.json())
    .then(lus => void (traits = lus))
    .catch(() => void (demande = null)));
