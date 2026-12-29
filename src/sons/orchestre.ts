/* L'ambiance « Nisshin » : koto, flûte shakuhachi, cloche rin et souffle de vent. Rien n'est enregistré : les
   instruments sont calculés, et la mélodie s'invente au fur et à mesure dans une gamme japonaise. */

export interface Ambiance {
  /** Notes de la gamme sur une octave, en demi-tons au-dessus de la tonique. */
  gamme: number[];
  /** La tonique du koto, en hertz. */
  tonique: number;
  /** Durée d'un temps, en secondes. */
  temps: number;
  /** Part de flûte, de 0 à 1. */
  flute: number;
}
export const AMBIANCES: Ambiance[] = [
  // Aube : gamme hirajōshi, posée et lumineuse.
  { gamme: [0, 2, 3, 7, 8], tonique: 220, temps: 0.92, flute: 0.8 },
  // Jardin : gamme miyako-bushi, celle des vieilles chansons de Kyoto.
  { gamme: [0, 1, 5, 7, 8], tonique: 246.9, temps: 0.78, flute: 0.5 },
  // Nuit : plus grave, plus lente, presque sans mélodie.
  { gamme: [0, 2, 3, 7, 8], tonique: 164.8, temps: 1.3, flute: 1 },
];

const demiTons = (n: number) => 2 ** (n / 12),
  entre = (a: number, b: number) => a + Math.random() * (b - a),
  auHasard = <T>(liste: T[]) => liste[Math.floor(Math.random() * liste.length)];

/** Un bruit de quelques secondes ; declin : à quelle vitesse il s'éteint (0 : jamais). */
function bruit(son: BaseAudioContext, secondes: number, declin: number, canaux = 1) {
  const tampon = son.createBuffer(canaux, Math.round(secondes * son.sampleRate), son.sampleRate);
  for (let c = 0; c < canaux; c++) {
    const piste = tampon.getChannelData(c);
    for (let i = 0; i < piste.length; i++) piste[i] = entre(-1, 1) * (1 - i / piste.length) ** declin;
  }
  return tampon;
}

