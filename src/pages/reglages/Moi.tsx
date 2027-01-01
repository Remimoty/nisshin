import { Saisie } from "../../composants/Saisie";
import { useAgenda } from "../../outils/agenda";
import { direHeure, surDouze } from "../../outils/heures";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { questionsParJour, useLudique } from "../../outils/ludique";
import { pastillesPossibles } from "../../outils/pastilles";
import { montre } from "../../outils/panneaux";
import { etatDeLaSante, etatDeLEcran } from "../../outils/sante";
import { telephone, useTelephone } from "../../outils/telephone";
import { rappelsActifs, useRappels } from "../../outils/rappels";
import { Famille, Menu, Rangee, Segment } from "./Menu";
import { Ludiques } from "./Ludiques";
import { AgendaGoogle, VilleDeLaMeteo } from "./Meteo";
import { MesWidgets } from "./MesWidgets";
import { Montre, TempsDEcran } from "./Montre";
import { Pastilles } from "./Pastilles";
import { Rappels } from "./Rappels";

/** Qui je suis : prénom, ville, agenda, rappels et widget. */
export function Moi() {
  const j = useJournal(),
    { city } = j,
    agenda = useAgenda(),
    { heures } = useRappels(),
    ludiques = useLudique();
  useTelephone();
  return (
    <Famille>
      <Rangee nom="Prénom">
        <Prenom />
      </Rangee>
      <Menu nom="Ville pour la météo" valeur={city?.name ?? tr("À choisir")}>
        <VilleDeLaMeteo />
      </Menu>
      {telephone && (
        <Menu nom="Google Agenda" valeur={tr(agenda?.etat == "ok" ? "Connecté" : "Non connecté")}>
          <AgendaGoogle />
        </Menu>
      )}
      {etatDeLaSante() != "absent" && (
        <Menu
          nom="Montre et santé"
          valeur={tr(
            etatDeLaSante() == "ok" && (montre(j, "sante") || (telephone?.santeRepas?.() && montre(j, "repas")))
              ? "Connecté"
              : "Non connecté",
          )}
        >
          <Montre />
        </Menu>
      )}
      <Rangee nom="Heures">
        <Segment
          options={[
            ["24", "21:00"],
            ["12", "9:00 PM"],
          ]}
          valeur={surDouze(j) ? "12" : "24"}
          choisir={hr =>
            modifier(j => {
              j.hr = hr;
            })
          }
        />
      </Rangee>
      <Menu nom="Rappels" valeur={rappelsActifs() ? heures.map(direHeure).join(" · ") : tr("Aucun")}>
        <Rappels />
      </Menu>
      <Menu
        nom="Notifications ludiques"
        valeur={
          questionsParJour(ludiques)
            ? frEn(`${questionsParJour(ludiques)} par jour`, `${questionsParJour(ludiques)} a day`)
            : tr(ludiques.instant != "0" ? "L'instant" : ludiques.quete ? "La quête" : "Aucune")
        }
      >
        <Ludiques />
      </Menu>
      {etatDeLEcran() != "absent" && (
        <Menu
          nom="Temps d'écran"
          valeur={tr(etatDeLEcran() == "ok" && j.pan?.ecran == "2" ? "Connecté" : "Non connecté")}
        >
          <TempsDEcran />
        </Menu>
      )}
      {pastillesPossibles() && (
        <Menu nom="Mes pastilles NFC" valeur={j.nfc?.length ? String(j.nfc.length) : undefined}>
          <Pastilles />
        </Menu>
      )}
      {telephone?.widgetPoserMien && (
        <Menu nom="Mes widgets">
          <MesWidgets />
        </Menu>
      )}
    </Famille>
  );
}

export function Prenom() {
  const { name } = useJournal();
  return (
    <Saisie
      valeur={name}
      aria-label={tr("Prénom")}
      placeholder={tr("Ton prénom")}
      autoComplete="given-name"
      saisir={texte =>
        modifier(j => {
          j.name = texte.trim();
        })
      }
    />
  );
}
