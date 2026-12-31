import { PICTOS } from "../donnees/pictos";
import type { Mouvement } from "../animations/reglage";
import { lireFinesse } from "../animations/reglage";
import * as astres from "../outils/astres";
import { habiller } from "../outils/univers";
import { aujourdhui, decaler, dateEntiere } from "../outils/dates";
import { habitudesDe, faite } from "../outils/habitudes";
import { avancementDuJour } from "../outils/journee";
import type { Journal, MonWidget } from "../outils/journal";
import { langue, tr } from "../outils/langue";
import { adageDuWidget, lesTraits, preparerLesTraits } from "../outils/phrases";
import { anneau } from "./dessin";
import { encreSur } from "../outils/couleurs";
import { enHexa, teintes } from "./teintes";

/* Les widgets que la personne compose : une forme, ce qu'il y a dedans, un fond. La page les peint, avec ses polices et ses pinceaux ;
   Android ne fait que montrer l'image du jour. L'heure seule est écrite par Android, qui sait la faire avancer. */

export const FORMES: Record<string, { nom: string; taille: [number, number]; max: number }> = {
  large: { nom: "Large", taille: [900, 430], max: 3 },
  bandeau: { nom: "Bandeau", taille: [900, 210], max: 2 },
  carre: { nom: "Carré", taille: [430, 430], max: 1 },
  rond: { nom: "Rond", taille: [430, 430], max: 1 },
};
/** Ce qu'on peut y mettre, et la page qu'un toucher ouvre. */
export const DEDANS: Record<string, { nom: string; page: string }> = {
  adage: { nom: "Adage", page: "Accueil" },
  heure: { nom: "Heure", page: "Accueil" },
  lune: { nom: "Lune", page: "Planner" },
  anneau: { nom: "Anneau du jour", page: "Tuiles" },
  habitudes: { nom: "Habitudes", page: "Tuiles" },
  decouverte: { nom: "Découverte", page: "Tuiles" },
  objectif: { nom: "Objectif", page: "Planner" },
  phrase: { nom: "Ma phrase", page: "Accueil" },
};
export const FONDS: Record<string, { nom: string; fond: string; encre: string }> = {
  style: { nom: "Mon style", fond: "", encre: "" },
  encre: { nom: "Encre", fond: "#1a1816", encre: "#eae0cc" },
  papier: { nom: "Papier", fond: "#e4d8bf", encre: "#1b1713" },
  nuit: { nom: "Nuit", fond: "#0f1a3a", encre: "#f4f9ff" },
  verre: { nom: "Transparent", fond: "#0b142066", encre: "#ffffff" },
  // Ses couleurs se calculent : voir couleursDe.
  perso: { nom: "Ma couleur", fond: "", encre: "" },
};
/** Le fond et l'encre d'un widget. Sur une couleur choisie, le texte reste lisible : clair sur foncé, foncé sur clair. */
export function couleursDe(w: MonWidget, mien: { fond: string; encre: string }) {
  if (w.fond == "perso") {
    const [teinte = 210, clarte = 30] = (w.teinte ?? "").split(",").filter(Boolean).map(Number),
      fond = enHexa(`hsl(${teinte} 48% ${clarte}%)`);
    return { fond, encre: encreSur(fond) == "#fff" ? "#ffffff" : "#14110e" };
  }
  return w.fond == "style" || !FONDS[w.fond] ? mien : FONDS[w.fond];
}
export const DEPART: Omit<MonWidget, "id"> = { forme: "large", dans: ["adage", "lune"], fond: "encre" };

const DESSINS = ["heure", "lune", "anneau", "habitudes"],
  SOLEIL = "#ee5a3f";
/** Le micro peint en bas à droite : son diamètre. Android pose par-dessus un bouton invisible (mien.xml). */
const MICRO = 104,
  TRACE_DU_MICRO = '<path d="M12 19v3M19 10v2a7 7 0 0 1-14 0v-2M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z"/>';
interface Zone {
  x: number;
  y: number;
  l: number;
  h: number;
}

