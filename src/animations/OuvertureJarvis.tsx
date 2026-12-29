import { animate } from "motion/react";
import { useEffect, useRef } from "react";
import { ANNEAU, pointsDuTrace, TRAITS } from "./kanji";
import { Ecran } from "./Ouverture";
import { point } from "./particules";
import { hasard } from "./pinceau";
import { lireFinesse, useFinesse } from "./reglage";
import type { Point } from "./formes";

const NOM = "nisshin",
  SIGNES = "日新01<>/#+=月火水木金土";

/** Où finit chaque particule : le soleil, puis l'anneau et les kanji. Dessin de 200 sur 260. */
function places(): { soleil: Point[]; reste: Point[] } {
  // Trop peu de particules, et les kanji ne se liraient plus.
  const quantite = Math.max(0.5, lireFinesse().quantite),
    nombre = (n: number) => Math.round(n * quantite);
  const surLogo = ([x, y]: Point): Point => [(x - 16) * 3.4, (y - 16) * 3.4 - 55],
    soleil = Array.from({ length: nombre(150) }, (_, i): Point => {
      const r = 27 * Math.sqrt((i + 0.5) / nombre(150));
      return [Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r - 55];
    });
  return {
    soleil,
    reste: [
      ...pointsDuTrace(ANNEAU, nombre(110)).map(surLogo),
      ...TRAITS.flatMap(d => pointsDuTrace(d, nombre(17))).map(([x, y]): Point => [(x - 100) * 0.72, y * 0.72 + 14]),
    ],
  };
}

/** Des particules éparses tournoient, s'assemblent en logo et en kanji, puis éclatent vers l'app. */
export function Jarvis({ fermer }: { fermer: () => void }) {
  const soleil = useRef<SVGPathElement>(null),
    reste = useRef<SVGPathElement>(null),
    nom = useRef<HTMLElement>(null),
    { taille } = useFinesse();
  useEffect(() => {
    const but = places();
    const tracer = (points: Point[], graine: number, t: number) =>
      points
        .map(([x, y], i) => {
          const alea = hasard(i + graine),
            k = Math.max(0, Math.min(1, (t - 0.1 - alea * 0.75) / 0.85)),
            arrive = 1 - (1 - k) ** 4,
            sortie = Math.max(0, t - 2.45) ** 2 * (4 + alea * 9),
            // Départ : un tourbillon large, qui se resserre.
            angle = alea * 6.28 + (1 - arrive) * 3.2,
            rayon = (1 - arrive) * (70 + 150 * hasard(i + graine + 500)),
            // De temps en temps, une image « saute ».
            saut = t > 1.75 && t < 1.85 && y % 14 < 7 ? 9 : 0;
          return point(
            x * (1 + sortie) + Math.cos(angle) * rayon + saut,
            (y + 20) * (1 + sortie) - 20 + Math.sin(angle) * rayon,
          );
        })
        .join("");
    const film = animate(0, 3.4, {
      duration: 3.4,
      ease: "linear",
      onUpdate: t => {
        soleil.current?.setAttribute("d", tracer(but.soleil, 1, t));
        reste.current?.setAttribute("d", tracer(but.reste, 300, t));
        // Le nom se déchiffre lettre par lettre.
        if (nom.current)
          nom.current.textContent = [...NOM]
            .map((lettre, i) =>
              t < 1.1 ? "\u00a0" : t > 1.35 + i * 0.09 ? lettre : SIGNES[Math.floor(t * 22 + i * 5) % SIGNES.length],
            )
            .join("");
      },
    });
    return () => film.stop();
  }, []);
  return (
    <Ecran fermer={fermer} sortie={0.45}>
      <svg className="jarvis" viewBox="-100 -130 200 260">
        <path ref={soleil} className="pixels soleil" strokeWidth={2.1 * taille} />
        <path ref={reste} className="pixels" strokeWidth={1.7 * taille} />
      </svg>
      <b ref={nom} className="code">
        &nbsp;
      </b>
    </Ecran>
  );
}
