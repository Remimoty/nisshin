import { useState } from "react";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { MotCle } from "../../composants/MotCle";
import { Volet } from "../../composants/Volet";
import { supprimerLaCapsule } from "../../outils/capsule";
import { lieuDeCopie } from "../../outils/copie";
import { aujourdhui, dateEntiere } from "../../outils/dates";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { usePhotos } from "../../outils/photos";
import { repartirDeZero } from "../../outils/remise";
import { Famille } from "./Menu";

const ROUGE = "#d8432b";

/** La capsule scellée : on peut l'effacer, jamais la lire. */
export function CapsuleScellee() {
  const { capsule } = useJournal(),
    [ouvert, setOuvert] = useState(false),
    fermer = () => setOuvert(false);
  if (!capsule || capsule.ouvre <= aujourdhui()) return null;
  return (
    <Famille nom="Capsule temporelle">
      <p>{frEn("Scellée jusqu'au ", "Sealed until ") + dateEntiere(capsule.ouvre) + "."}</p>
      <Bouton onClick={() => setOuvert(true)}>{tr("Effacer la capsule")}</Bouton>
      {ouvert && (
        <Volet fermer={fermer} style={teinte(ROUGE)}>
          <h3>{tr("Effacer la capsule")}</h3>
          <p>{tr("Elle disparaîtra sans que tu puisses la lire. Tu pourras ensuite en écrire une autre.")}</p>
          <MotCle
            nom="Effacer la capsule"
            annuler={fermer}
            faire={() => {
              fermer();
              supprimerLaCapsule();
            }}
          />
        </Volet>
      )}
    </Famille>
  );
}

export function RepartirDeZero() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <Famille nom="Repartir de zéro">
      <p>{tr("Efface ton journal de ce téléphone, comme au premier jour.")}</p>
      <Bouton onClick={() => setOuvert(true)}>{tr("Tout effacer…")}</Bouton>
      {ouvert && <Confirmer fermer={() => setOuvert(false)} />}
    </Famille>
  );
}

function Confirmer({ fermer }: { fermer: () => void }) {
  const [tout, setTout] = useState(false),
    { d, lib = [] } = useJournal(),
    [jours, photos, titres] = [Object.keys(d).length, Object.keys(usePhotos()).length, lib.length],
    s = (n: number) => (n > 1 ? "s" : "");
  return (
    <Volet fermer={fermer} style={teinte(ROUGE)}>
      <h3>{tr("Repartir de zéro")}</h3>
      <span className="lab">{tr("J'efface")}</span>
      <Choix
        options={[
          [false, tr("Mes données, pas mes réglages")],
          [true, tr("Tout, réglages compris")],
        ]}
        valeur={tout}
        choisir={setTout}
      />
      <p>
        {frEn(
          `${jours} jour${s(jours)}, ${photos} photo${s(photos)} et ${titres} titre${s(titres)} vont disparaître de ce téléphone, avec tes proches, tes habitudes et les archives de « Revenir en arrière ».`,
          `${jours} day${s(jours)}, ${photos} photo${s(photos)} and ${titres} title${s(titres)} will disappear from this phone, along with your people, your habits and the “Go back” archives.`,
        )}
      </p>
      <p>
        <small>
          {tr(
            lieuDeCopie()
              ? "Ta copie automatique reste intacte : l'app s'en déconnecte, pour ne pas l'écraser avec un journal vide."
              : "Tu n'as pas de copie automatique : ce sera définitif, sauf si tu en as une par mail ou dans un fichier.",
          )}
        </small>
      </p>
      <MotCle nom="Effacer pour de bon" annuler={fermer} faire={() => void repartirDeZero(tout)} />
    </Volet>
  );
}
