import { SIGNES_DESSINES } from "../donnees/signes";
import { ELEMENTS, signe, SIGNES } from "../outils/astres";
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
/** La place d'un astre sur le cercle, en degrés, pour que deux voisins ne se touchent pas. */
const ECART = 26;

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
    ecartes = ecarter(positions);
  return (
    <svg className="carte-du-ciel" viewBox="2 2 316 316">
      {SIGNES.map(([nom], i) => {
        const [x, y] = point(i * 30 + 15, 136);
        return (
          <g key={nom} style={{ "--k": unique ?? ELEMENTS[i % 4].couleur } as React.CSSProperties}>
            <path className="part" d={`M${point(i * 30 + 0.6, 136)}A136 136 0 0 0 ${point(i * 30 + 29.4, 136)}`} />
            <Pose nom={nom} x={x} y={y} cote={17} />
          </g>
        );
      })}
      <circle className="fond" cx="160" cy="160" r="118" />
      {dansLOrdre(positions).map(nom => {
        const [x, y] = point(ecartes[nom], 84),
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
            {/* Un fil le relie à sa vraie place. */}
            <path className="fil" d={`M${point(positions[nom], 118)}L${point(positions[nom], 110)}L${[x, y]}`} />
            {/* Se touche plus largement qu'il ne se voit. */}
            <circle className="autour" cx={x} cy={y} r="20" />
            <circle className="rond" cx={x} cy={y} r={on ? 18 : 15} />
            <Pose nom={nom} x={x} y={y} cote={on ? 21 : 18} />
          </g>
        );
      })}
    </svg>
  );
}

/** Les astres dans l'ordre du cercle : ce que suivent les flèches. */
export const dansLOrdre = (positions: Record<string, number>) =>
  Object.keys(ASTRES)
    .filter(nom => positions[nom] != null)
    .sort((a, b) => positions[a] - positions[b]);

/** Deux astres trop proches s'écartent sur le cercle, chacun de moitié, pour que tous se touchent. */
function ecarter(positions: Record<string, number>) {
  const noms = dansLOrdre(positions),
    angles = noms.map(nom => positions[nom]);
  // Les angles restent dans l'ordre, sans repasser par zéro : c'est le premier, un tour plus loin, qui suit le dernier.
  for (let tour = 0; tour < 200 && noms.length > 1; tour++)
    for (let i = 0; i < noms.length; i++) {
      const dernier = i == noms.length - 1,
        k = dernier ? 0 : i + 1,
        manque = ECART - (angles[k] + (dernier ? 360 : 0) - angles[i]);
      if (manque <= 0) continue;
      angles[i] -= manque / 2;
      angles[k] += manque / 2;
    }
  return Object.fromEntries(noms.map((nom, i) => [nom, angles[i]]));
}
