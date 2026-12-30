import { useState } from "react";
import { tr } from "../outils/langue";
import { chercherVilles, type VilleTrouvee } from "../outils/meteo";
import { Bouton, LienExterne, Message } from "./Base";
import { Saisie } from "./Saisie";

/** Chercher une ville par son nom, n'importe où dans le monde. Sert à la météo et à l'ascendant. */
export function ChercherVille({ choisir }: { choisir: (ville: VilleTrouvee) => void }) {
  const [nom, setNom] = useState(""),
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
  return (
    <>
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
            <Bouton
              key={ville.latitude + "," + ville.longitude}
              classe="chip"
              onClick={() => {
                setVilles([]);
                setNom("");
                choisir(ville);
              }}
            >
              {[ville.name, ville.admin2 || ville.admin1, ville.country].filter(Boolean).join(", ")}
            </Bouton>
          ))}
        </div>
      )}
      <p>
        <small>
          {tr("Seul le nom cherché est envoyé. Données : ")}
          <LienExterne vers="https://open-meteo.com/">Open-Meteo.com</LienExterne>
        </small>
      </p>
    </>
  );
}
