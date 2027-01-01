import { useEffect, useRef, useState, type PointerEvent } from "react";
import { frEn, langue, tr } from "../../outils/langue";
import { niveau } from "../../outils/voix";
import { Appui } from "../../pages/Etagere";
import { alea, arcDe, couper, entree, graineDe, nomCourt, polaire, toucher } from "../commun";
import type { Pieces, Univers } from "../contrat";
import { cheminDeLune } from "../lune";
import { direDepuis } from "../vues";
import "./veille.css";

/* Veille : un ordinateur de bord. Des anneaux, des cadrans, du cyan pour ce qui est là et de l'ambre pour ce qui attend. */

/** Des graduations autour d'un cercle. */
const graduer = (n: number, r1: number, r2: number) =>
  Array.from({ length: n }, (_, i) => `M${polaire(0, 0, r1, (i * 360) / n)}L${polaire(0, 0, r2, (i * 360) / n)}`).join(
    "",
  );
/** Un quartier de disque. */
const quartier = (r: number, de: number, a: number) =>
  `M0 0L${polaire(0, 0, r, de)}A${r} ${r} 0 0 1 ${polaire(0, 0, r, a)}Z`;

/** Entre deux touches du cadran, en degrés, et combien se voient de chaque côté. */
const PAS = 23,
  VUES = 2.6;
/** Un cadran : la page en cours au milieu, les autres autour. Il se fait tourner du doigt pour atteindre celles qu'on ne voit pas. */
function Menu({ entrees }: Pieces["Menu"]) {
  const actif = Math.max(
      0,
      entrees.findIndex(e => e.actif),
    ),
    [decalage, setDecalage] = useState(0),
    doigt = useRef<{ x: number; de: number; bouge: boolean } | null>(null);
  useEffect(() => setDecalage(0), [actif]);
  const n = entrees.length,
    /** Le cadran fait le tour : après la dernière page vient la première. */
    ecart = (i: number) => ((((i - actif - decalage + n / 2) % n) + n) % n) - n / 2;
  return (
    <nav
      onPointerDown={(e: PointerEvent) => (doigt.current = { x: e.clientX, de: decalage, bouge: false })}
      onPointerMove={(e: PointerEvent) => {
        const d = doigt.current;
        if (!d || (!d.bouge && Math.abs(e.clientX - d.x) < 8)) return;
        d.bouge = true;
        setDecalage(d.de - (e.clientX - d.x) / 74);
      }}
      onPointerUp={() => {
        if (doigt.current?.bouge) setDecalage(Math.round(decalage));
        // Le clic arrive juste après : il doit encore savoir si le doigt a glissé.
        setTimeout(() => (doigt.current = null));
      }}
      onPointerCancel={() => {
        doigt.current = null;
        setDecalage(Math.round(decalage));
      }}
      onClickCapture={e => doigt.current?.bouge && e.stopPropagation()}
    >
      <svg viewBox="-235 -235 470 470">
        <g className="traits">
          <circle r="232" opacity=".5" />
          <circle r="172" opacity=".35" />
          <path d={graduer(120, 222, 231)} opacity=".45" />
        </g>
        {entrees.map((e, i) => {
          const k = ecart(i);
          if (Math.abs(k) > VUES) return null;
          const a = k * PAS;
          return (
            <g
              key={e.cle}
              {...toucher(entree(e)["aria-label"], e.aller)}
              aria-current={entree(e)["aria-current"]}
              className={e.actif ? "ici" : ""}
            >
              <path d={arcDe(0, 0, 202, a - 10.5, a + 10.5)} strokeWidth={e.actif ? 54 : 46} />
              <text transform={`translate(${polaire(0, 0, 197, a)}) rotate(${a})`}>{nomCourt(e.cle)}</text>
              {e.pastille && <circle cx={polaire(0, 0, 219, a + 8)[0]} cy={polaire(0, 0, 219, a + 8)[1]} r="4" />}
            </g>
          );
        })}
      </svg>
      {/* Celles qui sont passées sous l'horizon restent là pour le clavier et les lecteurs d'écran. */}
      {entrees.map((e, i) => Math.abs(ecart(i)) > VUES && <button key={e.cle} {...entree(e)} className="cache" />)}
    </nav>
  );
}

