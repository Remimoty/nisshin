import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { frEn, langue, tr } from "../../outils/langue";
import { niveau } from "../../outils/voix";
import { Appui } from "../../pages/Etagere";
import { arcDe, couper, entree, graineDe, nomCourt, polaire, toucher, useCentre } from "../commun";
import type { Pieces, Proche, Univers } from "../contrat";
import { cheminDeLune } from "../lune";
import "./pedalier.css";

/* Pédalier : du matériel de guitariste. Un ampli, des pédales qui s'allument, des boutons à tourner et des câbles. */

function Menu({ entrees }: Pieces["Menu"]) {
  const menu = useCentre();
  return (
    <nav ref={menu}>
      {entrees.map(e => (
        <button key={e.cle} {...entree(e)}>
          {nomCourt(e.cle)}
          {e.pastille && <i className="pastille" />}
        </button>
      ))}
    </nav>
  );
}

/** Un cadran à aiguille, de 0 à 1. */
const Cadran = ({ part, nom, aiguille }: { part: number; nom: string; aiguille?: React.Ref<SVGPathElement> }) => (
  <svg viewBox="0 0 150 92" className="vumetre" aria-hidden="true">
    <rect width="150" height="92" rx="7" fill="#1a1411" />
    <rect x="6" y="6" width="138" height="80" rx="4" fill="#f6dfa0" />
    <path d={arcDe(75, 96, 68, -46, 22)} stroke="#1a1411" strokeWidth="3" />
    <path d={arcDe(75, 96, 68, 22, 46)} stroke="#c8261b" strokeWidth="7" />
    <path
      ref={aiguille}
      d="M75 90V32"
      stroke="#1a1411"
      strokeWidth="2.5"
      style={{ transform: `rotate(${-46 + Math.max(0, Math.min(1, part)) * 92}deg)` }}
    />
    <text x="13" y="80">
      {nom}
    </text>
  </svg>
);

/** Un ampli : l'interrupteur commence la journée, l'œuvre du jour est dans la grille. */
const Seuil = ({ salut, date, temps, sommeil, combien, faites, total, phrase, cadre, commencer }: Pieces["Seuil"]) => (
  <div className="piece seuil">
    <h1>{salut}</h1>
    <p>{[date, temps].filter(Boolean).join(", ")}</p>
    <div className="facade">
      <button type="button" className="start allumer" onClick={commencer}>
        <svg viewBox="0 0 40 62" aria-hidden="true">
          <rect width="40" height="62" rx="7" fill="#1f1712" />
          <path d="M6 10H34V34L30 52H10L6 34Z" fill="#c8261b" />
          <path d="M6 10H34V31H6Z" fill="#f0564a" />
          <path d="M20 15V26" stroke="#fff" strokeWidth="3" />
        </svg>
        {tr("Commencer la journée")}
      </button>
      <span>
        <Cadran part={faites / Math.max(1, total)} nom={`${faites} / ${total}`} />
        {tr("Tuiles")}
      </span>
      <span>
        <b>{sommeil || combien}</b>
        {tr(sommeil ? "Nuit" : "Jours écrits")}
      </span>
    </div>
    <div className={"baffle" + (cadre ? "" : " toile")}>
      {cadre}
      <b>nisshin</b>
      <p className="scotch">{phrase.texte}</p>
    </div>
  </div>
);

const Tuiles = ({ tuiles }: Pieces["Tuiles"]) => (
  <div className="piece pedales">
    {tuiles.map(t => (
      <button
        key={t.nom}
        type="button"
        data-tuile={t.nom}
        className={t.faite ? "on" : t.commencee ? "mi" : ""}
        style={{ "--k": t.couleur } as CSSProperties}
        onClick={t.ouvrir}
      >
        <b>{t.titre}</b>
        <i />
        <u>{t.resume || tr("à remplir")}</u>
        {t.neuve && <i className="a-decouvrir" />}
      </button>
    ))}
  </div>
);

const Emotions = ({ options, choisies, basculer }: Pieces["Emotions"]) => (
  <div className="piece inters">
    {options.map(o => (
      <button key={o} type="button" aria-pressed={choisies.includes(o)} onClick={() => basculer(o)}>
        <i />
        {tr(o)}
      </button>
    ))}
  </div>
);

