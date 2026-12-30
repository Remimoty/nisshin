import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { lesTraits, preparerLesTraits } from "../outils/phrases";

/** Écrit ces signes trait par trait : un pinceau large suit chaque chemin, et le contour du trait en garde la forme. */
export function ecrire(mots: string, pas: number, depart: number): [ReactNode, number] {
  const traits = lesTraits(),
    signes = [...mots];
  if (!signes.every(s => traits?.[s])) return [<i className="sans-pinceau">{mots}</i>, depart + 600];
  let quand = depart;
  const dessin = signes.map((signe, place) => (
    // Les tracés sont posés tête en bas, dans un carré de 1 000.
    <g key={place} transform={`translate(${place * 1000} 880) scale(1 -1)`}>
      {traits![signe].map(([contour, chemin], i) => {
        const nom = `trait-${depart}-${place}-${i}`,
          longueur = chemin.slice(1).reduce((n, [x, y], k) => n + Math.hypot(x - chemin[k][0], y - chemin[k][1]), 260),
          debut = quand;
        quand += pas;
        return (
          <g key={i}>
            <clipPath id={nom}>
              <path d={contour} />
            </clipPath>
            <polyline
              clipPath={`url(#${nom})`}
              points={chemin.join(" ")}
              style={
                {
                  "--l": Math.round(longueur),
                  animationDelay: debut + "ms",
                  animationDuration: pas * 2.4 + "ms",
                } as CSSProperties
              }
            />
          </g>
        );
      })}
    </g>
  ));
  return [
    <svg
      className="pinceau"
      viewBox={`-30 -30 ${signes.length * 1000 + 60} 1060`}
      style={{ width: `min(${signes.length * 15.5}vw, ${signes.length * 64}px, 100%)` }}
      aria-hidden="true"
    >
      {dessin}
    </svg>,
    quand,
  ];
}

/** Un mot japonais qui s'écrit au pinceau en arrivant. */
export function Pinceau({ mots }: { mots: string }) {
  const [, setPret] = useState(!!lesTraits());
  useEffect(() => void preparerLesTraits().then(() => setPret(true)), []);
  return ecrire(mots, 90, 200)[0];
}
