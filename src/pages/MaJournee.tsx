import { useEffect, useState } from "react";
import { Bouton, teinte } from "../composants/Base";
import { CommandesDeLecture, HautParleur, PhraseDite, useEcouter, useSeTaire } from "../composants/Lecture";
import { Picto } from "../composants/Picto";
import { EnTete } from "../composants/EnTete";
import { aujourdhui } from "../outils/dates";
import { oeuvreDuJour } from "../outils/duJour";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { allerA, arreter, raconter, useLecteur } from "../outils/lecture";
import { MA_JOURNEE, useNavigation } from "../outils/navigation";
import { lireLaGrande, usePhotos } from "../outils/photos";
import { coeurDuTableau, leJour, momentsDuJour, raconterLeSoir } from "../outils/raconter";

const suivre = (e: HTMLElement | null) => e?.scrollIntoView({ block: "nearest", behavior: "smooth" });
/** La journée qui finit, racontée en une demi-minute : la photo du jour, et ses moments sur une ligne, qui s'allument quand on en parle. */
export function MaJournee() {
  const j = useJournal(),
    { jour } = useNavigation(),
    lecture = useLecteur(),
    photo = usePhotos()[jour],
    [belle, setBelle] = useState<string>(),
    moments = momentsDuJour(j, jour),
    parle = lecture.id == "soir",
    ici = parle ? moments.findIndex(m => m.cle == lecture.phrases[lecture.rang]?.ou) : -1,
    // La dernière phrase ne parle d'aucun moment : tous sont déjà dits.
    fini = parle && lecture.phrases[lecture.rang]?.ou == "fin",
    tableau = oeuvreDuJour(jour),
    { ecouter, volet } = useEcouter(() => raconter("soir", raconterLeSoir(j, jour)));
  useSeTaire("soir" + jour);
  useEffect(() => {
    setBelle(undefined);
    void lireLaGrande(jour).then(p => p && setBelle(p));
  }, [jour, photo]);
  return (
    <div className={"ma-journee" + (parle ? " parle" : "")}>
      <EnTete page={MA_JOURNEE} />
      <div className="photo-racontee">
        {/* Pas de photo ce jour-là : le tableau du jour la remplace. */}
        <img
          src={belle ?? photo ?? `oeuvres/${tableau.fichier}.webp`}
          alt={photo ? tr("Ma photo du jour") : tableau.titre}
          style={photo ? undefined : { objectPosition: coeurDuTableau(tableau.fichier) }}
        />
        <h2>{leJour(jour)}</h2>
        {moments.length > 0 && (
          <HautParleur rond nom={tr("Écouter ma journée")} actif={parle} onClick={parle ? arreter : ecouter} />
        )}
      </div>
      <div className="dit-maintenant">
        {parle ? (
          <PhraseDite />
        ) : (
          <p className="phrase-dite">
            <span className="dit">
              {tr(
                moments.length
                  ? jour == aujourdhui()
                    ? "Une demi-minute pour la revoir, sans rien lire."
                    : "Une demi-minute pour la réentendre."
                  : "Rien à raconter pour ce jour-là.",
              )}
            </span>
          </p>
        )}
      </div>
      {parle ? (
        <CommandesDeLecture />
      ) : (
        moments.length > 0 && (
          <div className="commandes-de-lecture">
            <Bouton onClick={ecouter}>{tr("Écouter")}</Bouton>
          </div>
        )
      )}
      <ol className="ligne-du-soir">
        {moments.map((m, i) => (
          <li
            key={m.cle}
            // Sur un petit écran, la ligne suit la voix.
            ref={i == ici ? suivre : undefined}
            style={teinte(m.couleur)}
            className={i == ici ? "en-cours" : fini || i < ici ? "raconte" : undefined}
          >
            <button type="button" disabled={!parle} onClick={() => allerA(m.cle)}>
              <i>
                <Picto nom={m.picto} />
              </i>
              <span>
                {m.titre}
                {m.detail && <small>{m.detail}</small>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {volet}
    </div>
  );
}
