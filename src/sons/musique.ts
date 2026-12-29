import { journal } from "../outils/journal";
import { frEn } from "../outils/langue";
import { creerMagasin } from "../outils/magasin";
import { brancher, DANS_L_APP } from "../outils/telephone";
import { AMBIANCES, creerOrchestre } from "./orchestre";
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
let choisie = 0,
  enJeu: { arreter: () => void } | null = null;
export const ambianceEnCours = () => musique.lire().ambiance;

/** Fait entrer les musiciens en fondu ; rend de quoi les faire sortir de même. */
function faireEntrer() {
  const son = allumer(),
    volume = son.createGain(),
    // Évite toute saturation quand plusieurs notes se superposent.
    limite = son.createDynamicsCompressor();
  volume.gain.setValueAtTime(0, son.currentTime);
  volume.gain.linearRampToValueAtTime(1, son.currentTime + ENTREE);
  volume.connect(limite).connect(son.destination);
  const orchestre = creerOrchestre(son, volume, AMBIANCES[choisie]),
    // Quelques secondes d'avance : un téléphone occupé ne crée pas de trou.
    avancer = () => orchestre.jouerJusqua(son.currentTime + 4),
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
          orchestre.arreter();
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

export function ambianceSuivante() {
  choisie = (choisie + 1) % AMBIANCES.length;
  jouerAmbiance(true);
}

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
