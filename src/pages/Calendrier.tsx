import { useEffect, useEffectEvent, useState } from "react";
import { Bouton, BoutonIcone, Choix, Icone, teinte } from "../composants/Base";
import { PhotoDuJour } from "../composants/PhotoDuJour";
import { Picto } from "../composants/Picto";
import { VoixDuJour } from "../composants/GarderMaVoix";
import { EnTete } from "../composants/EnTete";
import { joursNotes, resumeDuJour, vuesDuCalendrier, type Vue } from "../outils/bilan";
import { age, anniversairesDu, anniversairesDuMois } from "../outils/anniversaires";
import { evenementsDu } from "../outils/agenda";
import { couleurDeTheme, couleurDHabitude } from "../outils/couleurs";
import { aujourdhui, decaler, jourEcrit, moisDe, nomDuMois } from "../outils/dates";
import { heureDite } from "../outils/heures";
import { oeuvreDuJour } from "../outils/duJour";
import { usePhotos } from "../outils/photos";
import { useSouvenirs } from "../outils/souvenirs";
import { useBalayage } from "../outils/balayage";
import { faite } from "../outils/habitudes";
import { jourConnu } from "../outils/journee";
import { useJournal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { garder, useGarde } from "../outils/magasin";
import { direLeScore } from "../outils/ludique";
import { saitParler } from "../outils/lecture";
import { aRaconter, seDit } from "../outils/raconter";
import { allerVoir, CALENDRIER, choisirJour, LIVRE, lieu, MA_JOURNEE, useNavigation } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { enVoyage } from "../outils/voyages";
import { Piece, useUnivers } from "../univers";
import { Segment } from "./reglages/Menu";
import { Reponses } from "./Appris";
import { Tendances } from "./Tendances";
import { Voyages } from "./Voyages";

type Partie = "mois" | "annee" | "tendances";

/** Ma vie vue de plus loin : le mois, l'année, et ce qui en ressort. */
export function Calendrier() {
  const [partie, setPartie] = useGarde<Partie>("partie du calendrier", "mois"),
    j = useJournal(),
    { jour } = useNavigation(),
    [quitte] = useGarde("mois quitté pour un livre", ""),
    [mois, setMois] = useState(quitte || moisDe(jour)),
    [cle, setCle] = useGarde("vue du calendrier", ""),
    vues = vuesDuCalendrier(j),
    vue = vues.find(v => v.cle == cle) ?? vues[0];
  // D'un livre ou d'un carnet de voyage, Retour ramène à l'année d'où l'on venait, pas à celle d'aujourd'hui.
  const partir = useEffectEvent(() => lieu().page == LIVRE && garder("mois quitté pour un livre", mois));
  useEffect(() => {
    garder("mois quitté pour un livre", "");
    return () => void partir();
  }, []);
  return (
    <>
      <EnTete page={CALENDRIER} />
      <Segment
        options={[
          ["mois", "Mois"],
          ["annee", "Année"],
          ["tendances", "Tendances"],
        ]}
        valeur={partie}
        choisir={setPartie}
      />
      {partie == "tendances" ? (
        <Tendances />
      ) : (
        <div className="g panel" style={teinte(vue.couleur, { marginTop: 12 })}>
          <div className="couleurs">
            <Choix options={vues.map(v => [v.cle, v.nom] as const)} valeur={vue.cle} choisir={setCle} />
          </div>
          {partie == "mois" ? (
            <Mois mois={mois} setMois={setMois} vue={vue} />
          ) : (
            <Annee
              annee={+mois.slice(0, 4)}
              changer={n => setMois(n + mois.slice(4))}
              vue={vue}
              choisir={m => {
                setMois(m);
                setPartie("mois");
              }}
            />
          )}
          {partie == "annee" && (
            <Bouton
              classe="btn wide avec-dessin"
              onClick={() => {
                garder("édition du livre", mois.slice(0, 4));
                allerVoir(LIVRE);
              }}
            >
              <Picto nom="lecture" /> {tr("Ouvrir mon livre")}
            </Bouton>
          )}
          <div className="echelle" aria-hidden="true">
            <small>{tr("moins")}</small>
            {[0.1, 0.35, 0.6, 0.85, 1].map(p => (
              <i key={p} style={{ background: nuance(p) }} />
            ))}
            <small>{tr("plus")}</small>
          </div>
        </div>
      )}
      {partie == "mois" && <Jour />}
      {partie == "annee" && <Voyages annee={mois.slice(0, 4)} />}
    </>
  );
}

const nuance = (part: number) => `color-mix(in srgb, var(--c) ${Math.round(14 + part * 86)}%, transparent)`;

/** Les jours d'un mois, précédés des cases vides avant le premier. */
function casesDuMois(mois: string) {
  const premier = mois + "-01",
    vides = (new Date(premier + "T12:00").getDay() + 6) % 7,
    jours: string[] = [];
  for (let d = premier; moisDe(d) == mois; d = decaler(d, 1)) jours.push(d);
  return [...Array.from({ length: vides }, () => null), ...jours];
}

const moisSuivant = (mois: string, n: number) => {
  const date = new Date(mois + "-15T12:00");
  date.setMonth(date.getMonth() + n);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

function Entre({
  titre,
  avant,
  apres,
  detail,
}: {
  titre: string;
  avant: () => void;
  apres: () => void;
  detail: string;
}) {
  return (
    <div className="entre">
      <BoutonIcone icone="Retour" nom={tr("Avant")} onClick={avant} />
      <div>
        <h3>{titre}</h3>
        <small>{detail}</small>
      </div>
      <BoutonIcone icone="Avancer" nom={tr("Après")} onClick={apres} />
    </div>
  );
}

const notes = (n: number) =>
  frEn(`${n} jour${n > 1 ? "s" : ""} noté${n > 1 ? "s" : ""}`, `${n} day${n > 1 ? "s" : ""} written`);

export function Mois({ mois, setMois, vue }: { mois: string; setMois: (mois: string) => void; vue: Vue }) {
  const balayage = useBalayage(sens => setMois(moisSuivant(mois, sens))),
    j = useJournal(),
    { jour } = useNavigation(),
    univers = useUnivers(),
    fetes = anniversairesDuMois(j, mois),
    photos = usePhotos(),
    /** Ma photo, ou l'œuvre du jour si la journée est écrite, selon le réglage. */
    imageDuJour = (d: string, ecrit: boolean) =>
      (j.cases != "art" && j.cases != "couleur" && photos[d]) ||
      (ecrit && (!j.cases || j.cases == "art") ? `oeuvres/petites/${oeuvreDuJour(d).fichier}.webp` : undefined),
    travailles = casesDuMois(mois).filter(d => d && jourConnu(j, d) == "travail"),
    /** Ceux qui sont passés, et aujourd'hui. */
    combien = travailles.filter(d => d! <= aujourdhui()).length,
    dire = (d: string) =>
      [jourEcrit(d), travailles.includes(d) && tr("Jour de travail"), fetes.has(d) && tr("Anniversaire")]
        .filter(Boolean)
        .join(", "),
    // Une semaine quelconque commençant un lundi, pour écrire L M M J V S D dans la bonne langue.
    lettres = Array.from({ length: 7 }, (_, i) =>
      new Date(2024, 0, 1 + i).toLocaleDateString(langue(), { weekday: "narrow" }),
    );
  return (
    <>
      <Entre
        titre={nomDuMois(mois)}
        avant={() => setMois(moisSuivant(mois, -1))}
        apres={() => setMois(moisSuivant(mois, 1))}
        detail={
          notes(joursNotes(j, mois)) +
          (combien ? frEn(` · ${combien}\u00a0travaillé${combien > 1 ? "s" : ""}`, ` · ${combien}\u00a0worked`) : "")
        }
      />
      <div key={mois} {...(univers && balayage)}>
        <Piece
          nom="Mois"
          mois={mois}
          lettres={lettres}
          choisir={choisirJour}
          cases={
            univers
              ? casesDuMois(mois).map(d => {
                  if (!d) return null;
                  const part = vue.part(d);
                  return {
                    ...{
                      jour: d,
                      n: +d.slice(8),
                      part,
                      choisi: d == jour,
                      aujourdhui: d == aujourdhui(),
                      fete: fetes.has(d),
                      travail: travailles.includes(d),
                    },
                    image: vue.cle ? undefined : imageDuJour(d, part != null),
                    dit: dire(d),
                  };
                })
              : []
          }
          sinon={
            <div className="mois" {...(!univers && balayage)}>
              {lettres.map((lettre, i) => (
                <small key={i}>{lettre}</small>
              ))}
              {casesDuMois(mois).map((d, i) => {
                if (!d) return <span key={i} />;
                const part = vue.part(d),
                  image = vue.cle ? undefined : imageDuJour(d, part != null);
                return (
                  <button
                    key={d}
                    type="button"
                    className={
                      (d == jour ? "choisi" : "") + (d == aujourdhui() ? " ce-jour" : "") + (image ? " illustre" : "")
                    }
                    aria-label={dire(d)}
                    aria-pressed={d == jour}
                    style={
                      image
                        ? { backgroundImage: `url("${image}")` }
                        : part == null
                          ? undefined
                          : { background: nuance(part) }
                    }
                    onClick={() => choisirJour(d)}
                  >
                    {+d.slice(8)}
                    {travailles.includes(d) && <i className="travail" />}
                    {fetes.has(d) && <Picto nom="gateau" />}
                  </button>
                );
              })}
            </div>
          }
        />
      </div>
    </>
  );
}

function Annee({
  annee,
  changer,
  vue,
  choisir,
}: {
  annee: number;
  changer: (annee: number) => void;
  vue: Vue;
  choisir: (mois: string) => void;
}) {
  const balayage = useBalayage(sens => changer(annee + sens)),
    j = useJournal(),
    // Seulement sur la vue générale : ailleurs, la couleur dit une mesure.
    voyages = !vue.cle && montre(j, "voyages");
  return (
    <>
      <Entre
        titre={String(annee)}
        avant={() => changer(annee - 1)}
        apres={() => changer(annee + 1)}
        detail={notes(joursNotes(j, String(annee)))}
      />
      <div key={annee} className="annee" {...balayage}>
        {Array.from({ length: 12 }, (_, i) => {
          const mois = `${annee}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button key={mois} type="button" aria-label={nomDuMois(mois)} onClick={() => choisir(mois)}>
              <small>{nomDuMois(mois, true)}</small>
              <span>
                {casesDuMois(mois).map((d, i) => {
                  const part = d && vue.part(d),
                    parti = d && voyages && enVoyage(j, d);
                  return (
                    <i
                      key={i}
                      className={!d ? "vide" : parti ? "parti" : ""}
                      style={part && !parti ? { background: nuance(part) } : undefined}
                    />
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Tout ce qui est gardé du jour choisi. */
export function Jour() {
  const j = useJournal(),
    { jour } = useNavigation(),
    connu = jourConnu(j, jour),
    themes = resumeDuJour(j, jour),
    habitudes = (j.hab ?? []).filter(h => faite(j, h, jour)),
    evenements = evenementsDu(jour),
    fetes = anniversairesDu(j, jour),
    rencontres = j.meet?.[jour] ?? [],
    recits = j.told?.[jour] ?? [],
    appris = j.appris?.[jour] ?? [],
    voix = useSouvenirs()[jour];
  return (
    <div className="g panel" style={teinte("#8b6fc0", { marginTop: 12 })}>
      <div className="tete-du-jour">
        <h3>
          {jourEcrit(jour)}
          {connu && <small>{tr(connu == "travail" ? "Jour de travail" : "Jour libre")}</small>}
        </h3>
        <PhotoDuJour jour={jour} />
      </div>
      <VoixDuJour key={jour} jour={jour} />
      {habitudes.length > 0 && (
        <div className="chips">
          {habitudes.map(h => (
            <span key={h.id} className="chip" style={teinte(couleurDHabitude(j, h))}>
              <Picto nom={h.ico} /> {h.nom}
            </span>
          ))}
        </div>
      )}
      {fetes.map(p => (
        <p key={p.name} className="avec-icone">
          <Picto nom="gateau" />
          {frEn("Anniversaire : ", "Birthday: ") +
            p.name +
            (age(p, jour) ? frEn(`, ${age(p, jour)} ans`, `, ${age(p, jour)}`) : "")}
        </p>
      ))}
      {evenements.map((e, i) => (
        <p key={i} className="avec-icone">
          <Icone nom="Calendrier" />
          {(e.jour ? "" : heureDite(e.debut) + " · ") + (e.titre || frEn("(sans titre)", "(untitled)"))}
        </p>
      ))}
      {rencontres.length > 0 && (
        <p className="avec-icone">
          <Icone nom="Cercle" />
          {[...new Set(rencontres.map(r => r.name))].join(", ")}
        </p>
      )}
      {recits.map((r, i) => (
        <p key={i} className="recit">
          « {r.x} »
        </p>
      ))}
      {themes.map(({ id, nom, lignes }) => (
        <details key={id} style={teinte(couleurDeTheme(j, id))}>
          <summary>
            <span>{tr(nom)}</span>
            <small>{lignes[0].filter(Boolean).join(" : ")}</small>
          </summary>
          <dl>
            {lignes.map(([question, reponse], i) => (
              <div key={i}>
                <dt>{question}</dt>
                <dd>{reponse || "✓"}</dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
      {appris.length > 0 && (
        <details style={teinte("#2a9d8f")}>
          <summary>
            <span>{tr("Appris ce jour-là")}</span>
            <small>{direLeScore(appris)}</small>
          </summary>
          <Reponses liste={appris} />
        </details>
      )}
      {!themes.length && !habitudes.length && !recits.length && !voix && !appris.length && (
        <p>{tr(jour > aujourdhui() ? "Pas encore vécu." : "Rien de noté ce jour-là.")}</p>
      )}
      {saitParler() && seDit(j, "lireSoir") && aRaconter(j, jour) && (
        <Bouton classe="btn wide" style={{ marginTop: 12 }} onClick={() => allerVoir(MA_JOURNEE)}>
          {tr("Écouter cette journée")}
        </Bouton>
      )}
      <Bouton classe="btn wide" style={{ marginTop: 12 }} onClick={() => allerVoir(null)}>
        {tr("Remplir ou corriger cette journée")}
      </Bouton>
    </div>
  );
}
