import { useEffect, useState } from "react";
import { Bouton, Choix, Message, teinte } from "../../composants/Base";
import { Dessin } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { Calligraphie } from "../../composants/Pinceau";
import { Volet } from "../../composants/Volet";
import { AFFIRMATIONS } from "../../donnees/affirmations";
import { relire, type Faute } from "../../outils/francais";
import {
  couper,
  estJaponais,
  SAIT_TRADUIRE,
  traduire,
  useTraducteur,
  verifierLeTraducteur,
} from "../../outils/japonais";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { japonais, phraseRare, reglerLaPhrase, traduite } from "../../outils/phrases";
import { planifier } from "../../outils/planner";
import { EnTeteDePartie } from "./Planner";

const TOUTES = "Toutes",
  A_MOI = "À moi";

/** Des phrases à la première personne : on en choisit une, ou on écrit la sienne. */
export function Affirmations() {
  const { mots = [], mot, reveil, ja = {} } = useJournal().plan ?? {},
    pret = useTraducteur(),
    [filtre, setFiltre] = useState(TOUTES),
    [filtres, setFiltres] = useState(false),
    [neuve, setNeuve] = useState(""),
    [fautes, setFautes] = useState<Faute[]>([]),
    /** Ce que dit le traducteur, et la phrase dont la fiche est ouverte. */
    [dit, setDit] = useState(""),
    [ouverte, setOuverte] = useState<string | null>(null),
    // Les miennes d'abord, la dernière écrite tout en haut. Seules celles de l'app se traduisent, et ont leur adage.
    toutes = [
      ...mots.toReversed().map(x => ({ x, sorte: A_MOI, ja: traduite(ja[x]), lu: "" })),
      ...AFFIRMATIONS.flatMap(([sorte, textes]) =>
        textes.map(([x, cle]) => ({ x, sorte, ja: japonais(cle), lu: japonais(cle)?.lu })),
      ),
    ],
    visibles = toutes.filter(a => filtre == TOUTES || a.sorte == filtre),
    choisie = (x: string) => !!reveil && mot == x;
  useEffect(() => verifierLeTraducteur(), []);

  /** Demande le japonais au téléphone, et le garde. */
  const enJaponais = async (x: string) => {
    setDit("Le téléphone traduit…");
    const trouve = await traduire(x);
    if (trouve) planifier(p => void ((p.ja ??= {})[x] = trouve.ja));
    setDit(
      trouve
        ? tr("Le japonais redit : ") +
            "« " +
            trouve.retour +
            " ». " +
            tr("Si ce n'est plus ton idée, dis-la plus simplement.")
        : "Le téléphone n'a pas réussi à traduire. Vérifie ta connexion, puis réessaie.",
    );
  };
  const garder = (x: string) => {
    planifier(p => {
      p.mots = [...(p.mots ?? []).filter(m => m != x), x];
      p.mot = x;
      p.reveil = true;
    });
    setNeuve("");
    setFautes([]);
    // Elle arrive en tête, avec toutes les autres dessous.
    setFiltre(TOUTES);
    if (pret) void enJaponais(x);
  };
  const ajouter = async () => {
    const x = neuve.trim();
    if (!x) return;
    const vues = await relire(x);
    if (vues.length) setFautes(vues);
    else garder(x);
  };
  return (
    <>
      <EnTeteDePartie titre="Mes affirmations">
        <Dessin nom={tr("Filtrer")} picto="filtres" actif={filtres} onClick={() => setFiltres(!filtres)}>
          {filtre != TOUTES && <i>1</i>}
        </Dessin>
      </EnTeteDePartie>
      {filtres && (
        <div className="g panel choix-seul">
          <Choix
            options={[TOUTES, ...AFFIRMATIONS.map(([s]) => s), A_MOI].map(s => [s, tr(s)] as const)}
            valeur={filtre}
            choisir={setFiltre}
          />
        </div>
      )}
      <div className="g panel">
        <h3>{tr("Le matin, me dire")}</h3>
        <AuReveil />
      </div>
      <div className="g panel">
        <h3>{tr("En écrire une")}</h3>
        <p>
          <small>
            {tr("Au présent, et que tu peux croire. Si « je réussis tout » sonne faux, essaie « j'apprends à finir ».")}
          </small>
        </p>
        <div className="ajout">
          <Saisie
            valeur={neuve}
            saisir={x => {
              setNeuve(x);
              setFautes([]);
            }}
            placeholder={tr("Je…")}
            aria-label={tr("Une nouvelle affirmation")}
          />
          <Bouton onClick={() => void ajouter()}>{tr("Ajouter")}</Bouton>
        </div>
        <Relecture
          fautes={fautes}
          corriger={() => {
            setNeuve(corrigee(neuve, fautes));
            setFautes([]);
          }}
          garder={() => garder(neuve.trim())}
        />
        <Message>{dit && tr(dit)}</Message>
        {SAIT_TRADUIRE && !pret && mots.length > 0 && (
          <>
            <p>
              <small>
                {tr(
                  "Ton téléphone peut les écrire en japonais. Il télécharge ses langues une fois, environ 60 Mo ; ensuite, rien n'en sort.",
                )}
              </small>
            </p>
            <Bouton
              disabled={dit == "Le téléphone traduit…"}
              onClick={async () => {
                for (const x of mots.filter(m => !ja[m])) await enJaponais(x);
              }}
            >
              {tr("Les écrire en japonais")}
            </Bouton>
          </>
        )}
      </div>
      <div className="g panel lignes affirmations">
        <small>{tr("Touche celle qui t'accompagne en ce moment.")}</small>
        {visibles.map(({ x, sorte, ja, lu }) => (
          <div key={sorte + x}>
            <button
              type="button"
              aria-pressed={choisie(x)}
              onClick={() =>
                planifier(p => {
                  // La choisir suffit : elle prend la place de l'adage. La quitter le ramène.
                  if (choisie(x)) {
                    delete p.mot;
                    delete p.reveil;
                  } else {
                    p.mot = x;
                    p.reveil = true;
                  }
                })
              }
            >
              {ja && <Calligraphie {...ja} />}
              <span>{sorte == A_MOI ? x : tr(x)}</span>
              <small>{lu || tr(A_MOI)}</small>
              {choisie(x) && <b>{tr("choisie")}</b>}
            </button>
            {sorte == A_MOI && (
              <Bouton classe="chip" onClick={() => setOuverte(x)}>
                {tr("Modifier")}
              </Bouton>
            )}
          </div>
        ))}
        {!visibles.length && <p>{tr("Rien ici. Écris la première.")}</p>}
        <small>
          {tr(
            "Le japonais est un vrai adage, le français le dit à la première personne : la même idée, pas mot à mot. Les tiennes, elles, sont traduites.",
          )}
        </small>
      </div>
      {ouverte != null && <MaPhrase phrase={ouverte} fermer={() => setOuverte(null)} />}
    </>
  );
}

