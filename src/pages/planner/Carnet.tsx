import { useEffect, useEffectEvent, useState } from "react";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Heure } from "../../composants/Heure";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import { ajouterALAgenda, peutAjouter } from "../../outils/agenda";
import { aCharge, garderLeSoin, oterLeSoin, sert, somme } from "../../outils/budget";
import {
  aRefaire,
  aRefaireBientot,
  aVenir,
  domainesDe,
  ignorerLeRepere,
  nomDuDomaine,
  plusRecent,
  prosDe,
  relireLesSoins,
  soinDuRepere,
  useReperes,
} from "../../outils/carnet";
import { aujourdhui, enJour, heureEtMinute, nomDuMois } from "../../outils/dates";
import { useJournal, type Soin } from "../../outils/journal";
import { enPhrase, frEn, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { ouvrirReglage } from "../../outils/navigation";
import { montre } from "../../outils/panneaux";
import { nouvelIdentifiant } from "../../outils/planner";
import { rappelsPossibles, reglerLesRappels, useRappels } from "../../outils/rappels";
import { lireMontant } from "../../outils/releve";
import { telephone } from "../../outils/telephone";
import { Bascule } from "../reglages/Menu";
import { enEuros } from "./Budget";
import { EnTeteDePartie } from "./Planner";

const rendezVous = (n: number) => frEn(`${n} rendez-vous`, `${n} appointment${n > 1 ? "s" : ""}`);
const vide = (d = ""): Soin => ({ id: nouvelIdentifiant(), j: aujourdhui(), d });

/** Le carnet de santé : ce qui vient, ce qui est à refaire, puis tout, par domaine. */
export function Carnet() {
  const j = useJournal(),
    soins = j.plan?.soins ?? [],
    reperes = useReperes(),
    { sante } = useRappels(),
    [domaine, setDomaine] = useGarde("domaine du carnet", ""),
    [fiche, setFiche] = useState<Soin | null>(null),
    viennent = aVenir(soins),
    refaire = aRefaireBientot(soins),
    domaines = domainesDe(soins)
      .map(d => ({ d, ceux: soins.filter(s => s.d == d).sort(plusRecent) }))
      .filter(({ ceux }) => ceux.length);
  // L'agenda a pu changer pendant qu'on y était.
  const relire = useEffectEvent(() => document.hidden || relireLesSoins());
  useEffect(() => {
    const revenir = () => relire();
    revenir();
    document.addEventListener("visibilitychange", revenir);
    return () => document.removeEventListener("visibilitychange", revenir);
  }, []);
  const volet = fiche && <Fiche key={fiche.id} depart={fiche} fermer={() => setFiche(null)} />,
    ici = domaines.find(({ d }) => d == domaine);
  if (ici)
    return (
      <>
        <UnDomaine {...ici} fermer={() => setDomaine("")} ouvrir={setFiche} />
        {volet}
      </>
    );
  return (
    <>
      <EnTeteDePartie titre="Carnet de santé" />
      {!soins.length && !reperes.length && (
        <p>
          {tr(
            "Tes rendez-vous de santé, au même endroit. Commence par le dernier de chaque domaine, sans remonter plus loin.",
          )}
        </p>
      )}
      {reperes.length > 0 && (
        <div className="g panel" style={teinte("#5b7fd6")}>
          <h3>{tr("Repérés dans ton agenda")}</h3>
          {reperes.map(r => (
            <div key={r.cle} className="soin">
              <Jour jour={r.j} />
              <span>
                {r.titre}
                <small>{[nomDuDomaine(r.d), r.p, r.h].filter(Boolean).join(" · ")}</small>
                <span className="chips">
                  <Bouton classe="chip on" onClick={() => setFiche(soinDuRepere(r))}>
                    {tr("Ajouter")}
                  </Bouton>
                  <Bouton classe="chip" onClick={() => ignorerLeRepere(r)}>
                    {tr("Ignorer")}
                  </Bouton>
                </span>
              </span>
            </div>
          ))}
        </div>
      )}
      {viennent.length > 0 && (
        <div className="g panel">
          <h3>{tr("À venir")}</h3>
          {viennent.map(s => (
            <Ligne key={s.id} s={s} titre={nomDuDomaine(s.d)} sous={[s.p, s.h]} ouvrir={() => setFiche(s)} />
          ))}
        </div>
      )}
      {refaire.length > 0 && (
        <div className="g panel" style={teinte("#c9973f")}>
          <h3>{tr("À refaire bientôt")}</h3>
          {refaire.map(({ s, quand }) => (
            <button
              key={s.id}
              type="button"
              className="soin"
              onClick={() => setFiche({ ...vide(s.d), ...(s.p && { p: s.p }), ...(s.dans && { dans: s.dans }) })}
            >
              <Jour jour={quand} />
              <span>
                {nomDuDomaine(s.d)}
                <small>
                  {[s.p, frEn("dernier : ", "last: ") + enPhrase(nomDuMois(s.j.slice(0, 7)))]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
      {domaines.length > 0 && (
        <div className="g panel lignes">
          <h3>{tr("Par domaine")}</h3>
          {domaines.map(({ d, ceux }) => {
            const faits = ceux.filter(s => s.j < aujourdhui());
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDomaine(d);
                  scrollTo(0, 0);
                }}
              >
                <span>
                  {nomDuDomaine(d)}
                  <small>
                    {[
                      rendezVous(ceux.length),
                      faits[0] && frEn("dernier en ", "last in ") + enPhrase(nomDuMois(faits[0].j.slice(0, 7))),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <Bouton classe="btn wide start" onClick={() => setFiche(vide())}>
        {tr("Noter un rendez-vous")}
      </Bouton>
      {soins.length > 0 && (
        <>
          {rappelsPossibles && aRefaire(soins).length > 0 && (
            <Bascule
              nom="Me rappeler ce qui est à refaire"
              aide="Une notification le jour venu, puis une par semaine pendant un mois. Sur l'écran verrouillé, Android peut la montrer."
              actif={!!sante}
              basculer={oui => reglerLesRappels({ sante: oui }, j)}
            />
          )}
          {telephone?.copieLieu() && telephone.copieChiffree() == "non" && (
            <div className="sans-mot-de-passe">
              <p>
                <small>{tr("Ta copie contient aussi ce carnet, et elle n'a pas de mot de passe.")}</small>
              </p>
              <Bouton classe="chip" onClick={() => ouvrirReglage("Mot de passe de la copie", "Données")}>
                {tr("En mettre un")}
              </Bouton>
            </div>
          )}
        </>
      )}
      {volet}
    </>
  );
}

/** Le jour en grand, le mois dessous ; l'année seulement si ce n'est pas celle-ci. */
function Jour({ jour }: { jour: string }) {
  const mois = new Date(jour + "T12:00").toLocaleDateString(document.documentElement.lang || "fr", { month: "short" }),
    annee = jour.slice(0, 4);
  return (
    <span className="jour-du-soin">
      <b>{+jour.slice(8)}</b>
      {mois}
      {annee != aujourdhui().slice(0, 4) && <small>{annee}</small>}
    </span>
  );
}

const Ligne = ({
  s,
  titre,
  sous,
  ouvrir,
}: {
  s: Soin;
  titre: string;
  sous: (string | undefined)[];
  ouvrir: () => void;
}) => (
  <button type="button" className="soin" onClick={ouvrir}>
    <Jour jour={s.j} />
    <span>
      {titre}
      <small>{sous.filter(Boolean).join(" · ")}</small>
    </span>
    {!!s.n && <span className="prix">{enEuros(s.n)}</span>}
  </button>
);

/** Tout un domaine, professionnel par professionnel. */
function UnDomaine({
  d,
  ceux,
  fermer,
  ouvrir,
}: {
  d: string;
  ceux: Soin[];
  fermer: () => void;
  ouvrir: (s: Soin) => void;
}) {
  const faits = ceux.filter(s => s.j <= aujourdhui()),
    paye = somme(faits.map(s => ({ n: s.n ?? 0 }))),
    rendu = somme(faits.map(s => ({ n: s.r ?? 0 }))),
    pros = [...prosDe(ceux, d), ...(ceux.some(s => !s.p) ? [""] : [])];
  return (
    <>
      <EnTeteDePartie titre={nomDuDomaine(d)} retour={fermer} />
      <div className="g panel bilan-des-soins">
        {(
          [
            [String(faits.length), "rendez-vous"],
            [enEuros(paye), "payés"],
            [enEuros(rendu), "remboursés"],
          ] as const
        ).map(([n, nom]) => (
          <span key={nom}>
            <b>{n}</b>
            <small>{tr(nom)}</small>
          </span>
        ))}
      </div>
      {pros.map(p => (
        <div key={p} className="g panel">
          <h3>{p || tr("Sans nom")}</h3>
          {ceux
            .filter(s => (s.p ?? "") == p)
            .map(s => (
              <Ligne
                key={s.id}
                s={s}
                titre={
                  s.j > aujourdhui()
                    ? tr("À venir")
                    : s.x?.split("\n")[0] ||
                      rendezVous(1)
                        .replace(/^1 /, "")
                        .replace(/^./, l => l.toUpperCase())
                }
                sous={[s.h]}
                ouvrir={() => ouvrir(s)}
              />
            ))}
        </div>
      ))}
      <Bouton classe="btn wide start" onClick={() => ouvrir({ ...vide(d), ...(pros[0] && { p: pros[0] }) })}>
        {tr("Noter un rendez-vous")}
      </Bouton>
    </>
  );
}

const DELAIS = [
  [3, "3 mois", "3 months"],
  [6, "6 mois", "6 months"],
  [12, "1 an", "1 year"],
  [24, "2 ans", "2 years"],
] as const;

/** Un rendez-vous : le domaine et la date suffisent. */
function Fiche({ depart, fermer }: { depart: Soin; fermer: () => void }) {
  const j = useJournal(),
    soins = j.plan?.soins ?? [],
    connu = soins.some(s => s.id == depart.id),
    budget = montre(j, "planner") && montre(j, "plBudget") && sert(j.plan),
    [s, setS] = useState<Soin>(() => ({ ...depart, ...(!connu && budget && { b: true }) })),
    [sien, setSien] = useState(false),
    [nouveau, setNouveau] = useState(false),
    [sur, setSur] = useState(false),
    pros = prosDe(soins, s.d),
    domaines = domainesDe(soins),
    changer = (partie: Partial<Soin>) => setS({ ...s, ...partie }),
    montant = (x: string) => Math.abs(lireMontant(x) ?? 0) || undefined,
    bon = !!s.d.trim();
  const garder = () => {
    const { h, p, n, r, x, dans, b, a } = s;
    garderLeSoin({
      ...{ id: s.id, j: s.j, d: s.d.trim() },
      ...(h && { h }),
      ...(p?.trim() && { p: p.trim() }),
      ...(n && { n }),
      ...(r && { r }),
      ...(x?.trim() && { x: x.trim() }),
      ...(dans && { dans }),
      ...(b && { b }),
      ...(a && { a }),
    });
    relireLesSoins();
    fermer();
  };
  return (
    <Volet fermer={fermer} style={teinte("#2a9d8f")}>
      <h3>{tr(connu ? "Mon rendez-vous" : "Nouveau rendez-vous")}</h3>
      <span className="lab">{tr("Domaine")}</span>
      <div className="chips">
        {domaines.map(d => (
          <Bouton
            key={d}
            classe="chip"
            actif={!sien && s.d == d}
            onClick={() => {
              setSien(false);
              setNouveau(false);
              changer({ d, p: s.d == d ? s.p : undefined });
            }}
          >
            {nomDuDomaine(d)}
          </Bouton>
        ))}
        <Bouton
          classe="chip"
          actif={sien}
          onClick={() => {
            setSien(true);
            changer({ d: "", p: undefined });
          }}
        >
          {tr("+ Le mien")}
        </Bouton>
      </div>
      {sien && (
        <Saisie
          autoFocus
          valeur={s.d}
          saisir={d => changer({ d })}
          placeholder={tr("Podologue")}
          aria-label={tr("Mon domaine")}
        />
      )}
      <span className="lab">{tr("Professionnel (facultatif)")}</span>
      {pros.length > 0 && (
        <div className="chips">
          {pros.map(p => (
            <Bouton
              key={p}
              classe="chip"
              actif={!nouveau && s.p == p}
              onClick={() => {
                setNouveau(false);
                changer({ p: s.p == p && !nouveau ? undefined : p });
              }}
            >
              {p}
            </Bouton>
          ))}
          <Bouton
            classe="chip"
            actif={nouveau}
            onClick={() => {
              setNouveau(!nouveau);
              changer({ p: undefined });
            }}
          >
            {tr("+ Nouveau")}
          </Bouton>
        </div>
      )}
      {(nouveau || !pros.length) && (
        <Saisie
          valeur={s.p}
          saisir={p => changer({ p })}
          placeholder={tr("Son nom")}
          aria-label={tr("Nom du professionnel")}
        />
      )}
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Date")}</span>
          <input type="date" value={s.j} onChange={e => e.target.value && changer({ j: e.target.value })} />
        </label>
        <div>
          <span className="lab">{tr("Heure")}</span>
          <Heure nom={tr("Heure")} valeur={s.h} saisir={h => changer({ h: h || undefined })} />
        </div>
      </div>
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Prix")}</span>
          <Saisie inputMode="decimal" valeur={s.n ?? ""} saisir={x => changer({ n: montant(x) })} placeholder="55 €" />
        </label>
        <label>
          <span className="lab">{tr("Remboursé")}</span>
          <Saisie inputMode="decimal" valeur={s.r ?? ""} saisir={x => changer({ r: montant(x) })} placeholder="15 €" />
        </label>
      </div>
      {budget && !!s.n && (
        <Bouton classe="bascule" role="switch" aria-checked={!!s.b} onClick={() => changer({ b: !s.b })}>
          <span>
            {tr("Compter dans mon budget")}
            <small>
              {s.j > aujourdhui()
                ? frEn(`${enEuros(aCharge(s))}, le jour venu`, `${enEuros(aCharge(s))}, on the day`)
                : frEn(
                    `${enEuros(aCharge(s))} en santé, une seule fois`,
                    `${enEuros(aCharge(s))} in health, only once`,
                  )}
            </small>
          </span>
          <i />
        </Bouton>
      )}
      <label className="question">
        <span className="lab">{tr("À retenir (facultatif)")}</span>
        <Saisie
          type="zone"
          lignes={2}
          valeur={s.x}
          saisir={x => changer({ x })}
          placeholder={tr("Étirements à faire le soir")}
        />
      </label>
      <span className="lab">{tr("À refaire dans")}</span>
      <Choix
        options={DELAIS.map(([n, fr, en]) => [n, frEn(fr, en)] as const)}
        valeur={s.dans as (typeof DELAIS)[number][0]}
        choisir={dans => changer({ dans: s.dans == dans ? undefined : dans })}
      />
      <div className="chips fin">
        <Bouton disabled={!bon} onClick={garder}>
          {tr("Enregistrer")}
        </Bouton>
        {bon && !s.a && peutAjouter() && s.j + (s.h ?? "24") > enJour(new Date()) + heureEtMinute(Date.now()) && (
          <Bouton
            onClick={() => {
              garder();
              ajouterALAgenda([nomDuDomaine(s.d.trim()), s.p?.trim()].filter(Boolean).join(" · "), s.j, s.h);
            }}
          >
            {tr("Mettre dans mon agenda")}
          </Bouton>
        )}
        {connu && (
          <Bouton
            onClick={() => {
              if (!sur) return setSur(true);
              oterLeSoin(depart);
              relireLesSoins();
              fermer();
            }}
          >
            {tr(sur ? "Confirmer la suppression" : "Supprimer")}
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