/** Le noyau : ses segments s'allument avec les tuiles remplies. Le toucher commence la journée. */
function Seuil({ salut, date, temps, phrase, cadre, commencer, faites, total, sommeil, combien }: Pieces["Seuil"]) {
  const un = 360 / Math.max(1, total);
  return (
    <div className="piece seuil">
      <h1>{salut}</h1>
      <p className="doux">{[date, temps].filter(Boolean).join(", ")}</p>
      <button type="button" className="start noyau" aria-label={tr("Commencer la journée")} onClick={commencer}>
        <svg viewBox="-160 -160 320 320" aria-hidden="true">
          <radialGradient id="noyau">
            <stop stopColor="#eafaff" />
            <stop offset=".6" stopColor="#a5e3f9" />
            <stop offset=".82" stopColor="#5fb9dc" />
            <stop offset="1" stopColor="#0c4a66" stopOpacity="0" />
          </radialGradient>
          <circle r="64" fill="url(#noyau)" className="coeur" />
          <g className="traits">
            <g className="lent">
              <path d={graduer(72, 126, 138)} strokeWidth="1.5" opacity=".55" />
              <path d={arcDe(0, 0, 148, 10, 96)} strokeWidth="3" />
              <path d={arcDe(0, 0, 148, 200, 232)} strokeWidth="3" />
            </g>
            <g className="rebours">
              <path d={arcDe(0, 0, 112, 30, 150)} strokeWidth="9" opacity=".8" />
              <path d={arcDe(0, 0, 112, 170, 200)} strokeWidth="9" className="ambre" />
              <path d={arcDe(0, 0, 112, 215, 350)} strokeWidth="2" />
            </g>
            {Array.from({ length: total }, (_, i) => (
              <path
                key={i}
                d={arcDe(0, 0, 86, i * un + 3, (i + 1) * un - 3)}
                strokeWidth="13"
                opacity={i < faites ? 0.95 : 0.2}
              />
            ))}
            <circle r="70" strokeWidth="1.2" />
          </g>
          <text y="5">{tr("Commencer")}</text>
        </svg>
      </button>
      <div className="releve">
        <p>
          <em>
            {faites} / {total}
          </em>{" "}
          {tr("tuiles remplies aujourd'hui")}
        </p>
        <p>« {phrase.texte} »</p>
      </div>
      <div className="cadrans">
        {(
          [
            ["Nuit", sommeil],
            ["Jours écrits", String(combien)],
          ] as const
        ).map(
          ([nom, valeur]) =>
            valeur && (
              <div key={nom}>
                <span>{tr(nom)}</span>
                <b>{valeur}</b>
              </div>
            ),
        )}
      </div>
      {cadre && <div className="crochets oeuvre">{cadre}</div>}
    </div>
  );
}

