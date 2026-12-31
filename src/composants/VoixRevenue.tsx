import { useEffect, useState } from "react";
import { jourEcrit } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { ouvrirJour } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { lireLaGrande, usePhotos } from "../outils/photos";
import { lireLaVoix, marquerEntendu, useSouvenirs, voixQuiRevient, type Retour } from "../outils/souvenirs";
import { Bouton, teinte } from "./Base";
import { LecteurDeVoix, Onde } from "./LecteurDeVoix";
import { Volet } from "./Volet";

/** À l'accueil : ma voix d'il y a un mois ou un an. Écoutée, elle repart jusqu'à la fois suivante. */
export function VoixRevenue() {
  const j = useJournal(),
    tous = useSouvenirs(),
    retour = montre(j, "voix") ? voixQuiRevient(j, tous) : undefined,
    [ouvert, setOuvert] = useState<Retour | null>(null);
  return (
    <>
      {retour && (
        <Bouton classe="g panel voix-revenue" style={teinte("#e08a5b")} onClick={() => setOuvert(retour)}>
          <span>{retour.dit}</span>
          <span className="ecouter" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M8.5 5.5l10 6.5-10 6.5z" />
            </svg>
          </span>
          <Onde onde={tous[retour.jour].onde} part={1} />
        </Bouton>
      )}
      {ouvert && tous[ouvert.jour] && (
        <Ecoute
          retour={ouvert}
          fermer={() => {
            marquerEntendu(ouvert);
            setOuvert(null);
          }}
        />
      )}
    </>
  );
}

/** La photo de ce jour-là, la voix, et la journée à relire. */
function Ecoute({ retour, fermer }: { retour: Retour; fermer: () => void }) {
  const { jour } = retour,
    vignette = usePhotos()[jour],
    [photo, setPhoto] = useState(vignette);
  useEffect(() => void lireLaGrande(jour).then(p => p && setPhoto(p)), [jour]);
  return (
    <Volet fermer={fermer} style={teinte("#e08a5b")}>
      <h3>{`${jourEcrit(jour)} ${jour.slice(0, 4)}`}</h3>
      {photo && <img className="photo-ouverte" src={photo} alt={tr("Ma photo du jour")} />}
      <LecteurDeVoix grand aussitot charger={() => lireLaVoix(jour)} {...useSouvenirs()[jour]} />
      <div className="actions">
        <Bouton
          onClick={() => {
            fermer();
            ouvrirJour(jour);
          }}
        >
          {tr("Lire cette journée")}
        </Bouton>
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}
