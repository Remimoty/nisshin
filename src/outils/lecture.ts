import { anglais } from "./langue";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { brancher, telephone } from "./telephone";
import { ambianceEnCours, jouerAmbiance } from "../sons/musique";

/* La voix qui raconte. Sur Android, chaque phrase devient un son, fabriqué sur le téléphone par une voix téléchargée ou par la sienne, et la page
   le joue. Dans un navigateur, c'est lui qui parle. La phrase suivante se prépare pendant que l'on écoute celle d'avant. */

export interface Phrase {
  /** Ce qui s'écrit à l'écran, et se dit. */
  texte: string;
  /** L'endroit de la page dont elle parle. */
  ou: string;
  /** Le détail d'un tableau : sa place en pour cent, et de combien s'en approcher. */
  point?: [number, number, number];
}

export interface Voix {
  cle: string;
  nom: string;
  /** Le fichier à télécharger ; rien pour la voix du téléphone. */
  fichier: string;
  locuteur: number;
  /** En mégaoctets. */
  poids: number;
  langue: "fr" | "en";
}
/** Jessica et Pierre tiennent dans le même fichier. */
export const VOIX: Voix[] = [
  { cle: "jessica", nom: "Jessica", fichier: "upmc", locuteur: 0, poids: 77, langue: "fr" },
  { cle: "pierre", nom: "Pierre", fichier: "upmc", locuteur: 1, poids: 77, langue: "fr" },
  { cle: "claire", nom: "Claire", fichier: "siwis", locuteur: 0, poids: 63, langue: "fr" },
  { cle: "tom", nom: "Tom", fichier: "tom", locuteur: 0, poids: 64, langue: "fr" },
  { cle: "amy", nom: "Amy", fichier: "amy", locuteur: 0, poids: 63, langue: "en" },
  { cle: "ryan", nom: "Ryan", fichier: "ryan", locuteur: 0, poids: 63, langue: "en" },
];
export const TELEPHONE = "telephone";
/** Une voix française ne sait pas lire l'anglais : chaque langue a les siennes. */
export const voixPossibles = () => VOIX.filter(v => v.langue == (anglais() ? "en" : "fr"));
export const voixATelecharger = !!telephone?.paroleVoix;
/** Un navigateur sans voix du tout : il n'y a rien à proposer. */
export const saitParler = () => !!telephone?.paroleDire || "speechSynthesis" in window;

const installees = () => (telephone?.paroleVoix?.() ?? "").split(",").filter(Boolean);
const voix = creerMagasin({
  /** Par langue : « jessica », « telephone », ou rien tant qu'on n'a pas choisi. */
  choix: lireLeChoix(),
  installees: installees(),
  /** Le fichier en route, et où il en est. */
  enRoute: "",
  part: 0,
  echec: false,
});
export const useVoix = voix.utiliser;
function lireLeChoix(): Record<string, string> {
  try {
    const lu = JSON.parse(seRappeler("voixLue") ?? "{}");
    return lu && typeof lu == "object" ? lu : {};
  } catch {
    return {};
  }
}
const langue = () => (anglais() ? "en" : "fr");
export const voixChoisie = () => voix.lire().choix[langue()] as string | undefined;
function retenirLeChoix(cle: string) {
  const choix = { ...voix.lire().choix, [langue()]: cle };
  voix.changer({ choix, echec: false });
  retenir("voixLue", JSON.stringify(choix));
}
/** Choisir une voix absente la télécharge ; elle ne sert qu'une fois arrivée. */
export function choisirLaVoix(cle: string) {
  const v = VOIX.find(x => x.cle == cle);
  if (!v || voix.lire().installees.includes(v.fichier)) return retenirLeChoix(cle);
  if (voix.lire().enRoute) return;
  attendue = cle;
  voix.changer({ enRoute: v.fichier, part: 0, echec: false });
  telephone?.paroleTelecharger?.(v.fichier);
}
let attendue = "";
export const arreterLeTelechargement = () => telephone?.paroleAnnuler?.();
export function effacerLaVoix(fichier: string) {
  telephone?.paroleEffacer?.(fichier);
  if (VOIX.find(v => v.cle == voixChoisie())?.fichier == fichier) retenirLeChoix(TELEPHONE);
}

