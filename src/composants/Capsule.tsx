import { useState } from "react";
import { capsuleOuverte, dansNMois, rangerLaCapsule, sceller } from "../outils/capsule";
import { dateEntiere } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Bouton, Choix, teinte } from "./Base";
import { Picto } from "./Picto";
import { Volet } from "./Volet";

const COULEUR = "#3fa9c9";

/** Choisir quand la capsule s'ouvrira. */
export function Sceller({ texte, fermer }: { texte: string; fermer: () => void }) {
  const [mois, setMois] = useState(12),
    ouvre = dansNMois(mois);
  return (
    <Volet fermer={fermer} style={teinte(COULEUR)}>
      <h3>{tr("À ouvrir dans")}</h3>
      <Choix options={[6, 12].map(n => [n, tr(n == 6 ? "6 mois" : "1 an")] as const)} valeur={mois} choisir={setMois} />
      <p>{frEn("Elle s'ouvrira le ", "It will open on ") + dateEntiere(ouvre) + "."}</p>
      <p>
        <small>
          {tr("D'ici là, tu ne pourras pas la relire. Pour l'effacer et en écrire une autre : Réglages, Données.")}
        </small>
      </p>
      <div className="chips fin">
        <Bouton
          onClick={() => {
            sceller(texte, ouvre);
            fermer();
          }}
        >
          {tr("Sceller")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}

/** Le jour venu, une ligne à l'accueil ; elle reste tant que la capsule n'est pas rangée. */
export function CapsuleDuJour() {
  const capsule = capsuleOuverte(useJournal()),
    [ouverte, setOuverte] = useState(false);
  if (!capsule) return null;
  const { x, le } = capsule,
    fermer = () => setOuverte(false);
  return (
    <>
      <Bouton classe="g panel fete avec-icone" style={teinte(COULEUR)} onClick={() => setOuverte(true)}>
        <Picto nom="sablier" />
        <span>{tr("Ta capsule temporelle s'ouvre")}</span>
      </Bouton>
      {ouverte && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <h3>{tr("Ta capsule temporelle")}</h3>
          <small>{frEn("Écrite le ", "Written on ") + dateEntiere(le)}</small>
          <p className="texte-de-capsule">{x}</p>
          <div className="chips fin">
            <Bouton
              onClick={() => {
                fermer();
                rangerLaCapsule(frEn("Ma capsule du ", "My capsule from ") + dateEntiere(le) + " : " + x);
              }}
            >
              {tr("Ranger dans mon journal")}
            </Bouton>
            <Bouton id="back" onClick={fermer}>
              {tr("Fermer")}
            </Bouton>
          </div>
        </Volet>
      )}
    </>
  );
}
