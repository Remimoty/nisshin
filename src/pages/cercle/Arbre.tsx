import { useMemo, useRef } from "react";
import { Bouton, BoutonIcone, teinte } from "../../composants/Base";
import { traceDe } from "../../composants/Picto";
import { PLUS_PRES, useZoom } from "../../animations/zoom";
import { dessinerLArbre, ECART, ETAGE, type Union } from "../../outils/arbre";
import { direLAge } from "../../outils/anniversaires";
import { aPlacer, direLeLien, familleDe, generations, lienEntre, MOI, placerParLesRoles } from "../../outils/famille";
import { useJournal, type Personne } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { COULEURS_DES_LIENS, initiales, lienDe } from "../../outils/liens";

/** Le cadre, dans le repère du dessin. */
const DEMI_L = 190,
  DEMI_H = 262,
  /** En dessous, les prénoms ne se lisent plus : on s'ouvre plus près, centré sur moi. */
  LISIBLE = 0.8,
  /** Un peu trop grand : mieux vaut le voir en entier. */
  ENTIER = 0.6;
export const ALLIANCE = "#c78bff";

export const nomDeGeneration = (rang: number) =>
  rang < -3
    ? frEn("Plus loin encore", "Further back")
    : rang == -3
      ? tr("Arrière-grands-parents")
      : rang == -2
        ? tr("Grands-parents")
        : rang == -1
          ? tr("Parents, oncles et tantes")
          : rang == 0
            ? tr("Ma génération")
            : rang == 1
              ? tr("Enfants et neveux")
              : tr("Petits-enfants");

/** L'arbre de ma famille : une ligne par génération, un trait par lien. Il se pince et se glisse comme la carte. */
export function Arbre({ ouvrir, ajouter }: { ouvrir: (id: string) => void; ajouter: () => void }) {
  const j = useJournal(),
    f = useMemo(() => familleDe(j), [j.people, j.moi]),
    { places, unions, rangs } = useMemo(() => dessinerLArbre(f), [f]),
    dessin = useRef<SVGSVGElement>(null),
    attendent = aPlacer(j, generations(f)),
    xs = places.map(p => p.x),
    [gauche, droite] = [Math.min(...xs) - 50, Math.max(...xs) + 50],
    haut = rangs[0] * ETAGE - 44,
    bas = rangs.at(-1)! * ETAGE + 66,
    ajuste = Math.min(1.1, (DEMI_L * 2) / (droite - gauche), (DEMI_H * 2) / (bas - haut)),
    [cx, cy] = [(gauche + droite) / 2, (haut + bas) / 2],
    depart = ajuste < ENTIER ? LISIBLE / ajuste : 1,
    { vue, zoomer, aBouge, gestes } = useZoom(dessin, DEMI_L, DEMI_H, {
      // Un arbre plus grand se rouvre à sa taille.
      cle: "vue de l'arbre " + places.length,
      entiere: depart > 1 ? { echelle: depart, x: cx * ajuste * depart, y: cy * ajuste * depart } : undefined,
    }),
    de = new Map(places.map(p => [p.id, p])),
    y = (id: string) => de.get(id)!.rang * ETAGE;
  if (places.length < 2)
    return (
      <div className="arbre-vide">
        <p>
          {tr(
            "Dis qui sont tes parents : l'arbre se dessine tout seul, et trouve les oncles, les cousins et les grands-parents.",
          )}
        </p>
        <div className="chips">
          {attendent.length > 0 && <Bouton onClick={placerParLesRoles}>{tr("Partir de ceux que j'ai déjà")}</Bouton>}
          <Bouton onClick={() => ouvrir(MOI)}>{tr("Commencer par mes parents")}</Bouton>
        </div>
      </div>
    );

  const trait = (u: Union, n: number) => {
    const a = de.get(u.a)!,
      b = u.b ? de.get(u.b) : undefined,
      cote = b && a.rang == b.rang && Math.abs(Math.abs(a.x - b.x) - ECART) < 2,
      [g, d] = b && b.x < a.x ? [b, a] : [a, b],
      ya = y(u.a),
      // Deux couples voisins n'ont pas leur barre à la même hauteur.
      barre = ya + 72 + (n % 3) * 6,
      mx = cote ? (a.x + b!.x) / 2 : b ? (a.x + b.x) / 2 : a.x,
      enfants = u.enfants.map(e => de.get(e)!);
    return (
      <g key={u.a + "|" + u.b}>
        {b && (
          <path
            className={"union" + (u.fini ? " finie" : "")}
            d={
              cote
                ? `M${g.x + 27} ${ya}H${d!.x - 27}`
                : // Entre les deux, il y a quelqu'un : le trait passe au-dessus.
                  `M${g.x} ${ya - 27}V${ya - 40}H${d!.x}V${y(d!.id) - 27}`
            }
          />
        )}
        {enfants.length > 0 && (
          <path
            d={
              (cote
                ? `M${mx} ${ya}V${barre}`
                : b
                  ? `M${a.x} ${ya + 62}V${barre}M${b.x} ${ya + 62}V${barre}M${a.x} ${barre}H${b.x}`
                  : `M${mx} ${ya + 62}V${barre}`) +
              enfants.map(e => `M${mx} ${barre}H${e.x}V${e.rang * ETAGE - 27}`).join("")
            }
          />
        )}
      </g>
    );
  };
  return (
    <>
      <div className="web arbre">
        <svg
          ref={dessin}
          viewBox={`${-DEMI_L} ${-DEMI_H} ${DEMI_L * 2} ${DEMI_H * 2}`}
          role="group"
          aria-label={tr("Mon arbre")}
          {...gestes}
        >
          <g transform={`translate(${vue.x} ${vue.y}) scale(${vue.echelle * ajuste}) translate(${-cx} ${-cy})`}>
            <g className="liens">{unions.map(trait)}</g>
            {places.map(({ id, x, rang }) => (
              <Visage
                key={id}
                id={id}
                personne={f.gens.get(id)}
                x={x}
                y={rang * ETAGE}
                allie={id != MOI && !!lienEntre(f, MOI, id)?.allie}
                dit={id == MOI ? frEn("Moi", "Me") : id + ", " + direLeLien(f, MOI, id)}
                toucher={() => aBouge.current || ouvrir(id)}
              />
            ))}
          </g>
        </svg>
        <div className="zoomer">
          {vue.echelle > 1 && (
            <>
              <BoutonIcone icone="Recentrer" nom={tr("Tout revoir")} onClick={() => zoomer(0)} />
              <Bouton aria-label={tr("Dézoomer")} onClick={() => zoomer(0.6)}>
                −
              </Bouton>
            </>
          )}
          <Bouton disabled={vue.echelle >= PLUS_PRES} aria-label={tr("Zoomer")} onClick={() => zoomer(1.7)}>
            +
          </Bouton>
        </div>
      </div>
      <div className="legend">
        <Bouton classe="chip" onClick={ajouter}>
          {tr("+ Ajouter quelqu’un")}
        </Bouton>
        {attendent.length > 0 && <span className="lab">{tr("À placer")}</span>}
        {attendent.map(p => (
          <Bouton
            key={p.name}
            classe="chip"
            style={teinte(COULEURS_DES_LIENS[lienDe(p)])}
            onClick={() => ouvrir(p.name)}
          >
            {p.name}
          </Bouton>
        ))}
      </div>
    </>
  );
}

