import { useMemo, useRef } from "react";
import { useHorloge } from "./horloge";
import { creerNuage, point } from "./particules";
import { hasard } from "./pinceau";
import { useFinesse } from "./reglage";

/** Un volume de particules qui tourne et se métamorphose. */
export function Nuage({
  nombre,
  rayon,
  grain = 1,
  force = () => 0,
  eclat = () => 0,
}: {
  nombre: number;
  rayon: number;
  grain?: number;
  force?: () => number;
  eclat?: () => number;
}) {
  const plans = useRef<(SVGPathElement | null)[]>([]),
    { quantite, taille } = useFinesse(),
    total = Math.round(nombre * quantite),
    dessiner = useMemo(() => creerNuage(total), [total]);
  useHorloge(t =>
    dessiner(t, rayon, Math.max(0, force()), Math.max(0, eclat())).forEach((d, i) =>
      plans.current[i]?.setAttribute("d", d),
    ),
  );
  return [0, 1, 2].map(i => (
    <path
      key={i}
      ref={p => void (plans.current[i] = p)}
      className="pixels"
      strokeWidth={grain * taille * (1 + i * 0.55)}
      opacity={[0.3, 0.6, 1][i]}
    />
  ));
}

/** Des particules qui dérivent lentement derrière toute la carte. */
export function Poussiere({ largeur, hauteur }: { largeur: number; hauteur: number }) {
  const trace = useRef<SVGPathElement>(null),
    { quantite, taille } = useFinesse();
  useHorloge(t => {
    let d = "";
    for (let i = 0; i < 30 * quantite; i++) {
      const x = ((hasard(i) + t * 0.012 * (0.3 + hasard(i + 80))) % 1) * 2 - 1,
        y = hasard(i + 160) * 2 - 1;
      d += point(x * largeur, y * hauteur + 6 * Math.sin(t * 0.6 + i));
    }
    trace.current?.setAttribute("d", d);
  });
  return <path ref={trace} className="pixels poussiere" strokeWidth={1.3 * taille} />;
}
