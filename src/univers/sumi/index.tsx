import { useEffect, useRef, useState, type CSSProperties } from "react";
import { lesTraits, preparerLesTraits } from "../../outils/phrases";
import { frEn, langue, tr } from "../../outils/langue";
import { niveau } from "../../outils/voix";
import { Appui } from "../../pages/Etagere";
import { arcDe, contour, couper, entree, graineDe, nomCourt, toucher } from "../commun";
import type { Pieces, Univers } from "../contrat";
import { cheminDeLune } from "../lune";
import { direDepuis } from "../vues";
import SIGNES from "./signes.json";
import "./sumi.css";

/* Sumi : une estampe. Du papier, de l'encre, un ruban indigo sur le côté, et un sceau rouge là où l'on a mis de soi. */

/** Un signe au pinceau, de la taille du texte qui l'entoure. */
const Signe = ({ c }: { c: string }) => (
  <svg className="signe" viewBox="0 0 1000 1000" aria-hidden="true">
    <path transform="translate(0 880) scale(1 -1)" d={(SIGNES as Record<string, string>)[c]} />
  </svg>
);

const DU_MENU: Record<string, string> = {
  ...{
    Accueil: "家",
    Raconte: "語",
    Cercle: "縁",
    Calendrier: "暦",
    Bibliothèque: "蔵",
    Planner: "道",
    Réglages: "設",
  },
};
function Menu({ entrees }: Pieces["Menu"]) {
  // Le budget et le ciel sont des parties du Planner : ici, c'est lui qui s'allume.
  const dedans = entrees.some(e => !(e.cle in DU_MENU) && e.actif);
  return (
    <nav>
      {entrees
        .filter(e => e.cle in DU_MENU)
        .map(e => (
          <button key={e.cle} {...entree({ ...e, actif: e.actif || (e.cle == "Planner" && dedans) })}>
            <Signe c={DU_MENU[e.cle]} />
            <span>{nomCourt(e.cle)}</span>
            {e.pastille && <i className="pastille" />}
          </button>
        ))}
    </nav>
  );
}

/** L'adage, de haut en bas, avec ses vrais tracés quand on les a. */
function EnColonnes({ haut, bas }: { haut: string; bas?: string }) {
  const [, setPrets] = useState("");
  useEffect(() => void preparerLesTraits(haut + (bas ?? "")).then(() => setPrets(haut + bas)), [haut, bas]);
  const traits = lesTraits();
  return (
    <div className="colonnes" lang="ja" aria-hidden="true">
      {[haut, bas].filter(Boolean).map(mots => (
        <span key={mots}>
          {[...mots!].map((c, i) =>
            traits?.[c] ? (
              <svg key={i} viewBox="0 0 1000 1000">
                <path transform="translate(0 880) scale(1 -1)" d={traits[c].map(([d]) => d).join("")} />
              </svg>
            ) : (
              <i key={i}>{c}</i>
            ),
          )}
        </span>
      ))}
    </div>
  );
}

function Seuil({ cadre, phrase, commencer, date, temps, salut }: Pieces["Seuil"]) {
  return (
    <div className="piece seuil">
      <p className="salut">{salut}</p>
      <div className="kakemono">
        <i />
        <div>
          <div className="peinture">
            {cadre}
            {phrase.haut && <EnColonnes haut={phrase.haut} bas={phrase.bas} />}
          </div>
        </div>
        <i />
      </div>
      <p className="adage">{phrase.texte}</p>
      <button type="button" className="start grand-sceau" onClick={commencer}>
        <b>
          <Signe c="始" />
        </b>
        <span>
          {tr("Commencer la journée")}
          <small>
            {date}
            {temps && <br />}
            {temps}
          </small>
        </span>
      </button>
    </div>
  );
}

