import { useEffect, useRef, useState } from "react";
import { useHorloge } from "./horloge";
import { auCalme } from "./reglage";
import type { Trait } from "./tableau";

/** Le tableau tel qu'il est aujourd'hui. Les traits gagnés pendant qu'on le regarde se posent sous les yeux. */
export function TableauDuMois({ traits, poses, nom }: { traits: Trait[]; poses: number; nom: string }) {
  const [depart] = useState(poses);
  return (
    <svg className="tableau" viewBox="0 0 300 380" role="img" aria-label={nom}>
      {traits
        .slice(0, poses)
        .map((trait, i) =>
          i < depart || auCalme() ? (
            <path key={i} d={trait.tracer(1)} fill={trait.couleur} opacity={trait.opacite} />
          ) : (
            <TraitQuiSePose key={i} trait={trait} attente={(i - depart) * 60} />
          ),
        )}
    </svg>
  );
}

const DUREE = 700;
function TraitQuiSePose({ trait, attente }: { trait: Trait; attente: number }) {
  const chemin = useRef<SVGPathElement>(null),
    debut = useRef(0);
  useEffect(() => void (debut.current = performance.now() + attente), []);
  useHorloge(() => {
    const k = Math.max(0, Math.min(1, (performance.now() - debut.current) / DUREE));
    if (debut.current) chemin.current?.setAttribute("d", trait.tracer(1 - (1 - k) ** 2));
  });
  return <path ref={chemin} fill={trait.couleur} opacity={trait.opacite} />;
}
