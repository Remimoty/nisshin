interface Part {
  cle: string;
  nom: string;
  valeur: number;
  couleur: string;
}
const CENTRE = 110,
  RAYON = 82,
  /** Un petit jour entre les parts, en degrés. */
  JOUR = 2.5;

const point = (angle: number) => {
  const a = ((angle - 90) * Math.PI) / 180;
  return `${(CENTRE + RAYON * Math.cos(a)).toFixed(1)} ${(CENTRE + RAYON * Math.sin(a)).toFixed(1)}`;
};

/** Un anneau coupé en parts. Toucher une part la met en avant, et le milieu en parle. */
export function Camembert({
  parts,
  choisie,
  choisir,
  titre,
  texte,
  valeur,
}: {
  parts: Part[];
  choisie: string | null;
  choisir: (cle: string) => void;
  titre: string;
  texte: string;
  valeur: string;
}) {
  const pleines = parts.filter(p => p.valeur > 0),
    total = pleines.reduce((s, p) => s + p.valeur, 0);
  let depart = 0;
  return (
    <svg className="camembert" viewBox="0 0 220 220">
      {!pleines.length && <circle cx={CENTRE} cy={CENTRE} r={RAYON} />}
      {pleines.map(p => {
        const large = (p.valeur / total) * 360,
          debut = depart,
          // Une part minuscule reste un trait, et une part seule fait presque tout le tour.
          fin = debut + Math.max(1, Math.min(359.9, large - (pleines.length > 1 ? JOUR : 0)));
        depart += large;
        return (
          <path
            key={p.cle}
            role="button"
            aria-label={p.nom}
            aria-pressed={choisie == p.cle}
            className={choisie == null ? "" : choisie == p.cle ? "choisie" : "eteinte"}
            stroke={p.couleur}
            d={`M${point(debut)}A${RAYON} ${RAYON} 0 ${fin - debut > 180 ? 1 : 0} 1 ${point(fin)}`}
            onClick={() => choisir(p.cle)}
          />
        );
      })}
      <text x={CENTRE} y="105" className="titre">
        {titre}
      </text>
      <text x={CENTRE} y="126" className="doux">
        {texte}
      </text>
      <text x={CENTRE} y="144">
        {valeur}
      </text>
    </svg>
  );
}
