import { TUILES } from "../donnees/themes";
import { aujourdhui } from "./dates";
import { journal } from "./journal";
import { creerMagasin, garder } from "./magasin";
import {
  ATLAS,
  GOUTS,
  FILM,
  BIBLIOTHEQUE,
  BILAN,
  CALENDRIER,
  CERCLE,
  HABITUDES,
  LIVRE,
  MES_PROCHES,
  MES_TITRES,
  PAGE_GUIDE,
  APPRIS,
  MA_JOURNEE,
  PLANNER,
  RACONTE,
  REGLAGES,
} from "./pages";
import { tuilesDe } from "./panneaux";
import { brancher, protection, relireLeTelephone, telephone } from "./telephone";

/** Une page du menu, ou le nom d'une tuile. null : la page des tuiles. */
export type Page = string | null;
export {
  RACONTE,
  CERCLE,
  BIBLIOTHEQUE,
  REGLAGES,
  HABITUDES,
  CALENDRIER,
  LIVRE,
  PLANNER,
  ATLAS,
  FILM,
  GOUTS,
  MES_PROCHES,
  MES_TITRES,
  PAGE_GUIDE,
  APPRIS,
  MA_JOURNEE,
};

/** Un endroit quitté pour aller plus loin, et la hauteur où on l'avait laissé. */
interface Endroit {
  accueil: boolean;
  page: Page;
  courbe: boolean;
  hauteur: number;
}
const navigation = creerMagasin({
  /** La page de bienvenue, avant « Commencer la journée ». */
  accueil: true,
  page: null as Page,
  jour: aujourdhui(),
  /** La tuile montre ses courbes au lieu de la saisie. */
  courbe: false,
  messageDuVerrou: "",
  /** Les endroits par où l'on est passé, du plus ancien au plus récent. Le bouton Retour les remonte un à un. */
  chemin: [] as Endroit[],
});
export const lieu = navigation.lire;
export const useNavigation = navigation.utiliser;
const enHaut = () => scrollTo(0, 0);

export const tuileDe = (page: Page) => tuilesDe(journal()).find(t => t.nom == page);
/** Place de la page dans l'ordre de l'app, pour savoir si l'on avance ou si l'on recule. */
export const rang = ({ accueil, page }: { accueil: boolean; page: Page }) =>
  accueil
    ? -1
    : [
        null,
        CALENDRIER,
        MA_JOURNEE,
        LIVRE,
        HABITUDES,
        ...TUILES.map(t => t.nom),
        RACONTE,
        CERCLE,
        MES_PROCHES,
        BIBLIOTHEQUE,
        MES_TITRES,
        APPRIS,
        PLANNER,
        ATLAS,
        FILM,
        GOUTS,
        REGLAGES,
        PAGE_GUIDE,
      ].indexOf(page);

/** Un aller-retour rapide hors du Cercle ne redemande pas l'empreinte. Quitter l'app l'oublie tout de suite. */
const CONFIANCE = 60_000;
let sortiDuCercle = 0;
document.addEventListener("visibilitychange", () => document.hidden && (sortiDuCercle = 0));

/** Où l'on est, à ajouter au chemin avant de partir ailleurs. */
function dIci(): Endroit[] {
  const { accueil, page, courbe, chemin } = lieu();
  // Vingt pas suffisent ; plus loin, Retour ramène aux tuiles.
  return [...chemin, { accueil, page, courbe, hauteur: scrollY }].slice(-20);
}
/** Le chemin à reprendre une fois l'identité prouvée. */
let enAttente: Endroit[] = [];

/** Ouvre une page depuis la barre du bas : le chemin repart de zéro. chemin : par où Retour doit repasser. */
export function ouvrir(page: Page, identiteProuvee = false, chemin: Endroit[] = []) {
  const dansLeCercle = lieu().page == CERCLE;
  // Le Cercle parle des autres : verrou mis, on redemande qui est là à l'entrée.
  if (
    page == CERCLE &&
    !dansLeCercle &&
    !identiteProuvee &&
    Date.now() - sortiDuCercle > CONFIANCE &&
    protection().verrou
  ) {
    enAttente = chemin;
    telephone!.identite();
    return;
  }
  if (dansLeCercle) sortiDuCercle = Date.now();
  navigation.changer({ accueil: false, page, courbe: false, chemin });
  enHaut();
}
/** Ouvre une page en gardant celle-ci pour le bouton Retour. */
export const allerVoir = (page: Page) => ouvrir(page, false, dIci());

