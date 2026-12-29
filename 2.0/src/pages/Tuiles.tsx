import { Bouton, BoutonIcone, Icone, teinte } from "../composants/Base";
import { Logo } from "../composants/Logo";
import { Musique } from "../composants/Musique";
import { ETAPES, TUILES } from "../donnees/themes";
import { terminee } from "../outils/avancement";
import { couleurDeTuile } from "../outils/couleurs";
import { aujourdhui, jourEtMois } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, saluer, tr } from "../outils/langue";
import { seRappeler } from "../outils/memoire";
import { allerAEtape, choisirJour, ouvrir, retourAccueil, useNavigation } from "../outils/navigation";
import { telephone } from "../outils/telephone";

/** La grille des tuiles, avec l'avancement de la journée. */
export function Tuiles() {
  const j = useJournal(),
    { jour } = useNavigation();
  return (
    <>
      <header>
        <Logo court />
        <Calendrier jour={jour} />
        <BoutonIcone
          icone="Aube"
          nom={tr("Page d’accueil")}
          style={{ border: "2px solid var(--dawn)", color: "var(--dawn)" }}
          onClick={retourAccueil}
        />
        <Musique />
      </header>
      <Avancement />
      <div className="grid">
        {TUILES.map(tuile => (
          <Bouton
            key={tuile.nom}
            classe={"g tile" + (terminee(j, jour, tuile) ? " end" : "")}
            style={teinte(couleurDeTuile(j, tuile.nom))}
            onClick={() => ouvrir(tuile.nom)}
          >
            <Icone nom={tuile.nom} />
            <span>{tr(tuile.nom)}</span>
          </Bouton>
        ))}
      </div>
    </>
  );
}

function Calendrier({ jour }: { jour: string }) {
  return (
    <label className="btn cal">
      <Icone nom="Calendrier" />
      {jour != aujourdhui() && <span>{jourEtMois(jour)}</span>}
      <input
        type="date"
        value={jour}
        aria-label={tr("Choisir la date")}
        onChange={e => e.target.value && choisirJour(e.target.value)}
        onClick={e => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // Le navigateur ouvre alors son calendrier tout seul.
          }
        }}
      />
    </label>
  );
}

const QUATORZE_JOURS = 14 * 86_400_000;

/** Salut et avancement ; toucher ouvre la première tuile à remplir. */
function Avancement() {
  const j = useJournal(),
    { jour } = useNavigation(),
    faites = ETAPES.map(tuile => terminee(j, jour, tuile)),
    reste = faites.filter(faite => !faite).length,
    heure = new Date().getHours(),
    bonjour = heure < 18 && heure > 4 ? frEn("Bonjour", "Hello") : frEn("Bonsoir", "Good evening"),
    copieARefaire =
      !telephone && Object.keys(j.d).length > 6 && Date.now() - +(seRappeler("copieLe") ?? 0) > QUATORZE_JOURS;
  return (
    <Bouton
      classe="g panel"
      style={teinte("#8b6fc0", { width: "100%", textAlign: "left", marginBottom: 12 })}
      onClick={() => allerAEtape(Math.max(0, faites.indexOf(false)))}
    >
      <h3>{saluer(bonjour)}</h3>
      <div>
        {!reste
          ? tr("Journée bouclée. Va créer quelque chose.")
          : reste < ETAPES.length
            ? frEn(
                `Encore ${reste} tuile${reste > 1 ? "s" : ""} et ta journée est gardée.`,
                `${reste} more tile${reste > 1 ? "s" : ""} and your day is saved.`,
              )
            : tr("Une journée non notée s'oublie. On commence ?")}
      </div>
      <progress max={ETAPES.length} value={ETAPES.length - reste} style={{ width: "100%" }} />
      {copieARefaire && <small>{tr("Pense à enregistrer une copie : Réglages, Sauvegarde.")}</small>}
      {seRappeler("copieRatee") && <small>{tr("⚠︎ La copie sur Google Drive ne passe plus. Voir Réglages.")}</small>}
    </Bouton>
  );
}
