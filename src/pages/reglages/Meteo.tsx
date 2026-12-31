import { useEffect } from "react";
import { Bouton } from "../../composants/Base";
import { ChercherVille } from "../../composants/ChercherVille";
import { relireAgenda, useAgenda } from "../../outils/agenda";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { choisirVille } from "../../outils/meteo";
import { montre } from "../../outils/panneaux";
import { telephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

export function VilleDeLaMeteo() {
  const { city } = useJournal();
  return (
    <>
      {city && (
        <p>
          {frEn("Ville actuelle : ", "Current city: ")}
          {city.name}
        </p>
      )}
      <ChercherVille
        // Deux décimales, soit environ un kilomètre : assez pour la météo, pas pour une adresse.
        choisir={({ name, latitude, longitude }) =>
          choisirVille({ name, lat: +latitude.toFixed(2), lon: +longitude.toFixed(2) }, ville =>
            modifier(j => {
              j.city = ville;
            }),
          )
        }
      />
      <p>
        <small>{tr("Ensuite, la météo reçoit seulement la position arrondie de cette ville.")}</small>
      </p>
    </>
  );
}

const ETATS = {
  ok: "✓ Connecté à Google Agenda. Les agendas que tu y masques n'apparaissent pas ici.",
  permission: "Lu sur ton téléphone seulement, jamais modifié ni envoyé.",
  aucun:
    "Aucun agenda Google affiché sur ce téléphone. Ajoute ton compte Google dans les réglages d'Android, puis ouvre l'appli Google Agenda une fois.",
  erreur: "Agenda illisible",
};

export function AgendaGoogle() {
  const actif = montre(useJournal(), "google"),
    lu = useAgenda()?.etat,
    etat = lu ?? "erreur";
  const basculer = (oui: boolean) => {
    modifier(j => void ((j.pan ??= {}).google = oui ? "2" : "0"));
    relireAgenda();
  };
  useEffect(() => void relireAgenda(), []);
  return (
    <>
      {actif && etat == "permission" && (
        <Bouton onClick={() => telephone!.autoriserAgenda()}>{tr("Connecter Google Agenda")}</Bouton>
      )}
      {(!actif || etat != "permission") && (
        <Bascule
          nom="Utiliser mon agenda"
          aide="Sur l'accueil, dans le calendrier, et pour deviner mes jours de travail."
          actif={actif}
          basculer={basculer}
        />
      )}
      <p>{tr(actif ? ETATS[etat] : "Nisshin ne lit plus ton agenda.")}</p>
      {!actif && telephone?.ouvrirSesReglages && (
        <Bouton classe="chip" onClick={() => telephone!.ouvrirSesReglages!()}>
          {tr("Retirer aussi l'autorisation d'Android")}
        </Bouton>
      )}
    </>
  );
}
