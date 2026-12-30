import { useEffect } from "react";
import { Bouton } from "../../composants/Base";
import { ChercherVille } from "../../composants/ChercherVille";
import { relireAgenda, useAgenda } from "../../outils/agenda";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { choisirVille } from "../../outils/meteo";
import { telephone } from "../../outils/telephone";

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
  const etat = useAgenda()?.etat ?? "erreur";
  useEffect(() => void relireAgenda(), []);
  return (
    <>
      {etat == "permission" && (
        <Bouton onClick={() => telephone!.autoriserAgenda()}>{tr("Connecter Google Agenda")}</Bouton>
      )}
      <p>{tr(ETATS[etat])}</p>
    </>
  );
}
