import type { CleDUnivers } from "../outils/univers";
import { TRAITS } from "../animations/kanji";
import { journal } from "../outils/journal";
import { telephone } from "../outils/telephone";
import { entre } from "./hasard";
import { allumer, eteindreDans } from "./sortie";

/* Le son de l'ouverture : chaque geste de l'image a le sien, calculé par le téléphone. Bas, court, et muet en silencieux. */

export type Scene = "eveil" | "daruma" | "encre" | "jarvis" | "organique" | "classique" | CleDUnivers;

/** Les gestes, à jouer dans une sortie donnée. t est en secondes depuis le début de la scène. */
function creerGestes(son: BaseAudioContext, sortie: AudioNode, depart: number) {
  const souffle = son.createBuffer(1, son.sampleRate * 2, son.sampleRate),
    piste = souffle.getChannelData(0);
  for (let i = 0; i < piste.length; i++) piste[i] = entre(-1, 1);
  /** Un geste déjà passé, si le son a tardé à s'allumer, ne se joue pas en retard. */
  const quand = (t: number) => (depart + t < son.currentTime - 0.02 ? null : Math.max(depart + t, son.currentTime));
  const enveloppe = (t: number, monte: number, tient: number, volume: number) => {
    const g = son.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + monte);
    g.gain.exponentialRampToValueAtTime(0.0001, t + monte + tient);
    g.connect(sortie);
    return g;
  };
  /** Un pinceau, une paille, un courant d'air : du bruit dont la hauteur glisse. */
  const frotter = (t: number, duree: number, de: number, a: number, volume: number, grain = 1.2) => {
    const d = quand(t);
    if (d == null) return;
    const source = son.createBufferSource(),
      filtre = son.createBiquadFilter();
    source.buffer = souffle;
    source.loop = true;
    filtre.type = "bandpass";
    filtre.Q.value = grain;
    filtre.frequency.setValueAtTime(de, d);
    filtre.frequency.exponentialRampToValueAtTime(a, d + duree);
    source.connect(filtre).connect(enveloppe(d, duree * 0.35, duree * 0.75, volume * 3.4));
    source.start(d, Math.random());
    source.stop(d + duree * 1.2);
  };
  const note = (
    d: number,
    de: number,
    a: number,
    duree: number,
    monte: number,
    volume: number,
    forme: OscillatorType = "sine",
  ) => {
    const o = son.createOscillator();
    o.type = forme;
    o.frequency.setValueAtTime(de, d);
    if (a != de) o.frequency.exponentialRampToValueAtTime(a, d + Math.min(duree, 0.25));
    o.connect(enveloppe(d, monte, duree, volume));
    o.start(d);
    o.stop(d + monte + duree + 0.05);
  };
  return {
    frotter,
    /** Du bois sur du bois. */
    toc(t: number, hauteur: number, volume: number) {
      const d = quand(t);
      if (d == null) return;
      note(d, hauteur * 1.5, hauteur, 0.09, 0.002, volume, "triangle");
      frotter(t, 0.03, hauteur * 5, hauteur * 3, volume * 0.5, 0.8);
    },
    /** Une goutte. */
    goutte(t: number, de: number, a: number, volume: number) {
      const d = quand(t);
      if (d != null) note(d, de, a, 0.16, 0.006, volume);
    },
    /** Un bol chantant : ses partiels ne sont pas justes entre eux, et les plus hauts s'éteignent les premiers. */
    bol(t: number, frequence: number, volume: number, duree = 2.6) {
      const d = quand(t);
      if (d == null) return;
      for (const [rapport, part, tenue] of [
        [1, 1, 1],
        [1.004, 0.6, 0.95],
        [2.71, 0.34, 0.55],
        [5.15, 0.12, 0.28],
      ])
        note(d, frequence * rapport, frequence * rapport, duree * tenue, 0.012, volume * part * 0.8);
    },
    /** Une corde pincée, douce. */
    corde(t: number, frequence: number, volume: number) {
      const d = quand(t);
      if (d == null) return;
      note(d, frequence, frequence, 0.9, 0.004, volume, "triangle");
      note(d, frequence * 2, frequence * 2, 0.4, 0.004, volume * 0.3);
    },
  };
}
type Gestes = ReturnType<typeof creerGestes>;

/** Une gamme japonaise, sans demi-ton qui frotte : ré, fa, sol, la, do. */
const GAMME = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46];

