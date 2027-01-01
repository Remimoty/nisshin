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

/** Des titres, d'où qu'ils viennent : on dit son niveau, et l'on touche ceux qu'on joue. Écrire un titre n'attend jamais la liste. */
export function ListeACocher({
  tete,
  pistes,
  neuf,
  numeros,
  image,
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
    joue = (p: Piste) => {
      const m = leMorceau(morceaux, p);
      return m?.j ? m : undefined;
    };
  const toucher = (p: Piste) => {
    setMessage("");
    const la = joue(p),
      cle = cleDe(p);
    if (la) {
      if (neufs[cle] != la.id) return setMessage("Tu le joues déjà : change-le depuis sa fiche.");
      oterDUnCote([la.id], "joue");
      const { [cle]: _, ...reste } = neufs;
      return setNeufs(reste);
    }
    const id = ajouterLeMorceau(p, "joue", { i: instrument, n: niveau });
    if (image) connaitreLImage(enOeuvre({ id, t: p.t, par: p.par }), image);
    setNeufs({ ...neufs, [cle]: id });
  };
  const n = Object.keys(neufs).length;
  return (
    <>
      {tete}
      <span className="lab">{tr("Ceux que je touche")}</span>
      <Niveaux valeur={niveau} choisir={setNiveau} />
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
              if (!joue(p)) toucher(p);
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
          aria-pressed={!!joue(p)}
          onClick={() => toucher(p)}
        >
          {numeros && !mot && !aLaMain.length && <small>{i + 1}</small>}
          <span>
            {p.t}
            {!numeros && <small>{p.par}</small>}
          </span>
          <Coche oui={!!joue(p)} />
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
