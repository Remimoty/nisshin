import { useEffect, useMemo, useRef, useState } from "react";
import { Bouton, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { afficheDe, chercherLesAffiches, useAffiches } from "../outils/affiches";
import { aujourdhui, moisDe, nomDuMois } from "../outils/dates";
import { rangerLeFichier } from "../outils/fichiers";
import { ASSEZ, faites, marquerLesGoutsVus, portrait } from "../outils/gouts";
import { useJournal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { GOUTS } from "../outils/navigation";
import { RESSENTIS } from "./Ressenti";

const COULEURS = ["#3fa9c9", "#8b6fc0", "#c25b9c", "#c9973f", "#2a9d8f", "#ee5a3f"],
  RAYONS: Record<string, [string, string]> = {
    ...{ Film: ["film", "films"], Série: ["série", "séries"], Animé: ["animé", "animés"], Jeu: ["jeu", "jeux"] },
    ...{ Livre: ["livre", "livres"], Album: ["album", "albums"] },
  };
const compter = (type: string, n: number) => `${n} ${tr((RAYONS[type] ?? [type, type])[+(n > 1)])}`;

/** Ce que ma bibliothèque dit de moi, et l'affiche qu'on peut en garder. */
export function Gouts() {
  const j = useJournal(),
    { details, trouvees, actives } = useAffiches(),
    p = useMemo(() => portrait(j, details), [j, details]);
  useEffect(() => {
    marquerLesGoutsVus();
    // Les genres et les années manquants se cherchent, si la personne l'a permis.
    if (actives) void chercherLesAffiches(faites(j));
  }, []);
  if (p.combien < ASSEZ)
    return (
      <>
        <EnTete page={GOUTS} />
        <p>
          {frEn(
            `Encore ${ASSEZ - p.combien} et ton portrait se dessine. Coche dans la bibliothèque ce que tu as déjà vu, lu, écouté ou joué.`,
            `${ASSEZ - p.combien} more and your portrait takes shape. Tick in the library what you have already seen, read, heard or played.`,
          )}
        </p>
      </>
    );
  const fort = p.genres[0]?.[1] ?? 1,
    haut = Math.max(1, ...p.decennies.map(([, n]) => n));
  return (
    <>
      <EnTete page={GOUTS} />
      <div className="g panel gouts" style={teinte("#c25b9c")}>
        {p.phrase && <h2>{tr(p.phrase)}</h2>}
        <p>{p.parRayon.map(([type, n]) => compter(type, n)).join(" · ")}</p>
        {p.marques.length > 0 && (
          <p>
            <small>
              {tr("Ce qui te reste le plus : ") +
                p.marques.map(e => tr(RESSENTIS.find(([cle]) => cle == e)?.[2] ?? e).toLowerCase()).join(", ")}
            </small>
          </p>
        )}
      </div>
      {p.neuves.length > 0 && (
        <div className="g panel" style={teinte("#c9973f")}>
          <h3>{nomDuMois(moisDe(aujourdhui()))}</h3>
          <p>{p.neuves.map(o => o.title).join(", ")}</p>
        </div>
      )}
      {p.genres.length > 0 && (
        <div className="g panel" style={teinte("#3fa9c9")}>
          <h3>{tr("Tes genres")}</h3>
          {p.genres.map(([nom, n], i) => (
            <div key={nom} className="barre-de-gout">
              <span>{tr(nom)}</span>
              <i style={{ width: (n / fort) * 100 + "%", background: COULEURS[i] }} />
            </div>
          ))}
        </div>
      )}
      {p.decennies.length > 1 && (
        <div className="g panel" style={teinte("#c9973f")}>
          <h3>{tr("Tes époques")}</h3>
          <div className="epoques">
            {p.decennies.slice(-9).map(([nom, n]) => (
              <div key={nom}>
                <i style={{ height: 8 + (n / haut) * 84 }} />
                <small>{+nom < 2000 ? nom.slice(2) : nom}</small>
              </div>
            ))}
          </div>
        </div>
      )}
      {p.revenants.length > 0 && (
        <div className="g panel lignes" style={teinte("#2a9d8f")}>
          <h3>{tr("Ceux qui reviennent")}</h3>
          {p.revenants.map(([nom, n]) => (
            <div key={nom}>
              <span>{nom}</span>
              <small>× {n}</small>
            </div>
          ))}
        </div>
      )}
      <Affiche
        preferees={p.preferees}
        images={p.preferees.map(o => o.img ?? (actives ? afficheDe(trouvees, o) : undefined))}
        phrase={p.phrase}
        compte={p.parRayon.map(([type, n]) => compter(type, n))}
      />
      {!actives && (
        <p>
          <small>
            {tr("Active les affiches dans la bibliothèque pour avoir les genres, les époques et les vraies jaquettes.")}
          </small>
        </p>
      )}
    </>
  );
}

const L = 900,
  H = 1350;
/** L'affiche : douze jaquettes, une phrase, et de quoi la garder en image. */
function Affiche({
  preferees,
  images,
  phrase,
  compte,
}: {
  preferees: Oeuvre[];
  images: (string | undefined)[];
  phrase: string;
  compte: string[];
}) {
  const toile = useRef<HTMLCanvasElement>(null),
    [message, setMessage] = useState(""),
    cle = JSON.stringify([preferees.map(o => o.title), images, phrase, compte]);
  useEffect(() => {
    let perime = false;
    void Promise.all(images.map(lireLImage)).then(lues => {
      if (!perime && toile.current) peindre(toile.current, preferees, lues, tr(phrase), compte);
    });
    return () => void (perime = true);
  }, [cle]);
  const garder = async () => {
    const image = await new Promise<Blob | null>(r => toile.current!.toBlob(r, "image/png")),
      range = image && (await rangerLeFichier(image, "Nisshin " + tr("Mes goûts") + ".png").catch(() => false));
    setMessage(range ? "Ton affiche est rangée avec tes images." : "L'affiche n'a pas pu être rangée.");
  };
  return (
    <div className="g panel affiche-de-gouts" style={teinte("#ee5a3f")}>
      <canvas ref={toile} width={L} height={H} role="img" aria-label={tr("Mon portrait de goûts")} />
      <Bouton onClick={() => void garder()}>{tr("Garder l'affiche")}</Bouton>
      <Message>{message && tr(message)}</Message>
    </div>
  );
}

/** Une image d'ailleurs ne se peint que si son site le permet ; sinon la case garde le titre. */
async function lireLImage(adresse: string | undefined) {
  if (!adresse) return null;
  const i = new Image();
  i.crossOrigin = "anonymous";
  i.src = adresse;
  return i.decode().then(
    () => i,
    () => null,
  );
}

function peindre(
  toile: HTMLCanvasElement,
  oeuvres: Oeuvre[],
  images: (HTMLImageElement | null)[],
  phrase: string,
  compte: string[],
) {
  const c = toile.getContext("2d")!,
    police = getComputedStyle(document.body).fontFamily,
    ecrire = (texte: string, x: number, y: number, taille: number, couleur = "#1d1a17") => {
      c.fillStyle = couleur;
      c.font = `300 ${taille}px ${police}`;
      c.fillText(texte, x, y);
    },
    couper = (texte: string, taille: number, large: number) => {
      c.font = `300 ${taille}px ${police}`;
      return texte.split(" ").reduce<string[]>((l, mot) => {
        const suite = l.length ? l.at(-1) + " " + mot : mot;
        if (l.length && c.measureText(suite).width <= large) l[l.length - 1] = suite;
        else l.push(mot);
        return l;
      }, []);
    };
  c.fillStyle = "#e9dfca";
  c.fillRect(0, 0, L, H);
  c.textAlign = "center";
  ecrire(tr("Mon portrait de goûts") + " · " + aujourdhui().slice(0, 4), L / 2, 92, 28, "#6d6151");
  const colonnes = 4,
    jeu = 18,
    l = (L - 150 - jeu * (colonnes - 1)) / colonnes,
    h = l * 1.45;
  oeuvres.forEach((o, i) => {
    const x = 75 + (i % colonnes) * (l + jeu),
      y = 135 + Math.floor(i / colonnes) * (h + jeu),
      image = images[i];
    c.save();
    c.beginPath();
    c.roundRect(x, y, l, h, 8);
    c.clip();
    c.fillStyle = COULEURS[i % COULEURS.length];
    c.fillRect(x, y, l, h);
    if (image) {
      const k = Math.max(l / image.width, h / image.height);
      c.drawImage(
        image,
        x + (l - image.width * k) / 2,
        y + (h - image.height * k) / 2,
        image.width * k,
        image.height * k,
      );
    } else
      couper(o.title, 23, l - 20)
        .slice(0, 6)
        .forEach((ligne, k, toutes) =>
          ecrire(ligne, x + l / 2, y + h / 2 + (k - (toutes.length - 1) / 2) * 28 + 8, 23, "#fff"),
        );
    c.restore();
  });
  const bas = 135 + Math.ceil(oeuvres.length / colonnes) * (h + jeu);
  couper(phrase, 54, L - 160).forEach((ligne, i) => ecrire(ligne, L / 2, bas + 82 + i * 62, 54));
  couper(compte.join(" · "), 27, L - 180).forEach((ligne, i) => ecrire(ligne, L / 2, H - 130 + i * 36, 27, "#6d6151"));
  ecrire("日新", L / 2, H - 44, 34, "#d8432b");
}
