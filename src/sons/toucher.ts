import { journal } from "../outils/journal";
import { telephone } from "../outils/telephone";
import { allumer, eteindreDans } from "./sortie";
import { ambianceEnCours } from "./musique";

/* Un petit son sous le doigt, accordé à « Mouvements ». Se coupe dans les réglages, et avec le mode silencieux. */

/** Une goutte de son : fréquence de départ et d'arrivée, durée, volume. */
interface Goutte {
  de: number;
  a: number;
  duree: number;
  volume: number;
  forme?: OscillatorType;
  retard?: number;
}
const SONS: Record<string, Goutte[]> = {
  // Deux morceaux de bambou qui se touchent.
  encre: [
    { de: 1180, a: 820, duree: 0.05, volume: 0.16, forme: "triangle" },
    { de: 2650, a: 2100, duree: 0.018, volume: 0.05 },
  ],
  // Un signal bref de tableau de bord.
  jarvis: [
    { de: 1760, a: 1760, duree: 0.028, volume: 0.05 },
    { de: 2640, a: 2640, duree: 0.04, volume: 0.035, retard: 0.035 },
  ],
  // Une goutte d'eau.
  organique: [{ de: 420, a: 980, duree: 0.075, volume: 0.13 }],
  classique: [{ de: 760, a: 640, duree: 0.035, volume: 0.09 }],
};

/** Sonne sous le doigt. Un téléphone sans sortie audio disponible reste muet : le son ne doit jamais gêner le toucher. */
export function sonner(grave: boolean) {
  if (journal().clic == "non" || telephone?.silencieux?.()) return;
  try {
    jouer(grave);
  } catch {
    // Pas de son, tant pis.
  }
}

/** grave : un grand bouton, comme une tuile, sonne plus bas et un peu plus fort. */
function jouer(grave: boolean) {
  const son = allumer(),
    // Deux touchers ne sonnent jamais tout à fait pareil.
    hauteur = (grave ? 0.72 : 1) * (0.96 + Math.random() * 0.08);
  for (const { de, a, duree, volume, forme = "sine", retard = 0 } of SONS[journal().mouv || "organique"]) {
    const source = son.createOscillator(),
      enveloppe = son.createGain(),
      t = son.currentTime + retard;
    source.type = forme;
    source.frequency.setValueAtTime(de * hauteur, t);
    source.frequency.exponentialRampToValueAtTime(a * hauteur, t + duree);
    enveloppe.gain.setValueAtTime(0, t);
    enveloppe.gain.linearRampToValueAtTime(volume * (grave ? 1.25 : 1), t + 0.003);
    enveloppe.gain.exponentialRampToValueAtTime(0.0001, t + duree * 1.6);
    source.connect(enveloppe).connect(son.destination);
    source.start(t);
    source.stop(t + duree * 1.6);
  }
  if (!ambianceEnCours()) eteindreDans(1.5);
}