function Visage({
  id,
  personne: p,
  x,
  y,
  allie,
  dit,
  toucher,
}: {
  id: string;
  personne?: Personne;
  x: number;
  y: number;
  allie: boolean;
  dit: string;
  toucher: () => void;
}) {
  const moi = id == MOI,
    dessin = traceDe(p?.ico),
    nom = moi ? "" : id.length > 12 ? id.slice(0, 11) + "…" : id,
    age = p ? direLAge(p) : "";
  return (
    <g
      className={"visage" + (moi ? " moi" : "") + (p?.mort ? " parti" : "")}
      transform={`translate(${x} ${y})`}
      style={teinte(allie ? ALLIANCE : p && !moi ? COULEURS_DES_LIENS[lienDe(p)] : "#f4a63f")}
      role="button"
      tabIndex={0}
      aria-label={dit}
      onClick={toucher}
      onKeyDown={e => {
        if (e.key != "Enter" && e.key != " ") return;
        e.preventDefault();
        toucher();
      }}
    >
      <circle r={moi ? 29 : 26} />
      {p?.img ? (
        <image href={p.img} x="-24" y="-24" width="48" height="48" className="photo" />
      ) : dessin ? (
        <svg x="-13" y="-13" width="26" height="26" viewBox="0 0 24 24" className="dessin">
          <g dangerouslySetInnerHTML={{ __html: dessin }} />
        </svg>
      ) : (
        <text y="5">{moi ? frEn("Moi", "Me") : initiales(id)}</text>
      )}
      <text y="45">{nom}</text>
      <text y="59" className="age">
        {age}
      </text>
    </g>
  );
}
