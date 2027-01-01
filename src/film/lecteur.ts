import { creerInstruments } from "../sons/instruments";
import { interpreter } from "../sons/morceaux";
import { morceauChoisi } from "../sons/musique";
import { allumer, eteindreDans } from "../sons/sortie";
import { lireLaSeconde } from "../outils/secondes";
import { peindre, type Images } from "./dessin";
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
  photos: Images,
  {
    air,
    filmes,
    garder,
    avancer,
    finir,
  }: {
    air?: string;
    /** Les jours qui ont leur seconde filmée. */ filmes?: string[];
    garder?: boolean;
    avancer: (part: number) => void;
    finir: (video: Blob | null) => void;
  },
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

  const { images, suivre, ranger } = projeter(film, photos, filmes);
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
    ranger();
    const rendre = () => finir(complet && garder ? new Blob(morceaux, { type: magneto!.mimeType }) : null);
    if (magneto && magneto.state != "inactive") {
      magneto.onstop = rendre;
      magneto.stop();
    } else rendre();
  };
  const dessiner = () => {
    const t = son.currentTime - debut;
    if (t >= film.duree) return arreter(true);
    suivre(Math.max(0, t));
    peindre(c, film, images, Math.max(0, t));
    avancer(Math.max(0, t) / film.duree);
    image = requestAnimationFrame(dessiner);
  };
  dessiner();
  return () => arreter();
}

/** Les secondes filmées, à leur tour : lues un peu avant, jouées, puis rendues. Cent vidéos ouvertes à la fois étoufferaient le téléphone. */
function projeter(film: Film, photos: Images, filmes: string[] = []) {
  const images: Images = new Map(photos),
    ouvertes = new Map<string, HTMLVideoElement | null>(),
    plans = film.scenes.flatMap(s => (s.sorte == "photos" && filmes.includes(s.jours[0]) ? [s] : []));
  const fermer = (jour: string) => {
    const v = ouvertes.get(jour);
    if (v) {
      v.pause();
      URL.revokeObjectURL(v.src);
      v.removeAttribute("src");
      v.load();
    }
    ouvertes.delete(jour);
    const photo = photos.get(jour);
    if (photo) images.set(jour, photo);
  };
  const ouvrir = async (jour: string) => {
    ouvertes.set(jour, null);
    const contenu = await lireLaSeconde(jour);
    // Rangée entre-temps, ou illisible : la photo de ce jour-là reste.
    if (!contenu || !ouvertes.has(jour)) return;
    const v = document.createElement("video");
    v.muted = v.playsInline = true;
    v.preload = "auto";
    v.src = URL.createObjectURL(contenu);
    ouvertes.set(jour, v);
  };
  return {
    images,
    suivre(t: number) {
      for (const { jours, debut, fin } of plans) {
        const jour = jours[0],
          v = ouvertes.get(jour);
        if (t < debut - 2.5) break;
        if (t > fin + 0.3) {
          if (ouvertes.has(jour)) fermer(jour);
        } else if (!ouvertes.has(jour)) void ouvrir(jour);
        else if (v && t >= debut && v.paused && !v.ended && v.readyState >= 2) {
          images.set(jour, v);
          v.play().catch(() => {});
        }
      }
    },
    ranger: () => [...ouvertes.keys()].forEach(fermer),
  };
}

export const nomDeLaVideo = (video: Blob, nom: string) => nom + (video.type.startsWith("video/mp4") ? ".mp4" : ".webm");
