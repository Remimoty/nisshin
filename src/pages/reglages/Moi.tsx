import { useState } from "react";
import { Bouton, Message } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { useAgenda } from "../../outils/agenda";
import { direHeure, surDouze } from "../../outils/heures";
import { modifier, useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { montre } from "../../outils/panneaux";
import { etatDeLaSante, etatDeLEcran } from "../../outils/sante";
import { telephone, useTelephone } from "../../outils/telephone";
import { rappelsActifs, useRappels } from "../../outils/rappels";
import { Famille, Menu, Rangee, Segment } from "./Menu";
import { AgendaGoogle, VilleDeLaMeteo } from "./Meteo";
import { MesWidgets } from "./MesWidgets";
import { Montre, TempsDEcran } from "./Montre";
import { Rappels } from "./Rappels";

/** Qui je suis : prénom, ville, agenda, rappels et widget. */
export function Moi() {
  const j = useJournal(),
    { city } = j,
    agenda = useAgenda(),
    { heures } = useRappels();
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
          valeur={tr(etatDeLaSante() == "ok" && montre(j, "sante") ? "Connecté" : "Non connecté")}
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
      {etatDeLEcran() != "absent" && (
        <Menu
          nom="Temps d'écran"
          valeur={tr(etatDeLEcran() == "ok" && j.pan?.ecran == "2" ? "Connecté" : "Non connecté")}
        >
          <TempsDEcran />
        </Menu>
      )}
      {telephone?.widgetPoserMien && (
        <Menu nom="Mes widgets">
          <MesWidgets />
        </Menu>
      )}
      {telephone?.widgetPoser && (
        <Menu nom="Widget">
          <PoserLeWidget />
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

function PoserLeWidget() {
  const [refuse, setRefuse] = useState(false),
    poser = (grand: boolean) => setRefuse(!telephone!.widgetPoser!(grand));
  return (
    <>
      <p>
        {tr(
          "Un cercle qui se complète avec tes tuiles, à ton style, et un micro pour raconter. Rien de ton journal n'y apparaît.",
        )}
      </p>
      <div className="chips">
        <Bouton classe="chip" onClick={() => poser(true)}>
          {tr("Grand, avec le mot du jour")}
        </Bouton>
        <Bouton classe="chip" onClick={() => poser(false)}>
          {tr("Petit")}
        </Bouton>
      </div>
      <Message>
        {refuse && tr("Ton écran d'accueil préfère que tu le fasses : appui long sur un espace vide, puis Widgets.")}
      </Message>
    </>
  );
}
