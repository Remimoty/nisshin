import { useEffect, useRef, type CSSProperties } from "react";
import { frEn, langue, tr } from "../../outils/langue";
import { niveau } from "../../outils/voix";
import { Appui } from "../../pages/Etagere";
import { arcDe, couper, entree, graineDe, nomCourt, useCentre } from "../commun";
import type { Pieces, Univers } from "../contrat";
import { cheminDeLune } from "../lune";
import "./generique.css";

/* Générique : un film. Du noir, une pellicule de tableaux, des sous-titres jaunes, et du rouge quand ça tourne. */

const petite = (nom: string) => `/oeuvres/petites/${nom}.webp`,
  grande = (nom: string) => `/oeuvres/${nom}.webp`;
/** Les plans dont le film se sert quand la personne n'a pas mis sa photo. */
const PLANS =
  "voyageur pie mer-de-glace nuit-hiver pluie-vapeur temeraire moine chasseurs corbeaux nuit-etoilee fuji-rouge".split(
    " ",
  );
/** L'image reste muette : le nom est écrit à côté. */
const Plan = ({ src, ...props }: { src: string; style?: CSSProperties; className?: string }) => (
  <img src={src} alt="" loading="lazy" decoding="async" draggable={false} {...props} />
);

const DU_MENU: Record<string, string> = {
  ...{
    Accueil: "pluie-vapeur",
    Raconte: "chasseurs",
    Cercle: "moine",
    Calendrier: "pie",
    Bibliothèque: "nuit-etoilee",
  },
  ...{ Planner: "mer-de-glace", Budget: "temeraire", Ciel: "nuit-hiver", Réglages: "fuji-rouge" },
};
/** La table de montage : une pellicule qui défile sous une tête de lecture. */
function Menu({ entrees }: Pieces["Menu"]) {
  const menu = useCentre();
  return (
    <nav ref={menu}>
      {entrees.map(e => (
        <button key={e.cle} {...entree(e)}>
          <Plan src={petite(DU_MENU[e.cle] ?? "voyageur")} />
          <span>{nomCourt(e.cle)}</span>
          {e.pastille && <i className="pastille" />}
        </button>
      ))}
    </nav>
  );
}

/** Le bouton rouge. */
const Rouge = () => (
  <svg viewBox="0 0 58 58" aria-hidden="true" className="rouge">
    <circle cx="29" cy="29" r="27" />
    <circle cx="29" cy="29" r="19" />
  </svg>
);