const DES_TUILES: Record<string, string> = {
  ...{ "Sommeil et rêves": "眠", "Santé et sport": "体", Mental: "心", "Relations et sorties": "縁" },
  ...{ Découvertes: "知", Numérique: "機", Quotidien: "日", Plus: "他" },
};
const Tuiles = ({ tuiles }: Pieces["Tuiles"]) => (
  <div className="piece portes" style={{ "--n": Math.min(4, Math.max(2, tuiles.length)) } as CSSProperties}>
    {tuiles.map(t => (
      <button key={t.nom} type="button" data-tuile={t.nom} className={t.faite ? "faite" : ""} onClick={t.ouvrir}>
        <Signe c={DES_TUILES[t.nom] ?? "日"} />
        <span className="debout">
          {t.titre}
          {t.resume && <small>{t.resume}</small>}
        </span>
        {t.faite && (
          <em>
            <Signe c="済" />
            <span className="cache">{tr("terminée")}</span>
          </em>
        )}
        {t.neuve && <i className="a-decouvrir" />}
      </button>
    ))}
  </div>
);

const DES_EMOTIONS: Record<string, string> = {
  ...{ Neutre: "平", Joie: "喜", Bonheur: "福", Sérénité: "静", Reconnaissance: "恩", Fierté: "誇", Motivation: "志" },
  ...{ Tristesse: "悲", Déception: "失", Nostalgie: "懐", Solitude: "孤", Ennui: "暇", Stress: "圧", Anxiété: "憂" },
  ...{ Colère: "怒", Frustration: "悔", Autre: "他" },
};
const Emotions = ({ options, choisies, basculer }: Pieces["Emotions"]) => (
  <div className="piece sceaux">
    {options.map(o => (
      <button key={o} type="button" aria-pressed={choisies.includes(o)} onClick={() => basculer(o)}>
        <b>
          <Signe c={DES_EMOTIONS[o] ?? "他"} />
        </b>
        {tr(o)}
      </button>
    ))}
  </div>
);

/** Un ensō : il tourne quand j'écoute, et son soleil grossit avec la voix. */
function Orbe({ ecoute, toucher: agir }: Pieces["Orbe"]) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => niveau.on("change", n => bouton.current?.style.setProperty("--lvl", String(n))), []);
  return (
    <button
      ref={bouton}
      type="button"
      className={"piece orb-d-univers anneau-d-encre" + (ecoute ? " live" : "")}
      aria-label={tr(ecoute ? "Arrêter" : "Parler")}
      onClick={agir}
    >
      <svg viewBox="-110 -110 220 220" aria-hidden="true">
        <g>
          <path d={arcDe(0, 0, 84, 12, 350)} strokeWidth="21" />
          <path d={arcDe(0, 0, 97, 30, 320)} strokeWidth="3" opacity=".6" />
          <path d={arcDe(0, 0, 72, 20, 300)} strokeWidth="2.5" className="blanc" />
          <path d={arcDe(0, 0, 89, 190, 352)} strokeWidth="2" className="blanc" />
        </g>
        <circle r="25" />
      </svg>
    </button>
  );
}

