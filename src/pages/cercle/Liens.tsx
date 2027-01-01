import { useState } from "react";
import { Bouton } from "../../composants/Base";
import { finirAvecEntree, Saisie } from "../../composants/Saisie";
import {
  basculerLeParent,
  direLeLien,
  familleDe,
  generations,
  MOI,
  mettreEnCouple,
  type Famille,
} from "../../outils/famille";
import { journal, modifier, useJournal, type Couple } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { memeNom, simplifier } from "../../outils/recit";

const nom = (id: string) => (id == MOI ? frEn("Moi", "Me") : id);

/** Ses parents, ses couples et ses enfants. Le reste se déduit, et se montre dessous. */
export function Liens({ id }: { id: string }) {
  const j = useJournal(),
    f = familleDe(j),
    couples = f.couples(id),
    enfants = f.enfants(id),
    parents = f.parents(id),
    [ajout, setAjout] = useState(""),
    /** L'autre parent d'un enfant, s'il n'est pas seul. */
    autreDe = (e: string) => f.parents(e).find(p => p != id),
    groupes = [...new Set([...couples.map(c => c.avec), ...enfants.map(autreDe)])],
    moi = id == MOI;
  const fermer = () => setAjout("");
  const relier = (enfant: string, autre?: string) => {
    basculerLeParent(enfant, id);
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
            aria-label={nom(p) + ", " + tr("enlever")}
            onClick={() => basculerLeParent(id, p)}
          >
            {nom(p)} ×
          </Bouton>
        ))}
        {parents.length < 2 && (
          <Plus
            nom="Ajouter un parent"
            ouvert={ajout == "parent"}
            ouvrir={() => setAjout(ajout == "parent" ? "" : "parent")}
          />
        )}
      </div>
      {ajout == "parent" && (
        <ChoisirQuelquun
          f={f}
          sauf={[id, ...parents, ...enfants]}
          fermer={fermer}
          choisir={p => basculerLeParent(id, p)}
        />
      )}
      <span className="lab">{tr("En couple avec")}</span>
      {couples.map(c => (
        <UnCouple key={c.avec} id={id} couple={c} />
      ))}
      <div className="chips">
        <Plus
          nom="Ajouter un couple"
          ouvert={ajout == "couple"}
          ouvrir={() => setAjout(ajout == "couple" ? "" : "couple")}
        />
      </div>
      {ajout == "couple" && (
        <ChoisirQuelquun
          f={f}
          sauf={[id, ...parents, ...enfants, ...couples.map(c => c.avec)]}
          fermer={fermer}
          choisir={p => mettreEnCouple(id, p, {})}
        />
      )}
      {(groupes.length ? groupes : [undefined]).map(autre => {
        const cle = "enfant|" + (autre ?? "");
        return (
          <div key={cle}>
            <span className="lab">
              {autre
                ? (moi
                    ? frEn("Mes enfants avec ", "My children with ")
                    : frEn("Ses enfants avec ", "Their children with ")) + nom(autre)
                : tr(moi ? "Mes enfants" : "Ses enfants")}
            </span>
            <div className="chips">
              {enfants
                .filter(e => autreDe(e) == autre)
                .map(e => (
                  <Bouton
                    key={e}
                    classe="chip"
                    actif
                    aria-label={nom(e) + ", " + tr("enlever")}
                    onClick={() => basculerLeParent(e, id)}
                  >
                    {nom(e)} ×
                  </Bouton>
                ))}
              <Plus nom="Ajouter un enfant" ouvert={ajout == cle} ouvrir={() => setAjout(ajout == cle ? "" : cle)} />
            </div>
            {ajout == cle && (
              <ChoisirQuelquun
                f={f}
                sauf={[id, autre ?? "", ...parents, ...enfants, ...couples.map(c => c.avec)].filter(
                  x => f.parents(x).length < 2 || x == id,
                )}
                complets
                fermer={fermer}
                choisir={e => relier(e, autre)}
              />
            )}
          </div>
        );
      })}
      <Deduits f={f} id={id} />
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
      aria-label={nom(c.avec) + ", " + tr(texte)}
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
        aria-label={nom(c.avec) + ", " + tr("enlever")}
        onClick={() => mettreEnCouple(id, c.avec, null)}
      >
        {nom(c.avec)} ×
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

