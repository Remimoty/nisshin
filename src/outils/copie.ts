import { creerMagasin } from "./magasin";
import { oublier, retenir, seRappeler } from "./memoire";
import { FICTIF, journal, quandEnregistre, remplacer, type Journal } from "./journal";
import { lireSauvegarde } from "./nettoyage";
import { brancher, relireLeTelephone, telephone } from "./telephone";

/* Copie dans Google Drive. Android ouvre Drive, la personne choisit le fichier, et l'app n'a accès qu'à lui.
   En mémoire : « aCopier » = des changements attendent qu'Android confirme l'écriture ; « copieRatee » = le dernier
   envoi a échoué ; « copieLe » = date de la dernière copie réussie. */
const copie = creerMagasin({
  message: "",
  messageDuMotDePasse: "",
  /** Sauvegarde relue, en attente de confirmation. */
  entrante: null as Journal | null,
  /** Elle vient de cette app, et non de la version 1. */
  deCetteApp: false,
  /** La sauvegarde choisie est chiffrée : on demande son mot de passe. */
  motDePasseDemande: false,
});
export const useCopie = copie.utiliser;
export const changerCopie = copie.changer;

const DELAI = 15_000;
let attente: ReturnType<typeof setTimeout>,
  envoye: string | null = null;

export const lieuDeCopie = () => telephone?.copieLieu() ?? null;
const journalVide = () => !Object.keys(journal().d).length;

/* Chaque copie porte cette marque. Sans elle, le fichier vient de la version 1, peut-être encore installée ailleurs. */
const MARQUE = { app: "nisshin2" };
const texteDeLaCopie = () => JSON.stringify({ ...MARQUE, ...journal() });
const porteLaMarque = (texte: string) => texte.startsWith(JSON.stringify(MARQUE).slice(0, -1));

/** Envoie la copie si des changements attendent. Un journal vide ou fictif ne remplace jamais une copie. */
export function envoyerCopie() {
  clearTimeout(attente);
  if (FICTIF || !seRappeler("aCopier") || journalVide() || !lieuDeCopie()) return;
  envoye = seRappeler("aCopier");
  telephone!.copieEcrire(texteDeLaCopie());
}

export function copierMaintenant() {
  retenir("aCopier", 1);
  envoyerCopie();
}

quandEnregistre(() => {
  retenir("aCopier", Date.now());
  clearTimeout(attente);
  attente = setTimeout(envoyerCopie, DELAI);
});

/** Réponses d'Android, par type. */
const REPONSES: Record<string, (texte: string | null) => void> = {
  choisi() {
    copierMaintenant();
    if (journalVide()) copie.changer({ message: "Connecté. La première copie partira dès ta première saisie." });
  },
  ecrit() {
    // Un changement fait pendant l'envoi attend le prochain.
    if (seRappeler("aCopier") == envoye) oublier("aCopier");
    retenir("copieLe", Date.now());
    oublier("copieRatee");
  },
  rate() {
    retenir("copieRatee", 1);
    copie.changer({ message: "La copie n'est pas passée. Elle sera retentée ; si ça dure, reconnecte Google Drive." });
  },
  // La sauvegarde choisie est chiffrée ; un texte signale que le mot de passe essayé était faux.
  cle(texte) {
    copie.changer({ motDePasseDemande: true, message: texte ? "Ce n'est pas le bon mot de passe." : "" });
  },
  chiffre() {
    copie.changer({ messageDuMotDePasse: "" });
    copierMaintenant();
  },
  perdue() {
    retenir("copieRatee", 1);
    copie.changer({ message: "Ce téléphone ne connaît plus le mot de passe de la copie. Remets-le ci-dessous." });
  },
  lu(texte) {
    const entrante = lireSauvegarde(texte ?? "");
    copie.changer({
      motDePasseDemande: false,
      entrante,
      deCetteApp: porteLaMarque(texte ?? ""),
      message: entrante
        ? ""
        : /"nisshin":"chiffre"/.test(texte ?? "")
          ? "Cette sauvegarde est chiffrée : ouvre-la avec l'app Android."
          : "Ce fichier n'est pas une sauvegarde Nisshin.",
    });
  },
};

function repondre(type: string, texte: string | null = null) {
  copie.changer({ message: "" });
  REPONSES[type]?.(texte);
  relireLeTelephone();
}
brancher("copie", repondre);

export function accepterLaSauvegarde() {
  const { entrante, deCetteApp } = copie.lire();
  if (!entrante) return;
  // Le fichier de la version 1 est lu, jamais repris : sinon les deux apps écriraient l'une sur l'autre.
  if (deCetteApp) telephone?.copieAdopter();
  copie.changer({
    entrante: null,
    message:
      telephone && !deCetteApp
        ? "Journal repris. Le fichier de l'ancienne app n'est pas touché : connecte Google Drive pour que celle-ci ait le sien."
        : "",
  });
  remplacer(entrante);
}

export function deconnecterDrive() {
  telephone!.copieOublier();
  oublier("copieRatee");
  oublier("copieLe");
  copie.changer({ message: "" });
  relireLeTelephone();
}

/** Sans l'app Android, la copie est un fichier à garder soi-même : feuille de partage, sinon téléchargement. */
export async function enregistrerUnFichier() {
  const fichier = new File([texteDeLaCopie()], "nisshin-sauvegarde.json", { type: "application/json" });
  try {
    if (navigator.canShare?.({ files: [fichier] })) await navigator.share({ files: [fichier] });
    else {
      const lien = document.createElement("a");
      lien.href = URL.createObjectURL(fichier);
      lien.download = fichier.name;
      lien.click();
      setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
    }
    repondre("ecrit");
  } catch (erreur) {
    // Feuille de partage refermée sans choisir : ce n'est pas une erreur.
    if ((erreur as Error).name == "AbortError") return;
    copie.changer({ message: "La copie n'a pas pu être enregistrée." });
  }
}

export function ouvrirUnFichier() {
  const champ = document.createElement("input");
  champ.type = "file";
  champ.accept = ".json,application/json";
  champ.onchange = async () => champ.files?.[0] && repondre("lu", await champ.files[0].text());
  champ.click();
}

/** Au démarrage : reprend une copie interrompue la dernière fois, ou jamais partie. */
export function reprendreLaCopie() {
  if (lieuDeCopie() && !seRappeler("copieLe")) retenir("aCopier", 1);
  envoyerCopie();
}