/** Des pierres dans le sable. Plus grandes pour les plus proches ; plus de sillons autour de ceux vus récemment. */
function Cercle({ proches, fete }: Pieces["Cercle"]) {
  const large = 320,
    serre = proches.length > 14,
    rang = serre ? 88 : 112,
    lignes: (typeof proches)[] = [];
  for (let i = 0, k = 0; i < proches.length; k++) {
    const n = serre ? 3 + (k % 2) : 2 + (k % 2);
    lignes.push(proches.slice(i, i + n));
    i += n;
  }
  const haut = 30 + lignes.length * rang + 20,
    pierres = lignes.flatMap((ligne, y) =>
      ligne.map((p, x) => {
        const g = graineDe(p.nom),
          pas = large / ligne.length;
        return {
          ...{ p, g, r: [16, 23, 31][p.place - 1] * (serre ? 0.78 : 1) },
          x: pas * (x + 0.5) + ((g % 23) - 11) * (serre ? 0.5 : 1),
          y: 30 + rang * (y + 0.42) + ((g % 17) - 8),
          sillons: p.depuis == null ? 1 : p.depuis < 8 ? 5 : p.depuis < 31 ? 4 : p.depuis < 91 ? 3 : 2,
        };
      }),
    );
  return (
    <>
      <svg className="piece sable" viewBox={`0 0 ${large} ${haut}`} role="group" aria-label={tr("Carte de mon cercle")}>
        <g className="rateau">
          {Array.from({ length: Math.ceil(haut / 10) }, (_, i) => (
            <path key={i} d={`M0 ${i * 10 + 4}H${large}`} />
          ))}
        </g>
        {pierres.map(({ p, g, r, x, y, sillons }) =>
          Array.from({ length: sillons }, (_, k) => (
            <path key={p.nom + k} className="sillon" d={contour(x, y, r + 5 + (sillons - 1 - k) * 7, g, 0.07)} />
          )),
        )}
        {pierres.map(({ p, g, r, x, y }) => (
          <g key={p.nom} {...toucher(`${p.nom}, ${p.lien}`, p.ouvrir)}>
            <circle cx={x} cy={y} r={r + 14} fill="transparent" />
            <path d={contour(x + 3, y + 5, r, g, 0.13)} className="ombre" />
            <path d={contour(x, y, r, g, 0.13)} className={"pierre p" + (g % 3)} />
            <path d={contour(x - r * 0.25, y - r * 0.3, r * 0.45, g + 2, 0.2)} className="reflet" />
            <text x={x} y={y + r + (serre ? 14 : 18)}>
              {couper(p.nom, serre ? 9 : 13)}
            </text>
          </g>
        ))}
      </svg>
      <p className="sous-le-dessin">
        {fete ||
          (proches[0].depuis != null
            ? frEn("Dernière fois avec ", "Last time with ") + proches[0].nom + " : " + direDepuis(proches[0].depuis)
            : "")}
      </p>
    </>
  );
}

const DOS = ["#2a4263", "#c42f1c", "#e8dcc0", "#1c1916", "#7a8b6f", "#b98d3f", "#5b4a63", "#8a4b36"];
/** Ces dos-là portent un titre à l'encre. */
const CLAIRS = ["#e8dcc0", "#7a8b6f", "#b98d3f"];
const Etagere = ({ oeuvres }: Pieces["Etagere"]) => (
  <div className="piece rayonnage">
    <div>
      {oeuvres.map(o => {
        const g = graineDe(o.titre),
          fond = DOS[g % DOS.length];
        return (
          <Appui
            key={o.place}
            toucher={o.ouvrir}
            tenir={o.tenir}
            style={{
              height: 74 + (g % 5) * 6 + "%",
              background: fond,
              color: CLAIRS.includes(fond) ? "#1c1916" : "#fdf6e6",
            }}
          >
            <b>{couper(o.titre, 30)}</b>
            <small>{o.note ? "★ " + o.note.toLocaleString(langue()) : o.enCours ? tr("En cours") : ""}</small>
          </Appui>
        );
      })}
    </div>
  </div>
);

const SEMAINE = [..."月火水木金土日"];
/** Une tache par jour : plus noire et plus large quand la journée est pleine. Une photo se voit à travers la sienne. */
const Mois = ({ cases, choisir }: Pieces["Mois"]) => (
  <div className="piece taches">
    {SEMAINE.map(s => (
      <span key={s} className="jour-de-semaine">
        <Signe c={s} />
      </span>
    ))}
    {cases.map((c, i) =>
      c ? (
        <button
          key={c.jour}
          type="button"
          aria-label={c.dit}
          aria-pressed={c.choisi}
          className={(c.aujourdhui ? "ce-jour " : "") + (c.image ? "avec-image" : (c.part ?? 0) > 0.5 ? "pleine" : "")}
          onClick={() => choisir(c.jour)}
        >
          <svg viewBox="0 0 40 40" aria-hidden="true">
            {c.image ? (
              <>
                <clipPath id={"t" + c.jour}>
                  <path d={contour(20, 20, 18, c.n, 0.09)} />
                </clipPath>
                <image
                  href={c.image}
                  width="40"
                  height="40"
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#t${c.jour})`}
                />
              </>
            ) : (
              c.part != null && <path d={contour(20, 20, 9 + c.part * 9, c.n, 0.09)} opacity={0.18 + c.part * 0.72} />
            )}
            {c.choisi && <path className="cerne" d={arcDe(20, 20, 19, 20, 338)} />}
          </svg>
          <span>{c.n}</span>
          {c.travail && <u />}
          {c.fete && <i />}
        </button>
      ) : (
        <span key={i} />
      ),
    )}
  </div>
);

