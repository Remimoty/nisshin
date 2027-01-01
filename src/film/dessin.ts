import { enso } from "../animations/pinceau";
import { avec, generique, joursDits, type Film, type Scene } from "./scenario";

/* Chaque image du film, peinte sur une toile. Tout dépend du seul instant t : l'aperçu et l'enregistrement donnent le même film. */

const borner = (x: number) => Math.max(0, Math.min(1, x)),
  doux = (x: number) => {
    x = borner(x);
    return x * x * (3 - 2 * x);
  },
  /** Le recouvrement entre deux plans, en secondes. Une seconde filmée se coupe presque net. */
  fonduDe = (s: Scene) => (s.sorte == "photos" && s.fin - s.debut < 1.5 ? 0.15 : 0.8),
  CREME = "#f3ead8",
  NUIT = "#0b0d12";
let anneau: Path2D[] | null = null;

/** Une photo, ou la vidéo du jour pendant qu'elle se joue. */
export type Images = Map<string, HTMLImageElement | HTMLVideoElement>;
export function peindre(c: CanvasRenderingContext2D, film: Film, images: Images, t: number) {
  const { width: L, height: H } = c.canvas,
    /** L'unité : un centième du petit côté. */
    u = Math.min(L, H) / 100,
    police = getComputedStyle(document.body).fontFamily;
  c.globalAlpha = 1;
  c.fillStyle = NUIT;
  c.fillRect(0, 0, L, H);
  const ecrire = (texte: string, x: number, y: number, taille: number, opacite: number, couleur = CREME) => {
    c.globalAlpha = borner(opacite);
    c.fillStyle = couleur;
    c.font = `300 ${taille * u}px ${police}`;
    c.fillText(texte, x, y);
  };
  /** Coupe un texte en lignes qui tiennent dans cette largeur. */
  const lignes = (texte: string, taille: number, large: number) => {
    c.font = `300 ${taille * u}px ${police}`;
    return texte.split(" ").reduce<string[]>((l, mot) => {
      const suite = l.length ? l.at(-1) + " " + mot : mot;
      if (l.length && c.measureText(suite).width <= large) l[l.length - 1] = suite;
      else l.push(mot);
      return l;
    }, []);
  };
  /** Une photo qui remplit son cadre, et bouge à peine. */
  const photo = (jour: string, x: number, y: number, l: number, h: number, p: number, sens: number) => {
    const i = images.get(jour);
    if (!i) return;
    const filme = i instanceof HTMLVideoElement,
      [large, haut] = filme ? [i.videoWidth, i.videoHeight] : [i.width, i.height],
      // Une vidéo bouge déjà d'elle-même.
      k = Math.max(l / large, h / haut) * (filme ? 1 : 1.06 + p * 0.07),
      [w, v] = [large * k, haut * k];
    if (filme) sens = 0;
    c.save();
    c.beginPath();
    c.rect(x, y, l, h);
    c.clip();
    c.drawImage(i, x + (l - w) / 2 + sens * (p - 0.5) * u * 3, y + (h - v) * 0.42, w, v);
    c.restore();
  };
  const scene = (s: Scene, rang: number) => {
    const FONDU = fonduDe(s),
      derniere = s == film.scenes.at(-1),
      entree = doux((t - s.debut) / FONDU),
      sortie = derniere ? doux((s.fin - t) / 1.4) : doux((s.fin + FONDU - t) / FONDU),
      ici = t - s.debut,
      p = ici / (s.fin - s.debut + FONDU);
    c.textAlign = "center";
    if (s.sorte == "photos") {
      // Un plan recouvre le précédent : pas de trou noir entre deux.
      c.globalAlpha = entree * (film.scenes[rang + 1]?.sorte == "photos" ? 1 : sortie);
      const n = s.jours.length,
        debout = H >= L;
      s.jours.forEach((jour, i) => {
        const jeu = u * 1.2,
          [l, h] = debout ? [L, (H - jeu * (n - 1)) / n] : [(L - jeu * (n - 1)) / n, H];
        photo(jour, debout ? 0 : i * (l + jeu), debout ? i * (h + jeu) : 0, l, h, p, (rang + i) % 2 ? 1 : -1);
      });
      const voile = c.createLinearGradient(0, H * 0.55, 0, H);
      voile.addColorStop(0, "#0000");
      voile.addColorStop(1, "#000c");
      c.fillStyle = voile;
      c.fillRect(0, 0, L, H);
      const bref = FONDU < 0.5,
        o = bref ? entree : Math.min(doux((ici - 0.4) / 0.7), doux((s.fin - t) / 0.5)),
        mots = s.texte ? lignes(s.texte, 5, L * 0.84).slice(0, 4) : [];
      c.textAlign = "left";
      mots.forEach((ligne, i) => ecrire(ligne, L * 0.07, H - u * (9 + (mots.length - 1 - i) * 6.4), 5, o));
      ecrire(s.date, L * 0.07, H - u * (9 + mots.length * 6.4 + (mots.length ? 0.6 : -0.6)), 3.3, o * 0.8);
      return;
    }
    const o = entree * sortie,
      milieu = L / 2;
    if (s.sorte == "titre" || s.sorte == "fin") {
      c.globalAlpha = o * 0.85;
      c.save();
      c.translate(milieu, H / 2);
      c.scale((u * 34) / 100, (u * 34) / 100);
      c.rotate(-0.25 + ici * 0.03);
      c.strokeStyle = s.sorte == "fin" ? "#ee5a3f" : CREME;
      c.lineWidth = 2;
      c.lineCap = "round";
      // L'ensō se découvre en tournant.
      c.beginPath();
      c.moveTo(0, 0);
      const a = 2.06;
      c.arc(0, 0, 160, a, a + Math.max(0.01, doux(ici / 2) * 6.27));
      c.clip();
      (anneau ??= enso(1).map(d => new Path2D(d))).forEach(couche => c.stroke(couche));
      c.restore();
    }
    if (s.sorte == "titre") {
      c.letterSpacing = `${(1 + ici * 0.25) * u * 0.5}px`;
      ecrire(s.titre, milieu, H / 2 + u * 2, 11, o);
      c.letterSpacing = "0px";
      ecrire(s.sous, milieu, H / 2 + u * 10, 4.4, o * 0.8);
    }
    if (s.sorte == "tableaux") {
      c.globalAlpha = o;
      c.fillStyle = "#e9dfca";
      c.fillRect(0, 0, L, H);
      const n = s.mois.length,
        debout = H > L * 1.2,
        // 300 sur 380 : les tableaux se suivent dans la longueur.
        k = debout
          ? Math.min((L * 0.8) / 300, (H * 0.92) / (400 * n))
          : Math.min((L * 0.92) / (320 * n), (H * 0.8) / 380);
      s.mois.forEach(({ traits, poses }, i) => {
        c.save();
        c.translate(
          debout ? (L - 300 * k) / 2 : (L - 320 * k * n) / 2 + 320 * k * i + 10 * k,
          debout ? (H - 400 * k * n) / 2 + 400 * k * i + 10 * k : (H - 380 * k) / 2,
        );
        c.scale(k, k);
        const avance = poses * doux((ici - 0.3 - i * 0.35) / (s.fin - s.debut - 1.6));
        traits.slice(0, Math.ceil(avance)).forEach((trait, r) => {
          c.globalAlpha = o * trait.opacite;
          c.fillStyle = trait.couleur;
          c.fill(new Path2D(trait.tracer(borner(avance - r))));
        });
        c.restore();
      });
    }
    if (s.sorte == "gens") {
      const haut = H / 2 - (s.noms.length * 9 * u) / 2;
      ecrire(avec(), milieu, haut - u * 2, 3.6, o * 0.7);
      s.noms.forEach((nom, i) =>
        ecrire(nom, milieu, haut + u * (7 + i * 9), 6, o * doux((ici - 0.3 - i * 0.22) / 0.7)),
      );
    }
    if (s.sorte == "fin") {
      ecrire("日新", milieu, H / 2 + u * 3.6, 11, o);
      ecrire(joursDits(s.jours), milieu, H / 2 + u * 11, 4, o * doux((ici - 0.8) / 0.8) * 0.85);
      ecrire(generique(s.de), milieu, H / 2 + u * 45, 3.8, o * doux((ici - 1.4) / 0.9) * 0.8);
    }
  };
  film.scenes.forEach((s, i) => {
    if (t >= s.debut && t < s.fin + (s == film.scenes.at(-1) ? 0.01 : fonduDe(s))) scene(s, i);
  });
  c.globalAlpha = 1;
}
