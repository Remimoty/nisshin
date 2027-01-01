import { animate, motionValue, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { galet, hexagone, surLaCourbe, tige, type Point } from "./formes";
import type { Place } from "./plan";
import { auPlusFluide } from "./horloge";
import { point } from "./particules";
import { hasard, petitEnso, plume } from "./pinceau";
import { auCalme, lireFinesse, type Mouvement } from "./reglage";

/* Comment la carte du Cercle bouge, pour chaque choix de « Mouvements ». */

/** Rayon du cercle pointillé d'où partent les liens. */
export const ORBITE = 78;

export interface Elements {
  trait: SVGPathElement;
  attache: SVGCircleElement;
  impulsion: SVGCircleElement;
  noeud: SVGGElement;
  corps?: SVGPathElement;
  halo?: SVGPathElement;
}

interface Allure {
  /** Met en place une personne et son lien ; force : épaisseur et vivacité du lien, de 0 à 5. Rend le centre de la personne. */
  placer: (e: Elements, place: Place, i: number, t: number, force: number) => Point;
  /** De 0 à 1 : où en est l'arrivée de la personne sur la carte. */
  presence: (i: number) => number;
  /** Ce que la personne fait quand on la touche ou la tire. */
  gestes: (i: number) => object;
}

const poser = (e: Element | undefined, attributs: Record<string, string | number>) => {
  for (const nom in attributs) e?.setAttribute(nom, String(attributs[nom]));
};

/** Chaque personne flotte autour de sa place. Les voisins bougent presque ensemble : ils ne se heurtent pas. */
function flotter({ angle, x, y, origine, calme = 0 }: Place, t: number) {
  const ampleur = 1 - 0.86 * calme,
    centre: Point = [
      x + (7 * Math.sin(t * 0.55 + angle * 2) + 2 * Math.sin(t * 0.9 + angle * 3)) * ampleur,
      y + (7 * Math.cos(t * 0.43 + angle * 2) + 2 * Math.sin(t * 0.8 + angle)) * ampleur,
    ];
  if (origine) {
    // D'un proche à l'autre : la tige descend d'abord, puis va vers la personne.
    const [ox, oy] = origine,
      [dx, dy] = [centre[0] - ox, centre[1] - oy],
      a = Math.atan2(dy, dx),
      ondulation = 8 * Math.sin(t * 0.7 + angle * 4) * ampleur;
    return {
      a,
      attache: [ox, oy] as Point,
      depart: () => [ox, oy] as Point,
      centre,
      courbure: [ox + dx * 0.28 - Math.sin(a) * ondulation, oy + dy * 0.62 + Math.cos(a) * ondulation] as Point,
    };
  }
  const a = angle + 0.1 * Math.sin(t * 0.5 + angle * 2),
    attache: Point = [Math.cos(a) * ORBITE, Math.sin(a) * ORBITE],
    ondulation = 14 * Math.sin(t * 0.7 + angle * 4) * ampleur;
  return {
    a,
    attache,
    /** D'où part le lien : plus ou moins loin de moi, selon l'allure. */
    depart: (rayon: number) => surOrbite(a, rayon),
    centre,
    courbure: [attache[0] * 1.2 - Math.sin(a) * ondulation, attache[1] * 1.2 + Math.cos(a) * ondulation] as Point,
  };
}
const surOrbite = (a: number, rayon: number): Point => [Math.cos(a) * rayon, Math.sin(a) * rayon];

/** Où en est l'impulsion sur le lien, de 0 à 1. */
const avanceeDeLImpulsion = (t: number, i: number, force: number) =>
  (t * (0.12 + Math.min(5, force) * 0.04) + i * 0.37) % 1;

const classique: Allure = {
  placer(e, place, i, t, force) {
    const { attache, centre, courbure, depart } = flotter(place, t),
      k = avanceeDeLImpulsion(t, i, force),
      [ix, iy] = surLaCourbe(attache, courbure, centre, k),
      [x, y] = centre,
      [ax, ay] = attache,
      [dx, dy] = depart(46);
    poser(e.noeud, { transform: `translate(${x} ${y}) scale(${place.taille})` });
    poser(e.trait, { d: `M${dx} ${dy}L${ax} ${ay}Q${courbure[0]} ${courbure[1]} ${x} ${y}` });
    poser(e.attache, { cx: ax, cy: ay });
    poser(e.impulsion, { cx: ix, cy: iy, opacity: Math.sin(k * Math.PI) });
    return centre;
  },
  presence: () => 1,
  gestes: () => ({}),
};

/** Ressorts d'une personne : son arrivée sur la carte, et l'écart que le doigt lui impose. */
interface Ressorts {
  arrivee: MotionValue<number>;
  dx: MotionValue<number>;
  dy: MotionValue<number>;
}
const creerRessorts = (): Ressorts => ({
  arrivee: motionValue(auCalme() ? 1 : 0),
  dx: motionValue(0),
  dy: motionValue(0),
});

/** Au bord de la carte, une personne résiste puis s'arrête : son rond et son nom restent visibles. */
type Limites = (centre: Point) => Point;
const limiter = (cadre: () => readonly [demiLargeur: number, demiHauteur: number, x: number, y: number]): Limites => {
  const freiner = (x: number, bord: number, jeu: number) =>
    x > bord ? bord + jeu * (1 - Math.exp((bord - x) / jeu)) : x;
  return ([vx, vy]) => {
    const [demiLargeur, demiHauteur, cx, cy] = cadre(),
      [x, y] = [vx - cx, vy - cy];
    return [
      cx + Math.sign(x) * freiner(Math.abs(x), demiLargeur - 52, 6),
      cy + (y > 0 ? freiner(y, demiHauteur - 62, 10) : -freiner(-y, demiHauteur - 47, 10)),
    ];
  };
};

const RETOUR = { type: "spring", stiffness: 210, damping: 9, mass: 0.9 } as const;

/** Tirer une personne : les voisines suivent un peu, et tout revient en rebondissant. */
function tirer(ressorts: Ressorts[], versLaCarte: (pixels: number) => number, onPince: () => boolean) {
  return (i: number) => {
    let depart: { x: number; y: number } | null = null;
    const suivre = (e: PointerEvent) => {
      if (!depart || auCalme() || onPince()) return;
      auPlusFluide(300);
      const x = versLaCarte(e.clientX - depart.x),
        y = versLaCarte(e.clientY - depart.y);
      ressorts.forEach((ressort, voisin) => {
        const ecart = Math.min(Math.abs(voisin - i), ressorts.length - Math.abs(voisin - i)),
          part = ecart == 0 ? 1 : 0.35 / ecart;
        ressort.dx.stop();
        ressort.dy.stop();
        ressort.dx.set(x * part);
        ressort.dy.set(y * part);
      });
    };
    const lacher = () => {
      if (!depart) return;
      depart = null;
      auPlusFluide(1800);
      ressorts.forEach(({ dx, dy }) => {
        animate(dx, 0, RETOUR);
        animate(dy, 0, RETOUR);
      });
    };
    return {
      onPointerDown(e: PointerEvent) {
        depart = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: suivre,
      onPointerUp: lacher,
      onPointerCancel: lacher,
    };
  };
}

/**
 * Organique : les personnes sortent du centre sur des tiges souples. On peut les tirer : les voisines suivent un peu,
 * et tout revient en rebondissant.
 */
function organique(
  ressorts: Ressorts[],
  versLaCarte: (pixels: number) => number,
  limites: Limites,
  onPince: () => boolean,
): Allure {
  return {
    placer(e, place, i, t, force) {
      const { arrivee, dx, dy } = ressorts[i],
        { attache, centre, courbure, depart } = flotter(place, t),
        ne = arrivee.get(),
        // Un lien étiré se tend : sa courbe s'aplatit.
        tension = Math.min(1, Math.hypot(dx.get(), dy.get()) / 80),
        but = limites([centre[0] + dx.get(), centre[1] + dy.get()]),
        pli: Point = [
          courbure[0] * (1 - tension * 0.4) + dx.get() * 0.25,
          courbure[1] * (1 - tension * 0.4) + dy.get() * 0.25,
        ],
        ici = surLaCourbe(attache, pli, but, ne),
        { taille } = lireFinesse(),
        largeur = (1.6 + Math.min(4, force * 0.7)) * taille * place.finesse,
        // La tige qui pousse s'arrête où en est la personne.
        pliIci: Point = [attache[0] + (pli[0] - attache[0]) * ne, attache[1] + (pli[1] - attache[1]) * ne],
        k = avanceeDeLImpulsion(t, i, force),
        [ix, iy] = surLaCourbe(attache, pliIci, ici, k),
        choisi = !!e.noeud?.classList.contains("on");
      poser(e.noeud, { transform: `translate(${ici[0]} ${ici[1]}) scale(${Math.max(0.01, ne) * place.taille})` });
      poser(e.trait, {
        d: tige(depart(44), pliIci, ici, [
          largeur + 7 * taille * place.finesse,
          largeur,
          largeur + 3.5 * taille * place.finesse,
        ]),
      });
      poser(e.attache, { cx: 0, cy: 0, r: 0 });
      poser(e.impulsion, { cx: ix, cy: iy, r: 2 + largeur * 0.55, opacity: ne < 0.9 ? 0 : Math.sin(k * Math.PI) });
      poser(e.corps, { d: galet(choisi ? 25 : 23, t * 1.1, i * 1.7, 0.055 + tension * 0.1) });
      poser(e.halo, { d: galet(choisi ? 31 : 28, t * 0.8, i * 1.7 + 1, 0.07 + tension * 0.12) });
      return ici;
    },
    presence: i => ressorts[i].arrivee.get(),
    gestes: tirer(ressorts, versLaCarte, onPince),
  };
}

/** Jarvis : des liens faits de particules qui filent vers la personne, et des viseurs qui tournent autour d'elle. */
const FLUX = 11;
const jarvis = (
  ressorts: Ressorts[],
  versLaCarte: (pixels: number) => number,
  limites: Limites,
  onPince: () => boolean,
): Allure => ({
  placer(e, place, i, t, force) {
    const { arrivee, dx, dy } = ressorts[i],
      { attache, centre, courbure, depart: partir } = flotter(place, t),
      ne = arrivee.get(),
      but = limites([centre[0] + dx.get(), centre[1] + dy.get()]),
      ici = surLaCourbe(attache, courbure, but, ne),
      pli: Point = [attache[0] + (courbure[0] - attache[0]) * ne, attache[1] + (courbure[1] - attache[1]) * ne],
      depart = partir(60),
      vitesse = 0.1 + Math.min(5, force) * 0.05,
      choisi = !!e.noeud?.classList.contains("on"),
      { quantite } = lireFinesse(),
      flux = Math.max(4, Math.round(FLUX * quantite * place.finesse)),
      parArc = Math.round(8 * quantite);
    let lien = "";
    for (let n = 0; n < flux; n++) {
      const k = (n / flux + t * vitesse) % 1,
        [x, y] = surLaCourbe(depart, pli, ici, k),
        // Le faisceau s'ouvre au milieu et se referme aux deux bouts.
        large = 7 * Math.sin(k * Math.PI);
      lien += point(x, y) + point(x + large * Math.sin(n * 2.4 + t * 1.7), y + large * Math.cos(n * 3.1 + t * 1.3));
    }
    let viseur = "";
    const rayon = choisi ? 32 : 28;
    // Trois arcs de grains tournent autour de la personne…
    for (let n = 0; n < 3 * parArc; n++) {
      const [x, y] = surOrbite(
        t * 0.9 + i + Math.floor(n / parArc) * 2.09 + (n % parArc) * (1.28 / parArc),
        rayon + 1.6 * (hasard(n) - 0.5),
      );
      viseur += point(x, y);
    }
    // … et quelques-uns en sens inverse, un peu plus loin.
    for (let n = 0; n < 4 * quantite; n++) {
      const [x, y] = surOrbite(n * 0.7 - t * (0.5 + hasard(n)), rayon + 3 + 5 * hasard(n + i));
      viseur += point(x, y);
    }
    poser(e.noeud, { transform: `translate(${ici[0]} ${ici[1]}) scale(${Math.max(0.01, ne) * place.taille})` });
    poser(e.trait, { d: lien });
    poser(e.attache, { r: 0 });
    poser(e.impulsion, { r: 0 });
    poser(e.corps, { d: hexagone(choisi ? 25 : 23, Math.PI / 6) });
    poser(e.halo, { d: viseur });
    return ici;
  },
  presence: i => ressorts[i].arrivee.get(),
  gestes: tirer(ressorts, versLaCarte, onPince),
});

/** Encre : les liens sont des coups de pinceau, et chaque personne une tache qui s'étale au bout. */
const encre = (ressorts: Ressorts[]): Allure => ({
  placer(e, place, i, t, force) {
    const ne = ressorts[i].arrivee.get(),
      { a, attache, centre, courbure, depart: partir } = flotter(place, t * 0.6),
      avance = Math.min(1, ne / 0.6),
      tache = Math.max(0, (ne - 0.45) / 0.55),
      bout = surLaCourbe(attache, courbure, centre, avance),
      pli: Point = [attache[0] + (courbure[0] - attache[0]) * avance, attache[1] + (courbure[1] - attache[1]) * avance],
      { taille } = lireFinesse(),
      largeur = (2 + Math.min(5, force * 0.8)) * taille * place.finesse,
      k = avanceeDeLImpulsion(t * 0.6, i, force),
      [ix, iy] = surLaCourbe(attache, pli, bout, k),
      choisi = !!e.noeud?.classList.contains("on");
    poser(e.noeud, {
      transform: `translate(${centre[0]} ${centre[1]}) scale(${place.taille})`,
      opacity: Math.min(1, tache * 2),
    });
    // Deux traits de plume qui se croisent : un plein, et un délié très fin.
    const depart = partir(50),
      ligne = (ecart: number) =>
        Array.from({ length: 21 }, (_, n) => {
          const [x, y] = surLaCourbe(depart, pli, bout, n / 20),
            vague =
              ecart * Math.sin((n / 20) * 2 * Math.PI + 0.3 * Math.sin(t * 0.4 + i)) * Math.sin((n / 20) * Math.PI);
          return [x - Math.sin(a) * vague, y + Math.cos(a) * vague] as Point;
        });
    poser(e.trait, {
      d:
        plume(ligne(9 * place.finesse), 0.9 * place.finesse, largeur * 1.5) +
        plume(ligne(-7 * place.finesse), 0.6 * place.finesse, 1.1 * taille * place.finesse),
    });
    poser(e.attache, { cx: attache[0], cy: attache[1], r: 0 });
    poser(e.impulsion, {
      cx: ix,
      cy: iy,
      r: 1.5 + 2.5 * Math.sin(k * Math.PI),
      opacity: ne < 1 ? 0 : 0.8 * Math.sin(k * Math.PI),
    });
    poser(e.corps, { d: galet(24 * (0.3 + 0.7 * tache), t * 0.35, i * 2.3, 0.11) });
    // Un petit ensō autour de chacun, jamais tourné pareil.
    poser(e.halo, {
      d: petitEnso(taille),
      transform: `rotate(${i * 97 + t * 4}) scale(${Math.max(0.01, (choisi ? 0.34 : 0.3) * tache)})`,
    });
    return centre;
  },
  presence: i => ressorts[i].arrivee.get(),
  gestes: () => ({}),
});

export function useAllure(
  mouvement: Mouvement,
  places: Place[],
  /** Le groupe qui contient toute la carte : son échelle dit combien vaut un pixel. */
  monde: RefObject<SVGGElement | null>,
  /** La moitié de ce qui est visible, et son centre. */
  cadre: () => readonly [demiLargeur: number, demiHauteur: number, x: number, y: number],
  onPince: () => boolean,
): Allure {
  // Un jeu de ressorts par personne, gardé tant qu'elle reste sur la carte.
  const [parNom] = useState(() => new Map<string, Ressorts>()),
    animes = useRef(new Set<string>()),
    noms = places.map(p => p.cle),
    ressorts = noms.map(nom => {
      if (!parNom.has(nom)) parNom.set(nom, creerRessorts());
      return parNom.get(nom)!;
    }),
    cles = noms.join("|");

  useEffect(() => {
    for (const nom of parNom.keys())
      if (!noms.includes(nom)) {
        parNom.delete(nom);
        animes.current.delete(nom);
      }
    noms.forEach((nom, i) => {
      if (animes.current.has(nom) || auCalme()) return;
      animes.current.add(nom);
      const retard = Math.min(0.9, i * 0.05);
      auPlusFluide(2200);
      animate(
        ressorts[i].arrivee,
        1,
        mouvement == "encre"
          ? { duration: 1.3, delay: 0.35 + retard, ease: [0.3, 0.1, 0.2, 1] }
          : { type: "spring", stiffness: 95, damping: 10, delay: retard },
      );
    });
    // Seul un changement de personnes, ou de mouvement, compte ici.
  }, [cles, mouvement]);

  if (mouvement == "classique") return classique;
  if (mouvement == "encre") return encre(ressorts);
  const versLaCarte = (pixels: number) => pixels / (monde.current!.getScreenCTM()?.a || 1),
    limites = limiter(cadre);
  return (mouvement == "jarvis" ? jarvis : organique)(ressorts, versLaCarte, limites, onPince);
}
