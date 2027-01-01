import { useState } from "react";
import { Bouton } from "../../composants/Base";
import { Fantome, useGlisser } from "../../composants/Glisser";
import { finirAvecEntree } from "../../composants/Saisie";
import {
  basculerLeParent,
  enfantDe,
  familleDe,
  generations,
  MOI,
  mettreEnCouple,
  mettreEnFratrie,
  partager,
  possibleEnFratrie,
} from "../../outils/famille";
import { journal, useJournal, type Couple } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { ChoisirQuelquun, nomDe } from "./Choisir";
import { Suppositions } from "./Suppositions";

/** Ce que reçoit une zone d'enfants : « avec|Thomas », ou « avec| » quand l'autre parent n'est pas dit. */
const AVEC = "avec|";

/** Ses parents, ses frères et sœurs, ses couples et ses enfants. Oncles, cousins et grands-parents se déduisent sans rien demander. */
export function Liens({ id }: { id: string }) {
  const j = useJournal(),
    f = familleDe(j),
    couples = f.couples(id),
    enfants = f.enfants(id),
    parents = f.parents(id),
    fratrie = f.fratrie(id),
    [ajout, setAjout] = useState(""),
    /** Le frère ou la sœur dont on précise les parents. */
    [precise, setPrecise] = useState(""),
    /** L'autre parent d'un enfant, s'il n'est pas seul. */
    autreDe = (e: string) => f.parents(e).find(p => p != id),
    seuls = enfants.filter(e => !autreDe(e)),
    groupes: (string | undefined)[] = [
      ...new Set([...couples.map(c => c.avec), ...enfants.flatMap(e => autreDe(e) ?? [])]),
    ],
    moi = id == MOI,
    rel = generations(f).has(id) ? undefined : f.gens.get(id)?.rel,
    fermer = () => setAjout(""),
    basculer = (cle: string) => setAjout(ajout == cle ? "" : cle);
  if (seuls.length || !groupes.length) groupes.push(undefined);
  const glisser = useGlisser(
    (enfant, cible) => enfantDe(enfant, [id, cible.slice(AVEC.length)].filter(Boolean)),
    (enfant, cible) => cible.startsWith(AVEC) && cible != AVEC + (autreDe(enfant) ?? "") && cible != AVEC + enfant,
  );
  const relier = (enfant: string, autre?: string) => {
    if (!familleDe(journal()).parents(enfant).includes(id)) basculerLeParent(enfant, id);
    if (autre && !familleDe(journal()).parents(enfant).includes(autre)) basculerLeParent(enfant, autre);
  };
  return (
    <div className="liens-de-famille">
      <span className="lab">{tr(moi ? "Mes parents" : "Ses parents")}</span>
      <div className="chips">
        {parents.map(p => (
          <Bouton
            key={p}
            classe="chip"
            actif
            aria-label={nomDe(p) + ", " + tr("enlever")}
            onClick={() => basculerLeParent(id, p)}
          >
            {nomDe(p)} ×
          </Bouton>
        ))}
        {parents.length < 2 && (
          <Plus nom="Ajouter un parent" ouvert={ajout == "parent"} ouvrir={() => basculer("parent")} />
        )}
      </div>
      {ajout == "parent" && parents.length < 2 && (
        <ChoisirQuelquun
          f={f}
          rel={rel}
          sauf={[id, ...parents, ...enfants, ...fratrie]}
          fermer={fermer}
          choisir={p => basculerLeParent(id, p)}
        />
      )}
      <span className="lab">{tr(moi ? "Mes frères et sœurs" : "Ses frères et sœurs")}</span>
      <div className="chips">
        {fratrie.map(x => (
          <Bouton
            key={x}
            classe="chip"
            actif
            aria-expanded={precise == x}
            onClick={() => setPrecise(precise == x ? "" : x)}
          >
            {nomDe(x)}
          </Bouton>
        ))}
        <Plus nom="Ajouter un frère ou une sœur" ouvert={ajout == "fratrie"} ouvrir={() => basculer("fratrie")} />
      </div>
      {fratrie.includes(precise) && (
        <div className="chips precise">
          {parents.length == 2 && (
            <>
              <Bouton
                classe="chip"
                actif={parents.every(p => f.parents(precise).includes(p))}
                onClick={() => partager(id, precise, parents)}
              >
                {tr("Mêmes parents")}
              </Bouton>
              {parents.map(p => (
                <Bouton
                  key={p}
                  classe="chip"
                  actif={f.parents(precise).includes(p) && !parents.every(x => f.parents(precise).includes(x))}
                  onClick={() => partager(id, precise, [p])}
                >
                  {frEn("Seulement ", "Only ") + nomDe(p)}
                </Bouton>
              ))}
            </>
          )}
          <Bouton
            classe="chip"
            onClick={() => {
              partager(id, precise, []);
              setPrecise("");
            }}
          >
            {tr("Enlever")}
          </Bouton>
        </div>
      )}
      {ajout == "fratrie" && (
        <ChoisirQuelquun
          f={f}
          rel={rel}
          sauf={[...f.gens.keys()].filter(x => x == id || fratrie.includes(x) || !possibleEnFratrie(f, id, x))}
          fermer={fermer}
          choisir={x => mettreEnFratrie(id, x)}
        />
      )}
      <span className="lab">{tr("En couple avec")}</span>
      {couples.map(c => (
        <UnCouple key={c.avec} id={id} couple={c} />
      ))}
      <div className="chips">
        <Plus nom="Ajouter un couple" ouvert={ajout == "couple"} ouvrir={() => basculer("couple")} />
      </div>
      {ajout == "couple" && (
        <ChoisirQuelquun
          f={f}
          rel={rel}
          unSeul
          sauf={[id, ...parents, ...enfants, ...fratrie, ...couples.map(c => c.avec)]}
          fermer={fermer}
          choisir={p => mettreEnCouple(id, p, {})}
        />
      )}
      <span className="lab">{tr(moi ? "Mes enfants" : "Ses enfants")}</span>
      {groupes.map(autre => {
        const cle = "enfant|" + (autre ?? ""),
          zone = AVEC + (autre ?? ""),
          seul = groupes.length == 1;
        return (
          <div
            key={cle}
            className={
              "zone-d-enfants" +
              (seul && !autre ? " seule" : "") +
              (glisser.tenu && !seul ? " attend" : "") +
              (glisser.cible == zone ? " visee" : "")
            }
            data-cible={zone}
          >
            {(autre || !seul) && (
              <b>
                {autre
                  ? frEn("Avec ", "With ") + (autre == MOI ? frEn("moi", "me") : autre)
                  : tr("Autre parent pas encore dit")}
              </b>
            )}
            <div className="chips">
              {enfants
                .filter(e => autreDe(e) == autre)
                .map(e => (
                  <Bouton
                    key={e}
                    classe={"chip" + (seul ? "" : " se-glisse") + (glisser.tenu?.id == e ? " parti" : "")}
                    actif
                    aria-label={nomDe(e) + ", " + tr("enlever")}
                    onClick={() => basculerLeParent(e, id)}
                    {...(!seul && glisser.saisir(e, "aussitot"))}
                  >
                    {nomDe(e)} ×
                  </Bouton>
                ))}
              <Plus nom="Ajouter un enfant" ouvert={ajout == cle} ouvrir={() => basculer(cle)} />
            </div>
            {ajout == cle && (
              <ChoisirQuelquun
                f={f}
                rel={rel}
                sauf={[id, autre ?? "", ...parents, ...enfants, ...couples.map(c => c.avec), ...fratrie]}
                incomplets
                fermer={fermer}
                choisir={e => relier(e, autre)}
              />
            )}
          </div>
        );
      })}
      {groupes.length > 1 && enfants.length > 0 && (
        <small>{tr("Un enfant est au mauvais endroit ? Glisse-le dans l'autre cadre.")}</small>
      )}
      <Suppositions f={f} id={id} />
      <Fantome tenu={glisser.tenu}>
        <span className="chip on">{nomDe(glisser.tenu?.id ?? "")}</span>
      </Fantome>
    </div>
  );
}

