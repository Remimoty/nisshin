import { useEffect, useRef, type CSSProperties } from "react";
import { frEn, langue, tr } from "../../outils/langue";
import { niveau } from "../../outils/voix";
import { Appui } from "../../pages/Etagere";
import { alea, contour, couper, entree, graineDe, Icone, nomCourt, toucher, useCentre } from "../commun";
import type { Pieces, Univers } from "../contrat";
import { cheminDeLune } from "../lune";
import { direDepuis } from "../vues";
import "./courbes.css";

/* Courbes : une carte de randonnée. Des altitudes, un sentier magenta, et un drapeau là où l'on est. */

const ALTITUDES = ["#c6dba6", "#d7e2b0", "#ece6b8", "#e6d3a1", "#d8bb8c", "#f7f5ee"];
/** Une montagne vue d'en haut, une courbe par altitude. */
const Mont = ({ x, y, r, graine, n = 6 }: { x: number; y: number; r: number; graine: number; n?: number }) => (
  <g className="mont">
    {Array.from({ length: n }, (_, i) => (
      <path
        key={i}
        d={contour(x + i * r * 0.018 * Math.sin(graine), y - i * r * 0.02, r * (1 - i / n), graine + i * 0.12, 0.16)}
        fill={ALTITUDES[Math.min(i, ALTITUDES.length - 1)]}
        strokeWidth={i % 5 ? 1 : 2}
      />
    ))}
  </g>
);
/** Un drapeau planté à ce point. */
const Drapeau = ({ x, y }: { x: number; y: number }) => (
  <g className="drapeau">
    <path d={`M${x} ${y}C${x - 22} ${y - 28} ${x - 17} ${y - 50} ${x} ${y - 50}S${x + 22} ${y - 28} ${x} ${y}Z`} />
    <circle cx={x} cy={y - 33} r="6" />
  </g>
);

/** Un sentier balisé, une étape par page. */
function Menu({ entrees }: Pieces["Menu"]) {
  const menu = useCentre();
  return (
    <nav ref={menu}>
      {entrees.map(e => (
        <button key={e.cle} {...entree(e)}>
          <span>{nomCourt(e.cle)}</span>
          {e.pastille && <i className="pastille" />}
        </button>
      ))}
    </nav>
  );
}

const SENTIER = "M36 268C80 230 60 190 120 200S170 250 210 214 196 150 232 128";
/** La carte du jour : le sentier avance avec les tuiles remplies. */
function Seuil({
  salut,
  nomDuJour,
  date,
  temps,
  sommeil,
  combien,
  faites,
  total,
  phrase,
  cadre,
  commencer,
}: Pieces["Seuil"]) {
  const trace = useRef<SVGPathElement>(null),
    ici = useRef<SVGGElement>(null),
    part = Math.min(1, faites / Math.max(1, total));
  useEffect(() => {
    const p = trace.current?.getPointAtLength(trace.current.getTotalLength() * part);
    if (p) ici.current?.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  }, [part]);
  return (
    <div className="piece seuil">
      <svg className="carte" viewBox="0 0 390 330" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M0 0H390V330H0Z" fill="#b5d08f" />
        <path d="M0 292C90 262 130 322 210 310S340 340 390 318V330H0Z" fill="#79b9dc" />
        <Mont x={250} y={130} r={175} graine={1.2} n={9} />
        <Mont x={70} y={80} r={95} graine={3} />
        <path d={SENTIER} className="chemin-blanc" />
        <path ref={trace} d={SENTIER} className="chemin" />
        <circle cx="232" cy="128" r="7" className="but" />
        <g ref={ici} className="ici">
          <circle r="13" />
          <text x="19" y="6" className="nom-de-lieu">
            {frEn("tu es ici", "you are here")}
          </text>
        </g>
      </svg>
      <h1>{salut}</h1>
      <p>{[date || nomDuJour, temps].filter(Boolean).join(", ")}</p>
      <div className="poteau">
        <button type="button" className="start panneau-jaune" onClick={commencer}>
          <b>{tr("Commencer la journée")}</b>
          <span>
            {faites} / {total}
          </span>
        </button>
        <p className="panneau-jaune gauche">
          <b>{tr("Jours écrits")}</b>
          <span>{combien}</span>
        </p>
        {sommeil && (
          <p className="panneau-jaune">
            <b>{tr("Nuit")}</b>
            <span>{sommeil}</span>
          </p>
        )}
      </div>
      <p className="ecriteau">« {phrase.texte} »</p>
      {cadre && <div className="carte-postale">{cadre}</div>}
    </div>
  );
}

