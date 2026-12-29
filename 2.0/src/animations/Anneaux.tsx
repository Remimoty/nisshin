import { useRef } from "react";
import { useHorloge } from "./horloge";

/** Anneaux façon « interface de pilotage » : part du rayon, épaisseur, tirets, degrés par seconde. */
const ANNEAUX = [
  { part: 1, epais: 0.012, tirets: [0.02, 0.045], vitesse: 6 },
  { part: 0.88, epais: 0.035, tirets: [1.5, 0.34], vitesse: -11 },
  { part: 0.76, epais: 0.012, tirets: [], vitesse: 0 },
  { part: 0.68, epais: 0.05, tirets: [0.5, 0.2, 0.12, 0.2], vitesse: 16 },
];

export function Anneaux({ rayon }: { rayon: number }) {
  const cercles = useRef<(SVGCircleElement | null)[]>([]);
  useHorloge(t =>
    ANNEAUX.forEach(
      ({ vitesse }, i) => vitesse && cercles.current[i]?.setAttribute("transform", `rotate(${(t * vitesse) % 360})`),
    ),
  );
  return ANNEAUX.map(({ part, epais, tirets }, i) => (
    <circle
      key={part}
      ref={c => void (cercles.current[i] = c)}
      r={rayon * part}
      strokeWidth={rayon * epais}
      strokeDasharray={tirets.map(n => n * rayon).join(" ")}
      className="ring"
    />
  ));
}