/* Le lecteur. */
const AU_REPOS = { id: "", phrases: [] as Phrase[], rang: -1, part: 0, pause: false, attente: false, rate: false };
const lecteur = creerMagasin(AU_REPOS);
export const useLecteur = lecteur.utiliser;
/** Un silence entre deux phrases ; plus long après un détail de tableau, le temps de regarder. */
const SILENCE = 380,
  REGARD = 750,
  /** Une voix qui ne répond plus ne bloque pas la page. */
  PATIENCE = 25_000;

const attentes = new Map<number, (son: string | null) => void>();
let numero = 0,
  /** Change à chaque saut : ce qui arrive en retard ne se joue pas. */
  tour = 0,
  sons = new Map<number, Promise<string | null>>(),
  audio: HTMLAudioElement | null = null,
  image = 0,
  musique = false;

/** Ce qu'une voix lit mal : « 7 h 20 », « 12° », et les points qui séparent. */
export const aLire = (texte: string) =>
  anglais()
    ? texte
        .replace(/(\d+) h (\d\d)/g, "$1 hours $2 minutes")
        .replace(/(\d)°/g, "$1 degrees")
        .replace(/ · /g, ", ")
    : texte
        .replace(/(\d+) h (\d\d)/g, (_, h, m) => `${h} heures ${+m || ""}`.trim())
        .replace(/(\d{1,2}):(\d\d)/g, (_, h, m) => `${+h} heures ${+m || ""}`.trim())
        .replace(/(\d+) min\b/g, "$1 minutes")
        .replace(/(\d)°/g, "$1 degrés")
        .replace(/\b1er\b/g, "premier")
        .replace(/[«»]/g, "")
        .replace(/ · /g, ", ");

const fabriquer = (texte: string) =>
  new Promise<string | null>(fin => {
    const n = ++numero,
      v = VOIX.find(x => x.cle == voixChoisie() && voix.lire().installees.includes(x.fichier)),
      trop = setTimeout(() => attentes.get(n)?.(null), PATIENCE);
    attentes.set(n, son => {
      clearTimeout(trop);
      attentes.delete(n);
      fin(son);
    });
    telephone!.paroleDire!(n, aLire(texte), v?.fichier ?? "", v?.locuteur ?? 0, langue());
  });
const sonDe = (rang: number) => {
  const phrase = lecteur.lire().phrases[rang];
  if (!phrase) return;
  if (!sons.has(rang)) sons.set(rang, fabriquer(phrase.texte));
  return sons.get(rang);
};
brancher("parole", (type, valeur) => {
  const [premier, reste = ""] = valeur.split(" ", 2);
  if (type == "son") attentes.get(+premier)?.(reste);
  else if (type == "rate") attentes.get(+premier)?.(null);
  else if (type == "avance") voix.changer({ part: +reste / 100 });
  else if (type == "installee") {
    voix.changer({ installees: [...new Set([...installees(), premier])], enRoute: "", part: 0 });
    if (attendue) retenirLeChoix(attendue);
  } else if (type == "effacee") voix.changer({ installees: installees().filter(f => f != premier) });
  else voix.changer({ enRoute: "", part: 0, echec: type == "echec" });
});

const enAdresse = (son: string) =>
  URL.createObjectURL(new Blob([Uint8Array.from(atob(son), c => c.charCodeAt(0))], { type: "audio/wav" }));
function taire() {
  cancelAnimationFrame(image);
  if (audio) {
    audio.onended = audio.onerror = null;
    audio.pause();
    URL.revokeObjectURL(audio.src);
  }
  audio = null;
  if (!telephone?.paroleDire) window.speechSynthesis?.cancel();
}