const premierMot = (x: string) => x.split(/[ '’]/)[0];
/** Un radar : un secteur par tuile, plein quand elle est faite, à mi-chemin quand elle est commencée. */
function Tuiles({ tuiles }: Pieces["Tuiles"]) {
  const un = 360 / tuiles.length;
  return (
    <div className="piece">
      <svg className="radar" viewBox="-160 -160 320 320">
        <g className="traits" opacity=".4">
          {[40, 80, 120, 154].map(r => (
            <circle key={r} r={r} />
          ))}
          <path d="M-154 0H154M0-154V154" />
        </g>
        {tuiles.map((t, i) => (
          <g key={t.nom} {...toucher(t.titre, t.ouvrir)}>
            <path
              className={t.faite || t.commencee ? "plein" : "vide"}
              d={quartier(t.faite ? 138 : t.commencee ? 94 : 36, i * un + 1.5, (i + 1) * un - 1.5)}
            />
            <path d={quartier(154, i * un + 1, (i + 1) * un - 1)} fill="transparent" />
            <text x={polaire(0, 0, 122, (i + 0.5) * un)[0]} y={polaire(0, 0, 122, (i + 0.5) * un)[1] + 4}>
              {couper(premierMot(t.titre), 11)}
            </text>
          </g>
        ))}
      </svg>
      {tuiles.map(t => (
        <button key={t.nom} type="button" data-tuile={t.nom} className="ligne" onClick={t.ouvrir}>
          <i className={t.faite ? "f" : t.commencee ? "m" : ""} />
          <span>{t.titre}</span>
          <b>{t.resume || tr("à remplir")}</b>
          {t.neuve && <i className="a-decouvrir" />}
        </button>
      ))}
    </div>
  );
}

/** Où chaque émotion se trouve : d'agréable à désagréable, et d'agité en haut à calme en bas. */
const PLACES: Record<string, [number, number]> = {
  ...{ Neutre: [48, 50], Joie: [82, 26], Bonheur: [86, 43], Sérénité: [80, 82], Reconnaissance: [73, 63] },
  ...{ Fierté: [68, 15], Motivation: [63, 35], Tristesse: [19, 74], Déception: [17, 58], Nostalgie: [47, 77] },
  ...{
    Solitude: [22, 89],
    Ennui: [50, 92],
    Stress: [20, 11],
    Anxiété: [15, 27],
    Colère: [43, 20],
    Frustration: [27, 42],
  },
  ...{ Autre: [41, 63] },
};
function Emotions({ options, choisies, basculer }: Pieces["Emotions"]) {
  const la = choisies.map(o => PLACES[o] ?? [50, 50]),
    milieu = (i: 0 | 1) => (la.length ? la.reduce((s, p) => s + p[i], 0) / la.length : 50);
  return (
    <div className="piece">
      <div className="plan">
        {options.map(o => (
          <button
            key={o}
            type="button"
            aria-pressed={choisies.includes(o)}
            style={{ left: (PLACES[o] ?? [50, 50])[0] + "%", top: (PLACES[o] ?? [50, 50])[1] + "%" }}
            onClick={() => basculer(o)}
          >
            {tr(o)}
          </button>
        ))}
        {la.length > 0 && (
          <svg
            className="viseur"
            viewBox="-37 -37 74 74"
            aria-hidden="true"
            style={{ left: milieu(0) + "%", top: milieu(1) + "%" }}
          >
            <circle r="17" />
            <path d="M0-36V-22M0 22V36M-36 0H-22M22 0H36" />
          </svg>
        )}
      </div>
      <p className="axe">
        <span>{tr("désagréable")}</span>
        <span>{tr("agréable")}</span>
      </p>
    </div>
  );
}

const BARRES = 44;
/** Un oscilloscope : la voix y entre par la droite et s'éloigne. */
function Orbe({ ecoute, toucher: agir }: Pieces["Orbe"]) {
  const barres = useRef<(SVGRectElement | null)[]>([]);
  useEffect(() => {
    const repos = Array.from(
        { length: BARRES },
        (_, i) => 5 + Math.abs(Math.sin(i * 0.42) * Math.sin(i * 0.13 + 1)) * 34,
      ),
      hauteurs = ecoute ? Array<number>(BARRES).fill(4) : repos,
      poser = () =>
        hauteurs.forEach((h, i) => {
          barres.current[i]?.setAttribute("height", h.toFixed(1));
          barres.current[i]?.setAttribute("y", (65 - h / 2).toFixed(1));
        });
    poser();
    if (!ecoute) return;
    const minuterie = setInterval(() => {
      hauteurs.shift();
      hauteurs.push(4 + niveau.get() * 118);
      poser();
    }, 70);
    return () => clearInterval(minuterie);
  }, [ecoute]);
  return (
    <button
      type="button"
      className={"piece orb-d-univers onde-vive" + (ecoute ? " live" : "")}
      aria-label={tr(ecoute ? "Arrêter" : "Parler")}
      onClick={agir}
    >
      <svg viewBox="0 0 330 130" aria-hidden="true">
        {Array.from({ length: BARRES }, (_, i) => (
          <rect key={i} ref={b => void (barres.current[i] = b)} x={i * 7 + 2} width="3.4" rx="1.2" />
        ))}
        <path d="M314 4V126" />
      </svg>
      <span aria-hidden="true">{tr(ecoute ? "Arrêter" : "Parler")}</span>
    </button>
  );
}

/** Chaque orbite, et combien de proches y tiennent. */
const ORBITES = [5, 9, 13, 18, 24];
/** Plus l'orbite est proche, plus on s'est vus récemment ; plus le point est gros, plus la personne compte. */
function Cercle({ proches, fete }: Pieces["Cercle"]) {
  const parRecence = proches.toSorted((a, b) => (a.depuis ?? 9999) - (b.depuis ?? 9999) || b.place - a.place),
    rangs: (typeof proches)[] = [];
  for (let i = 0; i < parRecence.length;) {
    const n = ORBITES[Math.min(rangs.length, ORBITES.length - 1)];
    rangs.push(parRecence.slice(i, i + n));
    i += n;
  }
  const large = 74 + (rangs.length - 1) * 52 + 46,
    loin = parRecence.filter(p => (p.depuis ?? 0) > 45 && p.place > 1).at(-1);
  return (
    <>
      <svg
        className="piece orbites"
        viewBox={`${-large} ${-large * 1.12} ${large * 2} ${large * 2.24}`}
        role="group"
        aria-label={tr("Carte de mon cercle")}
      >
        <g className="traits">
          {rangs.map((_, k) => (
            <ellipse
              key={k}
              rx={74 + k * 52}
              ry={(74 + k * 52) * 1.1}
              opacity={0.6 - k * 0.12}
              strokeDasharray={k ? "3 6" : ""}
            />
          ))}
        </g>
        <circle r="21" className="moi" />
        <text y="5" className="moi">
          {tr("Moi")}
        </text>
        {rangs.flatMap((rang, k) =>
          rang.map((p, i) => {
            const a = (i / rang.length) * 360 + k * 27 + (graineDe(p.nom) % 9),
              [x, y0] = polaire(0, 0, 74 + k * 52, a),
              y = y0 * 1.1,
              r = 3 + p.place * 1.8;
            return (
              <g key={p.nom} {...toucher(`${p.nom}, ${p.lien}`, p.ouvrir)} className={p == loin ? "loin" : ""}>
                <path d={`M0 0L${x} ${y.toFixed(1)}`} />
                <circle cx={x} cy={y} r="22" className="cible" />
                <circle cx={x} cy={y} r={r + 5} className="halo-fin" />
                <circle cx={x} cy={y} r={r} />
                <text x={x} y={y + r + 19}>
                  {couper(p.nom, 11)}
                </text>
              </g>
            );
          }),
        )}
      </svg>
      {(fete || loin) && (
        <p className="crochets">
          {fete || (
            <>
              <em>{loin!.nom}</em> : {direDepuis(loin!.depuis)}
            </>
          )}
        </p>
      )}
    </>
  );
}

const Etagere = ({ oeuvres }: Pieces["Etagere"]) => (
  <div className="piece">
    {oeuvres.map(o => (
      <Appui key={o.place} classe="ligne" toucher={o.ouvrir} tenir={o.tenir}>
        <i className={o.enCours ? "m" : "f"} />
        <span>
          {o.titre}
          <small>{[o.par, o.quand].filter(Boolean).join(" · ")}</small>
        </span>
        <b>{o.note?.toLocaleString(langue()) ?? ""}</b>
      </Appui>
    ))}
  </div>
);

/** Le mois en cadran : une barre par jour, d'autant plus longue que la journée est pleine. */
function Mois({ cases, choisir }: Pieces["Mois"]) {
  const jours = cases.filter(c => c != null),
    un = 360 / jours.length,
    choisi = jours.find(c => c.choisi),
    ecrits = jours.filter(c => c.part != null).length;
  return (
    <svg className="piece cadran" viewBox="-165 -165 330 330" role="group">
      <g className="traits" opacity=".22">
        {[60, 100, 140].map(r => (
          <circle key={r} r={r} />
        ))}
      </g>
      {jours.map((c, i) => {
        const a = (i + 0.5) * un,
          bout = c.part == null ? 56 : 62 + c.part * 78;
        return (
          <g
            key={c.jour}
            {...toucher(c.dit, () => choisir(c.jour))}
            aria-pressed={c.choisi}
            className={(c.choisi ? "choisi" : "") + (c.part == null ? " creux" : "")}
          >
            <path d={`M${polaire(0, 0, 50, a)}L${polaire(0, 0, bout, a)}`} />
            <path d={quartier(162, i * un, (i + 1) * un)} className="cible" />
            {(c.n % 5 == 0 || c.n == 1 || c.choisi) && (
              <text x={polaire(0, 0, 153, a)[0]} y={polaire(0, 0, 153, a)[1] + 4}>
                {c.n}
              </text>
            )}
            {c.travail && (
              <path
                className="travail"
                d={`M${polaire(0, 0, 43, a - un * 0.28)}L${polaire(0, 0, 43, a + un * 0.28)}`}
              />
            )}
            {c.fete && <circle cx={polaire(0, 0, 145, a)[0]} cy={polaire(0, 0, 145, a)[1]} r="3" />}
          </g>
        );
      })}
      <text y="0" className="gros">
        {choisi
          ? new Date(choisi.jour + "T12:00").toLocaleDateString(langue(), { weekday: "short", day: "numeric" })
          : ecrits}
      </text>
      <text y="19" className="petit">
        {frEn(`${ecrits} jour${ecrits > 1 ? "s" : ""}`, `${ecrits} day${ecrits > 1 ? "s" : ""}`)}
      </text>
    </svg>
  );
}

/** Une trajectoire par objectif : pleine jusqu'où on en est. */
const Objectifs = ({ objectifs }: Pieces["Objectifs"]) => (
  <div className="piece">
    {objectifs.map(o => (
      <button key={o.id} type="button" className="crochets cap" onClick={o.ouvrir}>
        <b>{o.nom}</b>
        <svg viewBox="0 0 300 76" aria-hidden="true">
          <path d="M4 70C90 70 170 60 290 9" className="reste" />
          <path
            d="M4 70C90 70 170 60 290 9"
            pathLength="100"
            strokeDasharray={`${(o.faites / Math.max(1, o.total)) * 100} 200`}
          />
          <circle cx="290" cy="9" r="6" />
        </svg>
        <span>
          {o.total ? `${o.faites} / ${o.total}` : tr("Ajoute une première étape")}
          {o.suite && frEn(". Ensuite : ", ". Next: ")}
          <em>{o.suite}</em>
        </span>
      </button>
    ))}
  </div>
);

/** Des arcs l'un dans l'autre, un par dépense. */
function Budget({ parts, choisie, choisir, reste }: Pieces["Budget"]) {
  const utiles = parts.filter(p => p.pris > 0 || p.max > 0).slice(0, 7),
    gros = Math.max(1, ...utiles.map(p => p.pris)),
    pas = utiles.length > 5 ? 16 : 21;
  return (
    <svg className="piece arcs" viewBox="-160 -160 320 320" role="group">
      {utiles.map((p, i) => {
        const r = 146 - i * pas,
          part = p.pris / (p.max || gros);
        return (
          <g
            key={p.cle}
            {...toucher(p.nom, () => choisir(p.cle))}
            aria-pressed={choisie == p.cle}
            className={(part >= 1 && p.max ? "plein" : "") + (choisie != null && choisie != p.cle ? " eteint" : "")}
          >
            <path d={arcDe(0, 0, r, 0, 270)} strokeWidth={pas * 0.62} opacity=".14" />
            <path d={arcDe(0, 0, r, 0, Math.max(3, 270 * Math.min(1, part)))} strokeWidth={pas * 0.62} />
            <text x="-8" y={-r + 4.5}>
              {couper(p.nom, 15)}
            </text>
          </g>
        );
      })}
      <text y="6" className="gros">
        {Math.round(reste).toLocaleString(langue())} €
      </text>
    </svg>
  );
}

const Ciel = ({ age }: Pieces["Ciel"]) => (
  <svg className="piece releve-du-ciel" viewBox="-165 -120 330 240" aria-hidden="true">
    {Array.from({ length: 40 }, (_, i) => (
      <circle
        key={i}
        cx={alea(i) * 330 - 165}
        cy={alea(i, 78.233) * 240 - 120}
        r={0.5 + alea(i, 3.7)}
        opacity={0.2 + alea(i, 9.1) * 0.5}
      />
    ))}
    <g className="traits">
      <circle r="104" opacity=".5" />
      <path d={graduer(72, 98, 104)} opacity=".6" />
      <path d={arcDe(0, 0, 88, 0, Math.max(1, Math.min(359, age)))} strokeWidth="3" className="ambre" />
    </g>
    <circle r="66" className="ombre-de-lune" />
    <path d={cheminDeLune(0, 0, 66, age)} className="lune-claire" />
    <circle cx={polaire(0, 0, 88, age)[0]} cy={polaire(0, 0, 88, age)[1]} r="6" className="repere" />
  </svg>
);

const Ouverture = () => (
  <div className="ouverture-veille">
    <svg viewBox="-160 -160 320 320">
      <path className="a1" d={arcDe(0, 0, 70, 0, 359.9)} pathLength="100" strokeWidth="13" />
      <path className="a2" d={arcDe(0, 0, 104, 90, 440)} pathLength="100" strokeWidth="3" />
      <path className="a3" d={arcDe(0, 0, 136, 200, 555)} pathLength="100" strokeWidth="7" />
      <path className="a4" d={graduer(72, 148, 156)} />
    </svg>
    <b>nisshin</b>
  </div>
);

export default {
  pieces: { Menu, Seuil, Tuiles, Emotions, Orbe, Cercle, Etagere, Mois, Objectifs, Budget, Ciel },
  polices: ['16px "B612 Mono"', "16px Michroma"],
  Ouverture,
  duree: 2_000,
} satisfies Univers;