/** Une corde pincée (méthode de Karplus-Strong) : un bruit bref qui tourne en boucle et s'adoucit à chaque tour. */
function corde(son: BaseAudioContext, frequence: number) {
  const tour = Math.round(son.sampleRate / frequence - 0.5),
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

/**
 * Prépare les musiciens. jouerJusqua(t) écrit la musique jusqu'à l'instant t ; à rappeler régulièrement, avec un peu
 * d'avance.
 */
export function creerOrchestre(son: BaseAudioContext, sortie: AudioNode, { gamme, tonique, temps, flute }: Ambiance) {
  const debut = son.currentTime,
    salle = son.createConvolver(),
    retour = son.createGain(),
    cordes = new Map<number, AudioBuffer>();
  // La salle : un écho long et doux.
  salle.buffer = bruit(son, 3, 2.8, 2);
  retour.gain.value = 0.5;
  salle.connect(retour).connect(sortie);

  /** Un volume relié à la sortie et à la salle. */
  const voix = (versLaSalle: number, cote = 0) => {
    const volume = son.createGain(),
      place = son.createStereoPanner(),
      envoi = son.createGain();
    place.pan.value = cote;
    envoi.gain.value = versLaSalle;
    volume.connect(place);
    place.connect(sortie);
    place.connect(envoi).connect(salle);
    return volume;
  };
  const note = (degre: number) =>
    tonique * demiTons(gamme[((degre % 5) + 5) % 5] + 12 * Math.floor(degre / gamme.length));

  const mainKoto = voix(0.75, -0.18);
  function pincer(t: number, degre: number, force: number) {
    const frequence = note(degre),
      source = son.createBufferSource(),
      volume = son.createGain(),
      doux = son.createBiquadFilter();
    if (!cordes.has(degre)) cordes.set(degre, corde(son, frequence));
    source.buffer = cordes.get(degre)!;
    const juste = (frequence * (Math.round(son.sampleRate / frequence - 0.5) + 0.5)) / son.sampleRate;
    source.playbackRate.setValueAtTime(juste, t);
    // Parfois, la main gauche appuie sur la corde : la note monte, puis revient.
    if (Math.random() < 0.16) {
      source.playbackRate.setValueAtTime(juste, t + 0.28);
      source.playbackRate.linearRampToValueAtTime(juste * demiTons(1), t + 0.5);
      source.playbackRate.linearRampToValueAtTime(juste, t + 1.1);
    }
    doux.type = "lowpass";
    doux.frequency.value = 1400 + force * 2600;
    volume.gain.value = force * 0.5;
    source.connect(doux).connect(volume).connect(mainKoto);
    source.start(t);
  }

  const souffleur = voix(0.9, 0.22),
    air = bruit(son, 2, 0);
  function souffler(t: number, degre: number, duree: number) {
    const frequence = note(degre) * (tonique < 200 ? 2 : 1),
      volume = son.createGain(),
      vibrato = son.createOscillator(),
      ampleur = son.createGain();
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(0.05, t + duree * 0.35);
    volume.gain.linearRampToValueAtTime(0.036, t + duree * 0.7);
    volume.gain.linearRampToValueAtTime(0, t + duree);
    volume.connect(souffleur);
    // Le vibrato n'arrive qu'à la fin de la note, comme sur une vraie flûte de bambou.
    vibrato.frequency.value = 4.6;
    ampleur.gain.setValueAtTime(0, t);
    ampleur.gain.linearRampToValueAtTime(frequence * 0.011, t + duree * 0.8);
    vibrato.connect(ampleur);
    for (const [harmonique, force] of [
      [1, 1],
      [2, 0.16],
      [3, 0.07],
    ]) {
      const tube = son.createOscillator(),
        part = son.createGain();
      tube.frequency.setValueAtTime(frequence * harmonique * 0.965, t);
      tube.frequency.exponentialRampToValueAtTime(frequence * harmonique, t + 0.35);
      ampleur.connect(tube.frequency);
      part.gain.value = force;
      tube.connect(part).connect(volume);
      tube.start(t);
      tube.stop(t + duree);
    }
    const souffle = son.createBufferSource(),
      filtre = son.createBiquadFilter(),
      part = son.createGain();
    souffle.buffer = air;
    souffle.loop = true;
    filtre.type = "bandpass";
    filtre.frequency.value = frequence * 2.1;
    filtre.Q.value = 2.5;
    part.gain.value = 0.22;
    souffle.connect(filtre).connect(part).connect(volume);
    souffle.start(t);
    souffle.stop(t + duree);
    vibrato.start(t);
    vibrato.stop(t + duree);
  }

  const cloche = voix(1, 0.05);
  function sonner(t: number) {
    // Les harmoniques d'une cloche ne tombent pas juste : c'est ce qui la rend cloche.
    for (const [part, force, duree] of [
      [1, 0.05, 9],
      [2.71, 0.026, 6],
      [5.18, 0.012, 3],
      [8.2, 0.005, 1.6],
    ]) {
      const metal = son.createOscillator(),
        volume = son.createGain();
      metal.frequency.value = tonique * 2 * part;
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(force, t + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      metal.connect(volume).connect(cloche);
      metal.start(t);
      metal.stop(t + duree);
    }
  }

  // En fond, une note grave et sa quinte respirent lentement, avec un peu de vent.
  const permanents: AudioScheduledSourceNode[] = [];
  const respirer = (volume: GainNode, milieu: number, rythme: number) => {
    const vague = son.createOscillator(),
      ampleur = son.createGain();
    volume.gain.value = milieu;
    vague.frequency.value = rythme;
    ampleur.gain.value = milieu * 0.55;
    vague.connect(ampleur).connect(volume.gain);
    vague.start(debut);
    permanents.push(vague);
  };
  [tonique / 2, (tonique / 2) * demiTons(7)].forEach((frequence, i) => {
    const bourdon = son.createOscillator(),
      volume = son.createGain();
    bourdon.frequency.value = frequence;
    respirer(volume, 0.028 - i * 0.01, 0.045 + i * 0.021);
    bourdon.connect(volume).connect(sortie);
    bourdon.start(debut);
    permanents.push(bourdon);
  });
  const vent = son.createBufferSource(),
    feuillage = son.createBiquadFilter(),
    volumeDuVent = son.createGain();
  vent.buffer = bruit(son, 7, 0);
  vent.loop = true;
  feuillage.type = "bandpass";
  feuillage.frequency.value = 420;
  feuillage.Q.value = 0.6;
  respirer(volumeDuVent, 0.012, 0.06);
  vent.connect(feuillage).connect(volumeDuVent).connect(sortie);
  vent.start(debut);
  permanents.push(vent);

  // Prochain instant de chaque musicien.
  let koto = debut + 1.2,
    shakuhachi = debut + 9,
    rin = debut + 0.3,
    degre = 5;

  /** Une phrase de koto : quelques pas dans la gamme, un repos sur une note stable, puis un silence. */
  function phrase() {
    const notes = Math.round(entre(3, 7));
    for (let i = 0; i < notes; i++) {
      const derniere = i == notes - 1;
      degre = derniere ? auHasard([0, 3, 5]) : Math.max(-2, Math.min(9, degre + auHasard([-2, -1, -1, 1, 1, 2, 3])));
      const force = entre(0.45, 0.8) * (derniere ? 0.85 : 1),
        // La main n'est pas une horloge.
        t = koto + entre(-0.02, 0.03);
      pincer(t, degre, force);
      // Une basse sous la première note, une octave plus bas.
      if (!i) pincer(t + 0.02, degre - 5, force * 0.55);
      koto += temps * (derniere ? 1 : auHasard([0.5, 1, 1, 1.5, 2]));
    }
    // De temps en temps, une même corde de plus en plus vite, comme une bille qui tombe.
    if (Math.random() < 0.14)
      for (let i = 0, pas = 0.5; i < 9; i++, pas *= 0.82) {
        pincer(koto, degre, 0.5 - i * 0.045);
        koto += pas;
      }
    koto += temps * entre(3, 6);
  }

  return {
    jouerJusqua(t: number) {
      while (koto < t) phrase();
      while (shakuhachi < t) {
        const duree = entre(4, 6.5);
        if (Math.random() < flute) {
          const premier = auHasard([5, 7, 8]);
          souffler(shakuhachi, premier, duree);
          if (Math.random() < 0.6) souffler(shakuhachi + duree * 0.9, premier - auHasard([1, 2]), duree);
        }
        shakuhachi += entre(14, 24);
      }
      while (rin < t) {
        sonner(rin);
        rin += entre(28, 46);
      }
    },
    arreter: () => permanents.forEach(source => source.stop()),
  };
}
