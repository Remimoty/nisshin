import { useState, type ReactNode } from "react";
import { SORTES } from "../donnees/fois";
import { MIEUX_SI_CA_BAISSE, RETOURS_A_LA_LIGNE, SEULEMENT_SI, type Champ } from "../donnees/themes";
import { moisDe } from "../outils/dates";
import { noterLArgent, SUIVI } from "../outils/budget";
import { EN_DEUX, MOITIES, moities, repondreUneMoitie, reunirLaJournee, separer } from "../outils/demi";
import { journal, modifier, repondre, reponses, useJournal, type Reponse } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Bouton, Icone, teinte } from "./Base";
import { NombreDeReveils, Pourquoi, Temperature } from "./Complements";
import { Curseur } from "./Curseur";
import { EvolutionDuChamp } from "./Evolution";
import { Heure } from "./Heure";
import { ObjectifsDuJour } from "./ObjectifsDuJour";
import { OeuvresDuJour, RAYONS_DU_JOUR } from "./OeuvresDuJour";
import { montre } from "../outils/panneaux";
import { Piece } from "../univers";
import { PlusieursFois } from "./PlusieursFois";
import { finirAvecEntree, Saisie } from "./Saisie";

interface Contexte {
  theme: string;
  jour: string;
}

/** Une liste de champs ; chacun montre ses sous-champs quand il est rempli. */
export function ListeDeChamps({
  champs,
  theme,
  jour,
  replies,
  nuance,
}: Contexte & {
  champs: Champ[];
  /** Champs principaux à ne pas montrer, « thème|champ ». Absent pour des sous-champs. */
  replies?: string[];
  /** La couleur de chaque question, d'après son rang : elle glisse doucement de l'une à l'autre. */
  nuance?: (rang: number) => string | undefined;
}) {
  const r = reponses(useJournal(), jour, theme);
  // Les sports partagent une rangée : une bulle chacun, et une fiche par séance.
  if (theme == "spo" && replies && champs.length > 1)
    return (
      <div className="row" style={{ ...(nuance?.(0) && teinte(nuance(0)!)) }}>
        <span className="lab" {...EN_TITRE}>
          {tr("Activités du jour")}
        </span>
        <PlusieursFois champs={champs} theme={theme} jour={jour} />
      </div>
    );
  return champs.map((champ, i) => {
    const si = SEULEMENT_SI[theme + "|" + champ.nom];
    if (replies?.includes(theme + "|" + champ.nom) || (si && r[si.champ] != si.reponse)) return null;
    const un = <UnChamp key={jour + champ.nom} champ={champ} theme={theme} jour={jour} principal={!!replies} />;
    const couleur = nuance?.(i);
    return couleur ? (
      <div key={jour + champ.nom} style={teinte(couleur, { display: "contents" })}>
        {un}
      </div>
    ) : (
      un
    );
  });
}

/** Pour un lecteur d'écran, une question à choix est un titre : on saute de l'une à l'autre sans entendre toutes les réponses. Un champ
 *  seul, lui, dit déjà son nom : le répéter ferait du bruit. */
const EN_TITRE = { role: "heading", "aria-level": 3 } as const;

function UnChamp({ champ, theme, jour, principal }: Contexte & { champ: Champ; principal: boolean }) {
  const j = useJournal(),
    { nom, type } = champ,
    valeur = reponses(j, jour, theme)[nom],
    // L'argent noté ici se retrouve dans le budget du Planner, et l'inverse.
    changer = (x: Reponse | null) =>
      theme == "fin" && nom in SUIVI
        ? noterLArgent(jour, nom, x as number | null, principal)
        : (repondre(jour, theme, nom, x, principal), oublierLaSuite(theme, jour, nom, x)),
    commun = { champ, theme, jour, valeur, changer },
    // Le Planner a déjà mes objectifs : on avance sur ceux-là, au lieu d'en écrire d'autres.
    avecObjectifs = nom == "Avancée sur un objectif" && montre(j, "planner") && montre(j, "plObj"),
    avecOeuvres = nom in RAYONS_DU_JOUR && montre(j, "biblio"),
    enFois = theme + "|" + nom in SORTES,
    // Ce qu'une appli de repas a rempli se voit sans rien cocher.
    pasDeLaMontre = type == "case" && dejaRecus(champ, j.montre?.[jour]);
  return (
    <>
      <div className="row">
        {avecOeuvres ? (
          <>
            <label className="lab" {...EN_TITRE}>
              {tr(nom)}
            </label>
            <OeuvresDuJour champ={champ} valeur={valeur} theme={theme} jour={jour} cocher={changer} />
          </>
        ) : enFois ? (
          <>
            {type != "case" && (
              <label className="lab" {...EN_TITRE}>
                {tr(nom)}
              </label>
            )}
            {EN_DEUX.includes(theme + "|" + nom) ? (
              <EnDeux {...commun} />
            ) : (
              <PlusieursFois champs={[champ]} theme={theme} jour={jour} />
            )}
          </>
        ) : type == "case" ? (
          <CaseACocher nom={nom} cochee={!!valeur} changer={changer} />
        ) : (
          <>
            <label className="lab" {...(/^(choix|ouiNon)/.test(type) && EN_TITRE)}>
              {/^(choix|ouiNon)/.test(type) ? tr(nom) : <span aria-hidden="true">{tr(nom)}</span>}
              <EvolutionDuChamp champ={champ} theme={theme} jour={jour} />
            </label>
            {EN_DEUX.includes(theme + "|" + nom) ? <EnDeux {...commun} /> : <ReponseDuChamp {...commun} />}
          </>
        )}
        {nom == "Émotions" && valeur && <Pourquoi emotions={valeur as string[]} theme={theme} jour={jour} />}
      </div>
      {avecObjectifs && valeur == "Oui" && <ObjectifsDuJour jour={jour} />}
      {!avecObjectifs &&
        !avecOeuvres &&
        !enFois &&
        champ.sousChamps.length > 0 &&
        nom != "Réveils nocturnes" &&
        (estOuvert(champ, valeur) || pasDeLaMontre) && (
          <div className="kids">
            <ListeDeChamps champs={champ.sousChamps} theme={theme} jour={jour} />
          </div>
        )}
    </>
  );
}

