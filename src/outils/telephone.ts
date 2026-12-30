import { creerMagasin } from "./magasin";

/** Ce que l'app Android met à disposition de la page (classe Telephone de MainActivity.java). */
interface Telephone {
  barres(rouge: number, vert: number, bleu: number, clair: boolean): void;
  /** Hauteur des barres du haut et du bas, que le fond de la page remplit : « 24,16 ». */
  marges?(): string;
  agenda(): string;
  /** Les événements d'un jour « AAAA-MM-JJ ». */
  agendaDu?(jour: string): string;
  autoriserAgenda(): void;
  /** Health Connect : « absent », « permission » ou « ok ». La lecture répond plus tard, par sante(). */
  santeEtat?(): string;
  santeLire?(): void;
  santeAutoriser?(): void;
  /** L'IA du téléphone. Elle répond plus tard, par ia(). */
  iaVerifier?(): void;
  iaTelecharger?(): void;
  iaDemander?(numero: string, demande: string): void;
  ecouter(langue: string): void;
  arreter(annuler: boolean): void;
  copieLieu(): string | null;
  copieEcrire(journal: string): void;
  copieChoisir(existante: boolean): void;
  /** Ouvre l'appli de mail avec la copie en pièce jointe, chiffrée si elle a un mot de passe. */
  copieEnvoyer?(journal: string): void;
  copieAdopter(): void;
  copieOublier(): void;
  copieChiffree(): string;
  copieChiffrer(motDePasse: string): void;
  copieOuvrir(motDePasse: string): void;
  protection(): string;
  verrouiller(oui: boolean): void;
  identite(): void;
  discretion(oui: boolean): void;
  silencieux?(): boolean;
  /** Rappels : les heures voulues et leurs textes. */
  rappels?(contenu: string): void;
  rappelsPermis?(): boolean;
  rappelsAutoriser?(): void;
  /** Enregistre un fichier CSV là où la personne le choisit. */
  exporter?(nom: string, contenu: string): void;
  /** Imprime la page, ou l'enregistre en PDF. */
  imprimer?(nom: string): void;
  widget?(contenu: string): void;
  /** Faux si l'écran d'accueil ne sait pas poser un widget sur demande. */
  widgetPoser?(grand: boolean): boolean;
}

/** Les fonctions que l'app Android appelle dans la page. */
interface AppelsDuTelephone {
  voix: (type: string, valeur: string | number | null) => void;
  copie: (type: string, texte: string | null) => void;
  verrou: (type: string) => void;
  marges: (hauteurs: string) => void;
  mediaState: (joue: boolean) => void;
  revenir: () => void;
  sante: (releve: string) => void;
  ia: (type: string, valeur: string) => void;
  ouvrirPage: (page: string) => void;
}

declare global {
  interface Window extends Partial<AppelsDuTelephone> {
    Telephone?: Telephone;
  }
}

/** Absent dans la version web (iPhone, ordinateur). */
export const telephone = window.Telephone;
export const DANS_L_APP = /NisshinApp/.test(navigator.userAgent);

export function brancher<N extends keyof AppelsDuTelephone>(nom: N, fn: AppelsDuTelephone[N]) {
  Object.assign(window, { [nom]: fn });
}

// Verrou et copie sont gardés par Android : quand ils changent, on demande aux pages de les relire.
const reglages = creerMagasin({ version: 0 });
export const relireLeTelephone = () => reglages.ecrire({ version: reglages.lire().version + 1 });
export const useTelephone = () => {
  reglages.utiliser();
  return telephone;
};

export interface Protection {
  possible?: boolean;
  verrou?: boolean;
  discret?: boolean;
  /** Vrai si cacher les applis récentes laisse les captures d'écran possibles. */
  captures?: boolean;
}
export const protection = (): Protection => (telephone ? JSON.parse(telephone.protection()) : {});
