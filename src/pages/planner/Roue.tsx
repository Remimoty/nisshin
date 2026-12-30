import { useState } from "react";
import { Bouton } from "../../composants/Base";
import { Curseur } from "../../composants/Curseur";
import { Picto, traceDe } from "../../composants/Picto";
import { aujourdhui, nomDuMois } from "../../outils/dates";
import { useJournal } from "../../outils/journal";
import { enPhrase, frEn, langue, tr } from "../../outils/langue";
import { montre } from "../../outils/panneaux";
import { DOMAINES, moment, ouvrirLaPartie, planifier } from "../../outils/planner";
import { proposerUnObjectif } from "./Objectifs";
import { EnTeteDePartie } from "./Planner";

const MILIEU = 5,
  moyenne = (v: number[]) =>
    (v.reduce((a, b) => a + b, 0) / v.length).toLocaleString(langue(), { maximumFractionDigits: 1 });

/** La roue de la vie : on la remplit au début du mois, elle se ferme, et se rouvre à la fin pour montrer ce qui a bougé. */
export function Roue() {
  const { plan } = useJournal(),
    jour = aujourdhui(),
    mois = jour.slice(0, 7),
    etat = moment(plan, jour),
    passes = Object.keys(plan?.roue ?? {})
      .filter(m => m < mois && plan!.roue![m].b)
      .sort()
      .toReversed(),
    [relu, setRelu] = useState("");
  if (relu)
    return (
      <>
        <EnTeteDePartie titre="Roue de la vie" retour={() => setRelu("")} />
        <Bilan mois={relu} />
      </>
    );
  return (
    <>
      <EnTeteDePartie titre="Roue de la vie" />
      {etat == "fermee" ? (
        <div className="g panel fermee">
          <Picto nom="sablier" />
          <h3>{frEn("C'est noté pour ", "Saved for ") + enPhrase(nomDuMois(mois, true))}</h3>
          <p>
            <small>{tr("La roue se rouvre le 28. Tu verras alors ce qui a bougé.")}</small>
          </p>
        </div>
      ) : etat == "complet" ? (
        <Bilan mois={mois} />
      ) : (
        <ARemplir key={etat} mois={mois} fin={etat == "fin"} dejaVu={!!plan?.roue?.[mois]?.a} />
      )}
      {passes.length > 0 && (
        <div className="g panel lignes">
          <h3>{tr("Les mois passés")}</h3>
          {passes.map(m => (
            <button key={m} type="button" onClick={() => setRelu(m)}>
              <span>{nomDuMois(m)}</span>
              <small>{[plan!.roue![m].a, plan!.roue![m].b].flatMap(v => (v ? [moyenne(v)] : [])).join(" → ")}</small>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function ARemplir({ mois, fin, dejaVu }: { mois: string; fin: boolean; dejaVu: boolean }) {
  const [notes, setNotes] = useState(() => DOMAINES.map(() => MILIEU)),
    nom = enPhrase(nomDuMois(mois, true));
  const garder = () => {
    planifier(p => {
      ((p.roue ??= {})[mois] ??= {})[fin ? "b" : "a"] = notes;
    });
    scrollTo(0, 0);
  };
  return (
    <>
      <div className="g panel centre">
        <h3>{(fin ? frEn("Fin ", "End of ") : frEn("Début ", "Start of ")) + nom}</h3>
        <small>
          {tr(
            fin && dejaVu
              ? "Réponds sans revoir tes notes du début : elles apparaissent après."
              : "Comment ça va, là, maintenant ?",
          )}
        </small>
        <Toile notes={notes} />
      </div>
      <div className="g panel domaines">
        {DOMAINES.map(([, nom], i) => (
          <div key={nom}>
            <span>{tr(nom)}</span>
            <Curseur
              min={0}
              max={10}
              valeur={notes[i]}
              nom={tr(nom)}
              bouger={v => setNotes(notes.map((n, k) => (k == i ? v : n)))}
            />
          </div>
        ))}
        <Bouton classe="btn wide" onClick={garder}>
          {tr(!fin ? "Garder, et fermer jusqu'au 28" : dejaVu ? "Voir ce qui a bougé" : "Garder")}
        </Bouton>
      </div>
    </>
  );
}

/** Le mois fini : ce qui a monté, ce qui a baissé, et le plus bas. */
function Bilan({ mois }: { mois: string }) {
  const j = useJournal(),
    { a: debut, b: fin } = j.plan?.roue?.[mois] ?? {};
  if (!fin) return null;
  const ecarts = DOMAINES.map(([, nom], i) => ({
      nom,
      avant: debut?.[i],
      apres: fin[i],
      ecart: debut ? fin[i] - debut[i] : 0,
    })).sort((x, y) => y.ecart - x.ecart || y.apres - x.apres),
    bas = DOMAINES[fin.indexOf(Math.min(...fin))][1];
  return (
    <>
      <div className="g panel centre">
        <h3>{nomDuMois(mois)}</h3>
        <small>
          {debut
            ? frEn(
                `${moyenne(debut)} au début, ${moyenne(fin)} à la fin`,
                `${moyenne(debut)} at the start, ${moyenne(fin)} at the end`,
              )
            : frEn(`${moyenne(fin)} de moyenne`, `${moyenne(fin)} on average`)}
        </small>
        <Toile notes={fin} avant={debut} />
        {debut && <small>{tr("En pointillés, le début. En plein, la fin.")}</small>}
      </div>
      <div className="g panel lignes">
        {ecarts.map(({ nom, avant, apres, ecart }) => (
          <div key={nom}>
            <span>{tr(nom)}</span>
            <small>{avant == null ? apres : `${avant} → ${apres}`}</small>
            {avant != null && (
              <b className={"delta" + (ecart > 0 ? " up" : ecart < 0 ? " bad" : "")}>
                {ecart > 0 ? "+" + ecart : ecart < 0 ? "−" + -ecart : "="}
              </b>
            )}
          </div>
        ))}
      </div>
      {mois == aujourdhui().slice(0, 7) && montre(j, "plObj") && (
        <div className="g panel">
          <h3>{frEn("Le plus bas en ce moment : ", "The lowest right now: ") + tr(bas).toLowerCase()}</h3>
          <Bouton
            onClick={() => {
              proposerUnObjectif("");
              ouvrirLaPartie("plObj");
            }}
          >
            {tr("En faire un objectif")}
          </Bouton>
        </div>
      )}
    </>
  );
}

const point = (i: number, r: number) => {
    const angle = (i * Math.PI) / 4;
    return [150 + Math.sin(angle) * r, 128 - Math.cos(angle) * r];
  },
  contour = (notes: number[]) =>
    notes
      .map((n, i) =>
        point(i, n * 9.4)
          .map(x => x.toFixed(1))
          .join(),
      )
      .join(" ");

/** La toile à huit branches. */
const Toile = ({ notes, avant }: { notes: number[]; avant?: number[] }) => (
  <svg className="toile" viewBox="0 0 300 256" aria-hidden="true">
    {[2, 4, 6, 8, 10].map(r => (
      <polygon key={r} points={contour(Array(8).fill(r))} />
    ))}
    {avant && <polygon className="avant" points={contour(avant)} />}
    <polygon className="notes" points={contour(notes)} />
    {DOMAINES.map(([picto], i) => {
      const [x, y] = point(i, 113);
      return (
        <g
          key={picto}
          transform={`translate(${x - 9} ${y - 9}) scale(.75)`}
          // Tracés écrits dans donnees/pictos.ts.
          dangerouslySetInnerHTML={{ __html: traceDe(picto)! }}
        />
      );
    })}
  </svg>
);
