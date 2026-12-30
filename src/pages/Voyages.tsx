import { useState } from "react";
import { Bouton, teinte } from "../composants/Base";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { aujourdhui, periode } from "../outils/dates";
import { useJournal, type Voyage } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { garder } from "../outils/magasin";
import { allerVoir, LIVRE } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { dureeDuVoyage, garderLeVoyage, supprimerLeVoyage, voyagesDe } from "../outils/voyages";

const COULEUR = "#3fa9c9";

/** Les voyages d'une année, sous le calendrier. */
export function Voyages({ annee }: { annee: string }) {
  const j = useJournal(),
    [ouvert, setOuvert] = useState<Voyage | null>(null),
    voyages = voyagesDe(j, annee);
  if (!montre(j, "voyages")) return null;
  const nouveau = () => setOuvert({ id: Date.now().toString(36), nom: "", du: aujourdhui(), au: aujourdhui() });
  return (
    <>
      {voyages.length > 0 && (
        <div className="g panel voyages" style={teinte(COULEUR, { marginTop: 12 })}>
          <h3>{tr("Mes voyages")}</h3>
          {voyages.map(v => (
            <button key={v.id} type="button" onClick={() => setOuvert(v)}>
              <span>
                {v.nom}
                <small>{periode(v.du, v.au)}</small>
              </span>
              <small>{jours(dureeDuVoyage(v))}</small>
            </button>
          ))}
        </div>
      )}
      <Bouton classe="btn wide" style={{ marginTop: 12 }} onClick={nouveau}>
        {tr("Ajouter un voyage")}
      </Bouton>
      {ouvert && <Fiche key={ouvert.id} voyage={ouvert} fermer={() => setOuvert(null)} />}
    </>
  );
}

const jours = (n: number) => frEn(`${n} jour${n > 1 ? "s" : ""}`, `${n} day${n > 1 ? "s" : ""}`);

function Fiche({ voyage, fermer }: { voyage: Voyage; fermer: () => void }) {
  const [v, setV] = useState(voyage),
    [aConfirmer, setAConfirmer] = useState(false),
    connu = !!useJournal().voyages?.some(x => x.id == v.id),
    date = /^\d{4}-\d\d-\d\d$/,
    bon = !!v.nom.trim() && date.test(v.du) && date.test(v.au) && v.du <= v.au;
  return (
    <Volet fermer={fermer} style={teinte(COULEUR)}>
      <h3>{tr("Un voyage")}</h3>
      <Saisie
        valeur={v.nom}
        saisir={nom => setV({ ...v, nom })}
        placeholder={tr("Où ?")}
        aria-label={tr("Nom du voyage")}
      />
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Du")}</span>
          <input type="date" value={v.du} onChange={e => setV({ ...v, du: e.target.value })} />
        </label>
        <label>
          <span className="lab">{tr("Au")}</span>
          <input type="date" value={v.au} min={v.du} onChange={e => setV({ ...v, au: e.target.value })} />
        </label>
      </div>
      <p>
        <small>{tr("Rien d'autre à faire : ce que tu notes entre ces deux dates forme le carnet.")}</small>
      </p>
      {connu && v.du <= aujourdhui() && (
        <Bouton
          classe="btn wide"
          onClick={() => {
            garder("édition du livre", "v-" + v.id);
            allerVoir(LIVRE);
          }}
        >
          {tr("Ouvrir le carnet")}
        </Bouton>
      )}
      <div className="chips fin">
        <Bouton
          disabled={!bon}
          onClick={() => {
            garderLeVoyage({ ...v, nom: v.nom.trim() });
            fermer();
          }}
        >
          {tr("Enregistrer")}
        </Bouton>
        {connu && (
          <Bouton
            onClick={() => {
              if (!aConfirmer) return setAConfirmer(true);
              supprimerLeVoyage(v.id);
              fermer();
            }}
          >
            {tr(aConfirmer ? "Confirmer la suppression" : "Supprimer")}
          </Bouton>
        )}
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}
