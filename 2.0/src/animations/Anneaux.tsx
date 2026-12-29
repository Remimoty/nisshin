import { useMemo, useRef, type SVGProps } from "react";
import { useHorloge } from "./horloge";
import { point } from "./particules";
import { hasard } from "./pinceau";
import { useFinesse } from "./reglage";

/** Anneaux façon « interface de pilotage » : part du rayon, épaisseur, tirets, degrés par seconde. */
const ANNEAUX = [
  { part: 1, epais: 0.012, tirets: [0.02, 0.045], vitesse: 6 },
  { part: 0.88, epais: 0.035, tirets: [1.5, 0.34], vitesse: -11 },
  { part: 0.76, epais: 0.012, tirets: [], vitesse: 0 },
  { part: 0.68, epais: 0.05, tirets: [0.5, 0.2, 0.12, 0.2], vitesse: 16 },
];

/** Les mêmes anneaux, faits de grains un peu dispersés. Rayon 100. */
const GRAINS = [
  { part: 1, nombre: 64, epais: 2, arcs: 0, vitesse: 6 },
  { part: 0.89, nombre: 150, epais: 5, arcs: 4, vitesse: -11 },
  { part: 0.77, nombre: 70, epais: 1.5, arcs: 0, vitesse: 4 },
  { part: 0.68, nombre: 72, epais: 5, arcs: 7, vitesse: 16 },
];
function tracerLesGrains(quantite: number, leger?: boolean) {
  return GRAINS.filter((_, i) => !leger || i % 2).map(({ part, nombre, epais, arcs, vitesse }) => {
    const n = Math.round(nombre * quantite);
    let d = "";
    for (let i = 0; i < n; i++) {
      const k = i / n,
        // Un anneau en plusieurs arcs laisse un vide d'un quart entre deux.
        tour = arcs ? (Math.floor(k * arcs) + ((k * arcs) % 1) * 0.76) / arcs : k,
        a = (tour + (hasard(i) - 0.5) * 0.006) * 2 * Math.PI,
        // Quelques grains s'échappent.
        r = 100 * part + (hasard(i + 500) - 0.5) * epais + (hasard(i + 900) > 0.93 ? 6 : 0);
      d += point(Math.cos(a) * r, Math.sin(a) * r);
    }
    return { d, vitesse };
  });
}

export const Anneaux = ({ rayon }: { rayon: number }) => (
  <Tournants
    elements={ANNEAUX.map(({ part, epais, tirets, vitesse }) => ({
      vitesse,
      r: rayon * part,
      strokeWidth: rayon * epais,
      strokeDasharray: tirets.map(n => n * rayon).join(" "),
      className: "ring",
    }))}
  />
);

export function AnneauxDeGrains({ rayon, grain, leger }: { rayon: number; grain: number; leger?: boolean }) {
  const { quantite, taille } = useFinesse(),
    grains = useMemo(() => tracerLesGrains(quantite, leger), [quantite, leger]);
  return (
    <g transform={`scale(${rayon / 100})`}>
      <Tournants
        elements={grains.map(({ d, vitesse }) => ({
          vitesse,
          d,
          strokeWidth: (grain * taille * 100) / rayon,
          className: "pixels",
        }))}
      />
    </g>
  );
}

/** Des cercles, ou des tracés s'ils ont un « d », qui tournent chacun à leur vitesse. */
function Tournants({ elements }: { elements: ({ vitesse: number } & SVGProps<SVGElement>)[] }) {
  const refs = useRef<(SVGElement | null)[]>([]);
  useHorloge(t =>
    elements.forEach(
      ({ vitesse }, i) => vitesse && refs.current[i]?.setAttribute("transform", `rotate(${(t * vitesse) % 360})`),
    ),
  );
  return elements.map(({ vitesse, ...reste }, i) => {
    const Forme = (reste.d ? "path" : "circle") as "path";
    return <Forme key={i} ref={e => void (refs.current[i] = e)} {...(reste as SVGProps<SVGPathElement>)} />;
  });
}
