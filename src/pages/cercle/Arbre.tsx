import { useMemo, useRef } from "react";
import { Bouton, BoutonIcone, teinte } from "../../composants/Base";
import { Fantome, useGlisser } from "../../composants/Glisser";
import { traceDe } from "../../composants/Picto";
import { PLUS_PRES, useZoom } from "../../animations/zoom";
import { dessinerLArbre, ECART, ETAGE, type Union } from "../../outils/arbre";
import { direLAge } from "../../outils/anniversaires";
import {
  aPlacer,
  descendDe,
  direLeLien,
  estUneSouche,
  familleDe,
  generations,
  lienEntre,
  MOI,
  placerParLesRoles,
} from "../../outils/famille";
import { useJournal, type Personne } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { COULEURS_DES_LIENS, initiales, lienDe } from "../../outils/liens";
import { Rond } from "./Rond";

/** Le cadre, dans le repère du dessin. */
const DEMI_L = 190,
  DEMI_H = 262,
  /** En dessous, les prénoms ne se lisent plus : on s'ouvre plus près, centré sur moi. */
  LISIBLE = 0.8,
  /** Un peu trop grand : mieux vaut le voir en entier. */
  ENTIER = 0.6;
export const ALLIANCE = "#c78bff";
/** La place d'un enfant, entre ses deux parents. */
const ENTRE = "entre|";

const direLaCible = (id: string, cible: string | null) => {
  if (!cible) return tr("Lâche-la sur quelqu'un, ou entre deux parents");
  const nom = (x: string) => (x == MOI ? frEn("toi", "you") : x);
  if (!cible.startsWith(ENTRE)) return frEn(`Relier ${id} à ${nom(cible)}`, `Link ${id} to ${nom(cible)}`);
  const [a, b] = cible.slice(ENTRE.length).split("|").map(nom);
  return frEn(`${id} : l'enfant de ${a} et ${b}`, `${id}: child of ${a} and ${b}`);
};

/** L'arbre de ma famille : une ligne par génération, un trait par lien. Il se pince et se glisse comme la carte. */
export function Arbre({
  ouvrir,
  ajouter,
  relier,
  enfanter,
}: {
  ouvrir: (id: string) => void;
  ajouter: () => void;
  /** Une bulle lâchée sur quelqu'un : reste à dire ce qu'elle est pour lui. */
  relier: (a: string, b: string) => void;
  /** Lâchée entre les deux d'un couple : leur enfant. */
  enfanter: (enfant: string, parents: string[]) => void;
}) {
  const j = useJournal(),
    f = useMemo(() => familleDe(j), [j.people, j.moi]),
    { places, unions, rangs } = useMemo(() => dessinerLArbre(f), [f]),
    dessin = useRef<SVGSVGElement>(null),
    attendent = aPlacer(j, generations(f)),
    visibles = places.filter(p => !estUneSouche(p.id)),
    xs = visibles.map(p => p.x),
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
    y = (id: string) => de.get(id)!.rang * ETAGE,
    glisser = useGlisser(
      (id, cible) => (cible.startsWith(ENTRE) ? enfanter(id, cible.slice(ENTRE.length).split("|")) : relier(id, cible)),
      (id, cible) => {
        if (!cible.startsWith(ENTRE)) return f.gens.has(cible) && cible != id;
        const deux = cible.slice(ENTRE.length).split("|");
        return !deux.includes(id) && !deux.some(p => descendDe(f, p, id));
      },
    ),
    tenue = glisser.tenu && f.gens.get(glisser.tenu.id);
  if (visibles.length < 2)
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

  const milieu = (u: Union) => (u.b ? (de.get(u.a)!.x + de.get(u.b)!.x) / 2 : 0);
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
    // Frères et sœurs dont on ne connaît pas les parents : une barre les réunit, et rien au-dessus.
    if (estUneSouche(u.a))
      return <path key={u.a} d={enfants.map(e => `M${mx} ${barre}H${e.x}V${e.rang * ETAGE - 27}`).join("")} />;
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
          onPointerMove={e => glisser.tenu || gestes.onPointerMove(e)}
        >
          <g transform={`translate(${vue.x} ${vue.y}) scale(${vue.echelle * ajuste}) translate(${-cx} ${-cy})`}>
            <g className="liens">{unions.map(trait)}</g>
            {visibles.map(({ id, x, rang }) => (
              <Visage
                key={id}
                id={id}
                personne={f.gens.get(id)}
                x={x}
                y={rang * ETAGE}
                allie={id != MOI && !!lienEntre(f, MOI, id)?.allie}
                dit={id == MOI ? frEn("Moi", "Me") : id + ", " + direLeLien(f, MOI, id)}
                toucher={() => aBouge.current || ouvrir(id)}
                cible={glisser.cible == id}
                prise={id != MOI ? glisser.saisir(id, "long", () => (aBouge.current = true)) : undefined}
              />
            ))}
            {/* Entre les deux d'un couple, pendant qu'on tient quelqu'un : la place de leur enfant. */}
            {glisser.tenu &&
              unions.map(
                u =>
                  u.b &&
                  de.get(u.a)!.rang == de.get(u.b)!.rang && (
                    <circle
                      key={u.a + u.b}
                      className={"entre-deux" + (glisser.cible == ENTRE + u.a + "|" + u.b ? " visee" : "")}
                      data-cible={ENTRE + u.a + "|" + u.b}
                      cx={milieu(u)}
                      cy={y(u.a) - (Math.abs(de.get(u.a)!.x - de.get(u.b)!.x) > ECART + 2 ? 40 : 0)}
                      r="17"
                    />
                  ),
              )}
          </g>
        </svg>
        {glisser.tenu && <p className="vers-qui">{direLaCible(glisser.tenu.id, glisser.cible)}</p>}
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
        {attendent.length ? (
          <span className="lab">{tr("À placer : tire une bulle vers l'arbre")}</span>
        ) : (
          <Bouton classe="chip" onClick={ajouter}>
            {tr("+ Ajouter quelqu’un")}
          </Bouton>
        )}
      </div>
      {attendent.length > 0 && (
        <div className="a-placer">
          <button type="button" aria-label={tr("+ Ajouter quelqu’un")} onClick={ajouter}>
            <span className="rond-de-personne ajouter">+</span>
            <span>{tr("Ajouter")}</span>
          </button>
          {attendent.map(p => (
            <button
              key={p.name}
              type="button"
              className={glisser.tenu?.id == p.name ? "parti" : undefined}
              onClick={() => ouvrir(p.name)}
              {...glisser.saisir(p.name, "haut")}
            >
              <Rond personne={p} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      )}
      <Fantome tenu={glisser.tenu}>{tenue && <Rond personne={tenue} />}</Fantome>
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
  cible,
  prise,
}: {
  id: string;
  personne?: Personne;
  x: number;
  y: number;
  allie: boolean;
  dit: string;
  toucher: () => void;
  /** Une bulle qu'on tient est au-dessus d'elle. */
  cible: boolean;
  prise?: object;
}) {
  const moi = id == MOI,
    dessin = traceDe(p?.ico),
    nom = moi ? "" : id.length > 12 ? id.slice(0, 11) + "…" : id,
    age = p ? direLAge(p) : "";
  return (
    <g
      className={"visage" + (moi ? " moi" : "") + (p?.mort ? " parti" : "") + (cible ? " visee" : "")}
      data-cible={id}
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
      {...prise}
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
