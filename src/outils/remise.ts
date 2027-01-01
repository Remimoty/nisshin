import { viderLaBase } from "./base";
import { lacherLeFilet } from "./filet";
import { CLES_DE_STYLE, journal, oublierLAttente, type Journal } from "./journal";
import { oublierTout, retenir } from "./memoire";
import { telephone } from "./telephone";

/** Les goûts de la personne, qui survivent si elle n'efface que ses données. */
const REGLAGES: (keyof Journal)[] = [
    ...CLES_DE_STYLE,
    ...(["name", "city", "lang", "hr", "noms", "mus", "air", "clic", "intro", "playlist"] as const),
    ...(["pan", "mur", "cases", "preset", "boulot", "sortes", "wid", "univ", "univOn", "vitrine"] as const),
  ],
  SOUVENIRS = [
    "bienvenue",
    "rappels",
    "avecAffiches",
    "vueBibliotheque",
    "tailleVitrine",
    "vueMorceaux",
    "sourceDeCeQueJeJoue",
    "musiqueEnGrille",
    "verrouChoisi",
    "joursExpliques",
    "phraseRare",
    "style",
    "motsAllumes",
    "motsLus",
    "ludique",
    "voixLue",
  ];

/** Remet l'app à zéro sur ce téléphone, puis la rouvre. Rien ne se rattrape, sauf par une copie. */
export async function repartirDeZero(reglagesCompris: boolean) {
  // Avant tout : sans ce lien coupé, la première saisie écraserait la bonne copie de Drive par un journal vide.
  if (telephone?.copieLieu()) telephone.copieOublier();
  const j = journal(),
    gardes = Object.fromEntries(REGLAGES.filter(cle => j[cle] != null).map(cle => [cle, j[cle]]));
  oublierLAttente();
  lacherLeFilet();
  // Un vieux navigateur sans base n'a ni photos ni archives à effacer.
  await viderLaBase().catch(() => {});
  oublierTout(reglagesCompris ? [] : SOUVENIRS);
  // Sur iPhone, le journal de la version 1 est toujours là : ne pas le reprendre au prochain démarrage.
  retenir("sansAncien", 1);
  if (!reglagesCompris) retenir("journal", JSON.stringify({ d: {}, w: {}, name: "", ...gardes }));
  location.reload();
}