/** Une réponse pour la journée ; ou, d'un toucher, une pour le matin et une pour l'après-midi. */
function EnDeux(p: ProprietesDeReponse) {
  const j = useJournal(),
    cle = p.theme + "|" + p.champ.nom,
    deux = moities(j, p.jour, cle);
  return (
    <>
      {deux ? (
        MOITIES.map((nom, i) => (
          <div key={nom} className="moitie">
            <small>{tr(nom)}</small>
            <Options
              champ={p.champ}
              valeur={deux[i]}
              changer={x => repondreUneMoitie(j, p.jour, cle, i, (x as string[] | null) ?? [])}
            />
          </div>
        ))
      ) : cle in SORTES ? (
        <PlusieursFois champs={[p.champ]} theme={p.theme} jour={p.jour} />
      ) : (
        <ReponseDuChamp {...p} />
      )}
      {deux && cle in SORTES && <PlusieursFois sansBulles champs={[p.champ]} theme={p.theme} jour={p.jour} />}
      <Bouton classe="lien-discret" onClick={() => (deux ? reunirLaJournee : separer)(p.jour, cle)}>
        {tr(deux ? "Une seule réponse pour la journée" : "Séparer matin et après-midi")}
      </Bouton>
    </>
  );
}

/** « Fatigué » devient « Normal » : la note qui le précisait n'a plus de sens. */
function oublierLaSuite(theme: string, jour: string, nom: string, x: Reponse | null) {
  for (const [cle, si] of Object.entries(SEULEMENT_SI)) {
    const [sien, champ] = cle.split("|");
    if (sien == theme && si.champ == nom && si.reponse != x && reponses(journal(), jour, theme)[champ] != null)
      repondre(jour, theme, champ, null, true);
  }
}

/** Vrai si la montre ou une appli a rempli un des détails de cette case. */
const dejaRecus = (champ: Champ, recus: Record<string, unknown> = {}): boolean =>
  champ.sousChamps.some(c => recus[c.nom] != null || dejaRecus(c, recus));

function estOuvert({ type }: Champ, valeur: Reponse | undefined) {
  if (type == "case") return !!valeur;
  if (type == "ouiNon") return valeur == "Oui";
  if (type == "choix") return !!valeur;
  if (type == "choixMultiple") return Array.isArray(valeur) && valeur.length > 0;
  return type == "nombre" && valeur != null;
}

interface ProprietesDeReponse {
  champ: Champ;
  theme: string;
  jour: string;
  valeur: Reponse | undefined;
  changer: (x: Reponse | null) => void;
}

/** La façon de répondre dépend du type du champ. */
export function ReponseDuChamp({ champ, theme, jour, valeur, changer }: ProprietesDeReponse) {
  const { nom, type } = champ;
  if (nom == "Température (°C)") return <Temperature valeur={valeur as number | undefined} valider={changer} />;
  switch (type) {
    case "note":
      return <Note nom={nom} theme={theme} valeur={valeur as number | undefined} changer={changer} />;
    case "ouiNon":
    case "choix":
    case "choixMultiple":
      return (
        <Options champ={champ} valeur={valeur} changer={changer}>
          {nom == "Réveils nocturnes" && valeur == "Oui" && <NombreDeReveils theme={theme} jour={jour} />}
        </Options>
      );
    case "duree":
      return <Duree nom={nom} minutes={valeur as number | undefined} changer={changer} />;
    case "poids":
      return <Poids nom={nom} mois={moisDe(jour)} />;
    case "nombre":
      return (
        <Saisie
          type="number"
          aria-label={tr(nom)}
          valeur={valeur as number}
          saisir={t => changer(t === "" ? null : +t)}
        />
      );
    case "heure":
      return <Heure nom={tr(nom)} valeur={valeur as string} saisir={changer} />;
    default:
      return <Saisie type="zone" aria-label={tr(nom)} valeur={valeur as string} saisir={changer} />;
  }
}