/** Ce qu'il faut glisser, en pixels, pour passer au cran suivant. */
const CRAN = 14;
/** Un bouton qui se tourne en glissant de côté. Rien ne s'enregistre avant que le doigt se lève, et un défilement annule tout. */
function Potard({ min, max, pas, valeur, changer }: Pieces["Potard"]) {
  const [voulue, setVoulue] = useState<number | null>(null),
    prise = useRef<{ x: number; de: number } | null>(null),
    montree = voulue ?? valeur ?? min,
    angle = (v: number) => -135 + ((v - min) * 270) / (max - min),
    lacher = () => {
      prise.current = null;
      setVoulue(null);
    };
  return (
    <svg
      className={"potard" + (valeur == null && voulue == null ? " eteint" : "")}
      viewBox="-60 -60 120 120"
      aria-hidden="true"
      onPointerDown={(e: PointerEvent<SVGSVGElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        prise.current = { x: e.clientX, de: valeur ?? min };
      }}
      onPointerMove={e => {
        const p = prise.current;
        if (!p || (voulue == null && Math.abs(e.clientX - p.x) < CRAN / 2)) return;
        setVoulue(Math.max(min, Math.min(max, p.de + Math.round((e.clientX - p.x) / CRAN) * pas)));
      }}
      onPointerUp={() => {
        if (voulue != null && voulue != valeur) changer(voulue);
        lacher();
      }}
      onPointerCancel={lacher}
    >
      {Array.from({ length: Math.floor(max) - Math.ceil(min) + 1 }, (_, i) => {
        const [x, y] = polaire(0, 0, 51, angle(Math.ceil(min) + i));
        return (
          <text key={i} x={x} y={y + 4}>
            {Math.ceil(min) + i}
          </text>
        );
      })}
      <circle r="37" cy="3" fill="#0006" />
      <g style={{ transform: `rotate(${angle(montree)}deg)` }}>
        <path
          d={
            Array.from({ length: 18 }, (_, i) => (i ? "L" : "M") + polaire(0, 0, i % 2 ? 36 : 33.5, i * 20)).join("") +
            "Z"
          }
        />
        <circle r="25" fill="#c9ccd0" />
        <path d="M0-35V-13" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Un magnétophone : les bandes tournent quand j'écoute, et l'aiguille suit la voix. */
function Orbe({ ecoute, toucher: agir }: Pieces["Orbe"]) {
  const aiguille = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (!ecoute) return;
    const suivre = niveau.on("change", n =>
      aiguille.current?.style.setProperty("transform", `rotate(${-46 + Math.min(1, n) * 92}deg)`),
    );
    return suivre;
  }, [ecoute]);
  return (
    <button
      type="button"
      className={"piece orb-d-univers magneto" + (ecoute ? " live" : "")}
      aria-label={tr(ecoute ? "Arrêter" : "Parler")}
      onClick={agir}
    >
      <svg viewBox="0 0 320 146" aria-hidden="true">
        <path d="M76 133Q160 156 244 133" stroke="#7a4a2a" strokeWidth="3" fill="none" />
        {[76, 244].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy="74" r="66" fill="#c9ccd0" />
            <circle cx={x} cy="74" r={i ? 36 : 58} fill="#4a2c1a" />
            <g className="bobine">
              <circle cx={x} cy="74" r="23" fill="#e6e8ea" />
              {[0, 120, 240].map(a => (
                <circle key={a} cx={polaire(x, 74, 14, a)[0]} cy={polaire(x, 74, 14, a)[1]} r="5" fill="#23272b" />
              ))}
            </g>
          </g>
        ))}
      </svg>
      <span aria-hidden="true">
        <Cadran key={String(ecoute)} part={0.04} nom={tr("Ma voix")} aiguille={aiguille} />
        <b>{tr(ecoute ? "Arrêter" : "Parler")}</b>
        <i />
      </span>
    </button>
  );
}

