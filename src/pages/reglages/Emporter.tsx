import { useState } from "react";
import { Bouton, Choix } from "../../composants/Base";
import { DEPART, emporterLeJournal, type Emport } from "../../outils/emporter";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { Bascule } from "./Menu";

const PARTS: ["reves" | "oeuvres" | "budget" | "cercle", string][] = [
  ["reves", "Mes rêves"],
  ["oeuvres", "Mes œuvres et leurs notes"],
  ["budget", "Mes finances"],
  ["cercle", "Les prénoms du Cercle"],
];

/** Tout mon journal en clair, à lire sans l'app. */
export function Emporter() {
  const j = useJournal(),
    [e, setE] = useState<Emport>(DEPART),
    ans = [...new Set(Object.keys(j.d).map(d => d.slice(0, 4)))].sort().reverse();
  return (
    <>
      <p>{tr("Tes journées dans un fichier que n'importe quel ordinateur sait lire, sans l'app.")}</p>
      {PARTS.map(([cle, nom]) => (
        <Bascule key={cle} nom={nom} actif={e[cle]} basculer={oui => setE({ ...e, [cle]: oui })} />
      ))}
      {ans.length > 1 && (
        <>
          <span className="lab">{tr("Période")}</span>
          <Choix
            options={[["", tr("Tout")], ...ans.map(a => [a, a] as const)] as [string, string][]}
            valeur={e.an}
            choisir={an => setE({ ...e, an })}
          />
        </>
      )}
      <span className="lab">{tr("Format")}</span>
      <Choix
        options={[
          [false, tr("Texte simple")],
          [true, tr("Tableur")],
        ]}
        valeur={e.tableur}
        choisir={tableur => setE({ ...e, tableur })}
      />
      <p>
        <small>
          {tr(
            "Ce fichier n'est pas chiffré : range-le dans un endroit sûr. Il ne remplace pas ta copie, qui seule peut être restaurée.",
          )}
        </small>
      </p>
      <Bouton onClick={() => void emporterLeJournal(j, e)?.catch(() => {})}>{tr("Créer le fichier")}</Bouton>
    </>
  );
}