const CaseACocher = ({ nom, cochee, changer }: { nom: string; cochee: boolean; changer: (x: boolean) => void }) => (
  <Bouton classe="chk" actif={cochee} onClick={() => changer(!cochee)}>
    <span className="box">
      <Icone nom="Terminer" />
    </span>
    <span>{tr(nom)}</span>
  </Bouton>
);

function Options({
  champ,
  valeur,
  changer,
  children,
}: Pick<ProprietesDeReponse, "champ" | "valeur" | "changer"> & { children?: ReactNode }) {
  const plusieurs = champ.type == "choixMultiple",
    choisies = plusieurs ? ((valeur as string[]) ?? []) : [valeur],
    proposees = champ.type == "ouiNon" ? ["Oui", "Non"] : champ.options,
    // Une réponse qu'on ne propose plus, mais déjà donnée ce jour-là, reste visible et s'enlève.
    options = [...proposees, ...(choisies as string[]).filter(x => x && !proposees.includes(x))];
  const toucher = (option: string) => {
    const deja = choisies.includes(option);
    if (!plusieurs) return changer(deja ? null : option);
    const autres = (choisies as string[]).filter(x => x != option);
    changer(deja ? autres : [...autres, option]);
  };
  const bulles = (
    <div className="chips">
      {options.flatMap(option => [
        RETOURS_A_LA_LIGNE[champ.nom]?.includes(option) && <span key={"ligne " + option} className="br" />,
        <Bouton key={option} classe="chip" actif={choisies.includes(option)} onClick={() => toucher(option)}>
          {tr(option)}
        </Bouton>,
      ])}
      {children}
    </div>
  );
  return champ.nom == "Émotions" ? (
    <Piece nom="Emotions" options={options} choisies={choisies as string[]} basculer={toucher} sinon={bulles} />
  ) : (
    bulles
  );
}

/** Note de 0 à 10. Sa couleur va du rouge au vert, ou l'inverse quand une note basse est une bonne nouvelle. */
function Note({
  nom,
  theme,
  valeur,
  changer,
}: {
  nom: string;
  theme: string;
  valeur: number | undefined;
  changer: (x: number | null) => void;
}) {
  const intensiteDeSante = nom == "Intensité" && theme == "san",
    basseEstBonne = MIEUX_SI_CA_BAISSE.includes(nom) || intensiteDeSante,
    neutre = nom == "Difficulté" || (nom == "Intensité" && !intensiteDeSante);
  const couleur = (v: number) =>
    neutre
      ? `color-mix(in srgb,var(--c) ${25 + v * 7.5}%,#7d8794)`
      : `hsl(${(basseEstBonne ? 10 - v : v) * 12},${55 + Math.abs(v - 5) * 7}%,55%)`;
  return (
    <Curseur
      min={0}
      max={10}
      valeur={valeur}
      depart={5}
      nom={tr(nom) + frEn(", note de 0 à 10", ", rating from 0 to 10")}
      couleur={couleur}
      valider={changer}
    >
      {valeur != null && (
        <Bouton classe="chip" aria-label={tr("Effacer la note")} onClick={() => changer(null)}>
          ×
        </Bouton>
      )}
    </Curseur>
  );
}

/** Durée en heures et minutes. Ce qui est tapé reste tel quel tant qu'on n'a pas quitté les deux cases. */
function Duree({
  nom,
  minutes,
  changer,
}: {
  nom: string;
  minutes: number | undefined;
  changer: (x: number | null) => void;
}) {
  const [frappe, setFrappe] = useState<{ h: string; min: string } | null>(null),
    gardee = minutes == null ? { h: "", min: "" } : { h: String(Math.floor(minutes / 60)), min: String(minutes % 60) },
    montree = frappe ?? gardee;
  const taper = (partie: Partial<typeof gardee>) => {
    const { h, min } = { ...montree, ...partie };
    setFrappe({ h, min });
    changer(h === "" && min === "" ? null : +h * 60 + +min);
  };
  return (
    <div className="dur" onBlur={e => e.currentTarget.contains(e.relatedTarget) || setFrappe(null)}>
      <input
        type="number"
        aria-label={tr(nom) + ", " + tr("heures")}
        value={montree.h}
        onChange={e => taper({ h: e.target.value })}
      />
      <span>h</span>
      <input
        type="number"
        aria-label={tr(nom) + ", " + tr("minutes")}
        value={montree.min}
        onChange={e => taper({ min: e.target.value })}
        {...finirAvecEntree}
      />
      <span>min</span>
    </div>
  );
}

/** Le poids est gardé une fois par mois, à part des réponses du jour. */
function Poids({ nom, mois }: { nom: string; mois: string }) {
  const j = useJournal();
  return (
    <Saisie
      type="number"
      aria-label={tr(nom)}
      valeur={j.w[mois]}
      saisir={texte =>
        modifier(j => {
          if (texte === "") delete j.w[mois];
          else j.w[mois] = +texte;
        })
      }
    />
  );
}