const CABLES = ["#ff5a3c", "#f2c12e", "#3fb6a8", "#ff8fb0", "#7fb2ff", "#c79bff", "#9adf6a", "#ff9d4d"];
const Prise = ({ p, x, y, couleur }: { p: Proche; x: number; y: number; couleur: string }) => (
  <g {...toucher(`${p.nom}, ${p.lien}`, p.ouvrir)}>
    <circle cx={x} cy={y} r="30" fill="transparent" />
    <path
      d={[0, 60, 120, 180, 240, 300].map((a, k) => (k ? "L" : "M") + polaire(x, y, 21, a)).join("") + "Z"}
      fill="#c9ccd0"
    />
    <circle cx={x} cy={y} r="12" fill={couleur} />
    <circle cx={x} cy={y} r="5.5" fill="#0009" />
    <text x={x} y={y + 39}>
      {couper(p.nom, 12)}
    </text>
  </g>
);
/** Combien de proches ont leur câble ; les autres ont leur prise dessous. */
const BRANCHES = 10;
/** Un câble par personne : tendu quand on s'est vus il y a peu, mou quand ça fait longtemps. */
function Cercle({ proches, fete }: Pieces["Cercle"]) {
  const branches = proches.slice(0, BRANCHES),
    autres = proches.slice(BRANCHES),
    couleur = (p: Proche) => CABLES[graineDe(p.nom) % CABLES.length],
    parCote = Math.ceil(branches.length / 2),
    haut = Math.max(230, 40 + parCote * 82),
    milieu = haut / 2,
    prises = branches.map((p, i) => {
      const droite = i % 2 == 1,
        rang = Math.floor(i / 2),
        ici = droite ? Math.floor(branches.length / 2) : parCote;
      return { p, x: droite ? 304 : 56, y: milieu + (rang - (ici - 1) / 2) * 82 - 8, s: droite ? -1 : 1, rang };
    });
  return (
    <>
      <svg className="piece patch" viewBox={`0 0 360 ${haut}`} role="group" aria-label={tr("Carte de mon cercle")}>
        {prises.map(({ p, x, y, s, rang }) => {
          const mou = p.depuis == null || p.depuis > 60 ? 80 : p.depuis > 20 ? 45 : 10,
            d = `M${x} ${y}C${x + 70 * s} ${y + mou} ${180 - 90 * s} ${milieu + mou} ${180 - 32 * s} ${milieu + ((rang % 5) - 2) * 9}`;
          return (
            <g key={p.nom} fill="none" strokeLinecap="round">
              <path d={d} stroke="#0007" strokeWidth="10" transform="translate(3 5)" />
              <path d={d} stroke={couleur(p)} strokeWidth="8" />
            </g>
          );
        })}
        <circle cx="180" cy={milieu} r="45" fill="#e0b252" />
        <circle cx="180" cy={milieu} r="35" fill="#1a1411" />
        <text x="180" y={milieu + 8} className="moi">
          {tr("Moi")}
        </text>
        {prises.map(({ p, x, y }) => (
          <Prise key={p.nom} {...{ p, x, y }} couleur={couleur(p)} />
        ))}
      </svg>
      {autres.length > 0 && (
        <svg className="piece patch" viewBox={`0 0 360 ${Math.ceil(autres.length / 4) * 78 + 14}`} role="group">
          {autres.map((p, i) => (
            <Prise key={p.nom} p={p} x={45 + (i % 4) * 90} y={32 + Math.floor(i / 4) * 78} couleur={couleur(p)} />
          ))}
        </svg>
      )}
      {fete && <p className="scotch">{fete}</p>}
    </>
  );
}

const POCHETTES: [string, string][] = [
  ["#e0b252", "#16110d"],
  ["#2f4f9e", "#fff"],
  ["#f7f2e4", "#16110d"],
  ["#141210", "#fff"],
  ["#a8325a", "#fff"],
  ["#c97a2b", "#16110d"],
  ["#187a5f", "#fff"],
];
/** Des pochettes dans un bac : on ne voit que le haut de chacune. */
const Etagere = ({ oeuvres }: Pieces["Etagere"]) => (
  <div className="piece pochettes">
    {oeuvres.map((o, i) => {
      const [fond, texte] = POCHETTES[i % POCHETTES.length];
      return (
        <Appui
          key={o.place}
          toucher={o.ouvrir}
          tenir={o.tenir}
          style={{ background: fond, color: texte, transform: `rotate(${((graineDe(o.titre) % 9) - 4) * 0.14}deg)` }}
        >
          <span>
            <b>{o.titre}</b>
            <small>{[o.par, o.quand].filter(Boolean).join(" · ")}</small>
          </span>
          <em>{o.enCours ? tr("En cours") : (o.note?.toLocaleString(langue()) ?? "")}</em>
        </Appui>
      );
    })}
  </div>
);

