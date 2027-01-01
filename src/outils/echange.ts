import { changerCopie, envoyerAutrement, quandLeTelephoneRelit, texteDeLaCopie } from "./copie";
import { journal } from "./journal";
import { creerMagasin } from "./magasin";
import { oublier, retenir, seRappeler } from "./memoire";
import { marquer, oublierLesEchanges, recevoir } from "./synchro";
import { telephone } from "./telephone";

/* L'échange entre le téléphone et l'ordinateur : lire la copie, réunir, réécrire si besoin. Il remplace le simple envoi dès qu'il est
   allumé ; éteint, la copie part comme avant. */

/** La clé manque, ou le mot de passe est faux. */
export class CleDemandee extends Error {}
export interface Transport {
  /** null : le fichier n'a pas bougé depuis la dernière fois. */
  lire(motDePasse: string): Promise<string | null>;
  ecrire(texte: string): Promise<void>;
}

const etat = creerMagasin({
  /** « cle » : il faut le mot de passe ; « rate » : le fichier ne répond pas ; « seul » : l'autre appareil n'échange pas encore. */
  quoi: "" as "" | "cle" | "faux" | "rate" | "seul" | "permission",
  enCours: false,
});
export const useEtatDeLEchange = etat.utiliser;
export const changerLEtat = etat.changer;
export const echangeAllume = () => !!seRappeler("echange");

/** Aussi souvent, l'app ouverte. Sans changement, ça ne coûte qu'une question au fichier. */
const SOUVENT = telephone ? 45_000 : 8_000,
  /** On n'ajoute rien sous les doigts de quelqu'un. */
  CALME = 12_000;
let transport: Transport | null = null,
  minuterie: ReturnType<typeof setInterval> | undefined,
  derniereFrappe = 0,
  lu = 0;
addEventListener("input", () => (derniereFrappe = Date.now()), true);
/** Une fenêtre ouverte désigne un titre par sa place : la liste ne doit pas changer dessous. */
const occupe = (demande: boolean) =>
  (!demande && Date.now() - derniereFrappe < CALME) || !!document.querySelector(".fond-de-fiche, .barre-de-choix");

/** demande : la personne vient d'appuyer, on n'attend pas qu'elle ait fini d'écrire. motDePasse : seulement quand la clé manque. */
export async function echanger(demande = false, motDePasse = "") {
  if (!transport || etat.lire().enCours) return;
  if (occupe(demande) && !document.hidden) return;
  etat.changer({ enCours: true });
  let quoi: ReturnType<typeof etat.lire>["quoi"] = "";
  try {
    // L'app passe derrière juste après avoir lu : écrire tout de suite. L'autre retrouvera ses petits.
    const texte = document.hidden && Date.now() - lu < 2 * SOUVENT ? null : await transport.lire(motDePasse);
    lu = Date.now();
    const recu = texte ? await recevoir(texte) : undefined;
    if (recu?.quoi == "seul") quoi = "seul";
    else if (!recu && etat.lire().quoi == "seul") quoi = "seul";
    // Un journal vide ne remplace jamais une copie.
    if ((recu?.ecrire || seRappeler("aCopier")) && Object.keys(journal().d).length) {
      const avant = seRappeler("aCopier"),
        marque = await marquer();
      await transport.ecrire(texteDeLaCopie(marque));
      // Un changement fait pendant l'envoi attend le prochain.
      if (seRappeler("aCopier") == avant) oublier("aCopier");
      retenir("copieLe", Date.now());
      oublier("copieRatee");
    }
  } catch (erreur) {
    quoi =
      erreur instanceof CleDemandee
        ? motDePasse
          ? "faux"
          : "cle"
        : (erreur as Error).name == "NotAllowedError"
          ? "permission"
          : "rate";
  }
  etat.changer({ enCours: false, quoi });
  changerCopie({});
}

export function brancherLEchange(par: Transport) {
  transport = par;
  envoyerAutrement(() => void echanger());
  clearInterval(minuterie);
  minuterie = setInterval(() => document.hidden || void echanger(), SOUVENT);
}

/** Une réponse qui ne vient jamais ne doit pas tout bloquer. */
const PATIENCE = 90_000;
/** Le téléphone : sa copie est tenue par Android, qui répond plus tard. */
const parTelephone: Transport = {
  lire: motDePasse =>
    new Promise((bien, mal) => {
      setTimeout(() => mal(Error("trop long")), PATIENCE);
      quandLeTelephoneRelit((type, texte) =>
        type == "relu"
          ? bien(texte)
          : type == "pareil"
            ? bien(null)
            : mal(type == "relireCle" ? new CleDemandee() : Error()),
      );
      telephone!.copieRelire!(motDePasse);
    }),
  ecrire: texte =>
    new Promise((bien, mal) => {
      setTimeout(() => mal(Error("trop long")), PATIENCE);
      quandLeTelephoneRelit(type => (type == "ecrit" ? bien() : mal(Error())));
      telephone!.copieEcrire(texte);
    }),
};
/** Au démarrage, si la personne l'a allumé. */
export function reprendreLEchange() {
  if (!telephone?.copieRelire || !echangeAllume() || !telephone.copieLieu()) return;
  brancherLEchange(parTelephone);
}
export function allumerLEchange(oui: boolean) {
  if (oui) {
    retenir("echange", 1);
    retenir("aCopier", Date.now());
    reprendreLEchange();
    void echanger(true);
  } else {
    oublier("echange");
    transport = null;
    clearInterval(minuterie);
    envoyerAutrement(null);
    void oublierLesEchanges();
  }
  etat.changer({ quoi: "" });
}
