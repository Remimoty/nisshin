import { avecCadres } from "../animations/reglage";
import { couleurUnique, encreSur, estClair } from "./couleurs";
import type { Journal } from "./journal";
import { habiller, universActif } from "./univers";
import { brancher, telephone } from "./telephone";

let barres = "";

/** Accorde les barres du téléphone au fond de la page. */
function accorderBarres() {
  const { backgroundColor, colorScheme } = getComputedStyle(document.body),
    clair = colorScheme == "light";
  document.documentElement.style.colorScheme = clair ? "light" : "dark";
  document.documentElement.classList.toggle("clair", clair);
  if (backgroundColor == barres) return;
  barres = backgroundColor;
  const [r, v, b] = backgroundColor.match(/[\d.]+/g)!.map(Number);
  telephone?.barres(r, v, b, clair);
}

/**
 * Reporte les réglages d'apparence sur la page, où le CSS les lit : data-s = style, data-m = mode, data-p = palette,
 * data-u = univers, data-f = police, data-r = angles, data-b = côté des bordures, data-a = cadres (au pinceau, en grains…), data-v = vue (w accueil, h tuiles, t raconte, c cercle).
 */
export function appliquerApparence(journal: Journal, vue: string | undefined) {
  const j = habiller(journal);
  const { style, dataset } = document.body;
  document.documentElement.lang = j.lang || "fr";
  Object.assign(dataset, {
    s: j.skin ?? "",
    f: j.font ?? "",
    r: j.rad ?? "",
    m: j.skin == "papier" ? "light" : (j.mode ?? ""),
    p: j.pal ?? "",
    b: j.side ?? "",
    a: avecCadres(j) ? j.mouv || "organique" : "",
  });
  const univers = universActif(journal);
  if (univers) dataset.u = univers;
  else delete dataset.u;
  if (vue) dataset.v = vue;
  else delete dataset.v;

  const mesure = (cle: "bw" | "op" | "fs" | "fw", ecrire: (n: number) => string) => {
    const n = j[cle];
    document.body.toggleAttribute("data-" + cle, n != null);
    if (n == null) style.removeProperty("--" + cle);
    else style.setProperty("--" + cle, ecrire(n));
  };
  // Un cheveu de plus, sinon l'arrondi du navigateur mange parfois un pixel de bordure.
  mesure("bw", n => n + (n ? 0.01 : 0) + "px");
  mesure("op", n => n + "%");
  mesure("fs", n => String(n / 100));
  mesure("fw", String);

  document.body.toggleAttribute("data-sans-trait", j.bw === 0);

  const unique = couleurUnique(j);
  document.body.toggleAttribute("data-inv", !!j.inv);
  document.body.toggleAttribute("data-ct", !!j.ct);
  document.body.toggleAttribute("data-one", !!unique);
  document.body.toggleAttribute("data-light", estClair(j));
  if (unique) {
    style.setProperty("--one", unique);
    style.setProperty("--on", encreSur(unique));
  }
  requestAnimationFrame(accorderBarres);
}

/** Android dit la place de ses barres au démarrage, puis à chaque changement : clavier, rotation. */
export function suivreLesBarres() {
  const placer = (hauteurs: string) =>
    hauteurs.split(",").forEach((h, i) => {
      document.documentElement.style.setProperty(i ? "--tel-bas" : "--tel-haut", (+h || 0) + "px");
    });
  placer(telephone?.marges?.() ?? "");
  brancher("marges", placer);
}

/** Le décor garde sa taille quand le clavier s'ouvre ou que la page s'allonge. */
export function suivreLaTaille() {
  let largeur = 0,
    hauteur = 0;
  const mesurer = () => {
    // Le clavier vient de s'ouvrir : le champ où l'on écrit remonte au milieu de ce qui reste.
    const champ = document.activeElement;
    if (
      telephone &&
      innerWidth == largeur &&
      innerHeight < hauteur &&
      champ?.matches("textarea,input:not([type=range])")
    )
      champ.scrollIntoView({ block: "center" });
    // La barre du bas remonterait avec le clavier et mangerait la place : elle s'efface tant qu'il est ouvert.
    document.body.toggleAttribute("data-clavier", !!telephone && innerWidth == largeur && innerHeight < hauteur - 120);
    if (innerWidth == largeur && innerHeight <= hauteur) return;
    largeur = innerWidth;
    hauteur = innerHeight;
    document.documentElement.style.setProperty("--H", hauteur + "px");
  };
  mesurer();
  addEventListener("resize", mesurer);
}
