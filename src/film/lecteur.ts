import { creerInstruments } from "../sons/instruments";
import { interpreter } from "../sons/morceaux";
import { morceauChoisi } from "../sons/musique";
import { allumer, eteindreDans } from "../sons/sortie";
import { telephone } from "../outils/telephone";
import { peindre } from "./dessin";
import type { Film } from "./scenario";

/* Joue le film sur sa toile, et l'enregistre en même temps si on le veut. L'enregistrement dure le temps du film : c'est le téléphone qui
   filme sa propre toile. */

const FORMATS = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
export const formatDuFilm = () =>
  typeof MediaRecorder == "undefined" ? undefined : FORMATS.find(f => MediaRecorder.isTypeSupported(f));
/** Peut-on le garder ici ? Un vieux téléphone sait le jouer, pas toujours l'enregistrer. */
export const saitEnregistrer = () => !!formatDuFilm() && "captureStream" in HTMLCanvasElement.prototype;

export function jouer(
  toile: HTMLCanvasElement,
  film: Film,
  images: Map<string, HTMLImageElement>,
  {
    air,
    garder,
    avancer,
    finir,
  }: { air?: string; garder?: boolean; avancer: (part: number) => void; finir: (video: Blob | null) => void },
) {
  const c = toile.getContext("2d", { alpha: false })!,
    son = allumer(),
    volume = son.createGain(),
    limite = son.createDynamicsCompressor(),
    morceau = morceauChoisi(air),
    debut = son.currentTime + 0.15,
    fin = debut + film.duree;
  volume.gain.setValueAtTime(0, debut);
  volume.gain.linearRampToValueAtTime(morceau.volume, debut + 2);
  volume.gain.setValueAtTime(morceau.volume, fin - 3.5);
  volume.gain.linearRampToValueAtTime(0, fin);
  volume.connect(limite).connect(son.destination);
  const instruments = creerInstruments(son, volume),
    ecrireLaMusique = interpreter(morceau, instruments, debut),
    musique = setInterval(() => ecrireLaMusique(Math.min(fin, son.currentTime + 4)), 1000);
  ecrireLaMusique(son.currentTime + 4);

  let magneto: MediaRecorder | null = null,
    image = 0,
    arrete = false;
  const morceaux: Blob[] = [];
  if (garder) {
    const flux = toile.captureStream(30),
      piste = son.createMediaStreamDestination();
    limite.connect(piste);
    flux.addTrack(piste.stream.getAudioTracks()[0]);
    magneto = new MediaRecorder(flux, {
      mimeType: formatDuFilm(),
      videoBitsPerSecond: 5_000_000,
      audioBitsPerSecond: 128_000,
    });
    magneto.ondataavailable = e => e.data.size && morceaux.push(e.data);
    magneto.start(1000);
  }
  /** complet : le film est allé au bout. Sinon, rien n'est gardé. */
  const arreter = (complet = false) => {
    if (arrete) return;
    arrete = true;
    cancelAnimationFrame(image);
    clearInterval(musique);
    volume.gain.cancelScheduledValues(son.currentTime);
    volume.gain.linearRampToValueAtTime(0, son.currentTime + 0.3);
    setTimeout(() => {
      instruments.ranger();
      limite.disconnect();
    }, 400);
    eteindreDans(0.8);
    const rendre = () => finir(complet && garder ? new Blob(morceaux, { type: magneto!.mimeType }) : null);
    if (magneto && magneto.state != "inactive") {
      magneto.onstop = rendre;
      magneto.stop();
    } else rendre();
  };
  const dessiner = () => {
    const t = son.currentTime - debut;
    if (t >= film.duree) return arreter(true);
    peindre(c, film, images, Math.max(0, t));
    avancer(Math.max(0, t) / film.duree);
    image = requestAnimationFrame(dessiner);
  };
  dessiner();
  return () => arreter();
}

/** Range la vidéo : dans la galerie du téléphone, sinon par la feuille de partage ou un téléchargement. */
export async function rangerLaVideo(video: Blob, nom: string): Promise<boolean> {
  const type = video.type.split(";")[0],
    fichier = nom + (type == "video/mp4" ? ".mp4" : ".webm");
  if (telephone?.videoMorceau) {
    // Le pont vers Android ne porte que du texte : la vidéo passe par petits bouts.
    const TAILLE = 384 * 1024;
    if (!telephone.videoMorceau("debut", fichier, type)) return false;
    for (let i = 0; i < video.size; i += TAILLE) {
      const octets = new Uint8Array(await video.slice(i, i + TAILLE).arrayBuffer());
      let texte = "";
      for (let k = 0; k < octets.length; k += 8192) texte += String.fromCharCode(...octets.subarray(k, k + 8192));
      if (!telephone.videoMorceau("suite", btoa(texte), "")) return false;
    }
    return telephone.videoMorceau("fin", "", "");
  }
  const f = new File([video], fichier, { type });
  if (navigator.canShare?.({ files: [f] }))
    return navigator.share({ files: [f] }).then(
      () => true,
      () => false,
    );
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(f);
  lien.download = fichier;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
  return true;
}
