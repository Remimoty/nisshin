import { clesDeLaFamille, lireDeLaBase, mettreDansLaBase, oterDeLaBase } from "./base";
import { FICTIF } from "./journal";
import { creerMagasin } from "./magasin";
import { lireLaGrande, poserLaPhoto, usePhotos } from "./photos";

/* Une seconde filmée par jour. Comme les voix, elle vit dans la base de ce téléphone et jamais dans la copie : trop lourde. Son image, elle,
   devient la photo du jour : le calendrier, le livre et la copie la gardent sans rien savoir de la vidéo. */

const DEBUT = "seconde:",
  /** Avec les données fictives, rien ne va dans la base. */
  fictives: Record<string, Blob> = {},
  secondes = creerMagasin<{ jours: string[] }>({ jours: [] });
export const useSecondes = () => secondes.utiliser().jours;

export async function chargerLesSecondes() {
  if (FICTIF) return;
  secondes.changer({ jours: await clesDeLaFamille(DEBUT).catch(() => []) });
}
export const lireLaSeconde = async (jour: string) =>
  FICTIF ? fictives[jour] : lireDeLaBase<Blob>(DEBUT + jour).catch(() => undefined);

export async function garderLaSeconde(jour: string, video: Blob, image: File) {
  // L'image d'abord : sans elle, la journée n'aurait rien à montrer.
  await poserLaPhoto(jour, image);
  if (FICTIF) fictives[jour] = video;
  else await mettreDansLaBase(DEBUT + jour, video, true);
  secondes.changer({ jours: [...secondes.lire().jours.filter(d => d != jour), jour] });
}
/** La photo change, ou s'en va : la seconde ne lui correspond plus. */
export async function oterLaSeconde(jour: string) {
  if (!secondes.lire().jours.includes(jour)) return;
  secondes.changer({ jours: secondes.lire().jours.filter(d => d != jour) });
  delete fictives[jour];
  if (!FICTIF) await oterDeLaBase(DEBUT + jour).catch(() => {});
}
export { lireLaGrande, usePhotos };

/** Ce que dure une seconde, avec un peu de marge : le début d'un enregistrement se perd souvent. */
export const DUREE = 1_150;
const FORMATS = [
  "video/mp4;codecs=avc1.42E01E",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];
const format = () => FORMATS.find(f => MediaRecorder.isTypeSupported(f));
export const saitFilmer = () =>
  typeof MediaRecorder != "undefined" && !!navigator.mediaDevices?.getUserMedia && !!format();

/** Ouvre la caméra, sans le son. arriere : celle qui regarde devant soi. nette : pour une photo, plus de détails. */
export const ouvrirLaCamera = (arriere: boolean, nette = false) =>
  navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: arriere ? "environment" : "user",
      width: { ideal: nette ? 2048 : 1280 },
      height: { ideal: nette ? 1536 : 720 },
      frameRate: { ideal: 30 },
    },
  });

/** Enregistre ce flux pendant une seconde, et rend la vidéo. */
export const filmerUneSeconde = (flux: MediaStream, avancer: (part: number) => void) =>
  new Promise<Blob>((bien, mal) => {
    const morceaux: Blob[] = [],
      type = format(),
      machine = new MediaRecorder(flux, { ...(type && { mimeType: type }), videoBitsPerSecond: 6_000_000 }),
      debut = performance.now(),
      horloge = setInterval(() => avancer(Math.min(1, (performance.now() - debut) / DUREE)), 40);
    machine.ondataavailable = e => e.data.size && morceaux.push(e.data);
    machine.onerror = () => {
      clearInterval(horloge);
      mal(Error("camera"));
    };
    machine.onstop = () => {
      clearInterval(horloge);
      avancer(1);
      if (morceaux.length) bien(new Blob(morceaux, { type: machine.mimeType }));
      else mal(Error("vide"));
    };
    machine.start();
    setTimeout(() => machine.state != "inactive" && machine.stop(), DUREE);
  });

/** L'image d'une vidéo à l'écran, pour en faire la photo du jour. */
export const photographierLaVideo = (video: HTMLVideoElement) =>
  new Promise<File>((bien, mal) => {
    const toile = document.createElement("canvas"),
      k = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    toile.width = video.videoWidth * k;
    toile.height = video.videoHeight * k;
    toile.getContext("2d")!.drawImage(video, 0, 0, toile.width, toile.height);
    toile.toBlob(
      image => (image ? bien(new File([image], "seconde.jpg", { type: "image/jpeg" })) : mal(Error("image"))),
      "image/jpeg",
      0.86,
    );
  });

/** Une vidéo déjà filmée, avec une vraie caméra par exemple : on en rejoue une seconde sur une toile, et c'est elle qu'on garde. */
export async function extraireUneSeconde(video: HTMLVideoElement, debut: number, avancer: (part: number) => void) {
  const toile = document.createElement("canvas"),
    k = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  toile.width = 2 * Math.round((video.videoWidth * k) / 2);
  toile.height = 2 * Math.round((video.videoHeight * k) / 2);
  const c = toile.getContext("2d")!,
    flux = toile.captureStream(30);
  let image = 0;
  const peindre = () => {
    c.drawImage(video, 0, 0, toile.width, toile.height);
    image = requestAnimationFrame(peindre);
  };
  video.pause();
  await new Promise<void>(fin => {
    video.onseeked = () => fin();
    video.currentTime = debut;
  });
  video.onseeked = null;
  peindre();
  const photo = await photographierLaVideo(video);
  await video.play();
  try {
    return { video: await filmerUneSeconde(flux, avancer), photo };
  } finally {
    cancelAnimationFrame(image);
    video.pause();
    flux.getTracks().forEach(p => p.stop());
  }
}
