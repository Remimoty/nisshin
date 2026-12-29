/* Les instruments, calculés par le téléphone : aucun enregistrement, donc aucun poids. Chacun se joue à un instant t (en
   secondes), à une hauteur en hertz et avec une force de 0 à 1. Aucun ne marque le temps : tout flotte. */

import { entre } from "./hasard";

/** Hauteur d'une note de piano : 60 est le do du milieu, 69 le la à 440 Hz. */
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Un bruit de quelques secondes ; declin : à quelle vitesse il s'éteint (0 : jamais). */
function bruit(son: BaseAudioContext, secondes: number, declin: number, canaux = 1) {
  const tampon = son.createBuffer(canaux, Math.round(secondes * son.sampleRate), son.sampleRate);
  for (let c = 0; c < canaux; c++) {
    const piste = tampon.getChannelData(c);
    for (let i = 0; i < piste.length; i++) piste[i] = entre(-1, 1) * (1 - i / piste.length) ** declin;
  }
  return tampon;
}

export type Instruments = ReturnType<typeof creerInstruments>;

export function creerInstruments(son: BaseAudioContext, sortie: AudioNode) {
  const permanents: AudioScheduledSourceNode[] = [];
  const gain = (valeur: number) => {
    const g = son.createGain();
    g.gain.value = valeur;
    return g;
  };
  const passeBas = (frequence: number) => {
    const f = son.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = frequence;
    f.Q.value = 0.4;
    return f;
  };
  function onde(t: number, duree: number, frequence: number, type: OscillatorType = "sine", desaccord = 0) {
    const o = son.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(frequence, t);
    o.detune.value = desaccord;
    o.start(t);
    o.stop(t + duree);
    return o;
  }

  // Une très grande salle, et un écho lent qui s'assourdit à chaque retour : c'est lui qui fait flotter le piano.
  const salle = son.createConvolver(),
    echo = son.createDelay(2),
    retour = gain(0.42),
    sourdine = passeBas(1500);
  salle.buffer = bruit(son, 4.5, 2.4, 2);
  salle.connect(gain(0.55)).connect(sortie);
  echo.delayTime.value = 0.83;
  echo.connect(sourdine).connect(retour).connect(echo);
  sourdine.connect(gain(0.6)).connect(salle);

  /** Une place sur scène : côté (-1 à gauche, 1 à droite), part directe, part de salle et part d'écho. */
  function place(cote: number, pres: number, loin: number, echos = 0) {
    const entree = gain(1),
      balance = son.createStereoPanner();
    balance.pan.value = cote;
    entree.connect(balance);
    balance.connect(gain(pres)).connect(sortie);
    balance.connect(gain(loin)).connect(salle);
    if (echos) balance.connect(gain(echos)).connect(echo);
    return entree;
  }
  const scene = {
    nappeGauche: place(-0.55, 0.7, 0.5),
    nappeDroite: place(0.55, 0.7, 0.5),
    pianoGauche: place(-0.3, 0.6, 0.8, 0.5),
    pianoDroit: place(0.35, 0.6, 0.8, 0.5),
    violon: place(0.12, 0.55, 0.95, 0.25),
  };

  return {
    /** Une nappe : l'accord gonfle, s'éclaircit, puis se fond dans le suivant. clarte : du feutré (0) au lumineux (1). */
    nappe(t: number, frequences: number[], duree: number, force: number, clarte: number) {
      const fin = duree * 1.5;
      [scene.nappeGauche, scene.nappeDroite].forEach((cote, c) => {
        const volume = son.createGain(),
          voile = passeBas(300);
        volume.gain.setValueAtTime(0, t);
        volume.gain.linearRampToValueAtTime(force * 0.027, t + duree * 0.45);
        volume.gain.setValueAtTime(force * 0.027, t + duree * 0.8);
        volume.gain.linearRampToValueAtTime(0, t + fin);
        voile.frequency.setValueAtTime(280, t);
        voile.frequency.linearRampToValueAtTime(520 + 1100 * clarte, t + duree * (0.55 + c * 0.15));
        voile.frequency.linearRampToValueAtTime(260, t + fin);
        voile.connect(volume).connect(cote);
        // À gauche et à droite, les mêmes notes à peine désaccordées : la nappe paraît large et vivante.
        for (const frequence of frequences)
          for (const ecart of c ? [6, -3] : [-6, 3]) onde(t, fin, frequence, "sawtooth", ecart).connect(voile);
      });
    },

    /** La note grave sous la nappe. L'octave la fait entendre même sur un petit haut-parleur. */
    grave(t: number, frequence: number, duree: number, force: number) {
      const volume = son.createGain();
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(force * 0.048, t + duree * 0.35);
      volume.gain.linearRampToValueAtTime(0, t + duree * 1.3);
      volume.connect(sortie);
      onde(t, duree * 1.3, frequence).connect(volume);
      onde(t, duree * 1.3, frequence * 2)
        .connect(gain(0.35))
        .connect(volume);
    },

    /** Piano synthétique : une onde douce, colorée par une clochette qui disparaît vite, et qui résonne longtemps. */
    piano(t: number, frequence: number, force: number) {
      const duree = Math.min(8, 5 + 300 / frequence),
        volume = son.createGain(),
        clochette = onde(t, duree, frequence * 2),
        eclat = son.createGain();
      volume.gain.setValueAtTime(0.0001, t);
      volume.gain.linearRampToValueAtTime(force * 0.15, t + 0.025);
      volume.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      volume.connect(Math.random() < 0.5 ? scene.pianoGauche : scene.pianoDroit);
      eclat.gain.setValueAtTime(frequence * 0.8 * force, t);
      eclat.gain.exponentialRampToValueAtTime(frequence * 0.03, t + 1.2);
      clochette.connect(eclat);
      for (const ecart of [-4, 4]) {
        const note = onde(t, duree, frequence, "sine", ecart);
        eclat.connect(note.frequency);
        note.connect(volume);
      }
    },

    /** Un violon seul, qui glisse d'une note à l'autre sans jamais relever l'archet. */
    violon(t: number, notes: { frequence: number; duree: number }[], force: number) {
      const total = notes.reduce((somme, n) => somme + n.duree, 0),
        volume = son.createGain(),
        bois = passeBas(1700),
        vibrato = onde(t, total, 5.1),
        ampleur = son.createGain(),
        archets = [-5, 5].map(ecart => onde(t, total, notes[0].frequence, "sawtooth", ecart));
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(force * 0.095, t + Math.min(2.6, total * 0.35));
      volume.gain.setValueAtTime(force * 0.095, t + total * 0.7);
      volume.gain.linearRampToValueAtTime(0, t + total);
      ampleur.gain.setValueAtTime(0, t);
      ampleur.gain.linearRampToValueAtTime(notes[0].frequence * 0.006, t + 2.5);
      vibrato.connect(ampleur);
      for (const archet of archets) {
        ampleur.connect(archet.frequency);
        let ici = t;
        notes.forEach(({ frequence, duree }, i) => {
          if (i) {
            archet.frequency.setValueAtTime(notes[i - 1].frequence, ici - 0.25);
            archet.frequency.exponentialRampToValueAtTime(frequence, ici + 0.2);
          }
          ici += duree;
        });
        archet.connect(bois);
      }
      bois.connect(volume).connect(scene.violon);
    },

    /** Un souffle d'air qui va et vient, tout au fond. */
    air(t: number, force: number) {
      const source = son.createBufferSource(),
        volume = gain(force),
        vague = son.createOscillator(),
        ampleur = gain(force * 0.6);
      source.buffer = bruit(son, 7, 0);
      source.loop = true;
      vague.frequency.value = 0.07;
      vague.connect(ampleur).connect(volume.gain);
      source.connect(passeBas(620)).connect(volume).connect(scene.nappeDroite);
      source.start(t);
      vague.start(t);
      permanents.push(source, vague);
    },

    ranger: () => permanents.forEach(source => source.stop()),
  };
}
