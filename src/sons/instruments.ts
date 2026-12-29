import { entre, parfois } from "./hasard";

/* Les instruments, calculés par le téléphone : aucun enregistrement, donc aucun poids. Chacun se joue à un instant t (en
   secondes), à une hauteur en hertz et avec une force de 0 à 1. */

/** Hauteur d'une note de piano : 60 est le do du milieu, 69 le la à 440 Hz. */
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const demiTons = (n: number) => 2 ** (n / 12);

/** Un bruit de quelques secondes ; declin : à quelle vitesse il s'éteint (0 : jamais). */
function bruit(son: BaseAudioContext, secondes: number, declin: number, canaux = 1) {
  const tampon = son.createBuffer(canaux, Math.round(secondes * son.sampleRate), son.sampleRate);
  for (let c = 0; c < canaux; c++) {
    const piste = tampon.getChannelData(c);
    for (let i = 0; i < piste.length; i++) piste[i] = entre(-1, 1) * (1 - i / piste.length) ** declin;
  }
  return tampon;
}

/** Nombre d'échantillons dans un tour de corde. */
const tourDeCorde = (son: BaseAudioContext, frequence: number) => Math.round(son.sampleRate / frequence - 0.5);

/** Une corde pincée (méthode de Karplus-Strong) : un bruit bref qui tourne en boucle et s'adoucit à chaque tour. */
function corde(son: BaseAudioContext, frequence: number) {
  const tour = tourDeCorde(son, frequence),
    tampon = son.createBuffer(1, Math.round(son.sampleRate * 3.6), son.sampleRate),
    piste = tampon.getChannelData(0),
    // Une corde grave tient plus longtemps qu'une aiguë.
    tenue = 0.9985 - frequence / 260_000;
  let doux = 0;
  for (let i = 0; i < tour; i++) piste[i] = doux = doux * 0.45 + entre(-1, 1) * 0.55;
  // Centré sur zéro : la boucle garderait sinon un grondement grave.
  const milieu = piste.subarray(0, tour).reduce((somme, x) => somme + x, 0) / tour;
  for (let i = 0; i < tour; i++) piste[i] -= milieu;
  for (let i = tour; i < piste.length; i++)
    piste[i] = tenue * 0.5 * (piste[i - tour] + piste[Math.max(0, i - tour - 1)]);
  // Les derniers instants s'effacent, pour finir sans claquement.
  const fin = son.sampleRate * 0.4;
  for (let i = 0; i < fin; i++) piste[piste.length - 1 - i] *= i / fin;
  return tampon;
}

export type Instruments = ReturnType<typeof creerInstruments>;