/** Qui va où. L'heure prend toujours la gauche : c'est là qu'Android écrit la sienne. */
function ranger(dans: string[], { x, y, l, h }: Zone, bandeau: boolean): [string, Zone][] {
  if (dans.length < 2) return dans.map(d => [d, { x, y, l, h }]);
  const colonne = (liste: string[], z: Zone): [string, Zone][] =>
    bandeau
      ? liste.map((d, i) => [d, { ...z, x: z.x + (z.l / liste.length) * i, l: z.l / liste.length }])
      : liste.map((d, i) => [d, { ...z, y: z.y + (z.h / liste.length) * i, h: z.h / liste.length }]);
  const dessins = dans.filter(d => DESSINS.includes(d)),
    textes = dans.filter(d => !DESSINS.includes(d)),
    aGauche = dans.includes("heure") ? ["heure"] : textes.length ? dessins : dessins.slice(0, 1),
    aDroite = dans.filter(d => !aGauche.includes(d)),
    large = l * 0.4;
  if (!aGauche.length) return colonne(textes, { x, y, l, h });
  return [...colonne(aGauche, { x, y, l: large, h }), ...colonne(aDroite, { x: x + large, y, l: l - large, h })];
}

async function image(svg: string) {
  const i = new Image();
  i.src = "data:image/svg+xml," + encodeURIComponent(svg);
  await i.decode();
  return i;
}