/** Le profil de la journée : une cabane par tuile, d'autant plus haute qu'elle est remplie. */
function Tuiles({ tuiles, date }: Pieces["Tuiles"]) {
  const large = 390,
    un = large / tuiles.length,
    p = tuiles.map((t, i) => ({
      x: (i + 0.5) * un,
      y: (t.faite ? 58 : t.commencee ? 104 : 142) + ((graineDe(t.nom) % 5) - 2) * 5,
    })),
    crete = p.map(({ x, y }) => `L${x.toFixed(1)} ${y}`).join("");
  return (
    <div className="piece">
      <h3 className="titre-de-carte">{date}</h3>
      <svg className="profil" viewBox={`0 0 ${large} 206`} role="group">
        <path d={`M0 ${p[0].y + 12}${crete}L390 ${p.at(-1)!.y + 12}V206H0Z`} fill="#7fae5b" />
        <path
          d={`M0 ${p[0].y + 52}${p.map(({ x, y }, i) => `L${x.toFixed(1)} ${Math.min(196, y + 44 + (i % 3) * 8)}`).join("")}L390 190V206H0Z`}
          fill="#5c8d43"
        />
        <polyline points={p.map(({ x, y }) => `${x},${y}`).join(" ")} />
        {tuiles.map((t, i) => (
          <g key={t.nom} {...toucher(t.titre, t.ouvrir)} className={t.faite ? "f" : ""}>
            <circle cx={p[i].x} cy={p[i].y} r="24" fill="transparent" />
            <path d={`M${p[i].x} ${p[i].y - 15}l12 11v13h-24v-13z`} />
          </g>
        ))}
      </svg>
      <div className="paliers">
        {tuiles.map(t => (
          <button key={t.nom} type="button" data-tuile={t.nom} className="palier" onClick={t.ouvrir}>
            <i className={t.faite ? "f" : ""}>
              <Icone nom={t.nom} />
            </i>
            <b>{t.titre}</b>
            <span>{t.resume || tr("à remplir")}</span>
            {t.neuve && <i className="a-decouvrir" />}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Où chaque émotion se trouve : la joie sur les sommets, le calme au bord du lac, le reste en chemin. */
const LIEUX: Record<string, [number, number]> = {
  ...{ Fierté: [206, 62], Joie: [296, 84], Motivation: [318, 156], Stress: [64, 72], Colère: [92, 140] },
  ...{
    Bonheur: [322, 246],
    Reconnaissance: [312, 312],
    Sérénité: [94, 306],
    Frustration: [66, 206],
    Neutre: [206, 252],
  },
  ...{ Anxiété: [184, 178], Nostalgie: [204, 338], Ennui: [322, 392], Déception: [196, 418], Tristesse: [82, 404] },
  ...{ Solitude: [70, 474], Autre: [312, 470] },
};
const Emotions = ({ options, choisies, basculer }: Pieces["Emotions"]) => (
  <svg className="piece carte-des-emotions" viewBox="0 0 390 510" role="group">
    <path d="M0 0H390V510H0Z" fill="#d3e4b4" />
    <path d={contour(326, 276, 84, 2, 0.2)} fill="#a8cd84" />
    <Mont x={280} y={98} r={122} graine={0.6} n={7} />
    <Mont x={70} y={106} r={86} graine={2.6} />
    <path d={contour(96, 304, 68, 5, 0.18)} className="lac" />
    <path d={contour(96, 304, 42, 5, 0.18)} fill="#93c8e4" />
    <path d="M164 290C196 322 178 366 236 372S310 346 390 360M236 372C200 420 250 460 214 510" className="pointilles" />
    {options.map((o, i) => {
      const [x, y] = LIEUX[o] ?? [40 + ((i * 97) % 310), 490],
        choisie = choisies.includes(o);
      return (
        <g key={o} {...toucher(tr(o), () => basculer(o))} aria-pressed={choisie}>
          <circle cx={x} cy={y} r="34" fill="transparent" />
          {choisie ? <Drapeau x={x} y={y} /> : <circle cx={x} cy={y} r="5" className="point" />}
          <text x={x} y={y + 21} className="nom-de-lieu">
            {tr(o)}
          </text>
        </g>
      );
    })}
  </svg>
);

function Orbe({ ecoute, toucher: agir }: Pieces["Orbe"]) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => niveau.on("change", n => bouton.current?.style.setProperty("--lvl", String(n))), []);
  return (
    <button
      ref={bouton}
      type="button"
      className={"piece orb-d-univers balise" + (ecoute ? " live" : "")}
      aria-label={tr(ecoute ? "Arrêter" : "Parler")}
      onClick={agir}
    >
      <span aria-hidden="true">{tr(ecoute ? "Arrêter" : "Parler")}</span>
    </button>
  );
}

/** Un archipel : une île par personne, plus grande pour les plus proches. */
function Cercle({ proches, fete }: Pieces["Cercle"]) {
  const serre = proches.length > 14,
    pasY = serre ? 92 : 122,
    lignes: (typeof proches)[] = [];
  for (let i = 0, k = 0; i < proches.length; k++) {
    const n = serre ? 4 - (k % 2) : 2 + (k % 2);
    lignes.push(proches.slice(i, i + n));
    i += n;
  }
  const haut = 40 + lignes.length * pasY + 10,
    iles = lignes.flatMap((ligne, y) =>
      ligne.map((p, x) => {
        const g = graineDe(p.nom),
          pas = 390 / ligne.length;
        return {
          ...{ p, g, r: [19, 30, 42][p.place - 1] * (serre ? 0.62 : 1) },
          x: pas * (x + 0.5) + ((g % 27) - 13) * (serre ? 0.5 : 1),
          y: 40 + pasY * (y + 0.42) + ((g % 19) - 9),
        };
      }),
    ),
    loin = proches.filter(p => (p.depuis ?? 0) > 45 && p.place > 1).toSorted((a, b) => b.depuis! - a.depuis!)[0];
  return (
    <>
      <svg className="piece archipel" viewBox={`0 0 390 ${haut}`} role="group" aria-label={tr("Carte de mon cercle")}>
        <path d={`M0 0H390V${haut}H0Z`} fill="#5fa7d0" />
        {(serre ? [12] : [32, 18]).map((d, k) =>
          iles.map(({ p, g, r, x, y }) => (
            <path key={p.nom} d={contour(x, y, r + d, g, 0.14)} fill={k || serre ? "#93c8e4" : "#74b5da"} />
          )),
        )}
        {iles.map(({ p, g, r, x, y }) => (
          <g key={p.nom} {...toucher(`${p.nom}, ${p.lien}`, p.ouvrir)}>
            <circle cx={x} cy={y} r={r + 14} fill="transparent" />
            <path d={contour(x, y, r + 6, g, 0.15)} fill="#f0e2b4" />
            <Mont x={x} y={y} r={r} graine={g} n={serre ? 3 : 4} />
            <text x={x} y={y + 6} className="nom-de-lieu">
              {couper(p.nom, serre ? 9 : 12)}
            </text>
          </g>
        ))}
      </svg>
      {(fete || loin) && <p className="ecriteau">{fete || `${loin.nom} : ${direDepuis(loin.depuis)}`}</p>}
    </>
  );
}

const ENCRES = ["#1c5a80", "#cf1467", "#2f6b2a", "#8a4b14", "#5b3a86", "#b02a1c"];
/** Un tampon par œuvre. */
const Etagere = ({ oeuvres }: Pieces["Etagere"]) => (
  <div className="piece tampons">
    {oeuvres.map(o => {
      const g = graineDe(o.titre);
      return (
        <Appui
          key={o.place}
          toucher={o.ouvrir}
          tenir={o.tenir}
          style={{ "--k": ENCRES[g % ENCRES.length], "--r": ((g % 15) - 7) * 1.1 + "deg" } as CSSProperties}
        >
          <b>{couper(o.titre, 34)}</b>
          <small>
            {[couper(o.par, 20), o.enCours ? tr("En cours") : o.note && `${o.note.toLocaleString(langue())} / 5`]
              .filter(Boolean)
              .map(x => (
                <span key={String(x)}>{x}</span>
              ))}
          </small>
        </Appui>
      );
    })}
  </div>
);

const CRETES = ["#e9eee6", "#d6e3cb", "#b9d1a6", "#98bd80", "#7dab62", "#659749"];
/** Une crête par semaine, d'autant plus haute que les jours sont pleins. */
function Mois({ cases, lettres, choisir }: Pieces["Mois"]) {
  const semaines = Array.from({ length: Math.ceil(cases.length / 7) }, (_, s) =>
      Array.from({ length: 7 }, (_, i) => cases[s * 7 + i] ?? null),
    ),
    un = 390 / 7;
  return (
    <div className="piece cretes">
      <div className="lettres">
        {lettres.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
      <svg viewBox={`0 0 390 ${28 + semaines.length * 72}`} role="group">
        {semaines.map((semaine, s) => {
          const pied = 62 + s * 72,
            haut = semaine.map(c => pied - (c?.part == null ? 4 : 10 + c.part * 38));
          return (
            <g key={s}>
              <path
                className="crete"
                fill={CRETES[s % CRETES.length]}
                d={`M-4 ${pied + 80}V${pied - 8}${haut.map((y, i) => `S${(i * un + un * 0.15).toFixed(1)} ${y} ${((i + 0.5) * un).toFixed(1)} ${y}`).join("")}L394 ${pied}V${pied + 80}Z`}
              />
              {semaine.map((c, i) => {
                if (!c) return null;
                const x = (i + 0.5) * un;
                return (
                  <g key={c.jour} {...toucher(c.dit, () => choisir(c.jour))} aria-pressed={c.choisi}>
                    <rect x={i * un} y={pied - 38} width={un} height="70" fill="transparent" />
                    {c.choisi && <circle cx={x} cy={pied + 7} r="15" className="rond" />}
                    <text x={x} y={pied + 13} className={c.aujourdhui ? "ce-jour" : ""}>
                      {c.n}
                    </text>
                    {c.travail && <path className="travail" d={`M${x - 7} ${pied + 19}h14`} />}
                    {c.fete && <circle cx={x} cy={haut[i]} r="5" className="but" />}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const PENTES = ["#6f9f56", "#4a7c3a", "#7fae5b", "#5c8d43"];
/** Un sommet par objectif, un camp par étape. */
function Objectifs({ objectifs }: Pieces["Objectifs"]) {
  const un = 390 / objectifs.length,
    demi = Math.min(120, un * 0.95);
  return (
    <div className="piece">
      <svg className="sommets" viewBox="0 0 390 230" aria-hidden="true">
        <path d="M0 0H390V230H0Z" fill="#a9d3ea" />
        {objectifs.map((o, i) => {
          const x = (i + 0.5) * un,
            y = 46 + (graineDe(o.nom) % 4) * 18,
            total = Math.min(8, Math.max(1, o.total)),
            faits = o.total ? Math.round((o.faites / o.total) * total) : 0;
          return (
            <g key={o.id}>
              <path
                d={`M${x - demi} 230L${x - 20} ${y + 26}L${x} ${y}L${x + 26} ${y + 34}L${x + demi} 230Z`}
                fill={PENTES[i % PENTES.length]}
              />
              <path
                d={`M${x - 20} ${y + 26}L${x} ${y}L${x + 26} ${y + 34}L${x + 13} ${y + 44}L${x + 2} ${y + 32}L${x - 9} ${y + 46}Z`}
                fill="#fff"
              />
              {Array.from({ length: o.total ? total : 0 }, (_, k) => {
                const t = (k + 1) / total;
                return (
                  <circle
                    key={k}
                    cx={x - 46 * (1 - t) + Math.sin(t * 7) * 7 * (1 - t)}
                    cy={222 - (222 - y) * t}
                    r="7"
                    className={k < faits ? "f" : ""}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="paliers">
        {objectifs.map(o => (
          <button key={o.id} type="button" className="palier" onClick={o.ouvrir}>
            <span>
              <b>{o.nom}</b>
              <small>
                {[
                  o.quand,
                  o.suite ? frEn("ensuite : ", "next: ") + o.suite : !o.total && tr("Ajoute une première étape"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            {o.total > 0 && `${o.faites} / ${o.total}`}
          </button>
        ))}
      </div>
    </div>
  );
}

const ROCHES = ["#6b4a2e", "#8a5c33", "#c69553", "#dcbd84", "#a4a29a", "#7f7b74"];
/** Une coupe du sol : une couche par dépense, le ciel est ce qu'il reste. */
function Budget({ parts, choisie, choisir }: Pieces["Budget"]) {
  const utiles = parts.filter(p => p.pris > 0).toSorted((a, b) => b.pris - a.pris),
    somme = Math.max(
      1,
      utiles.reduce((s, p) => s + p.pris, 0),
    );
  let y = 74;
  const couches = utiles.map((p, i) => {
    const haut = Math.max(36, Math.min(130, (p.pris / somme) * 230)),
      de = y;
    y += haut;
    return { p, haut, de, clair: [2, 3, 4].includes(i % ROCHES.length), fond: ROCHES[i % ROCHES.length] };
  });
  return (
    <svg className="piece terrain" viewBox={`0 0 390 ${y + (utiles.length ? 4 : 30)}`} role="group">
      <path d={`M0 0H390V${y + 30}H0Z`} fill="#a9d3ea" />
      <path d={`M0 62C70 36 130 80 210 56S330 44 390 70V${y + 30}H0Z`} fill="#7fae5b" />
      {couches.map(({ p, haut, de, clair, fond }, i) => (
        <g
          key={p.cle}
          {...toucher(p.nom, () => choisir(p.cle))}
          aria-pressed={choisie == p.cle}
          className={clair ? "clair" : ""}
        >
          <path
            d={`M0 ${de + ((i * 7) % 9)}C80 ${de - 12} 150 ${de + 14} 220 ${de + 3}S330 ${de - 9} 390 ${de + 7}V${y + 30}H0Z`}
            fill={fond}
          />
          <text x="18" y={de + haut / 2 + 9}>
            {couper(p.nom, 20)}
          </text>
          <text x="372" y={de + haut / 2 + 9} textAnchor="end">
            {Math.round(p.pris).toLocaleString(langue())} €
            {p.max > 0 && ` / ${Math.round(p.max).toLocaleString(langue())}`}
          </text>
        </g>
      ))}
      <path d="M300 56V10" stroke="#1d2b26" strokeWidth="4" />
      <path d="M302 11l34 10-34 11z" fill="#cf1467" />
    </svg>
  );
}

const Ciel = ({ age }: Pieces["Ciel"]) => (
  <svg className="piece bivouac" viewBox="0 0 390 250" aria-hidden="true">
    {Array.from({ length: 80 }, (_, i) => (
      <circle
        key={i}
        cx={alea(i) * 390}
        cy={alea(i, 78.233) * 210}
        r={0.6 + alea(i, 3.7) * 1.4}
        opacity={0.3 + alea(i, 9.1) * 0.7}
      />
    ))}
    <circle cx="195" cy="104" r="62" className="ombre-de-lune" />
    <path d={cheminDeLune(195, 104, 62, age)} className="lune-claire" />
    <path d="M0 218L60 184L104 212L170 166L226 208L290 178L390 222V250H0Z" className="cretes-de-nuit" />
  </svg>
);

/** Trois pas sur le sentier, puis le drapeau. */
const Ouverture = () => (
  <div className="ouverture-courbes">
    <svg viewBox="0 0 390 800" preserveAspectRatio="xMidYMid slice">
      <path d="M0 0H390V800H0Z" fill="#b5d08f" />
      <Mont x={215} y={330} r={250} graine={1.2} n={10} />
      <Mont x={40} y={720} r={130} graine={3} />
      {["M50 640C96 600 70 560 126 548", "M126 548C190 536 206 520 190 470", "M190 470C176 420 238 400 214 330"].map(
        (d, i) => (
          <g key={d} className={"pas p" + i}>
            <path d={d} className="chemin-blanc" />
            <path d={d} className="chemin" />
          </g>
        ),
      )}
      <Drapeau x={214} y={330} />
    </svg>
    <b>nisshin</b>
  </div>
);

export default {
  pieces: { Menu, Seuil, Tuiles, Emotions, Orbe, Cercle, Etagere, Mois, Objectifs, Budget, Ciel },
  polices: ['16px "Alegreya Sans"', '800 16px "Alegreya Sans"'],
  Ouverture,
  duree: 2_000,
} satisfies Univers;
