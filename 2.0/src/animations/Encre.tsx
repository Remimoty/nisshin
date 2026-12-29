import { animate, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { arc, galet } from "./formes";
import { DEPART, enso, hasard, TOUR } from "./pinceau";
import { auCalme, useFinesse } from "./reglage";

/** Une tache d'encre qui éclabousse, s'étale, puis s'efface dans le papier. */
export function Goutte({ x, y, taille }: { x: number; y: number; taille: number }) {
  const tache = useRef<SVGGElement>(null);
  useEffect(() => {
    const [corps, eclats] = tache.current!.children;
    const etalement = animate(0, 1, {
      duration: 1.9,
      ease: [0.1, 0.7, 0.3, 1],
      onUpdate: k => {
        corps.setAttribute("d", galet(taille * (0.25 + 0.75 * k), k * 2, x, 0.2));
        eclats.setAttribute("transform", `scale(${Math.min(1, 0.3 + k * 1.4)})`);
        tache.current?.setAttribute("opacity", String(0.55 * (1 - k) ** 1.4));
      },
    });
    return () => etalement.stop();
  }, [taille, x]);
  return (
    <g ref={tache} className="couche" transform={`translate(${x} ${y})`} opacity="0">
      <path />
      <g>
        {[0, 1, 2, 3, 4, 5].map(i => {
          const a = hasard(x + i) * 6.28,
            distance = taille * (1.05 + hasard(y + i * 3) * 0.55);
          return (
            <circle
              key={i}
              cx={Math.cos(a) * distance}
              cy={Math.sin(a) * distance}
              r={taille * (0.03 + hasard(i + taille) * 0.07)}
            />
          );
        })}
      </g>
    </g>
  );
}

/** Le cercle zen, brossé d'un seul geste : un cache s'ouvre le long du trait, puis disparaît. */
export function Enso({ rayon, retard = 0, duree = 1.1 }: { rayon: number; retard?: number; duree?: number }) {
  const cache = useId(),
    { taille } = useFinesse(),
    [fini, setFini] = useState(auCalme());
  return (
    <g transform={`scale(${rayon / 100})`} className="enso-trait">
      {!fini && (
        <mask id={cache} maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260">
          <motion.path
            d={arc(100, DEPART - 4, TOUR + 6)}
            fill="none"
            stroke="#fff"
            strokeWidth={44 * Math.max(1, taille)}
            strokeLinecap="butt"
            initial={{ pathLength: 0, pathSpacing: 2 }}
            animate={{ pathLength: 1, pathSpacing: 2 }}
            transition={{ duration: duree, delay: retard, ease: [0.5, 0.05, 0.25, 1] }}
            onAnimationComplete={() => setFini(true)}
          />
        </mask>
      )}
      <g mask={fini ? undefined : `url(#${cache})`}>
        {enso(taille).map((d, i) => (
          <path key={i} d={d} className="poil" strokeWidth={1.5 * taille} opacity={[0.95, 0.85, 0.7][i]} />
        ))}
      </g>
    </g>
  );
}