/** Quelqu'un du Cercle, ou quelqu'un de nouveau. */
function ChoisirQuelquun({
  f,
  sauf,
  complets,
  choisir,
  fermer,
}: {
  f: Famille;
  sauf: string[];
  /** Écarte ceux qui ont déjà leurs deux parents. */
  complets?: boolean;
  choisir: (id: string) => void;
  fermer: () => void;
}) {
  const [voulu, setVoulu] = useState(""),
    mot = simplifier(voulu).trim(),
    gens = [...f.gens.entries()]
      .filter(([id]) => !sauf.includes(id) && (!complets || f.parents(id).length < 2))
      .filter(([id]) => !mot || simplifier(nom(id)).includes(mot))
      // La famille d'abord : c'est elle qu'on relie.
      .sort(
        ([, a], [, b]) => +!(a?.rel ?? "Famille").startsWith("Famille") - +!(b?.rel ?? "Famille").startsWith("Famille"),
      )
      .slice(0, 10),
    pris = [...f.gens.keys()].some(id => memeNom(id, voulu.trim()));
  const prendre = (id: string) => {
    choisir(id);
    fermer();
  };
  const ajouter = (g: "f" | "h") => {
    const name = voulu.trim();
    modifier(j => void (j.people ??= []).push({ name, rel: "Famille éloignée", g }));
    choisir(name);
    // Un arrière-grand-parent est dans l'arbre, pas sur la carte des gens de ma vie.
    modifier(j => {
      if ((generations(familleDe(j)).get(name) ?? 0) < -2) j.people!.find(p => p.name == name)!.cache = true;
    });
    fermer();
  };
  return (
    <div className="choisir-quelquun">
      <Saisie
        autoFocus
        valeur={voulu}
        saisir={setVoulu}
        placeholder={tr("Un prénom, connu ou nouveau")}
        aria-label={tr("Un prénom, connu ou nouveau")}
      />
      <div className="chips">
        {gens.map(([id]) => (
          <Bouton key={id} classe="chip" onClick={() => prendre(id)}>
            {nom(id)}
          </Bouton>
        ))}
      </div>
      {mot && !pris && (
        <div className="chips">
          <Bouton onClick={() => ajouter("f")}>
            {frEn(`Ajouter ${voulu.trim()} (elle)`, `Add ${voulu.trim()} (she)`)}
          </Bouton>
          <Bouton onClick={() => ajouter("h")}>
            {frEn(`Ajouter ${voulu.trim()} (lui)`, `Add ${voulu.trim()} (he)`)}
          </Bouton>
        </div>
      )}
      {mot && pris && (
        <small>{tr("Quelqu'un porte déjà ce prénom. Si c'est une autre personne, ajoute son nom : Marie Roux.")}</small>
      )}
    </div>
  );
}

/** Ce que l'arbre a compris : ses frères et sœurs, et ce que chacun est pour moi. */
function Deduits({ f, id }: { f: Famille; id: string }) {
  const proches = new Set<string>();
  for (const p of f.parents(id)) {
    for (const x of f.enfants(p)) if (x != id) proches.add(x);
    for (const g of f.parents(p)) for (const x of f.enfants(g)) if (x != p) proches.add(x);
    for (const c of f.couples(p)) if (!f.parents(id).includes(c.avec)) proches.add(c.avec);
  }
  for (const e of f.enfants(id)) for (const x of f.enfants(e)) proches.add(x);
  const phrases = [...proches].slice(0, 8).map(x => {
    const lien = direLeLien(f, id, x);
    return lien && nom(x) + frEn(" : ", ": ") + lien[0].toLowerCase() + lien.slice(1);
  });
  if (id != MOI) {
    const pourMoi = direLeLien(f, MOI, id);
    if (pourMoi) phrases.unshift(nom(id) + frEn(" : ", ": ") + pourMoi[0].toLowerCase() + pourMoi.slice(1));
  }
  if (!phrases.some(Boolean)) return null;
  return (
    <>
      <span className="lab">{tr("Déduit tout seul")}</span>
      <p className="deduits">
        {phrases.filter(Boolean).map(p => (
          <span key={p as string}>{p}</span>
        ))}
      </p>
    </>
  );
}
