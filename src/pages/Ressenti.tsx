import { useState } from "react";
import { Bouton } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { modifier, type Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";

/** Ce qu'une œuvre peut laisser : le nom gardé dans le journal, son dessin, et le mot montré. */
export const RESSENTIS = [
  ["emotion", "coeur", "Émotion"],
  ["rire", "rire", "Rire"],
  ["frissons", "frissons", "Frissons"],
  ["reflexion", "cerveau", "Réflexion"],
  ["magie", "magie", "Émerveillement"],
  ["inspiration", "idee", "Inspiration"],
  ["claque", "claque", "Claque"],
  ["calme", "lune", "Apaisement"],
  ["decu", "decu", "Déception"],
  ["refaire", "boucle", "À refaire"],
] as const;

/** Ce qui m'a marqué : visible seulement dans la fiche de l'œuvre. Replié tant qu'il n'y a rien. */
export function Ressenti({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) {
  const [ouvert, setOuvert] = useState(!!(oeuvre.emo || oeuvre.avis)),
    choisis = (oeuvre.emo ?? "").split(",").filter(Boolean);
  const basculer = (cle: string) =>
    modifier(j => {
      const suivants = choisis.includes(cle) ? choisis.filter(c => c != cle) : [...choisis, cle];
      if (suivants.length) j.lib![place].emo = suivants.join();
      else delete j.lib![place].emo;
    });
  if (!ouvert)
    return (
      <Bouton classe="btn wide avec-dessin" onClick={() => setOuvert(true)}>
        <Picto nom="magie" /> {tr("Ce qui m'a marqué")}
      </Bouton>
    );
  return (
    <div className="ressenti">
      <span className="lab">{tr("Ce qui m'a marqué")}</span>
      <div className="chips">
        {RESSENTIS.map(([cle, picto, nom]) => (
          <Bouton key={cle} classe="chip avec-dessin" actif={choisis.includes(cle)} onClick={() => basculer(cle)}>
            <Picto nom={picto} /> {tr(nom)}
          </Bouton>
        ))}
      </div>
      <Saisie
        type="zone"
        lignes={3}
        valeur={oeuvre.avis}
        saisir={texte =>
          modifier(j => {
            if (texte) j.lib![place].avis = texte;
            else delete j.lib![place].avis;
          })
        }
        placeholder={tr("Une scène, une phrase, ton avis…")}
        aria-label={tr("Mon avis")}
      />
    </div>
  );
}
