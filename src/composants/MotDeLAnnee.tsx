import { useState } from "react";
import {
  adageDuMot,
  anneeAChoisir,
  bilanDuMot,
  choisirLeMot,
  motRendu,
  MOTS,
  rangerLeMot,
  refuserLeMot,
} from "../outils/annee";
import { jourEcrit } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { montre } from "../outils/panneaux";
import { japonais } from "../outils/phrases";
import { Bouton, teinte } from "./Base";
import { Picto } from "./Picto";
import { Calligraphie } from "./Pinceau";
import { Saisie } from "./Saisie";
import { Volet } from "./Volet";

const COULEUR = "#c9973f";

/** À l'accueil : choisir son mot autour du Nouvel An, et le retrouver un an plus tard. Rien entre les deux. */
export function MotDeLAnnee() {
  const j = useJournal(),
    [ouvert, setOuvert] = useState<"" | "choisir" | "rendu">(""),
    [parti, setParti] = useState(false),
    rendu = motRendu(j),
    // L'ancien d'abord : on ne choisit pas le suivant avant d'avoir relu celui-là.
    an = rendu || parti ? undefined : anneeAChoisir(j),
    fermer = () => setOuvert("");
  if (!montre(j, "annee") || (!rendu && !an)) return null;
  return (
    <>
      <Bouton
        classe="g panel fete avec-icone"
        style={teinte(COULEUR)}
        onClick={() => setOuvert(rendu ? "rendu" : "choisir")}
      >
        <Picto nom="graine" />
        <span>
          {rendu
            ? frEn("Ton mot de ", "Your word for ") + rendu.an + frEn(" revient", " is back")
            : frEn("Un mot pour ", "A word for ") + an}
        </span>
      </Bouton>
      {ouvert == "choisir" && an && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <ChoisirLeMot
            an={an}
            fermer={fermer}
            refuser={() => {
              refuserLeMot(an);
              setParti(true);
              fermer();
            }}
          />
        </Volet>
      )}
      {ouvert == "rendu" && rendu && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <Rendu {...rendu} fermer={fermer} />
        </Volet>
      )}
    </>
  );
}

function ChoisirLeMot({ an, fermer, refuser }: { an: string; fermer: () => void; refuser: () => void }) {
  const [mot, setMot] = useState(""),
    ja = japonais(adageDuMot(mot));
  return (
    <>
      <h3>{frEn("Un mot pour ", "A word for ") + an}</h3>
      <p>
        {tr(
          "Pas une résolution : une direction. Tu le choisis une fois, il se cache, et il revient fin décembre avec ce que l'année en a gardé.",
        )}
      </p>
      <div className="chips">
        {MOTS.map(([x]) => (
          <Bouton key={x} classe="chip" actif={mot == x} onClick={() => setMot(mot == x ? "" : x)}>
            {tr(x)}
          </Bouton>
        ))}
      </div>
      <Saisie
        valeur={MOTS.some(([x]) => x == mot) ? "" : mot}
        saisir={x => setMot(x.slice(0, 40))}
        placeholder={tr("Ou le tien")}
        aria-label={tr("Mon mot de l'année")}
      />
      {ja && (
        <div className="adage-du-mot">
          <Calligraphie {...ja} />
          <small>{ja.lu}</small>
        </div>
      )}
      <div className="chips fin">
        <Bouton
          disabled={!mot.trim()}
          onClick={() => {
            choisirLeMot(an, mot);
            fermer();
          }}
        >
          {tr("Le cacher jusqu'en décembre")}
        </Bouton>
        <Bouton onClick={refuser}>{tr("Pas cette année")}</Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}

function Rendu({ an, x, fermer }: { an: string; x: string; fermer: () => void }) {
  const j = useJournal(),
    [bilan] = useState(() => bilanDuMot(j, an, x)),
    ja = japonais(adageDuMot(x)),
    chiffres: [number, string][] = [
      [bilan.jours, "jours écrits"],
      [bilan.objectifs, "objectifs finis"],
      [bilan.oeuvres, "œuvres finies"],
    ];
  return (
    <>
      <h3>{frEn("Ton mot de ", "Your word for ") + an}</h3>
      <div className="adage-du-mot">
        {ja && <Calligraphie {...ja} />}
        <b>{adageDuMot(x) ? tr(x) : x}</b>
      </div>
      <div className="chiffres-du-mot">
        {chiffres
          .filter(([n]) => n)
          .map(([n, nom]) => (
            <div key={nom}>
              <b>{n}</b>
              <small>{tr(nom)}</small>
            </div>
          ))}
      </div>
      {bilan.phrases.length ? (
        <>
          <span className="lab">{tr("Il est passé par là")}</span>
          {bilan.phrases.map((p, i) => (
            <p key={i}>
              {p.texte}
              <br />
              <small>{jourEcrit(p.jour)}</small>
            </p>
          ))}
        </>
      ) : (
        <p>{tr("Tu ne l'as jamais écrit. L'as-tu quand même suivi ?")}</p>
      )}
      <div className="chips fin">
        <Bouton
          onClick={() => {
            fermer();
            rangerLeMot(an);
          }}
        >
          {tr("Le ranger")}
        </Bouton>
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}
