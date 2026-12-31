import type { Mouvement } from "../animations/reglage";
import { lireFinesse } from "../animations/reglage";
import { aujourdhui, decaler } from "../outils/dates";
import { habiller } from "../outils/univers";
import { motDuJour } from "../outils/duJour";
import { CLES_DE_STYLE, FICTIF, type Journal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { avancementDuJour, estBref } from "../outils/journee";
import { photographier } from "../outils/photographier";
import { telephone } from "../outils/telephone";
import { anneau, decor } from "./dessin";
import { embleme } from "./embleme";
import { preparerLesMiens } from "./mien";
import { teintes } from "./teintes";

/* Le widget de l'écran d'accueil (Android). Tout le monde peut le voir : on n'y met que l'avancement de la journée et le
   mot du jour, jamais ce qui est écrit dans le journal. */

/** Assez de mots d'avance pour deux semaines sans ouvrir l'app. */
const JOURS_D_AVANCE = 14;

async function preparer(j: Journal) {
  const jour = aujourdhui(),
    avancement = avancementDuJour(j, jour),
    total = avancement.length,
    faites = avancement.filter(Boolean).length,
    bref = estBref(j, jour),
    mouvement = (habiller(j).mouv || "organique") as Mouvement,
    couleurs = teintes(j),
    { quantite, taille } = lireFinesse(),
    dessiner = (part: number) =>
      photographier(
        anneau({ mouvement, part, quantite, taille, embleme: embleme(j, part >= 1, couleurs), ...couleurs }),
      ),
    etat = (n: number) =>
      n && n == total
        ? frEn("Journée bouclée", "Day complete")
        : bref
          ? frEn(`${n} réponses sur ${total}`, `${n} of ${total} answers`)
          : frEn(`${n} tuiles remplies sur ${total}`, `${n} of ${total} tiles filled`);
  return {
    jour,
    ...couleurs,
    anneau: await dessiner(faites / (total || 1)),
    anneauVide: await dessiner(0),
    decor: await photographier(decor({ mouvement, encre: couleurs.encre })),
    etat: etat(faites),
    etatVide: etat(0),
    micro: tr("Raconte"),
    titre: tr("Mot du jour"),
    mots: Array.from({ length: JOURS_D_AVANCE }, (_, i) => {
      const jourDuMot = decaler(jour, i);
      return { jour: jourDuMot, ...motDuJour(jourDuMot) };
    }),
  };
}

let derniersMiens = "",
  attenteDesMiens: ReturnType<typeof setTimeout>;
/** Les widgets composés : redessinés seulement quand ce qu'ils montrent a changé. */
export function actualiserLesMiens(j: Journal) {
  if (FICTIF || !telephone?.widgetMiens || (!j.wid && !derniersMiens)) return;
  clearTimeout(attenteDesMiens);
  attenteDesMiens = setTimeout(async () => {
    const jour = aujourdhui(),
      signature = JSON.stringify([
        ...[jour, j.lang, j.wid, avancementDuJour(j, jour), j.hab, j.hd?.[jour], j.plan?.obj],
        CLES_DE_STYLE.map(cle => j[cle]),
      ]);
    if (signature == derniersMiens) return;
    derniersMiens = signature;
    try {
      const contenu = JSON.stringify(await preparerLesMiens(j));
      if (signature == derniersMiens) telephone!.widgetMiens!(contenu);
    } catch {
      derniersMiens = "";
    }
  }, 700);
}

let dernier = "",
  attente: ReturnType<typeof setTimeout>;

/** Met le widget à jour si l'avancement, la date, la langue ou l'apparence ont changé. */
export function actualiserLeWidget(j: Journal) {
  // Absent des anciennes versions de l'app Android.
  if (FICTIF || !telephone?.widget) return;
  clearTimeout(attente);
  attente = setTimeout(async () => {
    const jour = aujourdhui(),
      signature = JSON.stringify([
        jour,
        j.lang,
        estBref(j, jour),
        avancementDuJour(j, jour),
        CLES_DE_STYLE.map(cle => j[cle]),
      ]);
    if (signature == dernier) return;
    dernier = signature;
    try {
      const contenu = JSON.stringify(await preparer(j));
      // Un changement plus récent est déjà en route.
      if (signature == dernier) telephone!.widget!(contenu);
    } catch {
      // Image refusée : le widget garde la précédente.
      dernier = "";
    }
  }, 400);
}
