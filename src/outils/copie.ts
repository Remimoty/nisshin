import { creerMagasin } from "./magasin";
import { donnerUnFichier } from "./fichiers";
import { archiver, archivesAJoindre, reprendreLesArchives } from "./archives";
import { photosAJoindre, reprendreLesPhotos } from "./photos";
import { oublier, retenir, seRappeler } from "./memoire";
import { reprendreLaReserve, reserveAJoindre } from "./reserve";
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
  /** Ce qui l'accompagne dans le fichier. */
  jointes: {} as { photos?: unknown; archives?: unknown; maReserve?: unknown },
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
/** synchro : où en est cet appareil, quand il échange avec un autre (synchro.ts). */
export const texteDeLaCopie = (synchro?: object) =>
  JSON.stringify({
    ...MARQUE,
    ...(synchro && { synchro }),
    ...journal(),
    ...photosAJoindre(),
    ...archivesAJoindre(),
    ...reserveAJoindre(),
  });
const porteLaMarque = (texte: string) => texte.startsWith(JSON.stringify(MARQUE).slice(0, -1));

/** Faux tant que les photos ne sont pas relues : la copie partirait sans elles. */
let prete = false;

/** L'échange avec l'ordinateur (echange.ts) prend la place du simple envoi : il lit avant d'écrire. */
let autrement: (() => void) | null = null;
export const envoyerAutrement = (fn: typeof autrement) => (autrement = fn);

/** Envoie la copie si des changements attendent. Un journal vide ou fictif ne remplace jamais une copie. */
export function envoyerCopie() {
  clearTimeout(attente);
  if (!prete || FICTIF || !seRappeler("aCopier") || journalVide()) return;
  if (autrement) return autrement();
  if (!lieuDeCopie()) return;
  envoye = seRappeler("aCopier");
  telephone!.copieEcrire(texteDeLaCopie());
}

const JOUR = 86_400_000;
/**
 * Où en est la copie : « jamais » dès trois jours écrits, « vieille » après un mois, « ratee » si Drive ne répond plus,
 * vide quand tout va bien.
 */
export function etatDeLaCopie(): "" | "jamais" | "vieille" | "ratee" {
  if (FICTIF || Object.keys(journal().d).length < 3) return "";
  if (seRappeler("copieRatee")) return "ratee";
  if (lieuDeCopie()) return "";
  const derniere = Math.max(...["copieLe", "envoyeLe"].map(cle => +(seRappeler(cle) ?? 0)));
  return !derniere ? "jamais" : Date.now() - derniere > 30 * JOUR ? "vieille" : "";
}
/** « Plus tard » : on n'en reparle pas avant un mois. La pastille des réglages, elle, reste. */
export const remettreLaCopie = () => {
  retenir("copieRemise", Date.now());
  copie.changer({});
};
export const copieRemise = () => Date.now() - +(seRappeler("copieRemise") ?? 0) < 30 * JOUR;

/** Le fichier, joint à un message que la personne n'a plus qu'à envoyer. */
export const envoyerParMail = () => telephone!.copieEnvoyer!(texteDeLaCopie());

export function copierMaintenant() {
  retenir("aCopier", 1);
  envoyerCopie();
}

quandEnregistre(() => {
  retenir("aCopier", Date.now());
  retenir("changeLe", Date.now());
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
  envoye() {
    retenir("envoyeLe", Date.now());
    copie.changer({ message: "Choisis à qui l'envoyer : à toi-même, par exemple." });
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
      jointes: entrante ? JSON.parse(texte!) : {},
      deCetteApp: porteLaMarque(texte ?? ""),
      message: entrante
        ? ""
        : /"nisshin":"chiffre"/.test(texte ?? "")
          ? "Cette sauvegarde est chiffrée : ouvre-la avec l'app Android."
          : "Ce fichier n'est pas une sauvegarde Nisshin.",
    });
  },
};

/** Qui attend la réponse d'une lecture ou d'une écriture de l'échange. Une seule à la fois. */
let quiAttend: ((type: string, texte: string | null) => void) | null = null;
export const quandLeTelephoneRelit = (fn: typeof quiAttend) => (quiAttend = fn);

function repondre(type: string, texte: string | null = null) {
  if (/^(relu|pareil|relireCle|relireRate|ecrit|rate|perdue)$/.test(type) && quiAttend) {
    const dire = quiAttend;
    quiAttend = null;
    return dire(type, texte);
  }
  copie.changer({ message: "" });
  REPONSES[type]?.(texte);
  relireLeTelephone();
}
brancher("copie", repondre);

export function accepterLaSauvegarde() {
  const { entrante, jointes, deCetteApp } = copie.lire();
  if (!entrante) return;
  // Le fichier de la version 1 est lu, jamais repris : sinon les deux apps écriraient l'une sur l'autre.
  if (deCetteApp) telephone?.copieAdopter();
  copie.changer({
    entrante: null,
    jointes: {},
    message:
      telephone && !deCetteApp
        ? "Journal repris. Le fichier de l'ancienne app n'est pas touché : connecte Google Drive pour que celle-ci ait le sien."
        : "",
  });
  // L'état d'avant devient une archive : une restauration malheureuse se rattrape.
  void archiver()
    .then(() => reprendreLesArchives(jointes.archives))
    .catch(() => {});
  void reprendreLesPhotos(jointes.photos).catch(() => {});
  void reprendreLaReserve(jointes.maReserve).catch(() => {});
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
  try {
    await donnerUnFichier("nisshin-sauvegarde.json", texteDeLaCopie(), "application/json");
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
  prete = true;
  if (lieuDeCopie() && !seRappeler("copieLe")) retenir("aCopier", 1);
  // Même sans rien à envoyer, il y a peut-être à recevoir.
  if (autrement) autrement();
  else envoyerCopie();
}
