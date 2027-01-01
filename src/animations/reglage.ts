import { FICTIF, JAMAIS_OUVERT, journal, useJournal, type Style } from "../outils/journal";
import { habiller } from "../outils/univers";
import { preparerLaVisite } from "../outils/guide";
import { creerMagasin } from "../outils/magasin";
import { retenir, seRappeler } from "../outils/memoire";

/** Les façons de bouger, au choix dans les réglages. */
export type Mouvement = "organique" | "encre" | "jarvis" | "classique";
export const useMouvement = () => (habiller(useJournal()).mouv || "organique") as Mouvement;

/** Les cadres et le décor de Nisshin. D'origine, ils n'habillent que le style Givre : les autres ont déjà leurs bordures. */
export const avecCadres = (style: Style) => {
  const { cad, skin } = habiller(style);
  return cad == "1" || (cad != "0" && !skin);
};

/** Les réglages fins, 1 étant le départ. Bornés : une sauvegarde trafiquée ne doit pas figer l'app. */
const finesse = ({ pn, pe, pv }: Style) => {
  const part = (n = 100) => Math.max(0.2, Math.min(2.5, n / 100));
  return { quantite: part(pn), taille: part(pe), vitesse: part(pv) };
};
export const lireFinesse = () => finesse(journal());
export const useFinesse = () => finesse(useJournal());

const calme = matchMedia("(prefers-reduced-motion: reduce)");
/** La personne a demandé à son téléphone de limiter les animations. */
export const auCalme = () => calme.matches;

/* La page de bienvenue ne s'affiche qu'une fois. Quittée en cours de route, elle revient au lancement suivant. */
// Sur les données fictives, il n'y a personne à accueillir.
// « vue » : quittée sans rien écrire, elle ne doit pas revenir à chaque ouverture.
const etat = seRappeler("bienvenue"),
  accueillir = (JAMAIS_OUVERT && !FICTIF && etat != "vue") || etat == "encours";
if (accueillir) retenir("bienvenue", "encours");
const bienvenue = creerMagasin({ visible: accueillir });
export const useBienvenue = () => bienvenue.utiliser().visible;
export function quitterLaBienvenue() {
  retenir("bienvenue", "vue");
  // Qui vient de retrouver son journal connaît déjà l'app.
  if (!Object.keys(journal().d).length) preparerLaVisite();
  bienvenue.changer({ visible: false });
  ouverture.changer({ visible: !auCalme() });
}

/* L'ouverture se joue au lancement, et sur demande depuis les réglages. */
const ouverture = creerMagasin({ numero: 1, visible: !auCalme() && !accueillir });
export const passerLOuverture = () => ouverture.changer({ visible: false });
export const useOuverture = () => ({
  ...ouverture.utiliser(),
  rejouer: () => ouverture.ecrire({ numero: ouverture.lire().numero + 1, visible: true }),
  fermer: passerLOuverture,
});
