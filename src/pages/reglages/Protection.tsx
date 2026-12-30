import { Choix, Message } from "../../composants/Base";
import { tr } from "../../outils/langue";
import { retenir } from "../../outils/memoire";
import { useNavigation } from "../../outils/navigation";
import { protection, relireLeTelephone, useTelephone } from "../../outils/telephone";

/* Réglages de l'app Android seulement. */

export function Verrou() {
  const telephone = useTelephone()!,
    { messageDuVerrou } = useNavigation(),
    { possible, verrou } = protection();
  return (
    <>
      <p>
        {tr(
          possible
            ? "Empreinte, visage ou code du téléphone, demandés à l'ouverture, après une minute hors de l'app et à l'entrée du Cercle (sauf si tu viens d'en sortir)."
            : "Mets d'abord un code ou une empreinte sur ton téléphone, dans les réglages d'Android.",
        )}
      </p>
      {possible && (
        <Choix
          options={[
            [false, tr("Sans verrou")],
            [true, tr("Avec verrou")],
          ]}
          valeur={!!verrou}
          choisir={oui => {
            // Choisi ici : le Cercle n'a plus à poser la question.
            retenir("verrouChoisi", 1);
            if (oui != !!verrou) telephone.verrouiller(oui);
          }}
        />
      )}
      <Message>{tr(messageDuVerrou)}</Message>
    </>
  );
}

export function AppliRecentes() {
  const telephone = useTelephone()!,
    { captures, discret } = protection();
  return (
    <>
      <p>
        {tr(
          captures
            ? "Cache ton journal dans la liste des applis récentes. Les captures d'écran restent possibles."
            : "Cache ton journal dans la liste des applis récentes. Les captures d'écran sont alors bloquées.",
        )}
      </p>
      <Choix
        options={[
          [false, tr("Visible")],
          [true, tr("Caché")],
        ]}
        valeur={!!discret}
        choisir={oui => {
          telephone.discretion(oui);
          relireLeTelephone();
        }}
      />
    </>
  );
}
