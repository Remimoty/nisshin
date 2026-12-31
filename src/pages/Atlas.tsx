import { useMemo, useState } from "react";
import { bezier, coup, enso, hasard } from "../animations/pinceau";
import type { Point } from "../animations/formes";
import { Bouton } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { traceDe } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { jourEcrit } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { ATLAS, ouvrirJour } from "../outils/navigation";
import {
  cacherLeMotif,
  disposer,
  joursReves,
  LARGEUR,
  liens,
  motifsDe,
  remontrerLesMotifs,
  suivreUnMot,
  texteDuReve,
} from "../outils/reves";

/** Ce qui revient dans mes rêves, relié par ce qui se rêve ensemble. */
export function Atlas() {
  const j = useJournal(),
    [choisi, setChoisi] = useState(""),
    [mot, setMot] = useState(""),
    combien = useMemo(() => joursReves(j).length, [j]),
    motifs = useMemo(() => motifsDe(j), [j]),
    { places, hauteur } = useMemo(() => disposer(motifs), [motifs]),
    ouvert = motifs.find(m => m.cle == choisi),
    ajouter = () => {
      if (mot.trim().length < 3) return;
      suivreUnMot(mot.trim());
      setMot("");
    };
  return (
    <>
      <EnTete page={ATLAS} />
      <div className="atlas">
        {motifs.length ? (
          <svg viewBox={`0 0 ${LARGEUR} ${hauteur}`}>
            {liens(motifs).map(([a, b, n], i) => {
              const { x: ax, y: ay, r: ar } = places[a],
                { x: bx, y: by, r: br } = places[b],
                d = Math.hypot(bx - ax, by - ay),
                [ux, uy] = [(bx - ax) / d, (by - ay) / d],
                de: Point = [ax + ux * (ar + 5), ay + uy * (ar + 5)],
                a2: Point = [bx - ux * (br + 5), by - uy * (br + 5)],
                creux = (hasard(i + 3) - 0.5) * 46,
                sur = (t: number): Point => [
                  de[0] + (a2[0] - de[0]) * t - uy * creux,
                  de[1] + (a2[1] - de[1]) * t + ux * creux,
                ],
                allume = !ouvert || [motifs[a], motifs[b]].includes(ouvert);
              return (
                <path
                  key={a + "-" + b}
                  d={coup(bezier([de, sur(0.33), sur(0.66), a2]), 1, 1.4 + Math.min(6, n) * 1.1, i * 7, true)}
                  opacity={allume ? 0.2 + Math.min(6, n) * 0.06 : 0.07}
                />
              );
            })}
            {motifs.map((m, i) => {
              const { x, y, r } = places[i];
              return (
                <g
                  key={m.cle}
                  className={"motif" + (m == ouvert ? " on" : "")}
                  transform={`translate(${x} ${y})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={m == ouvert}
                  aria-label={`${m.nom}, ${m.jours.length}`}
                  onClick={() => setChoisi(choisi == m.cle ? "" : m.cle)}
                  onKeyDown={e => e.key == "Enter" && setChoisi(m.cle)}
                >
                  <circle r={r} />
                  <path
                    className="tour"
                    d={enso(0.8).join("")}
                    transform={`rotate(${i * 47}) scale(${(r + 1) / 100})`}
                  />
                  <g
                    className="dessin-du-motif"
                    transform={`scale(${r / 21}) translate(-12 -12)`}
                    // Tracés écrits dans donnees/pictos.ts.
                    dangerouslySetInnerHTML={{ __html: traceDe(m.picto) ?? "" }}
                  />
                  <text y={r + 18}>{m.nom}</text>
                </g>
              );
            })}
          </svg>
        ) : (
          <p>
            {tr(
              combien
                ? "Rien ne revient encore. La carte se dessine au fil des rêves que tu décris."
                : "Décris un rêve au réveil : la carte commencera à se dessiner.",
            )}
          </p>
        )}
      </div>
      <p className="readout">
        <small>
          {frEn(`${combien} rêve${combien > 1 ? "s" : ""} raconté${combien > 1 ? "s" : ""}`, `${combien} dreams told`)}
          {motifs.length > 1 && " · " + tr("un trait relie ce qui se rêve ensemble")}
        </small>
      </p>
      {ouvert && (
        <div className="g panel lignes">
          <h3>
            {ouvert.nom} · {ouvert.jours.length}
          </h3>
          {ouvert.jours.slice(0, 12).map(jour => (
            <button key={jour} type="button" onClick={() => ouvrirJour(jour)}>
              <span>
                <small>{jourEcrit(jour)}</small>
                {texteDuReve(j, jour).slice(0, 160)}
              </span>
            </button>
          ))}
          <div>
            <Bouton
              classe="chip"
              onClick={() => {
                cacherLeMotif(ouvert.cle);
                setChoisi("");
              }}
            >
              {tr("Ce n'est pas un motif")}
            </Bouton>
          </div>
        </div>
      )}
      <div className="g panel" style={{ marginTop: 12 }}>
        <span className="lab">{tr("Suivre un mot à moi")}</span>
        <div className="ajout">
          <Saisie
            valeur={mot}
            saisir={setMot}
            placeholder={tr("Un lieu, un objet, un prénom…")}
            aria-label={tr("Suivre un mot à moi")}
            onKeyDown={e => e.key == "Enter" && ajouter()}
          />
          <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        </div>
        {!!j.reves?.non?.length && (
          <Bouton classe="lien-discret" onClick={remontrerLesMotifs}>
            {tr("Remontrer les motifs cachés")}
          </Bouton>
        )}
      </div>
    </>
  );
}
