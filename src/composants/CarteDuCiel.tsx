import { SIGNES_DESSINES } from "../donnees/signes";
import { signe, SIGNES } from "../outils/astres";
import { tr } from "../outils/langue";

/** Chaque astre : sa couleur, et ce dont il parle. */
export const ASTRES: Record<string, { couleur: string; role: string }> = {
  Soleil: { couleur: "#f2a541", role: "Qui tu es" },
  Lune: { couleur: "#8fa8e8", role: "Ce que tu ressens" },
  Ascendant: { couleur: "#ee5a3f", role: "Ce que les autres voient" },
  Mercure: { couleur: "#3fa9c9", role: "Ta façon de penser" },
  Vénus: { couleur: "#d0607e", role: "Ta façon d'aimer" },
  Mars: { couleur: "#e0763c", role: "Ce qui te met en route" },
  Jupiter: { couleur: "#8b6fc0", role: "Là où tu vois grand" },
  Saturne: { couleur: "#c9973f", role: "Ce qui te demande du temps" },
};
const ELEMENTS = ["#ee5a3f", "#2a9d8f", "#f2a541", "#3fa9c9"],
  /** Les angles qui relient deux astres, et leur couleur : à l'aise, ou en tension. */
  LIENS: [number, string][] = [
    [120, "#2a9d8f"],
    [60, "#3fa9c9"],
    [90, "#ee5a3f"],
    [180, "#ee5a3f"],
  ];

export const Trace = ({ nom }: { nom: string }) => (
  // Tracés écrits dans donnees/signes.ts.
  <svg
    className="picto"
    viewBox="0 0 24 24"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: SIGNES_DESSINES[nom] }}
  />
);
/** Le même, posé dans un dessin plus grand. */
const Pose = ({ nom, x, y, cote }: { nom: string; x: number; y: number; cote: number }) => (
  <g
    transform={`translate(${x - cote / 2} ${y - cote / 2}) scale(${cote / 24})`}
    dangerouslySetInnerHTML={{ __html: SIGNES_DESSINES[nom] }}
  />
);

/** Le cercle des douze signes, et les astres à leur place. L'ascendant est à gauche, comme le veut l'usage. */
export function CarteDuCiel({
  positions,
  choisi,
  choisir,
  unique,
}: {
  positions: Record<string, number>;
  choisi: string;
  choisir: (astre: string) => void;
  unique: string | null;
}) {
  const depart = positions.Ascendant ?? 0,
    point = (longitude: number, rayon: number) => {
      const a = ((180 + depart - longitude) * Math.PI) / 180;
      return [160 + Math.cos(a) * rayon, 160 + Math.sin(a) * rayon].map(n => +n.toFixed(1)) as [number, number];
    },
    places = placer(positions, point);
  return (
    <svg className="carte-du-ciel" viewBox="2 2 316 316">
      {SIGNES.map(([nom], i) => {
        const [x, y] = point(i * 30 + 15, 136);
        return (
          <g key={nom} style={{ "--k": unique ?? ELEMENTS[i % 4] } as React.CSSProperties}>
            <path className="part" d={`M${point(i * 30 + 0.6, 136)}A136 136 0 0 0 ${point(i * 30 + 29.4, 136)}`} />
            <Pose nom={nom} x={x} y={y} cote={17} />
          </g>
        );
      })}
      <circle className="fond" cx="160" cy="160" r="118" />
      <circle className="coeur" cx="160" cy="160" r="26" />
      {liens(positions).map(([a, b, couleur]) => (
        <line
          key={a + b}
          x1={places[a][0]}
          y1={places[a][1]}
          x2={places[b][0]}
          y2={places[b][1]}
          stroke={couleur}
          opacity={choisi == a || choisi == b ? 0.9 : 0.28}
        />
      ))}
      {Object.keys(ASTRES)
        .filter(nom => places[nom])
        .map(nom => {
          const [x, y] = places[nom],
            on = nom == choisi;
          return (
            <g
              key={nom}
              role="button"
              tabIndex={0}
              className={"astre" + (on ? " on" : "")}
              style={{ "--k": unique ?? ASTRES[nom].couleur } as React.CSSProperties}
              aria-label={`${tr(nom)}, ${tr(SIGNES[signe(positions[nom])][0])}`}
              aria-pressed={on}
              onClick={() => choisir(nom)}
              onKeyDown={e => (e.key == "Enter" || e.key == " ") && choisir(nom)}
            >
              {/* Se touche plus largement qu'il ne se voit. */}
              <circle className="autour" cx={x} cy={y} r="19" />
              <circle className="rond" cx={x} cy={y} r={on ? 16 : 13} />
              <Pose nom={nom} x={x} y={y} cote={on ? 19 : 15} />
            </g>
          );
        })}
    </svg>
  );
}

/** Deux astres trop proches se décalent vers le centre pour ne pas se couvrir. */
function placer(positions: Record<string, number>, point: (longitude: number, rayon: number) => [number, number]) {
  const places: Record<string, [number, number]> = {};
  for (const nom of Object.keys(ASTRES)) {
    if (positions[nom] == null) continue;
    let rayon = 98;
    while (rayon > 40) {
      const ici = point(positions[nom], rayon);
      if (Object.values(places).every(p => Math.hypot(p[0] - ici[0], p[1] - ici[1]) > 30)) break;
      rayon -= 6;
    }
    places[nom] = point(positions[nom], rayon);
  }
  return places;
}

function liens(positions: Record<string, number>) {
  const noms = Object.keys(positions);
  return noms.flatMap((a, i) =>
    noms.slice(i + 1).flatMap((b): [string, string, string][] => {
      const ecart = Math.abs(((positions[a] - positions[b] + 540) % 360) - 180),
        lien = LIENS.find(([angle]) => Math.abs(ecart - angle) < 6);
      return lien ? [[a, b, lien[1]]] : [];
    }),
  );
}