async function dire(rang: number) {
  const ici = ++tour;
  taire();
  const phrase = lecteur.lire().phrases[rang];
  if (!phrase) return arreter();
  lecteur.changer({ rang, part: 0, pause: false, attente: true });
  const suivant = () => setTimeout(() => ici == tour && void dire(rang + 1), phrase.point ? REGARD : SILENCE);
  if (!telephone?.paroleDire) return parlerSansAndroid(phrase, ici, suivant);
  const son = await sonDe(rang);
  if (ici != tour) return;
  // La voix n'a rien rendu : la phrase reste à lire, le temps qu'il faut, et l'on continue.
  if (!son) {
    lecteur.changer({ attente: false, rate: true, part: 1 });
    return void setTimeout(suivant, phrase.texte.length * 55);
  }
  const lu = new Audio(enAdresse(son));
  audio = lu;
  lu.onended = suivant;
  lu.onerror = suivant;
  lecteur.changer({ attente: false, rate: false });
  void sonDe(rang + 1);
  if (!lecteur.lire().pause) await lu.play().catch(() => {});
  const suivre = () => {
    if (ici != tour) return;
    lecteur.changer({ part: Math.min(1, lu.currentTime / (lu.duration || 1)) });
    image = requestAnimationFrame(suivre);
  };
  suivre();
}
/** Le navigateur parle lui-même, et ne dit pas où il en est : on l'estime. */
function parlerSansAndroid(phrase: Phrase, ici: number, suivant: () => void) {
  const mots = new SpeechSynthesisUtterance(aLire(phrase.texte)),
    duree = phrase.texte.length * 68;
  let ecoule = 0,
    avant = performance.now(),
    fini = false;
  mots.lang = anglais() ? "en-US" : "fr-FR";
  const finir = () => {
    if (fini || ici != tour) return;
    fini = true;
    lecteur.changer({ part: 1 });
    suivant();
  };
  mots.onend = finir;
  speechSynthesis.speak(mots);
  lecteur.changer({ attente: false });
  const suivre = () => {
    if (ici != tour || fini) return;
    const t = performance.now();
    if (!lecteur.lire().pause) ecoule += t - avant;
    avant = t;
    lecteur.changer({ part: Math.min(0.98, ecoule / duree) });
    // Sans voix installée, certains navigateurs ne disent jamais qu'ils ont fini.
    if (ecoule > duree * 2) return finir();
    image = requestAnimationFrame(suivre);
  };
  suivre();
}

export function raconter(id: string, phrases: Phrase[]) {
  if (!phrases.length) return;
  telephone?.paroleOublier?.(numero + 1);
  sons = new Map();
  // Deux choses à la fois ne s'écoutent pas. Elle reprend après.
  musique = ambianceEnCours();
  if (musique) jouerAmbiance(false);
  lecteur.ecrire({ ...AU_REPOS, id, phrases });
  void dire(0);
}
export function arreter() {
  if (!lecteur.lire().id) return;
  tour++;
  taire();
  telephone?.paroleOublier?.(numero + 1);
  telephone?.paroleFinie?.();
  lecteur.ecrire(AU_REPOS);
  if (musique) jouerAmbiance(true);
  musique = false;
}
export function pauser() {
  const pause = !lecteur.lire().pause;
  lecteur.changer({ pause });
  if (telephone?.paroleDire) void (pause ? audio?.pause() : audio?.play().catch(() => {}));
  else if (pause) speechSynthesis.pause();
  else speechSynthesis.resume();
}
/** Va à ce dont parle la suite, pas à la phrase suivante. */
export function passer() {
  const { phrases, rang } = lecteur.lire();
  let n = rang + 1;
  while (phrases[n] && phrases[n].ou == phrases[rang].ou) n++;
  void dire(n);
}
export function allerA(ou: string) {
  const n = lecteur.lire().phrases.findIndex(p => p.ou == ou);
  if (n >= 0) void dire(n);
}
// L'app passe derrière : elle ne parle pas toute seule dans la poche.
addEventListener("visibilitychange", () => {
  const { id, pause } = lecteur.lire();
  if (document.hidden && id && !pause) pauser();
});
