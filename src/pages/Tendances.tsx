import { Bouton, Choix, Icone, teinte } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { Evolution } from "../composants/Evolution";
import { MESURES } from "../donnees/statistiques";
import { themeDe, TUILES } from "../donnees/themes";
import {
  direLaMesure,
  liens,
  moyenne,
  parMorceaux,
  regularite,
  semaineEnBref,
  tendances,
  type Tendance,
} from "../outils/bilan";
import { couleurDeTheme, couleurDHabitude } from "../outils/couleurs";
import { semaineDe } from "../outils/habitudes";
import { modifier, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { ouvrirCourbe, useNavigation } from "../outils/navigation";
import { Experience } from "./Experience";

export const direLaDuree = (n: number) =>
  n == 365 ? tr("1 an") : n == 90 ? frEn("3 mois", "3 months") : frEn(n + " jours", n + " days");

/** Tous les thèmes d'un coup d'œil, la régularité des habitudes, et ce qui va ensemble. */
export function Tendances() {
  const j = useJournal(),
    { jour } = useNavigation(),
    [duree, setDuree] = useGarde("duree des tendances", 30),
    toutes = tendances(j, jour, duree),
    habitudes = regularite(j, jour, duree),
    trouves = liens(j, jour, Math.max(90, duree));
  return (
    <>
      <Semaine />
      <div style={teinte("#ee5a3f", { marginTop: 12 })}>
        <Choix options={[30, 90, 365].map(n => [n, direLaDuree(n)] as const)} valeur={duree} choisir={setDuree} />
      </div>
      {!toutes.length && !habitudes.length && (
        <p>{tr("Il faut au moins quatre jours remplis pour dessiner une tendance.")}</p>
      )}
      {trouves.length > 0 && (
        <div className="g panel" style={teinte("#f2a541", { marginTop: 12 })}>
          <h3>{tr("Ce qui va ensemble")}</h3>
          {trouves.map(({ id, texte }, i) => (
            <p key={i} className="lien-trouve" style={teinte(couleurDeTheme(j, id))}>
              {texte}
            </p>
          ))}
          <small>{tr("Calculé sur trois mois au moins. L'un ne cause pas forcément l'autre.")}</small>
        </div>
      )}
      <Experience />
      {habitudes.length > 0 && (
        <div className="g panel" style={teinte("#2a9d8f", { marginTop: 12 })}>
          <h3>{tr("Habitudes")}</h3>
          {habitudes.map(({ h, fois, tenues, semaines }) => (
            <div key={h.id} className="regularite" style={teinte(couleurDHabitude(j, h))}>
              <span>
                <Picto nom={h.ico} /> {h.nom}
              </span>
              <small>
                {frEn(`${fois} fois`, `${fois} times`)}
                {semaines > 0 &&
                  frEn(
                    ` · ${tenues} semaine${tenues > 1 ? "s" : ""} sur ${semaines}`,
                    ` · ${tenues} of ${semaines} weeks`,
                  )}
              </small>
              {semaines > 0 && <progress max={semaines} value={tenues} />}
            </div>
          ))}
        </div>
      )}
      <div className="cartes">
        {toutes.map(t => (
          <Carte key={t.id} tendance={t} couleur={couleurDeTheme(j, t.id)} />
        ))}
      </div>
    </>
  );
}

/** La semaine tient en une carte : c'est elle que le rappel du dimanche ouvre. */
function Semaine() {
  const j = useJournal(),
    { jour } = useNavigation(),
    [lundi] = semaineDe(jour),
    { remplis, habitudes, vus, moments, chiffres } = semaineEnBref(j, jour);
  if (!remplis) return null;
  return (
    <div className="g panel" style={teinte("#8b6fc0", { marginTop: 12 })}>
      <h3>{tr("Ma semaine")}</h3>
      <small>
        {frEn(`${remplis} jour${remplis > 1 ? "s" : ""} sur 7`, `${remplis} of 7 days`)}
        {habitudes > 0 &&
          frEn(
            ` · ${habitudes} habitude${habitudes > 1 ? "s" : ""} faite${habitudes > 1 ? "s" : ""}`,
            ` · ${habitudes} habits done`,
          )}
      </small>
      <div className="chiffres">
        {chiffres.map(({ id, mesure, valeur, avant }) => (
          <div key={id} style={teinte(couleurDeTheme(j, id))}>
            <b>{direLaMesure(mesure, valeur!)}</b>
            <small>{tr(mesure.titre)}</small>
            <Evolution
              valeur={valeur}
              avant={avant}
              sens={mesure.sens ?? 1}
              afficher={v => direLaMesure(mesure, v)}
              suite=""
            />
          </div>
        ))}
      </div>
      {moments.map(moment => (
        <p key={moment} className="avec-icone">
          <Picto nom="etoile" />
          <span>{moment}</span>
        </p>
      ))}
      {vus.length > 0 && (
        <p className="avec-icone">
          <Picto nom="couple" />
          <span>{vus.join(", ")}</span>
        </p>
      )}
      <span className="lab">{tr("Ce que je garde de cette semaine")}</span>
      <Saisie
        key={lundi}
        type="zone"
        lignes={2}
        valeur={j.sem?.[lundi]}
        aria-label={tr("Ce que je garde de cette semaine")}
        saisir={texte =>
          modifier(j => {
            if (texte.trim()) (j.sem ??= {})[lundi] = texte;
            else delete j.sem?.[lundi];
          })
        }
      />
    </div>
  );
}

function Carte({ tendance, couleur }: { tendance: Tendance; couleur: string }) {
  const { id, mesure, valeurs, enMoyenne, avant } = tendance;
  return (
    <Bouton
      classe="g panel"
      style={teinte(couleur)}
      onClick={() => ouvrirCourbe(TUILES.find(t => t.themes.includes(id))!.nom)}
    >
      <span className="avec-icone">
        <Icone nom={TUILES.find(t => t.themes.includes(id))!.nom} />
        {tr(themeDe(id).nom)}
      </span>
      <b>{direLaMesure(mesure, enMoyenne)}</b>
      <small>{tr(mesure.titre)}</small>
      <Ligne valeurs={valeurs} pleine={MESURES[id].forme != "note" && MESURES[id].forme != "poids"} />
      <Evolution
        valeur={enMoyenne}
        avant={avant}
        sens={mesure.sens ?? 1}
        afficher={v => direLaMesure(mesure, v)}
        suite=""
      />
    </Bouton>
  );
}

/** Une petite courbe d'une quinzaine de points. */
function Ligne({ valeurs, pleine }: { valeurs: (number | null)[]; pleine: boolean }) {
  const points = parMorceaux(valeurs, Math.ceil(valeurs.length / 15)).map(moyenne),
    remplis = points.filter(v => v != null),
    haut = Math.max(...remplis),
    bas = pleine ? 0 : Math.min(...remplis),
    y = (v: number) => 30 - ((v - bas) / (haut - bas || 1)) * 26,
    trace = points.flatMap((v, i) =>
      v == null ? [] : [`${((i / (points.length - 1)) * 100).toFixed(1)} ${y(v).toFixed(1)}`],
    );
  return (
    <svg className="petite-courbe" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">
      <path d={"M" + trace.join("L")} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
