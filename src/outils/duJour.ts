import motsAnglais from "../donnees/mots-anglais.txt?raw";
import motsFrancais from "../donnees/mots-francais.txt?raw";
import oeuvres from "../donnees/oeuvres.txt?raw";
import { decaler } from "./dates";
import { journal } from "./journal";
import { anglais, frEn, tr } from "./langue";
import { etapesDe, montre } from "./panneaux";

/* Œuvre du jour, mot du jour et petite question. Tout dépend seulement de la date : chaque jour a les siens, même hors connexion. */
export const lignes = (texte: string) =>
  texte
    .trim()
    .split("\n")
    .map(ligne => ligne.split("|"));
const OEUVRES = lignes(oeuvres),
  MOTS_FRANCAIS = lignes(motsFrancais),
  MOTS_ANGLAIS = lignes(motsAnglais);
const mots = () => (anglais() ? MOTS_ANGLAIS : MOTS_FRANCAIS);

const JOUR = 86_400_000;
const pgcd = (a: number, b: number): number => (b ? pgcd(b, a % b) : a);

/** Avance par grands pas pour que deux jours de suite ne se ressemblent pas, sans répétition avant la fin de la liste. */
export function duJour<T>(liste: T[], jour: string): T {
  let pas = Math.floor(liste.length * 0.38);
  while (pgcd(pas, liste.length) > 1) pas++;
  // Une horloge remise à zéro donne des jours d'avant 1970 : le reste d'une division y serait négatif.
  const rang = (Math.round(Date.parse(jour) / JOUR) * pas) % liste.length;
  return liste[rang < 0 ? rang + liste.length : rang];
}

const NOMS_ANGLAIS: Record<string, string> = {
  "Léonard de Vinci": "Leonardo da Vinci",
  "Jérôme Bosch": "Hieronymus Bosch",
  "Pieter Bruegel l’Ancien": "Pieter Bruegel the Elder",
  "Le Caravage": "Caravaggio",
  Raphaël: "Raphael",
  "Michel-Ange": "Michelangelo",
  "Hans Holbein le Jeune": "Hans Holbein the Younger",
};
const nomDuPeintre = (nom: string) => frEn(nom, NOMS_ANGLAIS[nom] ?? nom);

export interface OeuvreDuJour {
  fichier: string;
  titre: string;
  peintre: string;
  annee: string;
  anecdote: string;
  /** Absent pour un tableau, qui est dans l'app. Sinon son image se cherche en ligne : voir mur.ts. */
  genre?: "film" | "album";
  /** Le courant d'un tableau. */
  style?: string;
  /** Sa page sur Wikipédia en anglais. */
  page?: string;
}
export function oeuvreDuJour(jour: string): OeuvreDuJour {
  return decrireLeTableau(OEUVRES.find(o => o[0] == journal().autre?.[jour]) ?? duJour(OEUVRES, jour));
}
function decrireLeTableau([fichier, titre, titreAnglais, peintre, annee, anecdote, anecdoteAnglaise, style]: string[]) {
  return {
    fichier,
    titre: frEn(titre, titreAnglais),
    peintre: nomDuPeintre(peintre),
    annee: frEn(annee, annee.replace("vers", "c.")),
    anecdote: frEn(anecdote, anecdoteAnglaise),
    style: tr(style),
  };
}

export const TABLEAUX = OEUVRES.map(o => o[0]);
export const tableauDe = (fichier: string): OeuvreDuJour | undefined => {
  const trouve = OEUVRES.find(o => o[0] == fichier);
  return trouve && decrireLeTableau(trouve);
};

export const NOMBRE_D_OEUVRES = OEUVRES.length;
/** Les œuvres montrées entre deux jours, la plus récente d'abord, avec le dernier jour où chacune l'a été. */
export function galerie(debut: string, fin: string) {
  const vues = new Map<string, { oeuvre: OeuvreDuJour; jour: string }>();
  for (let jour = fin; jour >= debut && vues.size < OEUVRES.length; jour = decaler(jour, -1)) {
    const oeuvre = oeuvreDuJour(jour);
    if (!vues.has(oeuvre.fichier)) vues.set(oeuvre.fichier, { oeuvre, jour });
  }
  return [...vues.values()];
}

export function motDuJour(jour: string) {
  const [mot, nature, sens, exemple] = duJour(mots(), jour);
  return { mot, nature, sens, exemple };
}

/** Nombre tiré d'un texte, toujours le même pour le même texte (FNV-1a). */
export function hasard(texte: string) {
  let h = 2166136261;
  for (const lettre of texte) h = Math.imul(h ^ lettre.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Le nom de la tuile où se cache la question de ce jour-là. */
export function tuileDeLaQuestion(jour: string) {
  const etapes = montre(journal(), "question") ? etapesDe(journal()) : [];
  return etapes[hasard("tuile" + jour) % etapes.length]?.nom;
}

export interface Question {
  texte: string;
  bonne: string;
  oeuvre?: OeuvreDuJour;
  /** Réponses proposées ; sans elles, il faut écrire le mot. */
  choix?: string[];
}
/** La date choisit le type de question et les mauvaises réponses. */
export function questionDuJour(jour: string): Question {
  const oeuvre = oeuvreDuJour(jour),
    { mot, sens } = motDuJour(jour);
  const melanger = (bonne: string, autres: string[]) => {
    const mauvaises = [...new Set(autres)]
      .filter(x => x != bonne)
      .sort((x, y) => hasard(jour + x) - hasard(jour + y))
      .slice(0, 2);
    return [bonne, ...mauvaises].sort((x, y) => hasard(x + jour) - hasard(y + jour));
  };
  const type = hasard("type" + jour) % 4;
  if (type == 0)
    return {
      texte: frEn(`Quel mot du jour veut dire : « ${sens} »`, `Which word of the day means: “${sens}”`),
      bonne: mot,
    };
  if (type == 1)
    return {
      texte: frEn(`Que veut dire « ${mot} » ?`, `What does “${mot}” mean?`),
      bonne: sens,
      choix: melanger(
        sens,
        mots().map(m => m[2]),
      ),
    };
  if (type == 2)
    return {
      texte: frEn("Qui a peint cette œuvre ?", "Who made this artwork?"),
      oeuvre,
      bonne: oeuvre.peintre,
      choix: melanger(
        oeuvre.peintre,
        OEUVRES.map(o => nomDuPeintre(o[3])),
      ),
    };
  return {
    texte: frEn("Comment s’appelle cette œuvre ?", "What is this artwork called?"),
    oeuvre,
    bonne: oeuvre.titre,
    choix: melanger(
      oeuvre.titre,
      OEUVRES.map(o => frEn(o[1], o[2])),
    ),
  };
}
