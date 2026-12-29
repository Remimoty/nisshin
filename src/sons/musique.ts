import { journal, modifier } from "../outils/journal";
import { frEn } from "../outils/langue";
import { creerMagasin } from "../outils/magasin";
import { brancher, DANS_L_APP } from "../outils/telephone";
import { creerInstruments } from "./instruments";
import { interpreter, MORCEAUX } from "./morceaux";
import { allumer, eteindreDans } from "./sortie";

const musique = creerMagasin({
  /** L'ambiance de l'app joue. */
  ambiance: false,
  /** Une appli de musique joue sur le téléphone. */
  lecteur: false,
});
export const useMusique = musique.utiliser;
brancher("mediaState", lecteur => musique.changer({ lecteur }));

/** Durée des fondus, en secondes. */
const ENTREE = 3.5,
  SORTIE = 1.4;
let enJeu: { arreter: () => void } | null = null;
/** Le morceau choisi, ou le premier. */
export const morceauChoisi = (air?: string) => MORCEAUX.find(m => m.nom == air) ?? MORCEAUX[0];
export const ambianceEnCours = () => musique.lire().ambiance;

/** Fait entrer les musiciens en fondu ; rend de quoi les faire sortir de même. */
function faireEntrer() {
  const morceau = morceauChoisi(journal().air),
    son = allumer(),
    volume = son.createGain(),
    // Évite toute saturation quand plusieurs notes se superposent.
    limite = son.createDynamicsCompressor();
  volume.gain.setValueAtTime(0, son.currentTime);
  volume.gain.linearRampToValueAtTime(morceau.volume, son.currentTime + ENTREE);
  volume.connect(limite).connect(son.destination);
  const instruments = creerInstruments(son, volume),
    jouerJusqua = interpreter(morceau, instruments, son.currentTime),
    // Quelques secondes d'avance : un téléphone occupé ne crée pas de trou.
    avancer = () => jouerJusqua(son.currentTime + 4),
    rythme = setInterval(avancer, 1000);
  avancer();
  return {
    arreter() {
      clearInterval(rythme);
      const t = son.currentTime;
      volume.gain.cancelScheduledValues(t);
      volume.gain.setValueAtTime(volume.gain.value, t);
      volume.gain.linearRampToValueAtTime(0, t + SORTIE);
      setTimeout(
        () => {
          instruments.ranger();
          limite.disconnect();
        },
        SORTIE * 1000 + 100,
      );
    },
  };
}

export function jouerAmbiance(oui: boolean) {
  enJeu?.arreter();
  enJeu = oui ? faireEntrer() : null;
  musique.changer({ ambiance: oui });
  if (!oui) eteindreDans(SORTIE + 0.3);
}

export function choisirAmbiance(nom: string) {
  modifier(j => {
    j.air = nom;
  });
  jouerAmbiance(true);
}
export const ambianceSuivante = () =>
  choisirAmbiance(MORCEAUX[(MORCEAUX.indexOf(morceauChoisi(journal().air)) + 1) % MORCEAUX.length].nom);

// L'app n'est plus à l'écran : la musique s'efface avec elle.
document.addEventListener("visibilitychange", () => document.hidden && ambianceEnCours() && jouerAmbiance(false));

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
