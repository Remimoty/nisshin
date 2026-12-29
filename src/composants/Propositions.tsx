import { useState } from "react";
import { tr } from "../outils/langue";
import { Bouton } from "./Base";
import { Saisie } from "./Saisie";

/** Une réponse est gardée en un seul texte : les propositions choisies sur la première ligne, puis les mots à soi. */
function lire(valeur: string, options: string[]) {
  const [premiere, ...suite] = valeur.split("\n"),
    choisies = premiere.split(", ");
  return choisies.every(c => options.includes(c))
    ? { choisies, libre: suite.join("\n") }
    : { choisies: [], libre: valeur };
}

/** Quelques réponses toutes prêtes, et un « + » pour écrire la sienne. */
export function Propositions({
  nom,
  options,
  plusieurs,
  valeur = "",
  ecrire,
}: {
  nom: string;
  options: string[];
  plusieurs?: boolean;
  valeur: string | undefined;
  ecrire: (texte: string) => void;
}) {
  const { choisies, libre } = lire(valeur, options),
    [ouvert, setOuvert] = useState(false),
    garder = (c: string[], l: string) => ecrire([c.join(", "), l].filter(Boolean).join("\n"));
  const toucher = (option: string) =>
    garder(
      choisies.includes(option)
        ? choisies.filter(c => c != option)
        : plusieurs
          ? options.filter(o => o == option || choisies.includes(o))
          : [option],
      libre,
    );
  return (
    <>
      <label className="lab">{tr(nom)}</label>
      <div className="chips">
        {options.map(option => (
          <Bouton key={option} classe="chip" actif={choisies.includes(option)} onClick={() => toucher(option)}>
            {tr(option)}
          </Bouton>
        ))}
        {!libre && !ouvert && (
          <Bouton classe="chip" aria-label={tr("Écrire autre chose")} onClick={() => setOuvert(true)}>
            +
          </Bouton>
        )}
      </div>
      {(libre || ouvert) && (
        <Saisie
          type="zone"
          autoFocus={ouvert}
          aria-label={tr(nom)}
          placeholder={tr("Avec tes mots")}
          valeur={libre}
          saisir={texte => garder(choisies, texte)}
        />
      )}
    </>
  );
}