/** Peint un widget pour ce jour-là. montrerLHeure : dans l'aperçu ; sur l'écran d'accueil, Android l'écrit. */
export async function peindreLeWidget(j: Journal, w: MonWidget, jour: string, montrerLHeure = false) {
  const { taille } = FORMES[w.forme] ?? FORMES.large,
    [L, H] = taille,
    toile = document.createElement("canvas"),
    c = toile.getContext("2d")!,
    mien = teintes(j),
    { fond, encre } = couleursDe(w, mien),
    police = getComputedStyle(document.body).fontFamily,
    rond = w.forme == "rond",
    marge = rond ? 66 : 34;
  toile.width = L;
  toile.height = H;
  if (w.dans.includes("adage")) await preparerLesTraits();
  c.fillStyle = fond;
  c.beginPath();
  if (rond) c.arc(L / 2, H / 2, L / 2, 0, 7);
  else c.roundRect(0, 0, L, H, 64);
  c.fill();
  c.textAlign = "center";
  c.textBaseline = "middle";

  /** Écrit un texte au milieu de sa zone, aussi gros que la place le permet. */
  const texte = (mots: string, z: Zone, plusGros: number, opacite = 1) => {
    for (let t = plusGros; t >= 17; t -= 1.5) {
      c.font = `300 ${t}px ${police}`;
      const lignes = mots.split(" ").reduce<string[]>((l, mot) => {
        const suite = l.length ? l.at(-1) + " " + mot : mot;
        if (l.length && c.measureText(suite).width <= z.l) l[l.length - 1] = suite;
        else l.push(mot);
        return l;
      }, []);
      const tient = lignes.length * t * 1.25 <= z.h && lignes.every(l => c.measureText(l).width <= z.l);
      if (!tient && t > 18.5) continue;
      c.globalAlpha = opacite;
      c.fillStyle = encre;
      lignes.forEach((l, i) => c.fillText(l, z.x + z.l / 2, z.y + z.h / 2 + (i - (lignes.length - 1) / 2) * t * 1.25));
      c.globalAlpha = 1;
      return;
    }
  };
  /** Un carré au milieu de la zone. */
  const carre = (z: Zone, part = 1) => {
    const cote = Math.min(z.l, z.h) * part;
    return { x: z.x + (z.l - cote) / 2, y: z.y + (z.h - cote) / 2, cote };
  };
  const morceau: Record<string, (z: Zone) => void | Promise<void>> = {
    adage(z) {
      const a = adageDuWidget(jour),
        traits = lesTraits(),
        signes = [...a.haut, ...a.bas],
        // Sur deux lignes dès que c'est long ou étroit.
        lignes = a.bas && signes.length > z.l / 62 ? [[...a.haut], [...a.bas]] : [signes],
        haut = w.forme == "bandeau" || !signes.length ? 0 : z.h * 0.56,
        cote = Math.min(haut / lignes.length, z.l / Math.max(...lignes.map(l => l.length)), 92);
      if (traits && cote > 20 && signes.every(s => traits[s]))
        lignes.forEach((ligne, r) =>
          ligne.forEach((signe, i) => {
            c.save();
            c.translate(
              z.x + z.l / 2 + (i - ligne.length / 2) * cote,
              z.y + (haut - cote * lignes.length) / 2 + r * cote + cote * 0.88,
            );
            c.scale(cote / 1000, -cote / 1000);
            c.fillStyle = SOLEIL;
            for (const [contour] of traits[signe]) c.fill(new Path2D(contour));
            c.restore();
          }),
        );
      texte(a.texte, { x: z.x + 6, y: z.y + haut, l: z.l - 12, h: z.h - haut }, 36);
    },
    heure(z) {
      if (!montrerLHeure) return;
      const maintenant = new Date();
      texte(
        maintenant.toLocaleTimeString(langue(), { hour: "2-digit", minute: "2-digit" }),
        { ...z, h: z.h * 0.7 },
        Math.min(104, z.l / 3),
      );
      texte(dateEntiere(jour), { ...z, y: z.y + z.h * 0.62, h: z.h * 0.3 }, 26, 0.75);
    },
    lune(z) {
      const instant = new Date(jour + "T21:00").getTime(),
        age = astres.age(instant),
        avecTexte = z.h > 200,
        { x, y, cote } = carre({ ...z, h: avecTexte ? z.h * 0.72 : z.h }, 0.86),
        r = cote / 2,
        plat = Math.cos((age * Math.PI) / 180),
        croit = age < 180;
      c.save();
      c.translate(x + r, y + r);
      c.fillStyle = "#26305a";
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
      c.fillStyle = "#f3ead8";
      // Un bord rond, et l'ombre qui se creuse ou se gonfle.
      c.fill(
        new Path2D(
          `M0 ${-r}A${r} ${r} 0 0 ${croit ? 1 : 0} 0 ${r}A${Math.abs(plat) * r} ${r} 0 0 ${croit == plat > 0 ? 0 : 1} 0 ${-r}Z`,
        ),
      );
      c.restore();
      if (avecTexte) texte(tr(astres.phase(instant)), { ...z, y: z.y + z.h * 0.76, h: z.h * 0.24 }, 27, 0.85);
    },
    async anneau(z) {
      const faites = avancementDuJour(j, jour),
        part = jour == aujourdhui() ? faites.filter(Boolean).length / (faites.length || 1) : 0,
        { quantite, taille } = lireFinesse(),
        couleurs = { ...mien, encre },
        { x, y, cote } = carre(z);
      c.drawImage(
        await image(
          anneau({
            ...{ mouvement: (habiller(j).mouv || "organique") as Mouvement, part, quantite, taille },
            ...couleurs,
          }),
        ),
        x,
        y,
        cote,
        cote,
      );
    },
    async habitudes(z) {
      // Le dessin seulement : sur l'écran d'accueil, les noms se liraient par-dessus l'épaule.
      const miennes = habitudesDe(j, jour).slice(0, z.l > 380 ? 5 : z.h > z.l * 0.8 ? 4 : 3),
        enCarre = miennes.length == 4 && z.l < 380,
        colonnes = enCarre ? 2 : miennes.length || 1,
        rangs = enCarre ? 2 : 1,
        cote = Math.min(z.l / colonnes, z.h / rangs, 130);
      if (!miennes.length) return texte(tr("Aucune habitude"), z, 28, 0.7);
      for (const [i, h] of miennes.entries()) {
        const x = z.x + z.l / 2 + ((i % colonnes) - (colonnes - 1) / 2) * cote,
          y = z.y + z.h / 2 + (Math.floor(i / colonnes) - (rangs - 1) / 2) * cote,
          fait = jour == aujourdhui() && faite(j, h, jour),
          trace = PICTOS[h.ico] ?? PICTOS.etoile;
        c.beginPath();
        c.arc(x, y, cote * 0.41, 0, 7);
        c.lineWidth = 5;
        c.strokeStyle = c.fillStyle = SOLEIL;
        c.globalAlpha = fait ? 1 : 0.55;
        c.stroke();
        if (fait) c.fill();
        c.globalAlpha = 1;
        const p = cote * 0.44;
        c.drawImage(
          await image(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="${fait ? "#fff" : encre}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${trace}</svg>`,
          ),
          x - p / 2,
          y - p / 2,
          p,
          p,
        );
      }
    },
    decouverte: z => texte(tr("Touche pour découvrir l'idée du jour"), z, 38),
    objectif(z) {
      const o = j.plan?.obj?.find(o => !o.e);
      if (!o) return texte(tr("Aucun objectif en cours"), z, 30, 0.7);
      const n = o.etapes.length,
        jeu = 10,
        l = Math.min(z.l * 0.86, 420),
        un = (l - jeu * (n - 1)) / (n || 1);
      texte(o.nom, { ...z, h: n ? z.h * 0.68 : z.h }, 38);
      o.etapes.forEach((e, i) => {
        c.fillStyle = e.ok ? SOLEIL : encre;
        c.globalAlpha = e.ok ? 1 : 0.22;
        c.beginPath();
        c.roundRect(z.x + (z.l - l) / 2 + i * (un + jeu), z.y + z.h * 0.76, un, 12, 6);
        c.fill();
      });
      c.globalAlpha = 1;
    },
    phrase: z => texte(w.phrase?.trim() || tr("Écris ta phrase"), z, 40),
  };
  const micro = w.micro != "non",
    // Le contenu lui laisse sa place : à droite s'il y a de la largeur, sinon un peu des deux côtés.
    place = !micro ? [0, 0] : rond ? [26, 26] : w.forme == "carre" ? [40, 56] : [MICRO - 8, 0],
    zones = ranger(
      w.dans.filter(d => morceau[d]),
      { x: marge, y: marge, l: L - 2 * marge - place[0], h: H - 2 * marge - place[1] },
      w.forme == "bandeau",
    );
  for (const [quoi, z] of zones) {
    // Un peu d'air entre deux voisins.
    const air = zones.length > 1 ? 12 : 0;
    await morceau[quoi]({
      x: z.x + air,
      y: z.y + (zones.length > 2 ? 6 : 0),
      l: z.l - 2 * air,
      h: z.h - (zones.length > 2 ? 12 : 0),
    });
  }
  if (micro) {
    const r = MICRO / 2,
      x = L - r - (rond ? 14 : 18),
      y = H - r - (rond ? 14 : 18),
      p = MICRO * 0.5;
    c.fillStyle = SOLEIL;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.drawImage(
      await image(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TRACE_DU_MICRO}</svg>`,
      ),
      x - p / 2,
      y - p / 2,
      p,
      p,
    );
  }
  return toile;
}

/** Ce qu'un lecteur d'écran dira de l'image : ce qui s'y lit ce jour-là. */
function direLeMorceau(j: Journal, w: MonWidget, quoi: string, jour: string) {
  if (quoi == "adage") return adageDuWidget(jour).texte;
  if (quoi == "lune") return tr(astres.phase(new Date(jour + "T21:00").getTime()));
  if (quoi == "phrase") return w.phrase ?? "";
  if (quoi == "anneau") {
    const faites = jour == aujourdhui() ? avancementDuJour(j, jour) : [];
    return `${tr("Anneau du jour")} ${Math.round((faites.filter(Boolean).length / (faites.length || 1)) * 100)} %`;
  }
  return tr(DEDANS[quoi]?.nom ?? "");
}

/** Une semaine d'avance pour ce qui change seul ; sinon, aujourd'hui puis un lendemain encore vide. */
const AVANCE = 7;
export async function preparerLesMiens(j: Journal) {
  const jour = aujourdhui(),
    mois = teintes(j);
  return Promise.all(
    (j.wid ?? []).map(async w => {
      const change = w.dans.some(d => d == "adage" || d == "lune"),
        images: Record<string, string> = {},
        dits: Record<string, string> = {};
      for (let i = 0; i < (change ? AVANCE : 2); i++) {
        const d = decaler(jour, i);
        dits[d] = w.dans.map(quoi => direLeMorceau(j, w, quoi, d)).join(", ");
        images[d] = (await peindreLeWidget(j, w, d)).toDataURL("image/png").split(",")[1];
      }
      return {
        ...{ id: w.id, forme: w.forme, images, dits },
        heure: !w.dans.includes("heure") ? "" : w.dans.length > 1 ? "gauche" : "seule",
        encre: couleursDe(w, mois).encre,
        micro: w.micro != "non",
        page: DEDANS[w.dans[0]]?.page ?? "Accueil",
      };
    }),
  );
}
