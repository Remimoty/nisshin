import { useState, type ReactNode } from "react";
import { MIEUX_SI_CA_BAISSE, RETOURS_A_LA_LIGNE, type Champ } from "../donnees/themes";
import { moisDe } from "../outils/dates";
import { modifier, repondre, reponses, useJournal, type Reponse } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Bouton, Icone } from "./Base";
import { ActivitesConnues, retenirActivite, NombreDeReveils, Pourquoi, Temperature } from "./Complements";
import { Curseur } from "./Curseur";
import { EvolutionDuChamp } from "./Evolution";
import { AvecQui } from "./Rencontres";
import { Heure } from "./Heure";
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
}: Contexte & {
  champs: Champ[];
  /** Champs principaux à ne pas montrer, « thème|champ ». Absent pour des sous-champs. */
  replies?: string[];
}) {
  return champs
    .filter(champ => !replies?.includes(theme + "|" + champ.nom))
    .map(champ => <UnChamp key={jour + champ.nom} champ={champ} theme={theme} jour={jour} principal={!!replies} />);
}

function UnChamp({ champ, theme, jour, principal }: Contexte & { champ: Champ; principal: boolean }) {
  const j = useJournal(),
    { nom, type } = champ,
    valeur = reponses(j, jour, theme)[nom],
    changer = (x: Reponse | null) => repondre(jour, theme, nom, x, principal),
    commun = { champ, theme, jour, valeur, changer },
    // La montre compte les pas sans dire qu'il y a eu une vraie marche : on les montre sans cocher la case.
    pasDeLaMontre = nom == "Marche" && j.montre?.[jour]?.Pas != null;
  return (
    <>
      <div className="row">
        {type == "case" ? (
          <CaseACocher nom={nom} cochee={!!valeur} changer={changer} />
        ) : (
          <>
            <label className="lab">
              {tr(nom)}
              <EvolutionDuChamp champ={champ} theme={theme} jour={jour} />
            </label>
            <ReponseDuChamp {...commun} />
          </>
        )}
        {nom == "Émotions" && valeur && <Pourquoi emotions={valeur as string[]} theme={theme} jour={jour} />}
        {nom == "Quelle activité" && <ActivitesConnues valeur={valeur} choisir={changer} />}
        {nom == "Interactions" && <AvecQui jour={jour} />}
      </div>
      {champ.sousChamps.length > 0 && nom != "Réveils nocturnes" && (estOuvert(champ, valeur) || pasDeLaMontre) && (
        <div className="kids">
          <ListeDeChamps champs={champ.sousChamps} theme={theme} jour={jour} />
        </div>
      )}
    </>
  );
}

/** États physiques trop ordinaires pour demander où, combien et depuis quand. */
const SANS_DETAIL = ["En forme", "Fatigué", "Normal", "Léger", "Lourd", "Mou"];

function estOuvert({ type }: Champ, valeur: Reponse | undefined) {
  if (type == "case") return !!valeur;
  if (type == "ouiNon") return valeur == "Oui";
  if (type == "choixMultiple") return Array.isArray(valeur) && valeur.some(x => !SANS_DETAIL.includes(x));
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
function ReponseDuChamp({ champ, theme, jour, valeur, changer }: ProprietesDeReponse) {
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
      return (
        <Saisie
          type="zone"
          aria-label={tr(nom)}
          valeur={valeur as string}
          saisir={changer}
          finir={nom == "Quelle activité" ? retenirActivite : undefined}
        />
      );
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
    options = champ.type == "ouiNon" ? ["Oui", "Non"] : champ.options;
  const toucher = (option: string) => {
    const deja = choisies.includes(option);
    if (!plusieurs) return changer(deja ? null : option);
    const autres = (choisies as string[]).filter(x => x != option);
    changer(deja ? autres : [...autres, option]);
  };
  return (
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
