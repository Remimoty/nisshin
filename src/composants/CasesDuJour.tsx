import { useState } from "react";
import { repondreALAllegement, type Question } from "../outils/alleger";
import { frEn, tr } from "../outils/langue";
import { useNavigation } from "../outils/navigation";
import { Bouton, teinte } from "./Base";
import { PastilleDeDecouverte } from "./PastilleDeDecouverte";
import { PhotoDuJour } from "./PhotoDuJour";
import { usePlaces } from "./places";
import { QueteDuJour } from "./QueteDuJour";

/** Ce qu'il reste à faire aujourd'hui : une, deux ou trois cases. Parfois, à leur place, une question sur ce qui ne sert plus. */
export function CasesDuJour({ question, repondue }: { question?: Question; repondue: () => void }) {
  const { jour } = useNavigation(),
    { photo, quete, idee } = usePlaces(),
    combien = [photo, quete, idee].filter(p => p == "case").length;
  if (question) return <OnGarde question={question} finir={repondue} />;
  if (!combien) return null;
  return (
    <div className={"cases-du-jour n" + combien}>
      {photo == "case" && <PhotoDuJour jour={jour} grande />}
      {quete == "case" && <QueteDuJour grande />}
      {idee == "case" && <PastilleDeDecouverte grande />}
    </div>
  );
}

/** « On garde les quêtes ? » Une seule à la fois ; « Garder » la fait taire trois mois. */
function OnGarde({ question: q, finir }: { question: Question; finir: () => void }) {
  const [touchee, setTouchee] = useState(false),
    repondre = (n: number) => {
      if (touchee) return;
      setTouchee(true);
      repondreALAllegement(q, n);
      finir();
    };
  return (
    <section className="g panel on-garde" style={teinte(q.couleur)}>
      <h3>{q.titre}</h3>
      <p>{q.texte}</p>
      <div>
        <Bouton onClick={() => repondre(-1)}>{frEn("Garder", "Keep")}</Bouton>
        {q.choix.map(([nom], n) => (
          <Bouton key={nom} onClick={() => repondre(n)}>
            {tr(nom)}
          </Bouton>
        ))}
      </div>
    </section>
  );
}