/** Des plaquettes votives : une par envie, un point d'encre par étape faite. */
const Objectifs = ({ objectifs }: Pieces["Objectifs"]) => (
  <div className="piece plaquettes">
    {objectifs.map(o => (
      <button key={o.id} type="button" onClick={o.ouvrir}>
        <b>{o.nom}</b>
        <span>
          {[o.quand, o.suite ? frEn("ensuite : ", "next: ") + o.suite : !o.total && tr("Ajoute une première étape")]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <i role="img" aria-label={`${o.faites} / ${o.total}`}>
          {Array.from({ length: Math.min(12, o.total) }, (_, i) => (
            <u key={i} className={i < o.faites ? "f" : ""} />
          ))}
        </i>
      </button>
    ))}
  </div>
);

/** Des bâtons d'encre qui se remplissent. Sans montant prévu, ils se comparent au plus gros. */
function Budget({ parts, choisie, choisir }: Pieces["Budget"]) {
  const utiles = parts.filter(p => p.pris > 0 || p.max > 0),
    gros = Math.max(1, ...utiles.map(p => p.pris));
  return (
    <div className="piece batons">
      {utiles.map(p => {
        const part = Math.min(1, p.pris / (p.max || gros));
        return (
          <button
            key={p.cle}
            type="button"
            aria-label={p.nom}
            aria-pressed={choisie == p.cle}
            className={p.max && p.pris > p.max ? "trop" : ""}
            onClick={() => choisir(p.cle)}
          >
            <small>{p.max ? Math.round((p.pris / p.max) * 100) + " %" : ""}</small>
            <i>
              <u style={{ height: part * 100 + "%" }} />
            </i>
            <span className="debout">{couper(p.nom, 14)}</span>
          </button>
        );
      })}
      {!utiles.length && <p>{tr("Rien de dépensé ce mois-ci.")}</p>}
    </div>
  );
}

const Ciel = ({ age }: Pieces["Ciel"]) => (
  <svg className="piece lune-et-herbes" viewBox="0 0 320 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="160" cy="108" r="78" className="ombre-de-lune" />
    <path d={cheminDeLune(160, 108, 78, age)} className="lune-claire" />
    <g>
      {[18, 44, 66, 254, 276, 302].map((x, i) => {
        const s = i < 3 ? 1 : -1,
          y = 128 + i * 6;
        return (
          <path
            key={x}
            d={`M${x} 232C${x} 200 ${x + s * 12} 160 ${x + s * 30} ${y}m0 0l${s * 13} 11m${-s * 19} -4l${s * 13} 12m${-s * 19} -3l${s * 12} 12`}
          />
        );
      })}
    </g>
  </svg>
);

const Ouverture = () => (
  <div className="ouverture-sumi">
    <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
      <path className="coup" d="M205 -40C190 160 214 330 200 470S208 700 196 860" />
    </svg>
    <div>
      <Signe c="日" />
      <Signe c="新" />
    </div>
    <b>
      <Signe c="始" />
    </b>
  </div>
);

export default {
  pieces: { Menu, Seuil, Tuiles, Emotions, Orbe, Cercle, Etagere, Mois, Objectifs, Budget, Ciel },
  polices: ["16px Shippori", "600 16px Shippori"],
  Ouverture,
  duree: 2_100,
} satisfies Univers;
