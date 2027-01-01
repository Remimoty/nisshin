import { Bouton } from "../composants/Base";
import { useEtatDeLEchange } from "../outils/echange";
import { frEn, tr } from "../outils/langue";
import { EtatDeLEchange } from "../pages/reglages/MonOrdinateur";
import { choisirLeFichier, delier, fichierPossible, redonnerLaPermission, useLien } from "./fichier";

/** Relier cet ordinateur au téléphone : le fichier de la copie, dans le dossier de Google Drive. */
export default function Relier() {
  const nom = useLien(),
    { quoi } = useEtatDeLEchange();
  if (!fichierPossible)
    return <p>{tr("Ce navigateur ne sait pas garder un fichier ouvert. Ouvre cette page dans Chrome ou Edge.")}</p>;
  if (!nom)
    return (
      <>
        <p>
          {tr("Retrouve ici ton journal, et écris des deux côtés. Rien ne passe ailleurs que par ton Google Drive.")}
        </p>
        <ol className="etapes">
          <li>{tr("Sur le téléphone : Réglages, Données, connecte Google Drive, puis allume Mon ordinateur.")}</li>
          <li>{tr("Ici, installe « Google Drive pour ordinateur », avec le même compte.")}</li>
          <li>{tr("Choisis le fichier nisshin-sauvegarde, dans Mon Drive.")}</li>
        </ol>
        <div className="chips">
          <Bouton onClick={() => void choisirLeFichier()}>{tr("Choisir ma copie")}</Bouton>
        </div>
      </>
    );
  return (
    <>
      <p>
        {frEn("✓ Relié à ", "✓ Linked to ")}
        {nom}
      </p>
      {quoi == "permission" ? (
        <div className="chips">
          <Bouton onClick={() => void redonnerLaPermission()}>{tr("Reprendre l'échange")}</Bouton>
        </div>
      ) : (
        <EtatDeLEchange />
      )}
      <div className="chips">
        <Bouton onClick={() => void delier()}>{tr("Délier cet ordinateur")}</Bouton>
      </div>
      <small>{tr("Ton journal reste ici et sur le téléphone ; ils ne s'échangent plus rien.")}</small>
    </>
  );
}