/** La phrase avec les corrections dont on est sûr. */
const corrigee = (x: string, fautes: Faute[]) =>
  fautes.reduce((t, f) => (f.mieux ? t.replace(f.ecrit, f.mieux) : t), x.replaceAll("’", "'"));

/** Une faute, peut-être. On la montre, et c'est la personne qui décide. */
function Relecture({ fautes, corriger, garder }: { fautes: Faute[]; corriger: () => void; garder: () => void }) {
  if (!fautes.length) return null;
  return (
    <div className="relecture" role="status">
      <b>{tr("Je crois qu'il y a une faute.")}</b>
      {fautes.map(f => (
        <p key={f.ecrit}>
          {f.mieux
            ? `«\u00a0${f.ecrit}\u00a0», ce serait plutôt «\u00a0${f.mieux}\u00a0».`
            : `Je ne connais pas «\u00a0${f.ecrit}\u00a0».`}
        </p>
      ))}
      <div className="chips fin">
        {fautes.some(f => f.mieux) && <Bouton onClick={corriger}>{tr("Corriger")}</Bouton>}
        <Bouton onClick={garder}>{tr("Garder comme ça")}</Bouton>
      </div>
    </div>
  );
}

/** Une phrase à moi : le français, le japonais, et de quoi les reprendre à la main. */
function MaPhrase({ phrase, fermer }: { phrase: string; fermer: () => void }) {
  const avant = useJournal().plan?.ja?.[phrase] ?? "",
    [x, setX] = useState(phrase),
    [ja, setJa] = useState(avant),
    [fautes, setFautes] = useState<Faute[]>([]),
    [dit, setDit] = useState(""),
    propre = x.trim(),
    bonJa = !ja.trim() || estJaponais(ja);
  const ecrire = (nom: string | null) =>
    planifier(p => {
      p.mots = p.mots?.flatMap(m => (m == phrase ? (nom ? [nom] : []) : m == nom ? [] : [m]));
      if (p.ja) delete p.ja[phrase];
      if (nom && ja.trim()) (p.ja ??= {})[nom] = ja == avant || ja.includes("/") ? ja : couper(ja);
      if (p.mot == phrase) {
        if (nom) p.mot = nom;
        else {
          delete p.mot;
          delete p.reveil;
        }
      }
    });
  const enregistrer = async (sur: boolean) => {
    if (!propre || !bonJa) return;
    const vues = sur || propre == phrase ? [] : await relire(propre);
    if (vues.length) return setFautes(vues);
    ecrire(propre);
    fermer();
  };
  const [haut, bas = ""] = ja.split("/");
  return (
    <Volet fermer={fermer} style={teinte("#c25b9c")}>
      <h3>{tr("Ma phrase")}</h3>
      <label className="question">
        <span className="lab">{tr("En français")}</span>
        <Saisie
          valeur={x}
          saisir={t => {
            setX(t);
            setFautes([]);
          }}
        />
      </label>
      <Relecture
        fautes={fautes}
        corriger={() => {
          setX(corrigee(x, fautes));
          setFautes([]);
        }}
        garder={() => void enregistrer(true)}
      />
      <label className="question">
        <span className="lab">{tr("En japonais")}</span>
        <Saisie valeur={ja.replace("/", "")} saisir={setJa} placeholder={tr("Facultatif")} />
      </label>
      {ja && bonJa && (
        <div className="lignes affirmations essai-du-pinceau">
          <Calligraphie haut={haut} bas={bas} />
        </div>
      )}
      {!bonJa && <Message>{tr("Ici, il faut des signes japonais.")}</Message>}
      <Message>{dit && tr(dit)}</Message>
      {SAIT_TRADUIRE && (
        <>
          <Bouton
            classe="chip"
            disabled={!propre || dit == "Le téléphone traduit…"}
            onClick={async () => {
              setDit("Le téléphone traduit…");
              const trouve = await traduire(propre);
              if (trouve) setJa(trouve.ja);
              setDit(
                trouve
                  ? tr("Le japonais redit : ") +
                      "« " +
                      trouve.retour +
                      " ». " +
                      tr("Si ce n'est plus ton idée, dis-la plus simplement.")
                  : "Le téléphone n'a pas réussi à traduire. Vérifie ta connexion, puis réessaie.",
              );
            }}
          >
            {tr(ja ? "Traduire à nouveau" : "Traduire")}
          </Bouton>
          <p>
            <small>
              {tr("Traduit par Google Traduction, sur ton téléphone. Une traduction de machine peut se tromper.")}
            </small>
          </p>
        </>
      )}
      <div className="chips fin">
        <Bouton disabled={!propre || !bonJa} onClick={() => void enregistrer(false)}>
          {tr("Enregistrer")}
        </Bouton>
        <Bouton
          onClick={() => {
            ecrire(null);
            fermer();
          }}
        >
          {tr("Supprimer")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}

/** L'adage, ou mon affirmation : ce qui s'affiche après « Commencer la journée ». Sert aussi aux réglages. */
export function AuReveil() {
  const { reveil, mot } = useJournal().plan ?? {},
    [rare, setRare] = useState(phraseRare);
  return (
    <>
      <Choix
        options={[
          [false, tr("Un adage japonais")],
          [true, tr("Mon affirmation")],
        ]}
        valeur={!!reveil}
        choisir={oui =>
          planifier(p => {
            // L'affirmation choisie reste en mémoire : on passe de l'une à l'autre d'un toucher.
            if (oui) p.reveil = true;
            else delete p.reveil;
          })
        }
      />
      <p>
        <small>
          {tr(
            reveil && !mot
              ? "Aucune affirmation choisie : l'adage s'affiche en attendant."
              : "Après « Commencer la journée ». La même toute la journée ; un toucher la passe.",
          )}
        </small>
      </p>
      <Choix
        options={[
          [false, tr("À chaque ouverture")],
          [true, tr("Une fois par jour")],
        ]}
        valeur={rare}
        choisir={oui => {
          reglerLaPhrase(oui);
          setRare(oui);
        }}
      />
    </>
  );
}
