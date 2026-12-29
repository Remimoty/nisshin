import { creerMagasin } from "./magasin";
import { journal } from "./journal";
import { frEn } from "./langue";
import { brancher, DANS_L_APP } from "./telephone";

/** Ambiances jouées par l'app : notes en hertz, puis temps entre deux notes. */
const AMBIANCES = [
  { notes: [220, 261.6, 329.6, 392, 440], pause: 3200 }, // brume
  { notes: [293.7, 311.1, 392, 440, 466.2], pause: 2400 }, // jardin
  { notes: [130.8, 164.8, 196, 246.9, 293.7], pause: 4000 }, // nuit
];

const musique = creerMagasin({
  /** L'ambiance de l'app joue. */
  ambiance: false,
  /** Une appli de musique joue sur le téléphone. */
  lecteur: false,
});
export const useMusique = musique.utiliser;
brancher("mediaState", lecteur => musique.changer({ lecteur }));

let son: AudioContext | undefined,
  rythme: ReturnType<typeof setInterval>,
  choisie = 0;

function jouerUneNote() {
  const { notes } = AMBIANCES[choisie],
    source = son!.createOscillator(),
    volume = son!.createGain(),
    debut = son!.currentTime;
  source.frequency.value = notes[Math.floor(Math.random() * notes.length)];
  volume.gain.setValueAtTime(0, debut);
  volume.gain.linearRampToValueAtTime(0.07, debut + 1.5);
  volume.gain.linearRampToValueAtTime(0, debut + 6);
  source.connect(volume).connect(son!.destination);
  source.start(debut);
  source.stop(debut + 6);
}

export function jouerAmbiance(oui: boolean) {
  clearInterval(rythme);
  musique.changer({ ambiance: oui });
  if (!oui) {
    void son?.suspend();
    return;
  }
  son ??= new AudioContext();
  void son.resume();
  jouerUneNote();
  rythme = setInterval(jouerUneNote, AMBIANCES[choisie].pause);
}

export function ambianceSuivante() {
  choisie = (choisie + 1) % AMBIANCES.length;
  jouerAmbiance(true);
}

/** L'adresse contenue dans le texte collé, même sans « https:// ». */
export function adresseDePlaylist(texte = journal().playlist ?? "") {
  const adresse = texte.match(/https?:\/\/\S+/i)?.[0] ?? texte.match(/[\w-]+(\.[\w-]+)+\/\S*/)?.[0];
  if (!adresse) return null;
  return /^http/i.test(adresse) ? adresse : "https://" + adresse;
}

function visiter(adresse: string) {
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.target = "_blank";
  lien.rel = "noopener";
  lien.click();
}

/** Même signal qu'un casque ou une voiture : l'appli de musique reprend sans s'ouvrir. */
export const commander = (touche: "play" | "pause" | "next") => {
  if (!DANS_L_APP) return visiter(adresseDePlaylist()!);
  const rien = frEn(
    "Rien à relancer. Lance ta playlist une fois dans ton appli de musique.",
    "Nothing to resume. Start your playlist once in your music app.",
  );
  visiter(`nisshin://media/${touche}?rien=${encodeURIComponent(rien)}`);
};
