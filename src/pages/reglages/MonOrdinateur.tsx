import { lazy, Suspense, useState } from "react";
import { Bouton, Message } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { lieuDeCopie, useCopie } from "../../outils/copie";
import { allumerLEchange, echangeAllume, echanger, useEtatDeLEchange } from "../../outils/echange";
import { frEn, langue, tr } from "../../outils/langue";
import { useEchange } from "../../outils/synchro";
import { telephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

const Relier = lazy(() => import("../../ordinateur/Relier"));

/** Écrire sur les deux : ce que le téléphone en règle, et ce que l'ordinateur en règle. */
export const MonOrdinateur = () =>
  telephone ? (
    <DuTelephone />
  ) : (
    <Suspense>
      <Relier />
    </Suspense>
  );

function DuTelephone() {
  useCopie();
  useEtatDeLEchange();
  const allume = echangeAllume();
  return (
    <>
      <p>
        {tr(
          "Écris sur l'un, retrouve-le sur l'autre. Les deux passent par ta copie Google Drive : aucun autre serveur ne la voit.",
        )}
      </p>
      {lieuDeCopie() ? (
        <Bascule nom="Échanger avec mon ordinateur" actif={allume} basculer={allumerLEchange} />
      ) : (
        <p>{tr("Connecte d'abord Google Drive, juste au-dessus.")}</p>
      )}
      {allume && <EtatDeLEchange />}
      {allume && (
        <ol className="etapes">
          <li>{tr("Sur l'ordinateur, installe « Google Drive pour ordinateur », avec le même compte.")}</li>
          <li>{tr("Ouvre l'adresse web de Nisshin dans Chrome ou Edge.")}</li>
          <li>{tr("Réglages, Données, Mon ordinateur : choisis le fichier nisshin-sauvegarde, dans Mon Drive.")}</li>
        </ol>
      )}
    </>
  );
}

/** Où en est l'échange, et de quoi le débloquer. Commun aux deux appareils. */
export function EtatDeLEchange() {
  const { quoi, enCours } = useEtatDeLEchange(),
    { quand } = useEchange(),
    [code, setCode] = useState("");
  if (quoi == "cle" || quoi == "faux")
    return (
      <>
        <p>{tr("La copie est chiffrée. Donne son mot de passe une fois ; cet appareil n'en garde qu'une clé.")}</p>
        <Saisie
          type="password"
          autoComplete="off"
          aria-label={tr("Mot de passe de la copie")}
          placeholder={tr("Mot de passe de la copie")}
          valeur={code}
          saisir={setCode}
        />
        <div className="chips">
          <Bouton
            disabled={!code || enCours}
            onClick={() => {
              (document.activeElement as HTMLElement | null)?.blur();
              void echanger(true, code);
              setCode("");
            }}
          >
            {tr(enCours ? "Un instant…" : "Ouvrir")}
          </Bouton>
        </div>
        <Message>{quoi == "faux" && !enCours ? tr("Ce n'est pas le bon mot de passe.") : ""}</Message>
      </>
    );
  return (
    <>
      <small role="status">
        {quoi == "rate"
          ? tr("Le fichier ne répond pas. L'app réessaie toute seule.")
          : quoi == "seul"
            ? tr("Relié. Il reste à allumer « Mon ordinateur » dans l'app du téléphone, à jour.")
            : quand
              ? frEn("Dernier échange : ", "Last exchange: ") +
                new Date(quand).toLocaleString(langue(), { dateStyle: "short", timeStyle: "short" })
              : tr("En attente de l'autre appareil.")}
      </small>
      <div className="chips">
        <Bouton disabled={enCours} onClick={() => void echanger(true)}>
          {tr(enCours ? "Un instant…" : "Échanger maintenant")}
        </Bouton>
      </div>
    </>
  );
}
