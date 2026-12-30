import { useState, type ChangeEvent } from "react";
import { Bouton, Choix } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { jourEcrit } from "../outils/dates";
import { choisirLesSortes, semer, sorteDe, SORTES, sortesChoisies } from "../outils/graines";
import { modifier, useJournal, type Graine } from "../outils/journal";
import { tr } from "../outils/langue";
import { enVignette } from "../outils/vignette";

/** Le dessin d'une idée grandit avec elle. */
const DESSINS = ["graine", "plante", "arbre"];

/** Mes idées, de la plus fraîche à la plus ancienne. La première fois, l'app demande ce qu'on veut faire pousser. */
export function Graines() {
  const j = useJournal(),
    { graines = [] } = j,
    choisies = sortesChoisies(j),
    [idee, setIdee] = useState(""),
    [ouverte, setOuverte] = useState(""),
    [voulue, setVoulue] = useState(""),
    [choix, setChoix] = useState(false),
    sorte = choisies.includes(voulue) ? voulue : choisies[0],
    // Une seule sorte partout : inutile de l'écrire.
    plusieurs = new Set([...choisies, ...graines.map(sorteDe)]).size > 1;
  if (!choisies.length || choix) return <ChoixDesSortes finir={() => setChoix(false)} deja={choisies} />;
  const planter = () => {
    if (!idee.trim()) return;
    semer(idee.trim(), sorte);
    setIdee("");
  };
  return (
    <>
      <h3>{tr("Mes graines")}</h3>
      <Saisie
        type="zone"
        lignes={2}
        valeur={idee}
        saisir={setIdee}
        placeholder={tr("Une image, une phrase, un visage, une lumière…")}
        aria-label={tr("Une nouvelle idée")}
      />
      {choisies.length > 1 && (
        <div className="sortes">
          <Choix options={choisies.map(s => [s, tr(SORTES[s].nom)] as const)} valeur={sorte} choisir={setVoulue} />
        </div>
      )}
      <Bouton classe="btn wide" onClick={planter}>
        {tr("Semer")}
      </Bouton>
      {!graines.length && <p>{tr("Rien de semé. Note ici ce qui te traverse, même en trois mots.")}</p>}
      {graines.map(g => (
        <div key={g.id} className="graine">
          <button type="button" aria-expanded={ouverte == g.id} onClick={() => setOuverte(ouverte == g.id ? "" : g.id)}>
            <Picto nom={DESSINS[g.e ?? 0] ?? DESSINS[0]} />
            <span>{g.x}</span>
            {plusieurs && <small>{tr(SORTES[sorteDe(g)].nom)}</small>}
            {g.img && <img src={g.img} alt="" />}
          </button>
          {ouverte == g.id && <Fiche graine={g} sortes={plusieurs ? choisies : []} fermer={() => setOuverte("")} />}
        </div>
      ))}
      <button type="button" className="lien-discret" onClick={() => setChoix(true)}>
        {tr("Changer ce que je fais pousser")}
      </button>
    </>
  );
}

function ChoixDesSortes({ deja, finir }: { deja: string[]; finir: () => void }) {
  const [choisies, setChoisies] = useState(deja);
  return (
    <>
      <h3>{tr("Qu'est-ce que tu veux faire pousser ?")}</h3>
      <div className="chips">
        {Object.entries(SORTES).map(([cle, { nom }]) => (
          <Bouton
            key={cle}
            classe="chip"
            actif={choisies.includes(cle)}
            onClick={() => setChoisies(choisies.includes(cle) ? choisies.filter(s => s != cle) : [...choisies, cle])}
          >
            {tr(nom)}
          </Bouton>
        ))}
      </div>
      <p>
        <small>{tr("Une ou plusieurs. Tu pourras changer plus tard : tes graines déjà semées ne bougent pas.")}</small>
      </p>
      <div className="chips">
        <Bouton
          disabled={!choisies.length}
          onClick={() => {
            choisirLesSortes(choisies);
            finir();
          }}
        >
          {tr("C'est parti")}
        </Bouton>
        {/* id="back" : Retour ramène aux graines, sans fermer le volet. */}
        {deja.length > 0 && (
          <Bouton id="back" onClick={finir}>
            {tr("Annuler")}
          </Bouton>
        )}
      </div>
    </>
  );
}

function Fiche({ graine, sortes, fermer }: { graine: Graine; sortes: string[]; fermer: () => void }) {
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
        options={SORTES[sorteDe(graine)].etapes.map((nom, i) => [i, tr(nom)] as const)}
        valeur={graine.e ?? 0}
        choisir={e => changer({ e })}
      />
      {sortes.length > 0 && (
        <Choix
          options={[...new Set([...sortes, sorteDe(graine)])].map(s => [s, tr(SORTES[s].nom)] as const)}
          valeur={sorteDe(graine)}
          choisir={k => changer({ k })}
        />
      )}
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