const Seuil = ({ salut, nomDuJour, date, temps, combien, phrase, cadre, commencer }: Pieces["Seuil"]) => (
  <div className="piece seuil">
    <p className="gris">{salut}</p>
    <div className="titre-du-jour">
      {cadre || <Plan src={grande("pluie-vapeur")} />}
      <h1>{nomDuJour}</h1>
    </div>
    <p className="gris">
      {[
        date,
        temps,
        frEn(`${combien} jour${combien > 1 ? "s" : ""} écrit${combien > 1 ? "s" : ""}`, `${combien} days written`),
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
    <p className="sous-titre">{phrase.texte}</p>
    <button type="button" className="start moteur" onClick={commencer}>
      <Rouge />
      {tr("Commencer la journée")}
    </button>
  </div>
);

const DES_TUILES: Record<string, string> = {
  ...{ "Sommeil et rêves": "nuit-hiver", "Santé et sport": "chasseurs", Mental: "voyageur" },
  ...{ "Relations et sorties": "moine", Découvertes: "pluie-vapeur", Numérique: "temeraire", Quotidien: "pie" },
};
/** Un clap, puis un plan par tuile : l'image n'apparaît que si quelque chose y est noté. */
function Tuiles({ tuiles, date, combien }: Pieces["Tuiles"]) {
  const faites = tuiles.filter(t => t.faite).length;
  return (
    <div className="piece">
      <div className="clap">
        <i />
        <i />
        <dl>
          <div>
            <dt>{tr("Jour")}</dt>
            <dd>{combien}</dd>
          </div>
          <div>
            <dt>{tr("Tuiles")}</dt>
            <dd>
              {faites} / {tuiles.length}
            </dd>
          </div>
        </dl>
        <p>{date}</p>
      </div>
      {tuiles.map(t => (
        <button key={t.nom} type="button" data-tuile={t.nom} className="scene" onClick={t.ouvrir}>
          <span className="vignette">
            {(t.faite || t.commencee) && (
              <Plan src={petite(DES_TUILES[t.nom] ?? PLANS[graineDe(t.nom) % PLANS.length])} />
            )}
          </span>
          <span>
            <b>{t.titre}</b>
            {t.resume && <small>{t.resume}</small>}
          </span>
          <em className={t.faite ? "f" : ""}>{tr(t.faite ? "terminée" : t.commencee ? "commencée" : "à remplir")}</em>
          {t.neuve && <i className="a-decouvrir" />}
        </button>
      ))}
    </div>
  );
}

/** La lumière de chaque émotion, posée sur la même image. */
const LUMIERES: Record<string, string> = {
  Neutre: "none",
  Joie: "sepia(.2) saturate(1.9) hue-rotate(-12deg) brightness(1.15)",
  Bonheur: "sepia(.45) saturate(2.1) brightness(1.18)",
  Sérénité: "saturate(.75) hue-rotate(8deg) contrast(.9) brightness(1.1)",
  Reconnaissance: "sepia(.55) saturate(1.4) hue-rotate(-8deg)",
  Fierté: "contrast(1.4) saturate(1.4)",
  Motivation: "sepia(.35) saturate(2.6) hue-rotate(-35deg)",
  Tristesse: "saturate(.8) hue-rotate(25deg) brightness(.62)",
  Déception: "sepia(.3) saturate(.5) brightness(.72)",
  Nostalgie: "sepia(.8) contrast(.9)",
  Solitude: "saturate(.35) hue-rotate(20deg) brightness(.52) contrast(1.15)",
  Ennui: "grayscale(1) contrast(.75)",
  Stress: "contrast(1.8) saturate(.4) brightness(.85)",
  Anxiété: "hue-rotate(75deg) saturate(1.1) brightness(.7) contrast(1.2)",
  Colère: "sepia(1) saturate(5) hue-rotate(-50deg) brightness(.7) contrast(1.2)",
  Frustration: "sepia(.8) saturate(2.6) hue-rotate(-25deg) brightness(.68)",
  Autre: "hue-rotate(180deg) saturate(.9)",
};
const Emotions = ({ options, choisies, basculer }: Pieces["Emotions"]) => (
  <div className="piece">
    <div className="ecran">
      <Plan src={grande("voyageur")} style={{ filter: LUMIERES[choisies.at(-1) ?? "Neutre"] }} />
      {choisies.length > 0 && <p className="sous-titre">{choisies.map(tr).join(", ")}</p>}
    </div>
    <div className="essais">
      {options.map(o => (
        <button key={o} type="button" aria-pressed={choisies.includes(o)} onClick={() => basculer(o)}>
          <Plan src={petite("voyageur")} style={{ filter: LUMIERES[o] }} />
          {tr(o)}
        </button>
      ))}
    </div>
  </div>
);

/** On enregistre : le cercle rouge devient carré, et l'anneau suit la voix. */
function Orbe({ ecoute, toucher }: Pieces["Orbe"]) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => niveau.on("change", n => bouton.current?.style.setProperty("--lvl", String(n))), []);
  return (
    <button
      ref={bouton}
      type="button"
      className={"piece orb-d-univers prise" + (ecoute ? " live" : "")}
      aria-label={tr(ecoute ? "Arrêter" : "Parler")}
      onClick={toucher}
    >
      <span>
        <i />
      </span>
    </button>
  );
}

/** Un générique : les plus proches en grand, puis tout le monde, chacun avec son lien. */
function Cercle({ proches, fete }: Pieces["Cercle"]) {
  const tete = proches.filter(p => p.place == 3).slice(0, 4),
    suite = proches.filter(p => !tete.includes(p));
  return (
    <div className="piece">
      <Plan className="bandeau" src={grande("moine")} />
      <div className="distribution" role="group" aria-label={tr("Carte de mon cercle")}>
        {tete.map(p => (
          <button key={p.nom} type="button" className="vedette" aria-label={`${p.nom}, ${p.lien}`} onClick={p.ouvrir}>
            {p.nom}
          </button>
        ))}
        {suite.map(p => (
          <button
            key={p.nom}
            type="button"
            className="second-role"
            aria-label={`${p.nom}, ${p.lien}`}
            onClick={p.ouvrir}
          >
            <span>{p.lien}</span>
            <b>{p.nom}</b>
          </button>
        ))}
        {fete && <p className="sous-titre">{fete}</p>}
      </div>
    </div>
  );
}

const PAPIERS = ["#ffe14a", "#8fd0c4", "#f2a29a", "#f1f0ec", "#b9a7e8", "#e8b36a", "#a7bfd8"];
/** Des billets qu'on a gardés. */
const Etagere = ({ oeuvres }: Pieces["Etagere"]) => (
  <div className="piece">
    {oeuvres.map((o, i) => (
      <Appui
        key={o.place}
        classe="billet"
        toucher={o.ouvrir}
        tenir={o.tenir}
        style={{ background: PAPIERS[i % PAPIERS.length] }}
      >
        <span>
          <b>{o.titre}</b>
          <small>{[o.par, o.quand].filter(Boolean).join(" · ")}</small>
        </span>
        <span>
          <small>{o.type}</small>
          <b>{o.enCours ? "▶" : (o.note?.toLocaleString(langue()) ?? "·")}</b>
        </span>
      </Appui>
    ))}
  </div>
);

