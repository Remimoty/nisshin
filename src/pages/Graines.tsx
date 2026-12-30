import { useState, type ChangeEvent } from "react";
import { Bouton, Choix } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { aujourdhui, jourEcrit } from "../outils/dates";
import { modifier, useJournal, type Graine } from "../outils/journal";
import { tr } from "../outils/langue";
import { enVignette } from "../outils/vignette";

/** Où en est une idée : son dessin grandit avec elle. */
const ETATS = [
  ["graine", "Graine"],
  ["plante", "En écriture"],
  ["arbre", "Tournée"],
] as const;

export const semer = (x: string) =>
  modifier(j => void (j.graines ??= []).unshift({ id: crypto.randomUUID(), x, j: aujourdhui() }));

/** Les idées de films, de la plus fraîche à la plus ancienne. */
export function Graines() {
  const { graines = [] } = useJournal(),
    [idee, setIdee] = useState(""),
    [ouverte, setOuverte] = useState("");
  const planter = () => {
    if (!idee.trim()) return;
    semer(idee.trim());
    setIdee("");
  };
  return (
    <>
      <h3>{tr("Mes graines de films")}</h3>
      <Saisie
        type="zone"
        lignes={2}
        valeur={idee}
        saisir={setIdee}
        placeholder={tr("Une image, une phrase, un visage, une lumière…")}
        aria-label={tr("Une nouvelle idée")}
      />
      <Bouton classe="btn wide" onClick={planter}>
        {tr("Semer")}
      </Bouton>
      {!graines.length && <p>{tr("Rien de semé. Note ici ce qui te traverse, même en trois mots.")}</p>}
      {graines.map(g => (
        <div key={g.id} className="graine">
          <button type="button" aria-expanded={ouverte == g.id} onClick={() => setOuverte(ouverte == g.id ? "" : g.id)}>
            <Picto nom={(ETATS[g.e ?? 0] ?? ETATS[0])[0]} />
            <span>{g.x}</span>
            {g.img && <img src={g.img} alt="" />}
          </button>
          {ouverte == g.id && <Fiche graine={g} fermer={() => setOuverte("")} />}
        </div>
      ))}
    </>
  );
}

function Fiche({ graine, fermer }: { graine: Graine; fermer: () => void }) {
  const [sur, setSur] = useState(false),
    changer = (partie: Partial<Graine>) =>
      modifier(
        j =>
          void Object.assign(
            j.graines!.find(g => g.id == graine.id)!,
            partie,
          ),
      );
  const illustrer = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (fichier) changer({ img: await enVignette(fichier, 160, 160) });
  };
  return (
    <div>
      {graine.j && <small>{jourEcrit(graine.j)}</small>}
      <Choix
        options={ETATS.map(([, nom], i) => [i, tr(nom)] as const)}
        valeur={graine.e ?? 0}
        choisir={e => changer({ e })}
      />
      <Saisie
        type="zone"
        lignes={3}
        valeur={graine.x}
        saisir={x => x.trim() && changer({ x })}
        aria-label={tr("Mon idée")}
      />
      <div className="chips">
        <label className="chip">
          <input type="file" accept="image/*" hidden onChange={illustrer} />
          {tr(graine.img ? "Changer l'image" : "+ Une image")}
        </label>
        <Bouton
          classe="chip"
          onClick={() => {
            if (!sur) return setSur(true);
            fermer();
            modifier(j => {
              j.graines = j.graines!.filter(g => g.id != graine.id);
            });
          }}
        >
          {tr(sur ? "Confirmer la suppression" : "Supprimer")}
        </Bouton>
      </div>
    </div>
  );
}
