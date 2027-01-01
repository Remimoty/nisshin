import { creerMagasin } from "./magasin";

/** Ce que l'app Android met à disposition de la page (classe Telephone de MainActivity.java). */
interface Telephone {
  barres(rouge: number, vert: number, bleu: number, clair: boolean): void;
  /** Hauteur des barres du haut et du bas, que le fond de la page remplit : « 24,16 ». */
  marges?(): string;
  agenda(): string;
  /** Les événements d'un jour « AAAA-MM-JJ ». */
  agendaDu?(jour: string): string;
  /** Ceux d'une période, avec leur numéro. */
  agendaEntre?(du: string, au: string): string;
  /** Ouvre l'appli d'agenda sur un événement à enregistrer. */
  agendaAjouter?(titre: string, debut: number, fin: number, jour: boolean): void;
  autoriserAgenda(): void;
  /** Health Connect : « absent », « permission » ou « ok ». La lecture répond plus tard, par sante(). */
  santeEtat?(): string;
  santeLire?(): void;
  santeAutoriser?(): void;
  /** L'accès à l'alimentation, venu après les autres. */
  santeRepas?(): boolean;
  /** L'IA du téléphone. Elle répond plus tard, par ia(). */
  iaVerifier?(): void;
  iaTelecharger?(): void;
  iaDemander?(numero: string, demande: string): void;
  /** Le traducteur du téléphone, vers le japonais. Il répond plus tard, par traducteur(). */
  traduireVerifier?(depuis: string): void;
  traduire?(numero: string, texte: string, depuis: string): void;
  ecouter(langue: string): void;
  arreter(annuler: boolean): void;
  copieLieu(): string | null;
  copieEcrire(journal: string): void;
  /** Relit la copie, où l'ordinateur a pu écrire. Répond par copie() : relu, pareil, relireCle ou relireRate. */
  copieRelire?(motDePasse: string): void;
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
  /** Les notifications ludiques : les questions à venir, et ce qui a été répondu. */
  ludique?(contenu: string): void;
  ludiqueReponses?(): string;
  ludiqueRepondre?(question: string, reponse: number): void;
  /** Répondu à « On continue ? » : « 1 », une par jour ; « 2 », on arrête ; vide, rien de neuf. */
  ludiqueLasse?(): string;
  /** La voix qui raconte. paroleVoix : les fichiers déjà là, séparés par des virgules. Tout le reste répond plus tard, par parole(). */
  paroleVoix?(): string;
  paroleTelecharger?(fichier: string): void;
  paroleAnnuler?(): void;
  paroleEffacer?(fichier: string): void;
  /** fichier vide : la voix du téléphone. */
  paroleDire?(numero: number, texte: string, fichier: string, locuteur: number, langue: string): void;
  /** Ce qui a été demandé avant ce numéro ne sert plus. */
  paroleOublier?(numero: number): void;
  paroleFinie?(): void;
  /** Les pastilles NFC : « absent », « coupe » ou « ok ». Écrire répond plus tard, par pastille(). */
  nfcEtat?(): string;
  nfcEcrire?(identifiant: string): void;
  nfcAnnuler?(): void;
  nfcReglages?(): void;
  /** Ce que les pastilles savent faire : ce que dit Android quand on y pose le téléphone. */
  nfcPreparer?(contenu: string): void;
  /** Ce qui a été touché, dans l'ordre : [{t, id}]. */
  nfcTouches?(): string;
  rappelsPermis?(): boolean;
  rappelsAutoriser?(): void;
  /** Enregistre un fichier CSV là où la personne le choisit. */
  exporter?(nom: string, contenu: string): void;
  /** Range une vidéo dans la galerie, par morceaux : « debut » (nom, type), « suite » (base 64), « fin ». */
  videoMorceau?(etape: string, contenu: string, type: string): boolean;
  /** Temps d'écran : « absent », « permission » ou « ok ». La lecture répond plus tard, par ecran(). */
  ecranEtat?(): string;
  ecranLire?(): void;
  ecranAutoriser?(): void;
  /** Les fiches de réglages d'Android pour cette app. */
  ouvrirSesReglages?(): void;
  /** Imprime la page, ou l'enregistre en PDF. */
  imprimer?(nom: string): void;
  /** Vrai si TalkBack, ou un autre lecteur d'écran, est allumé. */
  lecteurDEcran?(): boolean;
  widget?(contenu: string): void;
  /** Faux si l'écran d'accueil ne sait pas poser un widget sur demande. */
  widgetPoser?(grand: boolean): boolean;
  /** Les widgets composés par la personne, puis en poser un. */
  widgetMiens?(contenu: string): void;
  widgetPoserMien?(id: string, forme: string): boolean;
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
  ecran: (minutes: string) => void;
  ia: (type: string, valeur: string) => void;
  traducteur: (type: string, valeur: string) => void;
  ouvrirPage: (page: string) => void;
  parole: (type: string, valeur: string) => void;
  /** Une pastille NFC écrite, ou pourquoi elle ne l'est pas. */
  pastille: (type: string) => void;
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