const Plus = ({ nom, ouvert, ouvrir }: { nom: string; ouvert: boolean; ouvrir: () => void }) => (
  <Bouton classe="chip" aria-label={tr(nom)} aria-expanded={ouvert} onClick={ouvrir}>
    +
  </Bouton>
);

function UnCouple({ id, couple: c }: { id: string; couple: Couple }) {
  const annee = (cle: "de" | "a", texte: string) => (
    <input
      type="number"
      inputMode="numeric"
      min={1700}
      max={2100}
      placeholder={tr(texte)}
      aria-label={nomDe(c.avec) + ", " + tr(texte)}
      {...finirAvecEntree}
      value={c[cle] ?? ""}
      onChange={e => mettreEnCouple(id, c.avec, { [cle]: +e.target.value || undefined })}
    />
  );
  return (
    <div className="un-couple">
      <Bouton
        classe="chip"
        actif
        aria-label={nomDe(c.avec) + ", " + tr("enlever")}
        onClick={() => mettreEnCouple(id, c.avec, null)}
      >
        {nomDe(c.avec)} ×
      </Bouton>
      {annee("de", "Depuis")}
      {c.fini && annee("a", "Jusqu'en")}
      <Bouton
        classe="chip"
        actif={c.fini}
        onClick={() => mettreEnCouple(id, c.avec, { fini: !c.fini, ...(c.fini && { a: undefined }) })}
      >
        {tr("Séparés")}
      </Bouton>
    </div>
  );
}
