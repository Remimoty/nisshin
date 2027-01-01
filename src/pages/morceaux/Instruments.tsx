import { useState, type ChangeEvent } from "react";
import { Bouton, Choix, Message } from "../../composants/Base";
import { Picto } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { modifier, useJournal, type Instrument } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { cordesDe, cordesPossibles, familleDe, nomDe, pictoDe, SORTES_D_INSTRUMENT } from "../../outils/morceaux";
import { nouvelIdentifiant } from "../../outils/planner";
import { combienDe } from "../Remplir";
import { enVignette } from "../../outils/vignette";

/** La photo de l'instrument, son dessin dans le coin ; sans photo, le dessin seul. */
export const Vignette = ({ instrument, petite }: { instrument?: Instrument; petite?: boolean }) => (
  <span className={"vignette-d-instrument" + (petite ? " petite" : "")} aria-hidden="true">
    {instrument?.img ? (
      <>
        <img src={instrument.img} alt="" />
        <i>
          <Picto nom={pictoDe(instrument)} />
        </i>
      </>
    ) : (
      <Picto nom={pictoDe(instrument)} />
    )}
  </span>
);

const direLesCordes = (i: Instrument) => {
  const n = familleDe(i) ? cordesDe(i) : 0;
  return n ? frEn(`${n} cordes`, `${n} strings`) : "";
};

/** Mes instruments, autant qu'on veut. neuf : rend celui qu'on vient d'ajouter. */
export function MesInstruments({ retour, neuf }: { retour: () => void; neuf?: (id: string) => void }) {
  const { instruments = [], morceaux = [] } = useJournal(),
    [ouvert, setOuvert] = useState<string | null>(instruments.length ? null : "neuf");
  if (ouvert)
    return (
      <UnInstrument
        key={ouvert}
        instrument={instruments.find(i => i.id == ouvert)}
        retour={id => {
          if (id && ouvert == "neuf" && neuf) return neuf(id);
          if (!instruments.length && !id) return retour();
          setOuvert(null);
        }}
      />
    );
  return (
    <>
      <h3>{tr("Mes instruments")}</h3>
      {instruments.map(i => {
        const n = morceaux.filter(m => m.j?.some(x => x.i == i.id)).length;
        return (
          <button key={i.id} type="button" className="ligne-d-instrument" onClick={() => setOuvert(i.id)}>
            <Vignette instrument={i} />
            <span>
              {nomDe(i)}
              <small>
                {[i.nom && tr(i.s), direLesCordes(i), n > 0 && combienDe("Morceau", n)].filter(Boolean).join(" · ")}
              </small>
            </span>
          </button>
        );
      })}
      <button type="button" className="ligne-d-instrument" onClick={() => setOuvert("neuf")}>
        <span className="vignette-d-instrument vide">+</span>
        <span>{tr("Ajouter un instrument")}</span>
      </button>
      <div className="chips fin">
        <Bouton id="back" onClick={retour}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}

function UnInstrument({ instrument, retour }: { instrument?: Instrument; retour: (id?: string) => void }) {
  const [i, setI] = useState<Omit<Instrument, "id">>(instrument ?? { s: "Guitare électrique" }),
    connue = SORTES_D_INSTRUMENT.some(s => s.nom == i.s),
    [autre, setAutre] = useState(!connue),
    [message, setMessage] = useState(""),
    [aConfirmer, setAConfirmer] = useState(false),
    possibles = cordesPossibles(familleDe(i as Instrument));
  const photo = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    try {
      setI({ ...i, img: await enVignette(fichier, 360, 360) });
      setMessage("");
    } catch {
      setMessage("Cette image ne s'ouvre pas.");
    }
  };
  const valider = () => {
    const s = i.s.trim();
    if (!s) return setMessage("Dis quel instrument c'est.");
    const id = instrument?.id ?? nouvelIdentifiant(),
      fini: Instrument = {
        ...{ id, s },
        ...(i.nom?.trim() && { nom: i.nom.trim() }),
        ...(i.img && { img: i.img }),
        ...(possibles.length > 0 && { cordes: possibles.includes(i.cordes ?? 0) ? i.cordes : possibles[0] }),
      };
    modifier(j => {
      const liste = (j.instruments ??= []),
        place = liste.findIndex(x => x.id == id);
      if (place < 0) liste.push(fini);
      else liste[place] = fini;
    });
    retour(id);
  };
  const supprimer = () => {
    if (!aConfirmer) return setAConfirmer(true);
    // Ses morceaux restent : ils attendent seulement qu'on leur en donne un autre.
    modifier(j => {
      j.instruments = j.instruments!.filter(x => x.id != instrument!.id);
      for (const m of j.morceaux ?? []) for (const x of m.j ?? []) if (x.i == instrument!.id) x.i = "";
    });
    retour();
  };
  return (
    <>
      <h3>{tr(instrument ? "Mon instrument" : "Un instrument")}</h3>
      <div className="photo-d-instrument">
        {i.img ? <img src={i.img} alt="" /> : <Picto nom={pictoDe(i as Instrument)} />}
        <div>
          <label className="btn">
            <input type="file" accept="image/*" hidden onChange={photo} />
            {tr(i.img ? "Changer la photo" : "Ajouter une photo")}
          </label>
          {i.img && <Bouton onClick={() => setI({ ...i, img: undefined })}>{tr("Sans photo")}</Bouton>}
        </div>
      </div>
      <span className="lab">{tr("C'est")}</span>
      <div className="chips">
        {SORTES_D_INSTRUMENT.map(s => (
          <Bouton
            key={s.nom}
            classe="chip"
            actif={!autre && i.s == s.nom}
            onClick={() => {
              setAutre(false);
              setI({ ...i, s: s.nom, cordes: undefined });
            }}
          >
            {tr(s.nom)}
          </Bouton>
        ))}
        <Bouton
          classe="chip"
          actif={autre}
          onClick={() => {
            setAutre(true);
            if (connue) setI({ ...i, s: "", cordes: undefined });
          }}
        >
          {tr("+ Un autre")}
        </Bouton>
      </div>
      {autre && (
        <Saisie
          valeur={i.s}
          saisir={s => setI({ ...i, s })}
          placeholder={tr("Banjo, synthé, harmonica…")}
          aria-label={tr("Quel instrument")}
        />
      )}
      {possibles.length > 1 && (
        <>
          <span className="lab">{tr("Cordes")}</span>
          <Choix
            options={possibles.map(n => [n, String(n)] as const)}
            valeur={i.cordes ?? possibles[0]}
            choisir={cordes => setI({ ...i, cordes })}
          />
        </>
      )}
      <span className="lab">{tr("Son nom (facultatif)")}</span>
      <Saisie
        valeur={i.nom}
        saisir={nom => setI({ ...i, nom })}
        placeholder={tr("Ma 7 cordes, la folk…")}
        aria-label={tr("Son nom (facultatif)")}
      />
      <Message>{tr(message)}</Message>
      <div className="chips fin">
        <Bouton onClick={valider}>{frEn("Valider", "Done")}</Bouton>
        <Bouton id="back" onClick={() => retour()}>
          {tr("Annuler")}
        </Bouton>
        {instrument && <Bouton onClick={supprimer}>{tr(aConfirmer ? "Confirmer la suppression" : "Supprimer")}</Bouton>}
      </div>
    </>
  );
}
