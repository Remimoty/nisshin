import { niveau } from "./voix";

/* Le micro, le temps d'un souvenir. La forme de la voix se mesure en même temps que le son s'enregistre. */

/** Au-delà, on range : une minute de voix pèse autant qu'une belle photo. */
export const AU_PLUS = 120;
const TRAITS = 40,
  DEBIT = 24_000,
  MESURE = 80;
export interface Prise {
  son: Blob;
  s: number;
  onde: string;
}
/** Vrai si ce navigateur sait enregistrer. */
export const saitEnregistrer = () => !!navigator.mediaDevices?.getUserMedia && "MediaRecorder" in window;

/** Réunit les mesures en quelques traits, du plus faible au plus fort. */
function dessinerLOnde(mesures: number[]) {
  const fort = Math.max(0.02, ...mesures);
  return Array.from({ length: Math.min(TRAITS, mesures.length) }, (_, i, l = Math.min(TRAITS, mesures.length)) => {
    const part = mesures.slice(Math.floor((i * mesures.length) / l), Math.floor(((i + 1) * mesures.length) / l));
    return Math.round((9 * Math.max(...part)) / fort);
  }).join("");
}

/** Le micro s'est coupé avant d'avoir pris quoi que ce soit. */
export class PriseVide extends Error {}

/** Faux si ce son est vide, ou si le téléphone refuse de le lire. Dans le doute, vrai : on ne jette jamais une voix. */
const seRelit = (son: Blob) =>
  new Promise<boolean>(bien => {
    if (!son.size) return bien(false);
    const lecteur = new Audio(),
      adresse = URL.createObjectURL(son),
      finir = (oui: boolean) => {
        clearTimeout(attente);
        lecteur.onloadeddata = lecteur.onerror = null;
        URL.revokeObjectURL(adresse);
        bien(oui);
      },
      attente = setTimeout(() => finir(true), 2_000);
    lecteur.preload = "auto";
    lecteur.onloadeddata = () => finir(true);
    lecteur.onerror = () => finir(false);
    lecteur.src = adresse;
  });

/** Ouvre le micro. La promesse rendue par « fin » arrive quand on arrête, ou au bout du temps permis. */
export async function enregistrer(avancer: (secondes: number) => void) {
  const flux = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true },
    }),
    type = ["audio/webm;codecs=opus", "audio/mp4"].find(t => MediaRecorder.isTypeSupported(t)),
    machine = new MediaRecorder(flux, { audioBitsPerSecond: DEBIT, ...(type && { mimeType: type }) }),
    son = new AudioContext(),
    oreille = son.createAnalyser(),
    morceaux: Blob[] = [],
    mesures: number[] = [],
    echantillon = new Float32Array(oreille.fftSize),
    depart = performance.now();
  son.createMediaStreamSource(flux).connect(oreille);
  const minuterie = setInterval(() => {
    oreille.getFloatTimeDomainData(echantillon);
    const force = Math.sqrt(echantillon.reduce((s, x) => s + x * x, 0) / echantillon.length),
      secondes = (performance.now() - depart) / 1000;
    mesures.push(force);
    niveau.set(Math.min(1, force * 6));
    avancer(secondes);
    if (secondes >= AU_PLUS) arreter();
  }, MESURE);
  // Le micro peut se couper sans nous : un appel qui arrive, une autre appli qui le prend. Ce qui est dit est gardé.
  flux.getAudioTracks()[0].onended = () => arreter();
  const arreter = () => machine.state != "inactive" && machine.stop();
  const fin = new Promise<Prise>((bien, mal) => {
    machine.ondataavailable = e => morceaux.push(e.data);
    machine.onerror = () => mal(Error("micro"));
    machine.onstop = async () => {
      clearInterval(minuterie);
      niveau.set(0);
      // Le micro se ferme pour de vrai : Android éteint alors son témoin vert.
      flux.getTracks().forEach(piste => piste.stop());
      void son.close();
      const s = Math.max(1, Math.round((performance.now() - depart) / 1000)),
        voix = new Blob(morceaux, { type: machine.mimeType || "audio/webm" });
      // Coupé aussitôt ouvert, le micro ne laisse rien : mieux vaut le dire maintenant qu'à la réécoute, des mois après.
      if (!(await seRelit(voix))) return mal(new PriseVide());
      bien({
        son: voix,
        s,
        onde: dessinerLOnde(mesures),
      });
    };
  });
  machine.start();
  return { arreter, fin };
}
