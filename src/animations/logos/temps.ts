import { useEffect, useState } from "react";

/* Les emblèmes sont dessinés d'après un temps, en secondes depuis le début de l'ouverture. Sans temps, ils sont finis. */

export const FINI = Infinity;
const borner = (x: number) => Math.max(0, Math.min(1, x));
/** Où l'on en est entre deux instants, de 0 à 1. */
export const entre = (t: number, debut: number, fin: number) => (t == FINI ? 1 : borner((t - debut) / (fin - debut)));
export const doux = (x: number) => x * x * (3 - 2 * x);
/** Part vite et se pose. */
export const pose = (x: number) => 1 - (1 - x) ** 4;

/** Le temps qui passe, image par image, jusqu'à la durée voulue. */
export function useTemps(duree: number) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let image = 0;
    const depart = performance.now(),
      avancer = () => {
        const ecoule = (performance.now() - depart) / 1000;
        setT(ecoule);
        if (ecoule < duree) image = requestAnimationFrame(avancer);
      };
    image = requestAnimationFrame(avancer);
    return () => cancelAnimationFrame(image);
  }, []);
  return t;
}
