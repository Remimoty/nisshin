import { useEffect, useRef, useState } from "react";
import { Bouton, Choix, Message } from "../../composants/Base";
import { Curseur } from "../../composants/Curseur";
import { Saisie } from "../../composants/Saisie";
import { aujourdhui } from "../../outils/dates";
import { modifier, useJournal, type MonWidget } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { nouvelIdentifiant } from "../../outils/planner";
import { telephone } from "../../outils/telephone";
import { DEDANS, DEPART, FONDS, FORMES, peindreLeWidget } from "../../widget/mien";

const TROIS = 3;
/** Le temps qu'il faut à l'écran d'accueil pour montrer sa fenêtre. */
const ATTENTE = 2000;

/** Composer ses widgets : la forme, ce qu'il y a dedans, le fond. L'aperçu change aussitôt, et ceux déjà posés suivent. */
export function MesWidgets() {
  const j = useJournal(),
    { wid = [] } = j,
    [place, setPlace] = useState(0),
    [refuse, setRefuse] = useState(false),
    w = wid[place] ?? wid[0];
  const ajouter = () => {
      modifier(j => void (j.wid ??= []).push({ id: nouvelIdentifiant(), ...DEPART, dans: [...DEPART.dans] }));
      setPlace(wid.length);
    },
    changer = (partie: Partial<MonWidget>) => modifier(j => void Object.assign(j.wid![wid.indexOf(w)], partie));
  /** Certains écrans d'accueil (Samsung) répondent non et le posent quand même : on ne dit rien si leur fenêtre s'est ouverte. */
  const poser = (id: string, forme: string) => {
    setRefuse(false);
    let ouverte = false;
    const vue = () => (ouverte = true);
    addEventListener("blur", vue, { once: true });
    document.addEventListener("visibilitychange", vue, { once: true });
    const pris = telephone!.widgetPoserMien!(id, forme);
    setTimeout(() => {
      removeEventListener("blur", vue);
      document.removeEventListener("visibilitychange", vue);
      setRefuse(!pris && !ouverte);
    }, ATTENTE);
  };
  if (!w)
    return (
      <>
        <p>
          {tr("Choisis une forme, ce que tu veux dedans et un fond. Tu pourras en poser plusieurs, tous différents.")}
        </p>
        <Bouton onClick={ajouter}>{tr("Composer un widget")}</Bouton>
      </>
    );
  const { max } = FORMES[w.forme] ?? FORMES.large;
  /** Au-delà de ce que la forme contient, le plus ancien choix laisse sa place ; il en reste toujours un. */
  const basculer = (cle: string) => {
    const dans = w.dans.includes(cle) ? w.dans.filter(d => d != cle) : [...w.dans, cle].slice(-max);
    if (dans.length) changer({ dans });
  };
  return (
    <>
      {(wid.length > 1 || wid.length < TROIS) && (
        <div className="chips">
          {wid.map((x, i) => (
            <Bouton key={x.id} classe="chip" actif={x == w} onClick={() => setPlace(i)}>
              {frEn("Le mien ", "Mine ") + (i + 1)}
            </Bouton>
          ))}
          {wid.length < TROIS && (
            <Bouton classe="chip" onClick={ajouter}>
              {tr("+ Un autre")}
            </Bouton>
          )}
        </div>
      )}
      <Apercu widget={w} />
      <span className="lab">{tr("Forme")}</span>
      <Choix
        options={Object.entries(FORMES).map(([cle, { nom }]) => [cle, tr(nom)] as const)}
        valeur={w.forme}
        choisir={forme => changer({ forme, dans: w.dans.slice(0, FORMES[forme].max) })}
      />
      <span className="lab">
        {max > 1 ? frEn(`Dedans, ${max} au plus`, `Inside, ${max} at most`) : tr("Dedans, un seul")}
      </span>
      <div className="chips">
        {Object.entries(DEDANS).map(([cle, { nom }]) => (
          <Bouton key={cle} classe="chip" actif={w.dans.includes(cle)} onClick={() => basculer(cle)}>
            {tr(nom)}
          </Bouton>
        ))}
      </div>
      {w.dans.includes("phrase") && (
        <Saisie
          valeur={w.phrase}
          saisir={phrase => changer({ phrase: phrase.slice(0, 120) })}
          placeholder={tr("Écris ta phrase")}
          aria-label={tr("Ma phrase")}
        />
      )}
      <span className="lab">{tr("Fond")}</span>
      <Choix
        options={Object.entries(FONDS).map(([cle, { nom }]) => [cle, tr(nom)] as const)}
        valeur={w.fond}
        choisir={fond => changer({ fond })}
      />
      {w.fond == "perso" && <MaCouleur valeur={w.teinte ?? "210,30"} changer={teinte => changer({ teinte })} />}
      <Bouton
        classe="bascule"
        role="switch"
        aria-checked={w.micro != "non"}
        onClick={() => changer({ micro: w.micro == "non" ? "oui" : "non" })}
      >
        <span>
          {tr("Le micro")}
          <small>{tr("En bas à droite. Le toucher ouvre Raconte.")}</small>
        </span>
        <i />
      </Bouton>
      {(w.dans.includes("objectif") || w.dans.includes("phrase")) && (
        <p>
          <small>{tr("Ce que tu mets ici se verra sur ton écran d'accueil, même par quelqu'un d'autre.")}</small>
        </p>
      )}
      <div className="chips fin">
        {telephone?.widgetPoserMien && (
          <Bouton onClick={() => poser(w.id, w.forme)}>{tr("Poser sur mon écran")}</Bouton>
        )}
        <Bouton
          onClick={() => {
            modifier(j => void (j.wid = j.wid!.filter(x => x.id != w.id)));
            setPlace(0);
          }}
        >
          {tr("Supprimer")}
        </Bouton>
      </div>
      <Message>
        {refuse &&
          tr(
            "Rien n'est apparu ? Pose-le toi-même : appui long sur un espace vide de ton écran d'accueil, puis Widgets.",
          )}
      </Message>
    </>
  );
}

/** Une teinte, une clarté : l'écriture s'accorde seule. */
function MaCouleur({ valeur, changer }: { valeur: string; changer: (teinte: string) => void }) {
  const [t, c] = valeur.split(",").map(Number);
  return (
    <>
      <span className="lab">{tr("Teinte")}</span>
      <Curseur
        min={0}
        max={360}
        pas={5}
        nom={tr("Teinte")}
        valeur={t}
        couleur={v => `hsl(${v} 60% 55%)`}
        afficher={() => ""}
        valider={v => changer(`${v},${c}`)}
      />
      <span className="lab">{tr("Clarté")}</span>
      <Curseur
        min={8}
        max={92}
        pas={2}
        nom={tr("Clarté")}
        valeur={c}
        couleur={v => `hsl(${t} 48% ${v}%)`}
        afficher={() => ""}
        valider={v => changer(`${t},${v}`)}
      />
    </>
  );
}

/** Le widget sur un fond d'écran, peint comme il le sera. */
function Apercu({ widget }: { widget: MonWidget }) {
  const j = useJournal(),
    cadre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let perime = false;
    void peindreLeWidget(j, widget, aujourdhui(), true).then(toile => {
      if (perime) return;
      toile.setAttribute("role", "img");
      toile.setAttribute("aria-label", widget.dans.map(d => tr(DEDANS[d].nom)).join(", "));
      cadre.current?.replaceChildren(toile);
    });
    return () => void (perime = true);
  }, [j, widget]);
  return <div ref={cadre} className={"apercu-du-widget " + widget.forme} />;
}