export function creerInstruments(son: BaseAudioContext, sortie: AudioNode) {
  const salle = son.createConvolver(),
    retour = son.createGain(),
    cordes = new Map<number, AudioBuffer>(),
    air = bruit(son, 2, 0),
    permanents: AudioScheduledSourceNode[] = [];
  // La salle : un écho long et doux, où chaque instrument est plus ou moins loin.
  salle.buffer = bruit(son, 3, 2.8, 2);
  retour.gain.value = 0.5;
  salle.connect(retour).connect(sortie);

  /** Une place sur scène : volume, côté (-1 à gauche, 1 à droite) et éloignement dans la salle. */
  function place(cote: number, loin: number) {
    const volume = son.createGain(),
      balance = son.createStereoPanner(),
      envoi = son.createGain();
    balance.pan.value = cote;
    envoi.gain.value = loin;
    volume.connect(balance);
    balance.connect(sortie);
    balance.connect(envoi).connect(salle);
    return volume;
  }
  const scene = {
    koto: place(-0.18, 0.75),
    guitare: place(-0.25, 0.55),
    flute: place(0.22, 0.9),
    cloche: place(0.05, 1),
    cordesFrottees: place(0.15, 0.8),
    basse: place(0, 0.05),
    tambours: place(0, 0.4),
    batterie: place(0.08, 0.15),
    claviers: place(0.2, 0.4),
  };

  /** Une enveloppe : monte en « attaque », puis redescend jusqu'à la fin. */
  function enveloppe(t: number, attaque: number, duree: number, force: number) {
    const volume = son.createGain();
    volume.gain.setValueAtTime(0.0001, t);
    volume.gain.linearRampToValueAtTime(force, t + attaque);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    return volume;
  }
  function filtre(type: BiquadFilterType, frequence: number, q = 0.7) {
    const f = son.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequence;
    f.Q.value = q;
    return f;
  }
  function onde(t: number, duree: number, frequence: number, type: OscillatorType = "sine") {
    const o = son.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(frequence, t);
    o.start(t);
    o.stop(t + duree);
    return o;
  }
  function souffleDAir(t: number, duree: number) {
    const source = son.createBufferSource();
    source.buffer = air;
    source.loop = true;
    source.start(t, entre(0, 1.5));
    source.stop(t + duree);
    return source;
  }

  function pincer(t: number, frequence: number, force: number, ou: AudioNode, clarte: number, appuyer: number) {
    const cle = Math.round(frequence * 10),
      source = son.createBufferSource(),
      volume = son.createGain();
    if (!cordes.has(cle)) cordes.set(cle, corde(son, frequence));
    source.buffer = cordes.get(cle)!;
    // La corde calculée tombe un peu à côté de la note : on la rejoue à la bonne vitesse.
    const juste = (frequence * (tourDeCorde(son, frequence) + 0.5)) / son.sampleRate;
    source.playbackRate.setValueAtTime(juste, t);
    // La main gauche appuie sur la corde : la note monte, puis revient.
    if (parfois(appuyer)) {
      source.playbackRate.setValueAtTime(juste, t + 0.28);
      source.playbackRate.linearRampToValueAtTime(juste * demiTons(1), t + 0.5);
      source.playbackRate.linearRampToValueAtTime(juste, t + 1.1);
    }
    volume.gain.value = force * 0.5;
    source
      .connect(filtre("lowpass", clarte * (0.4 + force * 0.8)))
      .connect(volume)
      .connect(ou);
    source.start(t);
  }

  return {
    koto: (t: number, frequence: number, force: number) => pincer(t, frequence, force, scene.koto, 3400, 0.16),
    /** Guitare au son clair, plus ronde que le koto. */
    guitare: (t: number, frequence: number, force: number) => pincer(t, frequence, force, scene.guitare, 2300, 0),

    /** Flûte de bambou : la note arrive par en dessous, et ne tremble qu'à la fin. */
    flute(t: number, frequence: number, duree: number, force = 1) {
      const volume = son.createGain(),
        vibrato = onde(t, duree, 4.6),
        ampleur = son.createGain();
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(0.05 * force, t + duree * 0.35);
      volume.gain.linearRampToValueAtTime(0.036 * force, t + duree * 0.7);
      volume.gain.linearRampToValueAtTime(0, t + duree);
      volume.connect(scene.flute);
      ampleur.gain.setValueAtTime(0, t);
      ampleur.gain.linearRampToValueAtTime(frequence * 0.011, t + duree * 0.8);
      vibrato.connect(ampleur);
      for (const [harmonique, part] of [
        [1, 1],
        [2, 0.16],
        [3, 0.07],
      ]) {
        const tube = onde(t, duree, frequence * harmonique * 0.965),
          dosage = son.createGain();
        tube.frequency.exponentialRampToValueAtTime(frequence * harmonique, t + 0.35);
        ampleur.connect(tube.frequency);
        dosage.gain.value = part;
        tube.connect(dosage).connect(volume);
      }
      const dosage = son.createGain();
      dosage.gain.value = 0.22;
      souffleDAir(t, duree)
        .connect(filtre("bandpass", frequence * 2.1, 2.5))
        .connect(dosage)
        .connect(volume);
    },

    /** Cloche : ses harmoniques ne tombent pas juste, c'est ce qui la rend cloche. */
    cloche(t: number, frequence: number) {
      for (const [part, force, duree] of [
        [1, 0.05, 9],
        [2.71, 0.026, 6],
        [5.18, 0.012, 3],
        [8.2, 0.005, 1.6],
      ])
        onde(t, duree, frequence * part)
          .connect(enveloppe(t, 0.008, duree, force))
          .connect(scene.cloche);
    },

    /** Un accord de violons, qui gonfle et s'efface dans le suivant. */
    cordesFrottees(t: number, frequences: number[], duree: number, force: number) {
      const volume = son.createGain(),
        sourdine = filtre("lowpass", 500);
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(force * 0.05, t + duree * 0.4);
      volume.gain.setValueAtTime(force * 0.05, t + duree * 0.65);
      volume.gain.linearRampToValueAtTime(0, t + duree * 1.25);
      sourdine.frequency.setValueAtTime(420, t);
      sourdine.frequency.linearRampToValueAtTime(700 + 900 * force, t + duree * 0.6);
      sourdine.frequency.linearRampToValueAtTime(420, t + duree * 1.25);
      sourdine.connect(volume).connect(scene.cordesFrottees);
      // Deux violons par note, à peine désaccordés : c'est leur battement qui fait l'épaisseur.
      for (const frequence of frequences)
        for (const ecart of [-1, 1])
          onde(t, duree * 1.25, frequence * (1 + ecart * 0.0028), "sawtooth").connect(sourdine);
    },

    basse(t: number, frequence: number, duree: number, force: number) {
      const volume = enveloppe(t, 0.02, duree, force * 0.24);
      volume.connect(scene.basse);
      onde(t, duree, frequence).connect(volume);
      // Un peu d'octave, sans quoi un petit haut-parleur de téléphone ne la ferait pas entendre.
      const octave = son.createGain();
      octave.gain.value = 0.3;
      onde(t, duree, frequence * 2, "triangle")
        .connect(octave)
        .connect(volume);
    },

    /** Grand tambour : la peau descend en frappant. grave : le plus gros ; sinon, le petit qui lui répond. */
    taiko(t: number, force: number, grave: boolean) {
      const depart = grave ? 118 : 215,
        duree = grave ? 1.1 : 0.45,
        peau = onde(t, duree, depart);
      peau.frequency.exponentialRampToValueAtTime(depart * 0.5, t + 0.16);
      peau.connect(enveloppe(t, 0.004, duree, force * 0.42)).connect(scene.tambours);
      souffleDAir(t, 0.09)
        .connect(filtre("lowpass", grave ? 900 : 1900))
        .connect(enveloppe(t, 0.002, 0.08, force * 0.22))
        .connect(scene.tambours);
    },
    /** Les baguettes sur le bord du tambour. */
    baguettes: (t: number, force: number) =>
      void souffleDAir(t, 0.05)
        .connect(filtre("bandpass", 2300, 5))
        .connect(enveloppe(t, 0.001, 0.045, force * 0.34))
        .connect(scene.tambours),

    grosseCaisse(t: number, force: number) {
      const peau = onde(t, 0.32, 105);
      peau.frequency.exponentialRampToValueAtTime(46, t + 0.09);
      peau.connect(enveloppe(t, 0.004, 0.3, force * 0.42)).connect(scene.batterie);
    },
    /** Un balai sur la caisse claire. */
    balai: (t: number, force: number) =>
      void souffleDAir(t, 0.26)
        .connect(filtre("bandpass", 1700, 0.8))
        .connect(enveloppe(t, 0.012, 0.24, force * 0.13))
        .connect(scene.batterie),
    cymbale: (t: number, force: number) =>
      void souffleDAir(t, 0.08)
        .connect(filtre("highpass", 7200))
        .connect(enveloppe(t, 0.002, 0.07, force * 0.07))
        .connect(scene.batterie),

    /** Piano électrique : une onde pure, colorée par une petite clochette au début de la note. */
    piano(t: number, frequence: number, duree: number, force: number) {
      const note = onde(t, duree, frequence),
        clochette = onde(t, duree, frequence * 2),
        eclat = son.createGain();
      eclat.gain.setValueAtTime(frequence * 0.9 * force, t);
      eclat.gain.exponentialRampToValueAtTime(frequence * 0.05, t + 0.9);
      clochette.connect(eclat).connect(note.frequency);
      note.connect(enveloppe(t, 0.012, duree, force * 0.075)).connect(scene.claviers);
    },

    /** Un fond qui respire pendant tout le morceau : quelques notes graves, et un peu de vent. */
    fond(t: number, frequences: number[], vent: number) {
      const respirer = (milieu: number, rythme: number) => {
        const volume = son.createGain(),
          vague = son.createOscillator(),
          ampleur = son.createGain();
        volume.gain.value = milieu;
        vague.frequency.value = rythme;
        ampleur.gain.value = milieu * 0.55;
        vague.connect(ampleur).connect(volume.gain);
        volume.connect(sortie);
        vague.start(t);
        permanents.push(vague);
        return volume;
      };
      frequences.forEach((frequence, i) => {
        const bourdon = son.createOscillator();
        bourdon.frequency.value = frequence;
        bourdon.connect(respirer(0.028 - i * 0.008, 0.045 + i * 0.021));
        bourdon.start(t);
        permanents.push(bourdon);
      });
      const feuillage = son.createBufferSource();
      feuillage.buffer = bruit(son, 7, 0);
      feuillage.loop = true;
      feuillage.connect(filtre("bandpass", 420, 0.6)).connect(respirer(vent, 0.06));
      feuillage.start(t);
      permanents.push(feuillage);
    },

    ranger: () => permanents.forEach(source => source.stop()),
  };
}