/** Une tablature : une mesure par semaine. Plus le jour est plein, plus il est joué haut. */
const Mois = ({ cases, lettres, choisir }: Pieces["Mois"]) => (
  <div className="piece tablature">
    <div>
      {lettres.map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </div>
    {Array.from({ length: Math.ceil(cases.length / 7) }, (_, s) => (
      <svg key={s} viewBox="0 0 350 90" role="group">
        <g stroke="#16110d" opacity=".55">
          {[0, 1, 2, 3, 4, 5].map(i => (
            <path key={i} d={`M0 ${12 + i * 13}H350`} strokeWidth={1 + i * 0.25} />
          ))}
        </g>
        <path d="M2 12V77M348 12V77" stroke="#16110d" strokeWidth="4" />
        {cases.slice(s * 7, s * 7 + 7).map((c, i) => {
          if (!c) return null;
          const x = i * 50 + 25,
            y = 12 + (c.part == null ? 5 : Math.round((1 - c.part) * 4)) * 13;
          return (
            <g
              key={c.jour}
              {...toucher(c.dit, () => choisir(c.jour))}
              aria-pressed={c.choisi}
              className={(c.aujourdhui ? "ce-jour " : "") + (c.part == null ? "muet" : "")}
            >
              <rect x={x - 25} width="50" height="90" fill="transparent" />
              <rect x={x - 14} y={y - 11} width="28" height="22" rx="4" className="case" />
              <text x={x} y={y + 7}>
                {c.n}
              </text>
              {c.travail && <path className="travail" d={`M${x - 8} ${y + 16}h16`} />}
              {c.fete && <circle cx={x + 17} cy={y - 9} r="4" fill="#c8261b" />}
            </g>
          );
        })}
      </svg>
    ))}
  </div>
);

/** La liste des morceaux, scotchée au sol. */
const Objectifs = ({ objectifs }: Pieces["Objectifs"]) => (
  <div className="piece setlist">
    {objectifs.map((o, i) => (
      <button key={o.id} type="button" onClick={o.ouvrir}>
        <b>
          {i + 1}. {o.nom}
        </b>
        <small>
          {[
            o.quand,
            o.total ? `${o.faites} / ${o.total}` : tr("Ajoute une première étape"),
            o.suite && frEn("ensuite : ", "next: ") + o.suite,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
        <span aria-hidden="true">
          {Array.from({ length: Math.min(14, o.total) }, (_, k) => (
            <i key={k} className={k < o.faites ? "f" : ""} />
          ))}
        </span>
      </button>
    ))}
  </div>
);

/** Une table de mixage : un curseur par dépense, un voyant rouge quand ça sature. */
function Budget({ parts, choisie, choisir, pris, vivre, reste }: Pieces["Budget"]) {
  const utiles = parts.filter(p => p.pris > 0 || p.max > 0),
    gros = Math.max(1, ...utiles.map(p => p.pris));
  return (
    <div className="piece">
      {utiles.length > 0 && (
        <div className="faders">
          {utiles.map(p => {
            const part = p.pris / (p.max || gros);
            return (
              <button
                key={p.cle}
                type="button"
                aria-label={p.nom}
                aria-pressed={choisie == p.cle}
                className={p.max && part >= 1 ? "rouge" : ""}
                style={{ "--v": Math.min(1, part), "--k": p.couleur } as CSSProperties}
                onClick={() => choisir(p.cle)}
              >
                <u />
                <small>{p.max ? Math.round(part * 100) + " %" : ""}</small>
                <i />
                <span>{couper(p.nom, 16)}</span>
                <b>{Math.round(p.pris).toLocaleString(langue())} €</b>
              </button>
            );
          })}
        </div>
      )}
      <div className="aiguilles">
        <Cadran part={vivre > 0 ? pris / vivre : 0} nom={tr("Dépensé")} />
        <Cadran part={vivre > 0 ? reste / vivre : 0} nom={tr("Reste")} />
      </div>
    </div>
  );
}

const SILLONS = [150, 140, 131, 121, 112, 102, 92, 82];
const Ciel = ({ age }: Pieces["Ciel"]) => (
  <svg className="piece vinyle" viewBox="-165 -165 330 330" aria-hidden="true">
    <circle r="163" fill="#0d0c0c" />
    {SILLONS.map(r => (
      <circle key={r} r={r} fill="none" stroke="#fff" opacity=".12" />
    ))}
    <path d="M-150-40A155 155 0 0 1-40-150L-20-70A72 72 0 0 0-70-20Z" fill="#fff" opacity=".07" />
    <circle r="74" fill="#e0b252" />
    <circle r="60" fill="#26304f" />
    <path d={cheminDeLune(0, 0, 60, age)} fill="#f7ecd0" />
    <circle r="5" fill="#0d0c0c" />
    <path d="M152-160L100-62L78-52" stroke="#c9ccd0" strokeWidth="7" fill="none" />
    <rect x="58" y="-60" width="28" height="17" rx="3" fill="#c9ccd0" transform="rotate(-24 72 -52)" />
  </svg>
);

/** On allume : le bouton bascule, la lampe vient, et les cordes sonnent. */
const Ouverture = () => (
  <div className="ouverture-pedalier">
    <b>nisshin</b>
    <svg viewBox="0 0 300 60" className="cordes">
      {[0, 1, 2, 3].map(i => (
        <path key={i} d={`M0 ${9 + i * 14}H300`} strokeWidth={1.2 + i * 0.7} />
      ))}
    </svg>
    <svg viewBox="0 0 40 62" className="bouton-du-secteur">
      <rect width="40" height="62" rx="7" fill="#1f1712" />
      <path d="M6 10H34V52H6Z" fill="#c8261b" />
      <path className="levier" d="M6 10H34V31H6Z" fill="#f0564a" />
    </svg>
  </div>
);

export default {
  pieces: { Menu, Seuil, Tuiles, Emotions, Orbe, Cercle, Etagere, Mois, Objectifs, Budget, Ciel, Potard },
  polices: ['16px "Barlow Condensed"', "16px Yellowtail"],
  Ouverture,
  duree: 2_100,
} satisfies Univers;
