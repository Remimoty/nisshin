import type { Mouvement } from "../animations/reglage";
import { lireFinesse } from "../animations/reglage";
import { terminee } from "../outils/avancement";
import { encreSur, estClair } from "../outils/couleurs";
import { aujourdhui, decaler } from "../outils/dates";
import { motDuJour } from "../outils/duJour";
import { CLES_DE_STYLE, FICTIF, type Journal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { etapesDe } from "../outils/panneaux";
import { telephone } from "../outils/telephone";
import { anneau, decor } from "./dessin";

/* Le widget de l'écran d'accueil (Android). Tout le monde peut le voir : on n'y met que l'avancement de la journée et le
   mot du jour, jamais ce qui est écrit dans le journal. */

/** Assez de mots d'avance pour deux semaines sans ouvrir l'app. */
const JOURS_D_AVANCE = 14;

/** Une couleur du thème, en « #rrggbb » pour Android. */
function enHexa(couleur: string) {
  const toile = document.createElement("canvas").getContext("2d")!;
  toile.fillStyle = "#000";
  toile.fillStyle = couleur;
  toile.fillRect(0, 0, 1, 1);
  const [r, v, b] = toile.getImageData(0, 0, 1, 1).data;
  return "#" + [r, v, b].map(n => n.toString(16).padStart(2, "0")).join("");
}

function teintes(j: Journal) {
  const style = getComputedStyle(document.body),
    lire = (nom: string) => enHexa(style.getPropertyValue(nom)),
    accent = lire("--sun"),
    papier = j.mouv == "encre" && !j.skin;
  return {
    // Le papier de l'ouverture à l'encre, sauf si un autre style est choisi.
    fond: !papier ? enHexa(style.backgroundColor) : estClair(j) ? "#e4d8bf" : "#1a1816",
    encre: !papier ? lire("--ink") : estClair(j) ? "#1b1713" : "#eae0cc",
    doux: !papier ? lire("--soft") : estClair(j) ? "#6d6151" : "#b3a78f",
    accent,
    surAccent: encreSur(accent) == "#fff" ? "#ffffff" : "#0b0d10",
  };
}

/** Une image PNG, sans l'en-tête, à partir d'un dessin SVG. */
async function photographier(svg: string) {
  const image = new Image();
  image.src = "data:image/svg+xml," + encodeURIComponent(svg);
  await image.decode();
  const toile = document.createElement("canvas");
  toile.width = image.width;
  toile.height = image.height;
  toile.getContext("2d")!.drawImage(image, 0, 0);
  return toile.toDataURL("image/png").split(",")[1];
}

async function preparer(j: Journal) {
  const jour = aujourdhui(),
    etapes = etapesDe(j),
    faites = etapes.filter(tuile => terminee(j, jour, tuile)).length,
    mouvement = (j.mouv || "organique") as Mouvement,
    couleurs = teintes(j),
    { quantite, taille } = lireFinesse(),
    dessiner = (part: number) => photographier(anneau({ mouvement, part, quantite, taille, ...couleurs })),
    etat = (n: number) =>
      n && n == etapes.length
        ? frEn("Journée bouclée", "Day complete")
        : frEn(`${n} tuiles remplies sur ${etapes.length}`, `${n} of ${etapes.length} tiles filled`);
  return {
    jour,
    ...couleurs,
    anneau: await dessiner(faites / (etapes.length || 1)),
    anneauVide: await dessiner(0),
    decor: await photographier(decor({ mouvement, encre: couleurs.encre })),
    etat: etat(faites),
    etatVide: etat(0),
    micro: tr("Raconte"),
    titre: tr("Mot du jour"),
    mots: Array.from({ length: JOURS_D_AVANCE }, (_, i) => {
      const jourDuMot = decaler(jour, i);
      return { jour: jourDuMot, ...motDuJour(jourDuMot) };
    }),
  };
}

let dernier = "",
  attente: ReturnType<typeof setTimeout>;

/** Met le widget à jour si l'avancement, la date, la langue ou l'apparence ont changé. */
export function actualiserLeWidget(j: Journal) {
  // Absent des anciennes versions de l'app Android.
  if (FICTIF || !telephone?.widget) return;
  clearTimeout(attente);
  attente = setTimeout(async () => {
    const jour = aujourdhui(),
      signature = JSON.stringify([
        jour,
        j.lang,
        etapesDe(j).map(tuile => terminee(j, jour, tuile)),
        CLES_DE_STYLE.map(cle => j[cle]),
      ]);
    if (signature == dernier) return;
    dernier = signature;
    try {
      const contenu = JSON.stringify(await preparer(j));
      // Un changement plus récent est déjà en route.
      if (signature == dernier) telephone!.widget!(contenu);
    } catch {
      // Image refusée : le widget garde la précédente.
      dernier = "";
    }
  }, 400);
}
