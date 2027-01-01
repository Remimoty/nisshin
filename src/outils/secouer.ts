import { bonJour } from "./souvenirs";
import { aujourdhui, decaler } from "./dates";
import { reponses, type Journal } from "./journal";

/* Secouer le téléphone fait tomber un souvenir : une photo, une phrase, une voix. Seulement des bons, et pas trop frais. Le téléphone
   n'écoute ses mouvements que quand l'app est à l'écran. */

export interface SouvenirTire {
  jour: string;
  phrases: string[];
}
/** En dessous, ce serait toujours le même. */
export const ASSEZ = 10;
const AGE = 21;

const phrasesDe = (j: Journal, jour: string) =>
  [
    ...[reponses(j, jour, "men")["Petit bonheur du jour"], reponses(j, jour, "bil")["Meilleur moment"]],
    ...[reponses(j, jour, "bil")["Ce dont je suis fier"], ...(j.told?.[jour] ?? []).map(r => r.x)],
  ].filter((x): x is string => typeof x == "string" && x.trim().length > 3);

/** Les jours qui ont quelque chose à montrer, et qu'on relit volontiers. */
export function banque(j: Journal, photos: Record<string, string>, voix: Record<string, unknown>) {
  const fin = decaler(aujourdhui(), -AGE);
  return [...new Set([...Object.keys(j.d), ...Object.keys(photos), ...Object.keys(voix)])].filter(
    jour => jour <= fin && bonJour(j, jour) && (photos[jour] || voix[jour] || phrasesDe(j, jour).length > 0),
  );
}
/** Un au hasard, jamais deux fois de suite. Une photo tombe plus souvent qu'une phrase seule. */
export function tirerUnSouvenir(
  j: Journal,
  jours: string[],
  photos: Record<string, string>,
  sauf?: string,
): SouvenirTire {
  const urne = jours.filter(d => d != sauf).flatMap(d => (photos[d] ? [d, d, d] : [d])),
    jour = urne[Math.floor(Math.random() * urne.length)];
  return { jour, phrases: [...new Set(phrasesDe(j, jour))].slice(0, 2) };
}

/** Trois secousses franches en moins d'une seconde : marcher ou poser le téléphone n'en fait pas autant. */
const FORCE = 15,
  SECOUSSES = 3,
  FENETRE = 900,
  REPOS = 1_800;
export function ecouterLesSecousses(tomber: () => void) {
  let coups: number[] = [],
    sens = 0,
    calme = 0;
  const bouger = ({ acceleration: a, accelerationIncludingGravity: g, timeStamp: t }: DeviceMotionEvent) => {
    const axes = a?.x != null ? [a.x, a.y, a.z] : g?.x != null ? [g.x, g.y, (g.z ?? 0) - 9.8] : null;
    if (!axes || t < calme) return;
    const fort = axes.map(x => x ?? 0).reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
    // Une secousse est un aller, puis un retour : le même élan ne compte qu'une fois.
    if (Math.abs(fort) < FORCE || Math.sign(fort) == sens) return;
    sens = Math.sign(fort);
    coups = [...coups.filter(c => t - c < FENETRE), t];
    if (coups.length < SECOUSSES) return;
    coups = [];
    calme = t + REPOS;
    tomber();
  };
  addEventListener("devicemotion", bouger);
  return () => removeEventListener("devicemotion", bouger);
}
/** Safari redemande la permission à chaque ouverture : sur iPhone, ce serait une corvée, alors il n'y en a pas. */
export const peutSecouer =
  typeof DeviceMotionEvent != "undefined" &&
  navigator.maxTouchPoints > 0 &&
  !/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
