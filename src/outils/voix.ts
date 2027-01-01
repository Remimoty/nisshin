import { motionValue } from "motion/react";
import { creerMagasin } from "./magasin";
import { journal, modifier } from "./journal";
import { brancher, telephone } from "./telephone";

/* Dictée : l'orbe lance le service vocal du téléphone, qui rappelle la page au fil de la parole. */
const voix = creerMagasin({ ecoute: false, enCours: "", message: "" });
export const useVoix = voix.utiliser;
export const direMessage = (message: string) => voix.changer({ message });

/** Force de la voix, de 0 à 1. À part, car elle change plusieurs fois par seconde sans rien redessiner. */
export const niveau = motionValue(0);

/** Où va ce qui est dicté : le récit du jour, ou la présentation de ses proches. */
let champ: "draft" | "presente" | "titres" = "draft";
export const dicterDans = (ou: typeof champ) => void (champ = ou);

const ERREURS: Record<string, string> = {
  permission: "Le micro est refusé. Touche l'orbe pour l'autoriser.",
  absent: "Aucun service vocal sur ce téléphone. Utilise le micro du clavier.",
  reseau: "Pas de connexion pour la dictée. Écris, ou réessaie plus tard.",
  autre: "La dictée s'est arrêtée. Touche l'orbe pour réessayer.",
};

/** Ajoute une phrase à un texte, avec la ponctuation et la majuscule qui manquent. */
export function assembler(texte = "", suite = "") {
  texte = texte.trim();
  suite = suite.trim();
  if (!suite) return texte;
  suite = suite[0].toUpperCase() + suite.slice(1);
  if (!texte) return suite;
  return (/[.!?…]$/.test(texte) ? texte : texte + ".") + " " + suite;
}

function garderLaPhrase() {
  const { enCours } = voix.lire();
  if (!enCours) return;
  modifier(j => {
    j[champ] = assembler(j[champ], enCours);
  });
  voix.changer({ enCours: "" });
}

/** annuler : on quitte la page ou on valide, la phrase en cours est gardée tout de suite. */
export function arreterEcoute(annuler = false) {
  if (annuler) garderLaPhrase();
  if (!voix.lire().ecoute) return;
  voix.changer({ ecoute: false });
  niveau.set(0);
  telephone?.arreter(annuler);
}

/** Lance ou arrête la dictée. Rend faux s'il faut passer par le micro du clavier. */
export function parler() {
  voix.changer({ message: "" });
  if (voix.lire().ecoute) {
    arreterEcoute();
    return true;
  }
  if (!telephone) {
    voix.changer({ message: "Touche le micro de ton clavier pour dicter." });
    return false;
  }
  voix.changer({ ecoute: true, enCours: "" });
  telephone.ecouter(journal().lang == "en" ? "en-US" : "fr-FR");
  return true;
}

brancher("voix", (type, valeur) => {
  if (type == "niveau") return niveau.set(Number(valeur) || 0);
  if (type == "partiel") {
    if (voix.lire().ecoute) voix.changer({ enCours: String(valeur ?? "") });
    return;
  }
  if (type == "texte" && valeur) voix.changer({ enCours: String(valeur) });
  garderLaPhrase();
  if (type == "texte") return;
  niveau.set(0);
  voix.changer({ ecoute: false, ...(type == "erreur" && { message: ERREURS[String(valeur)] ?? ERREURS.autre }) });
});
