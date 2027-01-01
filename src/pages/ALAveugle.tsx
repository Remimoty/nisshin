import { useState } from "react";
import { Bouton } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { afficheDe, detailsDe, useAffiches } from "../outils/affiches";
import { indices, REFUS, refuser, refusesDuJour, tirer } from "../outils/aveugle";
import { modifier, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";

/** Ce qu'on répond au tirage, dans chaque rayon. */
const OUI: Record<string, string> = {
  ...{ Film: "Je le regarde", Série: "Je la commence", Animé: "Je le commence" },
  ...{ Livre: "Je le lis", Jeu: "J'y joue", Album: "Je l'écoute" },
};
/** Ce qui ne se finit pas d'une traite passe « En cours ». */
const LONGS = ["Série", "Animé", "Livre", "Jeu"];

/** Un titre tiré dans ce qui attend : trois indices, et l'on accepte avant de savoir. */
export function ALAveugle({ type, fermer }: { type: string; fermer: () => void }) {
  const j = useJournal(),
    { trouvees, details } = useAffiches(),
    [tire, setTire] = useState(() => tirer(j.lib ?? [], type)),
    [ouvert, setOuvert] = useState(false),
    refus = refusesDuJour(type).length,
    fin = (
      <Bouton id="back" onClick={fermer}>
        {tr("Fermer")}
      </Bouton>
    );
  if (!tire) return <div className="chips fin">{fin}</div>;
  const { oeuvre, place } = tire,
    affiche = oeuvre.img ?? afficheDe(trouvees, oeuvre),
    d = detailsDe(details, oeuvre);
  if (ouvert)
    return (
      <div className="aveugle">
        <small>{tr("C'était")}</small>
        <h3>{oeuvre.title}</h3>
        {affiche && <img src={affiche} alt="" />}
        <p>{[oeuvre.an ?? d?.an, d?.par[0]].filter(Boolean).join(" · ")}</p>
        <div className="chips fin">{fin}</div>
      </div>
    );
  return (
    <div className="aveugle">
      <Picto nom="des" />
      <h3>{tr("À l'aveugle")}</h3>
      <ul key={oeuvre.title}>
        {indices(j, details, oeuvre).map(i => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <Bouton
        classe="btn start"
        onClick={() => {
          if (LONGS.includes(type)) modifier(j => void (j.lib![place].status = "En cours"));
          setOuvert(true);
        }}
      >
        {tr(OUI[type] ?? OUI.Film)}
      </Bouton>
      <p>
        <small>
          {refus >= REFUS
            ? tr("C'est le dernier pour aujourd'hui.")
            : frEn(
                `Le titre se montre quand tu dis oui. Encore ${REFUS - refus} refus possible${REFUS - refus > 1 ? "s" : ""}.`,
                `The title shows once you say yes. ${REFUS - refus} more refusal${REFUS - refus > 1 ? "s" : ""} allowed.`,
              )}
        </small>
      </p>
      <div className="chips fin">
        {refus < REFUS && (
          <Bouton
            onClick={() => {
              refuser(type, oeuvre.title);
              setTire(tirer(j.lib ?? [], type));
            }}
          >
            {tr("Un autre")}
          </Bouton>
        )}
        {fin}
      </div>
    </div>
  );
}
