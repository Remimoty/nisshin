import { useState, type ReactNode } from "react";
import { Bouton, Message } from "../../composants/Base";
import { Coche } from "../../composants/BarreDeChoix";
import { Saisie } from "../../composants/Saisie";
import { connaitreLImage } from "../../outils/affiches";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { ajouterLeMorceau, enOeuvre, oterDUnCote } from "../../outils/morceaux";
import { simplifier } from "../../outils/recit";
import { Niveaux } from "../morceaux/FicheDeMorceau";
import { leMorceau } from "./TitreDeReserve";

export interface Piste {
  t: string;
  par: string;
  alb?: string;
  an?: string;
}
const PAGE = 80;

/** Des titres, d'où qu'ils viennent : on touche ceux qu'on joue, en disant son niveau, ou ceux qu'on adore. Écrire un titre n'attend jamais la liste. */
export function ListeACocher({
  tete,
  pistes,
  neuf,
  numeros,
  image,
  cote = "joue",
  instrument,
  fermer,
  children,
}: {
  tete: ReactNode;
  pistes?: Piste[];
  /** Ce qu'il faut savoir d'un titre écrit à la main. */
  neuf: Omit<Piste, "t">;
  numeros?: boolean;
  image?: string;
  cote?: "ecoute" | "joue";
  instrument: string;
  fermer: () => void;
  /** Où en est la recherche, s'il y en a une. */
  children?: ReactNode;
}) {
  const { morceaux } = useJournal(),
    [niveau, setNiveau] = useState(2),
    [ecrit, setEcrit] = useState(""),
    [message, setMessage] = useState(""),
    [combien, setCombien] = useState(PAGE),
    [aLaMain, setALaMain] = useState<Piste[]>([]),
    /** Ajoutés ici et pas encore retouchés : un second appui les enlève. */
    [neufs, setNeufs] = useState<Record<string, string>>({}),
    mot = simplifier(ecrit).trim(),
    toutes = [...aLaMain, ...(pistes ?? [])],
    vues = toutes.filter(p => !mot || simplifier(p.t + " " + p.par).includes(mot)),
    cleDe = (p: Piste) => p.t + "|" + p.par,
    la = (p: Piste) => {
      const m = leMorceau(morceaux, p);
      return (cote == "joue" ? m?.j : m?.e) ? m : undefined;
    };
  const toucher = (p: Piste) => {
    setMessage("");
    const sien = la(p),
      cle = cleDe(p);
    if (sien) {
      if (neufs[cle] != sien.id)
        return setMessage(cote == "joue" ? "Tu le joues déjà : change-le depuis sa fiche." : "Il y est déjà.");
      oterDUnCote([sien.id], cote);
      const { [cle]: _, ...reste } = neufs;
      return setNeufs(reste);
    }
    const id = ajouterLeMorceau(p, cote, { i: instrument, n: niveau });
    if (image) connaitreLImage(enOeuvre({ id, t: p.t, par: p.par }), image);
    setNeufs({ ...neufs, [cle]: id });
  };
  const n = Object.keys(neufs).length;
  return (
    <>
      {tete}
      <span className="lab">{tr(cote == "joue" ? "Ceux que je touche" : "Touche ceux que tu adores")}</span>
      {cote == "joue" && <Niveaux valeur={niveau} choisir={setNiveau} />}
      <div className="outils">
        <Saisie
          valeur={ecrit}
          saisir={setEcrit}
          placeholder={tr("Chercher, ou écrire un titre")}
          aria-label={tr("Chercher, ou écrire un titre")}
        />
        {mot && !toutes.some(p => simplifier(p.t).trim() == mot) && (
          <Bouton
            onClick={() => {
              const p = { ...neuf, t: ecrit.trim() };
              if (!la(p)) toucher(p);
              setALaMain([p, ...aLaMain]);
              setEcrit("");
            }}
          >
            {tr("Ajouter")}
          </Bouton>
        )}
      </div>
      {children}
      <Message>{tr(message)}</Message>
      {vues.slice(0, combien).map((p, i) => (
        <button
          key={i + cleDe(p)}
          type="button"
          className="une-piste"
          aria-pressed={!!la(p)}
          onClick={() => toucher(p)}
        >
          {numeros && !mot && !aLaMain.length && <small>{i + 1}</small>}
          <span>
            {p.t}
            {!numeros && <small>{p.par}</small>}
          </span>
          <Coche oui={!!la(p)} />
        </button>
      ))}
      {vues.length > combien && (
        <div className="chips">
          <Bouton classe="chip" onClick={() => setCombien(combien + PAGE)}>
            {tr("Voir la suite")}
          </Bouton>
        </div>
      )}
      <div className="chips fin">
        <Bouton id="back" onClick={fermer}>
          {n ? frEn(`Terminé · ${n} ajouté${n > 1 ? "s" : ""}`, `Done · ${n} added`) : tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}
