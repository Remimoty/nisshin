import { Bouton } from "../../composants/Base";
import { ageDe, direLAge, prochainAnniversaire } from "../../outils/anniversaires";
import { jourEcrit } from "../../outils/dates";
import { direLeLien, familleDe, MOI, pourMoi } from "../../outils/famille";
import { useJournal, type Journal, type Personne } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { lienDe, nomDuLien } from "../../outils/liens";
import { direLaNaissance } from "./Ages";
import { Rond } from "./Rond";
import { Suppositions } from "./Suppositions";

/** Le dernier jour où je l'ai vue ou appelée ; un message ne compte pas. */
function derniereFois(j: Journal, nom: string) {
  return Object.keys(j.meet ?? {})
    .filter(jour => j.meet![jour].some(v => v.name == nom && v.how != "Message"))
    .sort()
    .at(-1);
}

/** Tout ce qu'on sait de quelqu'un, à lire. Ce qui est vide ne se montre pas. */
export function VoirPersonne({
  personne: p,
  ouvrir,
  modifier,
  corriger,
  fermer,
}: {
  personne: Personne;
  ouvrir: (id: string) => void;
  modifier: () => void;
  /** Droit à ses liens, pour en corriger un. */
  corriger: () => void;
  fermer: () => void;
}) {
  const j = useJournal(),
    f = familleDe(j),
    vu = derniereFois(j, p.name),
    prochain = p.anniv && !p.mort ? prochainAnniversaire(p.anniv) : null,
    age = ageDe(p),
    faits: [string, string | undefined][] = [
      ["Naissance", direLaNaissance(p)],
      ["Lieu de naissance", p.lieu],
      ["Décès", p.mort && (p.mort.length == 10 ? jourEcrit(p.mort) + " " + p.mort.slice(0, 4) : p.mort)],
      ["Nom de naissance", p.nn],
      ["Métier", p.metier],
      [
        "Anniversaire",
        prochain
          ? prochain.dans
            ? (age && p.anniv!.length > 5 ? frEn(`${age.ans + 1} ans `, `${age.ans + 1} `) : "") +
              frEn(
                `dans ${prochain.dans} jour${prochain.dans > 1 ? "s" : ""}`,
                `in ${prochain.dans} day${prochain.dans > 1 ? "s" : ""}`,
              )
            : tr("aujourd'hui")
          : undefined,
      ],
      ["Vu pour la dernière fois", vu && jourEcrit(vu)],
      ["Depuis quand", p.since && tr(p.since)],
      ["Contexte de la rencontre", p.ctx && tr(p.ctx)],
    ],
    proches = [
      ...f.couples(p.name).map(c => ({
        id: c.avec,
        suite: c.de ? (c.fini ? ` · ${c.de} – ${c.a ?? "?"}` : frEn(`, depuis ${c.de}`, `, since ${c.de}`)) : "",
      })),
      ...f.parents(p.name).map(id => ({ id, suite: "" })),
      ...f.fratrie(p.name).map(id => ({ id, suite: "" })),
      ...f.enfants(p.name).map(id => ({ id, suite: "" })),
    ];
  return (
    <>
      <div className="tete-de-personne">
        <Rond personne={p} grand />
        <div>
          <h3>{p.name + (p.nom && !p.name.includes(p.nom) ? " " + p.nom : "")}</h3>
          <small>{[pourMoi(f, p) || nomDuLien(lienDe(p)), direLAge(p)].filter(Boolean).join(" · ")}</small>
        </div>
      </div>
      {faits.some(([, x]) => x) && (
        <dl className="faits-de-personne">
          {faits.map(
            ([nom, x]) =>
              x && (
                <div key={nom}>
                  <dt>{tr(nom)}</dt>
                  <dd>{x}</dd>
                </div>
              ),
          )}
        </dl>
      )}
      {p.marks && (
        <>
          <span className="lab">{tr("Moments marquants")}</span>
          <p>{p.marks}</p>
        </>
      )}
      {proches.length > 0 && <span className="lab">{tr("Sa famille")}</span>}
      {proches.map(({ id, suite }) => {
        const x = f.gens.get(id);
        return (
          <button key={id} type="button" className="ligne-de-personne" onClick={() => ouvrir(id)}>
            <Rond personne={x && id != MOI ? x : { name: frEn("Moi", "Me"), rel: "Famille proche" }} />
            <span>
              {id == MOI ? frEn("Moi", "Me") : id}
              <small>{direLeLien(f, p.name, id) + suite}</small>
            </span>
            <em>{x && direLAge(x)}</em>
          </button>
        );
      })}
      <Suppositions f={f} id={p.name} />
      {proches.length > 0 && (
        <Bouton classe="lien-discret" onClick={corriger}>
          {tr("Un lien est faux ?")}
        </Bouton>
      )}
      <div className="chips fin">
        <Bouton onClick={modifier}>{tr("Modifier")}</Bouton>
        <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
      </div>
    </>
  );
}