/** Les instants sont ceux des dessins : logos/Eveil.tsx, logos/Daruma.tsx, OuvertureEncre.tsx, OuvertureJarvis.tsx, Ouverture.tsx. */
export const SCENES: Record<Scene, (g: Gestes) => void> = {
  // Le rond paraît, le chapeau tombe, se relève, et l'anneau se peint.
  eveil(g) {
    g.goutte(0.08, 196, 294, 0.16);
    g.frotter(0.55, 0.36, 2400, 700, 0.05);
    g.toc(0.86, 300, 0.26);
    g.frotter(1.3, 0.5, 600, 1900, 0.035);
    g.frotter(1.7, 0.85, 900, 2600, 0.085, 0.9);
    g.bol(2.02, GAMME[0], 0.11);
    g.bol(2.12, GAMME[3], 0.05, 2.2);
  },
  // Il bascule, de moins en moins, se redresse, et son second œil se peint.
  daruma(g) {
    [0.2, 0.51, 0.81, 1.12, 1.42].forEach((t, i) => g.toc(t, 270 + 30 * (i % 2), 0.24 * 0.68 ** i));
    g.frotter(1.95, 0.3, 1200, 2300, 0.07);
    g.bol(2.22, GAMME[1], 0.12);
  },
  // Un ensō d'un seul geste, les traits un à un, et le sceau.
  encre(g) {
    g.frotter(0.3, 1, 700, 2400, 0.09, 0.9);
    TRAITS.forEach((_, i) => g.frotter(1.15 + i * 0.085, 0.12, 1500 + 260 * (i % 4), 2300, 0.035));
    const sceau = 1.15 + TRAITS.length * 0.085 + 0.46;
    g.toc(sceau, 200, 0.28);
    g.bol(sceau + 0.04, GAMME[0], 0.1);
  },
  // Les grains tournoient, s'assemblent, et le nom se déchiffre.
  jarvis(g) {
    for (let i = 0; i < 16; i++) g.goutte(0.12 + i * 0.09, 900 + 90 * i, 1000 + 95 * i, 0.018);
    g.frotter(0.1, 1.5, 300, 2600, 0.04, 2);
    for (let i = 0; i < 7; i++) g.corde(1.35 + i * 0.09, GAMME[i], 0.045);
    g.bol(1.95, GAMME[3], 0.08, 1.8);
  },
  // Le soleil jaillit comme une goutte, puis les lettres sautent.
  organique(g) {
    g.goutte(0.02, 180, 420, 0.2);
    g.goutte(0.3, 300, 520, 0.09);
    g.frotter(0.35, 0.8, 500, 1500, 0.03);
    for (let i = 0; i < 7; i++) g.corde(1.38 + i * 0.05, GAMME[i], 0.06);
  },
  // Le pinceau descend, puis le sceau se pose.
  sumi(g) {
    g.frotter(0.15, 0.75, 700, 2400, 0.085, 0.9);
    g.toc(1.02, 190, 0.3);
    g.bol(1.06, GAMME[0], 0.1, 2.2);
  },
  // Les anneaux s'allument l'un après l'autre.
  veille(g) {
    [0.1, 0.38, 0.66].forEach((t, i) => g.goutte(t, 420 + 160 * i, 440 + 170 * i, 0.05));
    g.frotter(0.1, 1, 300, 2200, 0.025, 2);
    g.bol(1.05, GAMME[3], 0.07, 1.6);
  },
  // Le projecteur démarre, et le clap tombe.
  generique(g) {
    for (let i = 0; i < 18; i++) g.toc(0.05 + i * 0.055, 420 + 40 * (i % 2), 0.03);
    g.toc(1.12, 520, 0.3);
  },
  // Trois pas sur le sentier, puis on arrive.
  courbes(g) {
    [0.2, 0.55, 0.9].forEach((t, i) => g.frotter(t, 0.12, 900, 400 + 80 * i, 0.06, 1.2));
    g.corde(1.15, GAMME[3], 0.08);
    g.corde(1.27, GAMME[5], 0.08);
  },
  // L'interrupteur, le souffle de l'ampli, et un accord de puissance.
  pedalier(g) {
    g.toc(0.3, 260, 0.26);
    g.frotter(0.35, 1.1, 120, 160, 0.03, 2);
    [73.42, 110, 146.83, 220].forEach((f, i) => g.corde(0.85 + i * 0.025, f, 0.1));
  },
  classique(g) {
    g.bol(0.25, GAMME[0], 0.09);
    g.bol(1.2, GAMME[3], 0.09);
  },
};

/** Joue une scène dans n'importe quelle sortie ; sert aussi à l'écouter sans téléphone. */
export function jouerLaScene(son: BaseAudioContext, scene: Scene, depart: number) {
  const volume = son.createGain(),
    limite = son.createDynamicsCompressor();
  volume.connect(limite).connect(son.destination);
  SCENES[scene](creerGestes(son, volume, depart));
  return volume;
}

/** Un navigateur attend un premier toucher avant de laisser sonner : passé ce délai, l'ouverture reste muette. */
const PATIENCE = 400;
/** Rend de quoi se taire en douceur, si l'on touche l'écran pour passer. */
export function sonnerLOuverture(scene: Scene): () => void {
  if (journal().intro == "non" || telephone?.silencieux?.()) return () => {};
  let volume: GainNode | undefined,
    passee = false;
  const debut = performance.now();
  void (async () => {
    try {
      const son = allumer();
      if (son.state != "running") await Promise.race([son.resume(), new Promise(fin => setTimeout(fin, PATIENCE))]);
      if (passee || son.state != "running") return;
      volume = jouerLaScene(son, scene, son.currentTime - (performance.now() - debut) / 1000);
      eteindreDans(6);
    } catch {
      // Pas de sortie audio : tant pis.
    }
  })();
  return () => {
    passee = true;
    if (!volume) return;
    const t = volume.context.currentTime;
    volume.gain.setTargetAtTime(0, t, 0.35);
  };
}