/** Le mois en pellicule : une image par jour, la sienne si elle existe ; plus claire quand la journée est pleine. */
const Mois = ({ cases, lettres, choisir }: Pieces["Mois"]) => (
  <div className="piece rushs">
    <div className="lettres">
      {lettres.map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </div>
    {Array.from({ length: Math.ceil(cases.length / 7) }, (_, s) => (
      <div key={s} className="semaine">
        {cases.slice(s * 7, s * 7 + 7).map((c, i) =>
          c ? (
            <button
              key={c.jour}
              type="button"
              aria-label={c.dit}
              aria-pressed={c.choisi}
              className={c.aujourdhui ? "ce-jour" : ""}
              onClick={() => choisir(c.jour)}
            >
              {c.part != null && (
                <Plan
                  src={c.image ?? petite(PLANS[(c.n * 3) % PLANS.length])}
                  style={
                    c.image ? undefined : { filter: `saturate(${0.3 + c.part}) brightness(${0.45 + c.part * 0.6})` }
                  }
                />
              )}
              <span>{c.n}</span>
              {c.fete && <i />}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
    ))}
  </div>
);

/** Un story-board par objectif : les étapes faites ont leur image, les autres ne sont que tracées. */
const Objectifs = ({ objectifs }: Pieces["Objectifs"]) => (
  <div className="piece">
    {objectifs.map(o => (
      <button key={o.id} type="button" className="planches" onClick={o.ouvrir}>
        <span aria-hidden="true">
          {Array.from({ length: Math.max(3, Math.min(10, o.total)) }, (_, i) => (
            <i key={i}>
              {i < o.faites ? (
                <Plan src={petite(PLANS[(graineDe(o.nom) + i) % PLANS.length])} />
              ) : (
                <svg viewBox="0 0 118 66">
                  <path d={`M10 54L42 ${24 + ((i * 7) % 16)}L64 44L88 ${16 + ((i * 11) % 18)}L110 54`} />
                </svg>
              )}
            </i>
          ))}
        </span>
        <b>{o.nom}</b>
        <small>
          {[
            o.total ? `${o.faites} / ${o.total}` : tr("Ajoute une première étape"),
            o.quand,
            o.suite && frEn("ensuite : ", "next: ") + o.suite,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </button>
    ))}
  </div>
);

/** Des pistes sur un banc de montage. */
function Budget({ parts, choisie, choisir }: Pieces["Budget"]) {
  const utiles = parts.filter(p => p.pris > 0 || p.max > 0),
    gros = Math.max(1, ...utiles.map(p => p.pris));
  return (
    <div className="piece pistes">
      {utiles.map((p, i) => (
        <button
          key={p.cle}
          type="button"
          aria-pressed={choisie == p.cle}
          className={p.max && p.pris > p.max ? "trop" : ""}
          onClick={() => choisir(p.cle)}
        >
          <span>{couper(p.nom, 22)}</span>
          <i>
            <u
              style={{
                width: Math.min(100, (p.pris / (p.max || gros)) * 100) + "%",
                background: PAPIERS[i % PAPIERS.length],
              }}
            />
            <b>{Math.round(p.pris).toLocaleString(langue())} €</b>
          </i>
        </button>
      ))}
      {!utiles.length && <p>{tr("Rien de dépensé ce mois-ci.")}</p>}
    </div>
  );
}

const Ciel = ({ age }: Pieces["Ciel"]) => (
  <div className="piece nuit-claire">
    <Plan src={grande("nuit-hiver")} />
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44" />
      <path d={cheminDeLune(50, 50, 44, age)} />
    </svg>
  </div>
);

/** Un bout de pellicule qui passe, la coupe, puis le titre. */
const Ouverture = () => (
  <div className="ouverture-generique">
    <div>
      {PLANS.slice(0, 9).map(p => (
        <img key={p} src={petite(p)} alt="" />
      ))}
    </div>
    <svg viewBox="-60 -60 120 120">
      <circle r="50" />
      <path d={arcDe(0, 0, 50, 0, 359.9)} pathLength="100" />
      <path d="M-60 0H60M0-60V60" />
    </svg>
    <b>nisshin</b>
  </div>
);

export default {
  pieces: { Menu, Seuil, Tuiles, Emotions, Orbe, Cercle, Etagere, Mois, Objectifs, Budget, Ciel },
  Ouverture,
  duree: 2_000,
} satisfies Univers;
