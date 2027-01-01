import { useRef, useState, type PointerEvent, type RefObject } from "react";
import { auPlusFluide } from "./horloge";
import { ETIREMENT, type Place } from "./plan";
import { auCalme } from "./reglage";

/** Durée d'un appui long, et ce que le doigt peut trembler sans l'annuler. */
const APPUI = 420,
  TREMBLE = 9;

/**
 * Appui long sur une bulle : elle se décroche et suit le doigt, et une corbeille apparaît. La lâcher dedans appelle
 * jeter ; sur quelqu'un, relier ; ailleurs, elle retourne à sa place.
 */
export function usePrise(
  monde: RefObject<SVGGElement | null>,
  places: Place[],
  jeter: (place: Place) => void,
  /** Qui est sous ce point de la carte, à part celle qu'on tient. */
  sous: (x: number, y: number, tenue: string) => string | null,
  relier: (place: Place, cible: string) => void,
) {
  const [tenue, setTenue] = useState<string | null>(null),
    [cible, setCible] = useState<string | null>(null),
    [surLaCorbeille, setSurLaCorbeille] = useState(false),
    corbeille = useRef<HTMLDivElement>(null),
    doigt = useRef({ x: 0, y: 0 }),
    minuterie = useRef<ReturnType<typeof setTimeout>>(undefined),
    [, redessiner] = useState(0);

  /** Où est le doigt sur la carte. */
  const ici = () =>
    new DOMPoint(doigt.current.x, doigt.current.y).matrixTransform(monde.current!.getScreenCTM()!.inverse());
  const dedans = () => {
    const c = corbeille.current?.getBoundingClientRect(),
      { x, y } = doigt.current,
      marge = 26;
    return !!c && x > c.left - marge && x < c.right + marge && y > c.top - marge && y < c.bottom + marge;
  };

  return {
    tenue,
    cible,
    corbeille,
    surLaCorbeille,
    /** La place d'une bulle tenue est sous le doigt. */
    deplacer(place: Place): Place {
      if (place.cle != tenue) return place;
      const { x, y } = ici();
      return {
        ...place,
        x,
        y,
        angle: Math.atan2(y / ETIREMENT, x),
        taille: place.taille * (surLaCorbeille ? 0.7 : 1.15),
      };
    },
    /** Au début d'un toucher. quandTenue : prévient que ce ne sera ni un clic ni un déplacement de la carte. */
    commencer(e: PointerEvent, quandTenue: () => void) {
      clearTimeout(minuterie.current);
      const cle = (e.target as Element).closest<SVGElement>("[data-cle]")?.dataset.cle;
      doigt.current = { x: e.clientX, y: e.clientY };
      if (!cle || !e.isPrimary || !places.find(p => p.cle == cle)?.personne) return;
      minuterie.current = setTimeout(() => {
        quandTenue();
        auPlusFluide(400);
        setTenue(cle);
      }, APPUI);
    },
    /** Rend vrai si la bulle suit le doigt : la carte ne doit alors pas bouger. */
    suivre(e: PointerEvent) {
      if (!e.isPrimary) {
        // Un second doigt : c'est un pincement.
        clearTimeout(minuterie.current);
        return !!tenue;
      }
      if (!tenue) {
        if (Math.hypot(e.clientX - doigt.current.x, e.clientY - doigt.current.y) > TREMBLE)
          clearTimeout(minuterie.current);
        return false;
      }
      doigt.current = { x: e.clientX, y: e.clientY };
      auPlusFluide(300);
      if (dedans() != surLaCorbeille) setSurLaCorbeille(!surLaCorbeille);
      const { x, y } = ici();
      setCible(dedans() ? null : sous(x, y, tenue));
      // Animations réduites : rien ne redessine tout seul.
      if (auCalme()) redessiner(n => n + 1);
      return true;
    },
    lacher(e: PointerEvent) {
      if (!e.isPrimary) return;
      clearTimeout(minuterie.current);
      if (!tenue) return;
      const place = places.find(p => p.cle == tenue);
      auPlusFluide(900);
      setTenue(null);
      setSurLaCorbeille(false);
      setCible(null);
      if (!place || e.type != "pointerup") return;
      if (dedans()) jeter(place);
      else if (cible) relier(place, cible);
    },
  };
}
