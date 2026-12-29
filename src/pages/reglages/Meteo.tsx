import { useEffect, useState } from "react";
import { Bouton, LienExterne, Message } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { relireAgenda, useAgenda } from "../../outils/agenda";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { chercherVilles, choisirVille, type VilleTrouvee } from "../../outils/meteo";
import { telephone } from "../../outils/telephone";

export function VilleDeLaMeteo() {
  const { city } = useJournal(),
    [nom, setNom] = useState(""),
    [villes, setVilles] = useState<VilleTrouvee[]>([]),
    [message, setMessage] = useState("");
  const chercher = async () => {
    if (!nom.trim()) return;
    // Range le clavier, qui cacherait les villes trouvées.
    (document.activeElement as HTMLElement | null)?.blur();
    setVilles([]);
    setMessage("Recherche…");
    try {
      const trouvees = await chercherVilles(nom.trim());
      setVilles(trouvees);
      setMessage(trouvees.length ? "" : "Aucune ville trouvée.");
    } catch {
      setMessage("Pas de connexion. Réessaie plus tard.");
    }
  };
  const choisir = ({ name, latitude, longitude }: VilleTrouvee) => {
    setVilles([]);
    setNom("");
    // Deux décimales, soit environ un kilomètre : assez pour la météo, pas pour une adresse.
    choisirVille({ name, lat: +latitude.toFixed(2), lon: +longitude.toFixed(2) }, ville =>
      modifier(j => {
        j.city = ville;
      }),
    );
  };
  return (
    <>
      {city && (
        <p>
          {frEn("Ville actuelle : ", "Current city: ")}
          {city.name}
        </p>
      )}
      <div className="recherche">
        <Saisie
          valeur={nom}
          saisir={setNom}
          placeholder={tr("Nom de la ville")}
          aria-label={tr("Nom de la ville")}
          onKeyDown={e => e.key == "Enter" && chercher()}
        />
        <Bouton onClick={chercher}>{tr("Chercher")}</Bouton>
      </div>
      <Message>{tr(message)}</Message>
      {villes.length > 0 && (
        <div className="chips">
          {villes.map(ville => (
            <Bouton key={ville.latitude + "," + ville.longitude} classe="chip" onClick={() => choisir(ville)}>
              {[ville.name, ville.admin2 || ville.admin1, ville.country].filter(Boolean).join(", ")}
            </Bouton>
          ))}
        </div>
      )}
      <p>
        <small>
          {frEn(
            "Seul le nom cherché et la position de la ville sont envoyés. Données : ",
            "Only the name you search and the city’s position are sent. Data: ",
          )}
          <LienExterne vers="https://open-meteo.com/">Open-Meteo.com</LienExterne>
        </small>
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
