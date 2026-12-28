import { useEffect, useEffectEvent, useLayoutEffect } from "react";
import { journal } from "../outils/journal";
import { auCalme } from "./reglage";

/* Mouvement continu de l'orbe et de la carte. Tout dépend d'une seule horloge, « phase » (en secondes) : on peut quitter
   la page et y revenir, le mouvement reprend là où il en serait. Rien ne tourne hors de ces deux pages. */
const abonnes = new Set<(t: number) => void>();
let phase = 0,
  dernier = 0,
  vitesse = 1,
  enMarche = false;

function avancer() {
  const maintenant = performance.now();
  phase += ((maintenant - dernier) / 1000) * vitesse;
  dernier = maintenant;
}

function battre() {
  enMarche = abonnes.size > 0 && !auCalme();
  if (!enMarche) return;
  requestAnimationFrame(battre);
  // 30 images par seconde suffisent à un mouvement lent et ménagent la batterie. Ce qui suit le doigt a besoin de plus.
  if (journal().mouv && performance.now() - dernier < 30) return;
  avancer();
  abonnes.forEach(placer => placer(phase));
}

/** placer(phase) met en place un élément pour l'instant donné ; appelé aussi après chaque dessin de React. */
export function useHorloge(placer: (t: number) => void) {
  const actuel = useEffectEvent(placer);
  useLayoutEffect(() => actuel(phase));
  useEffect(() => {
    const abonne = (t: number) => actuel(t);
    abonnes.add(abonne);
    if (!enMarche) {
      dernier = performance.now();
      battre();
    }
    return () => void abonnes.delete(abonne);
  }, []);
}

/** Le temps passe plus vite pendant qu'on parle. */
export const accelerer = (n: number) => (vitesse = n);
