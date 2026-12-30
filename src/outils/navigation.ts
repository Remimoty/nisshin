import { TUILES } from "../donnees/themes";
import { aujourdhui } from "./dates";
import { journal } from "./journal";
import { creerMagasin, garder } from "./magasin";
import { BIBLIOTHEQUE, BILAN, CALENDRIER, CERCLE, HABITUDES, LIVRE, PLANNER, RACONTE, REGLAGES } from "./pages";
import { etapesDe, tuilesDe } from "./panneaux";
import { brancher, protection, relireLeTelephone, telephone } from "./telephone";

/** Une page du menu, ou le nom d'une tuile. null : la page des tuiles. */
export type Page = string | null;
export { RACONTE, CERCLE, BIBLIOTHEQUE, REGLAGES, HABITUDES, CALENDRIER, LIVRE, PLANNER };

const navigation = creerMagasin({
  /** La page de bienvenue, avant « Commencer la journée ». */
  accueil: true,
  page: null as Page,
  jour: aujourdhui(),
  /** La tuile montre ses courbes au lieu de la saisie. */
  courbe: false,
  /** Numéro de l'étape quand on enchaîne les tuiles, sinon null. */
  etape: null as number | null,
  messageDuVerrou: "",
  /** Page où ramener le bouton Retour, et sa hauteur ; null : les tuiles. */
  venuDe: null as { page: Page; hauteur: number } | null,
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
        LIVRE,
        HABITUDES,
        ...TUILES.map(t => t.nom),
        RACONTE,
        CERCLE,
        BIBLIOTHEQUE,
        PLANNER,
        REGLAGES,
      ].indexOf(page);

/** Un aller-retour rapide hors du Cercle ne redemande pas l'empreinte. Quitter l'app l'oublie tout de suite. */
const CONFIANCE = 60_000;
let sortiDuCercle = 0;
document.addEventListener("visibilitychange", () => document.hidden && (sortiDuCercle = 0));

export function ouvrir(page: Page, identiteProuvee = false) {
  const dansLeCercle = lieu().page == CERCLE;
  // Le Cercle parle des autres : verrou mis, on redemande qui est là à l'entrée.
  if (
    page == CERCLE &&
    !dansLeCercle &&
    !identiteProuvee &&
    Date.now() - sortiDuCercle > CONFIANCE &&
    protection().verrou
  ) {
    navigation.changer({ etape: null, courbe: false });
    telephone!.identite();
    return;
  }
  if (dansLeCercle) sortiDuCercle = Date.now();
  navigation.changer({ page, etape: null, courbe: false, venuDe: null });
  enHaut();
}

// Réponses d'Android : ok ou non (identité), regle (verrou mis ou ôté).
brancher("verrou", type => {
  navigation.changer({ messageDuVerrou: type == "non" ? "Non confirmé : rien n'a changé." : "" });
  if (type == "ok") ouvrir(CERCLE, true);
  else relireLeTelephone();
});

/** Passe à une étape du questionnaire ; après la dernière, retour aux tuiles. */
export function allerAEtape(etape: number) {
  const etapes = etapesDe(journal());
  if (etapes[etape]) navigation.changer({ etape, page: etapes[etape].nom, courbe: false });
  else navigation.changer({ etape: null, page: null });
  enHaut();
}

export const choisirJour = (jour: string) => navigation.changer({ jour });
export const basculerCourbe = () => navigation.changer({ courbe: !lieu().courbe });
/** Va aux courbes d'une tuile. */
export function ouvrirCourbe(tuile: string) {
  navigation.changer({ page: tuile, etape: null, courbe: true, venuDe: { page: lieu().page, hauteur: scrollY } });
  enHaut();
}
/** Passe à une tuile voisine. Des courbes on reste dans les courbes, et Retour ramène toujours là d'où l'on venait. */
export function glisserVers(tuile: string) {
  navigation.changer({ page: tuile, etape: null });
  enHaut();
}
/** Ouvre une page en gardant celle-ci pour le bouton Retour. */
export function allerVoir(page: Page) {
  navigation.changer({ page, etape: null, courbe: false, venuDe: { page: lieu().page, hauteur: scrollY } });
  enHaut();
}
/** Ouvre un jour dans le calendrier. */
export function ouvrirJour(jour: string) {
  garder("partie du calendrier", "mois");
  choisirJour(jour);
  allerVoir(CALENDRIER);
}
/** Le bouton Retour : la page d'où l'on vient, là où on l'avait laissée. */
export function reculer() {
  const { venuDe } = lieu();
  ouvrir(venuDe?.page ?? null);
  if (venuDe) requestAnimationFrame(() => scrollTo(0, venuDe.hauteur));
}
export function commencer() {
  navigation.changer({ accueil: false });
  enHaut();
}
export function retourAccueil() {
  navigation.changer({ accueil: true });
  enHaut();
}

/** Va droit à un réglage : son onglet, puis son menu déplié. */
export function ouvrirReglage(nom: string, onglet: string) {
  garder("onglet des réglages", onglet);
  garder("menu ouvert", nom);
  navigation.changer({ accueil: false, page: REGLAGES });
  requestAnimationFrame(() =>
    document.querySelector(`[data-nom="${CSS.escape(nom)}"]`)?.scrollIntoView({ block: "center" }),
  );
}

/** Ouvre une page depuis l'accueil. */
export function ouvrirPage(page: Page) {
  navigation.changer({ accueil: false });
  ouvrir(page);
}

/** Page demandée depuis le widget ou un rappel. */
export function ouvrirDepuisLeWidget(page: string) {
  const { accueil } = lieu();
  if (page == "Accueil") return accueil || retourAccueil();
  // Android demande pourquoi l'app lit la santé : c'est écrit dans ce réglage.
  if (page == "Sante") return ouvrirReglage("Montre et santé", "Moi");
  if (page == BILAN) garder("partie du calendrier", "tendances");
  const voulue = page == BILAN ? CALENDRIER : page == "Tuiles" ? null : page;
  if (voulue && ![RACONTE, CERCLE, BIBLIOTHEQUE, HABITUDES, CALENDRIER, LIVRE].includes(voulue)) return;
  ouvrirPage(voulue);
}

export const estEnSaisie = () => !!document.activeElement?.matches("input,textarea");
