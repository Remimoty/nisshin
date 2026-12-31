import { encreSur, estClair } from "../outils/couleurs";
import type { Journal } from "../outils/journal";
import { universActif } from "../outils/univers";

/** Une couleur du thème, en « #rrggbb » pour Android. */
export function enHexa(couleur: string) {
  const toile = document.createElement("canvas").getContext("2d")!;
  toile.fillStyle = "#000";
  toile.fillStyle = couleur;
  toile.fillRect(0, 0, 1, 1);
  const [r, v, b] = toile.getImageData(0, 0, 1, 1).data;
  return "#" + [r, v, b].map(n => n.toString(16).padStart(2, "0")).join("");
}

/** Les couleurs de l'app, telles que ses widgets les reprennent. */
export function teintes(j: Journal) {
  const style = getComputedStyle(document.body),
    lire = (nom: string) => enHexa(style.getPropertyValue(nom)),
    accent = lire("--sun"),
    papier = j.mouv == "encre" && !j.skin && !universActif(j);
  return {
    // Le papier de l'ouverture à l'encre, sauf si un autre style est choisi.
    fond: !papier ? enHexa(style.backgroundColor) : estClair(j) ? "#e4d8bf" : "#1a1816",
    encre: !papier ? lire("--ink") : estClair(j) ? "#1b1713" : "#eae0cc",
    doux: !papier ? lire("--soft") : estClair(j) ? "#6d6151" : "#b3a78f",
    accent,
    surAccent: encreSur(accent) == "#fff" ? "#ffffff" : "#0b0d10",
  };
}