// Réponses d'Android : ok ou non (identité), regle (verrou mis ou ôté).
brancher("verrou", type => {
  navigation.changer({ messageDuVerrou: type == "non" ? "Non confirmé : rien n'a changé." : "" });
  if (type == "ok") ouvrir(CERCLE, true, enAttente);
  else relireLeTelephone();
});

export const choisirJour = (jour: string) => navigation.changer({ jour });
export const basculerCourbe = () => navigation.changer({ courbe: !lieu().courbe });
/** Va aux courbes d'une tuile. */
export function ouvrirCourbe(tuile: string) {
  navigation.changer({ page: tuile, courbe: true, chemin: dIci() });
  enHaut();
}
/** Passe à une tuile voisine. Des courbes on reste dans les courbes, et Retour ramène toujours là d'où l'on venait. */
export function glisserVers(tuile: string) {
  navigation.changer({ page: tuile });
  enHaut();
}
/** Ouvre un jour dans le calendrier. */
export function ouvrirJour(jour: string) {
  garder("partie du calendrier", "mois");
  choisirJour(jour);
  allerVoir(CALENDRIER);
}
/** Le bouton Retour : l'endroit d'où l'on vient, là où on l'avait laissé. Sinon les tuiles, puis l'accueil. */
export function reculer() {
  const { chemin, page } = lieu(),
    { hauteur, ...avant } = chemin.at(-1) ?? { accueil: page == null, page: null, courbe: false, hauteur: 0 };
  if (page == CERCLE) sortiDuCercle = Date.now();
  // Revenir au Cercle redemande qui est là, comme y entrer.
  if (avant.page == CERCLE && !avant.accueil) return ouvrir(CERCLE, false, chemin.slice(0, -1));
  navigation.changer({ ...avant, chemin: chemin.slice(0, -1) });
  requestAnimationFrame(() => scrollTo(0, hauteur));
}
export function commencer() {
  navigation.changer({ accueil: false, page: null, chemin: [] });
  enHaut();
}
export function retourAccueil() {
  navigation.changer({ accueil: true, chemin: [] });
  enHaut();
}

/** Va droit à un réglage : son onglet, puis son menu déplié. */
export function ouvrirReglage(nom: string, onglet: string) {
  garder("onglet des réglages", onglet);
  garder("menu ouvert", nom);
  navigation.changer({ accueil: false, page: REGLAGES, courbe: false, chemin: dIci() });
  requestAnimationFrame(() =>
    document.querySelector(`[data-nom="${CSS.escape(nom)}"]`)?.scrollIntoView({ block: "center" }),
  );
}

export const INSTANT_DEMANDE = "instant demandé",
  QUETE_DEMANDEE = "quête demandée";
/** Page demandée depuis le widget ou un rappel. */
export function ouvrirDepuisLeWidget(page: string) {
  const { accueil } = lieu();
  if (page == "Accueil") return accueil || retourAccueil();
  // Android demande pourquoi l'app lit la santé : c'est écrit dans ce réglage.
  if (page == "Sante") return ouvrirReglage("Montre et santé", "Moi");
  // Un rappel du carnet de santé : voir RANGEMENT, dans planner.ts.
  if (page == "Carnet") {
    garder("partie du planner", "plSante");
    return ouvrir(PLANNER);
  }
  if (page == BILAN) garder("partie du calendrier", "tendances");
  // Le résultat des notifications ludiques : Retour ramène à la bibliothèque, d'où la page s'ouvre d'habitude.
  if (page == "Appris") {
    ouvrir(BIBLIOTHEQUE);
    return allerVoir(APPRIS);
  }
  // L'instant au hasard, ou la quête : on arrive sur les tuiles, la caméra ou la quête déjà ouverte.
  if (page == "Instant" || page == "Quete") {
    garder(page == "Instant" ? INSTANT_DEMANDE : QUETE_DEMANDEE, aujourdhui());
    return ouvrir(null);
  }
  const voulue = page == BILAN ? CALENDRIER : page == "Tuiles" ? null : page;
  if (voulue && ![RACONTE, CERCLE, BIBLIOTHEQUE, HABITUDES, CALENDRIER, LIVRE, PLANNER].includes(voulue)) return;
  ouvrir(voulue);
}
