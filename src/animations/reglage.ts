import { journal, useJournal, type Style } from "../outils/journal";
import { creerMagasin } from "../outils/magasin";

/** Les façons de bouger, au choix dans les réglages. */
export type Mouvement = "organique" | "encre" | "jarvis" | "classique";
export const useMouvement = () => (useJournal().mouv || "organique") as Mouvement;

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

/* L'ouverture se joue au lancement, et sur demande depuis les réglages. */
const ouverture = creerMagasin({ numero: 1, visible: !auCalme() });
export const passerLOuverture = () => ouverture.changer({ visible: false });
export const useOuverture = () => ({
  ...ouverture.utiliser(),
  rejouer: () => ouverture.ecrire({ numero: ouverture.lire().numero + 1, visible: true }),
  fermer: passerLOuverture,
});
