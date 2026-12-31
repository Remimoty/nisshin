import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { ICONES } from "../donnees/icones";
import { texteSur } from "../outils/couleurs";
import { accorder } from "../outils/univers";

/** Donne sa couleur à un élément : le CSS la lit dans --c, et dans --sur celle d'un texte lisible par-dessus. */
export const teinte = (voulue: string, reste?: CSSProperties) => {
  const couleur = accorder(voulue);
  return { "--c": couleur, "--sur": texteSur(couleur), ...reste } as CSSProperties;
};

/** Icône désignée par son nom, ou par le premier mot d'un nom de page. */
export function Icone({ nom }: { nom: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // Tracés écrits dans donnees/icones.ts, jamais par la personne.
      dangerouslySetInnerHTML={{ __html: ICONES[nom.split(" ")[0]] }}
    />
  );
}

interface ProprietesDeBouton extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** btn (par défaut), chip ou autre classe du style. */
  classe?: string;
  /** À préciser seulement pour un choix que l'on active ou non. */
  actif?: boolean;
}
export function Bouton({ classe = "btn", actif, ...reste }: ProprietesDeBouton) {
  return <button type="button" className={classe + (actif ? " on" : "")} aria-pressed={actif} {...reste} />;
}

/** Bouton réduit à une icône. Pas de `title` en plus : un lecteur d'écran dirait son nom deux fois. */
export function BoutonIcone({
  icone,
  nom,
  children,
  ...reste
}: ProprietesDeBouton & { icone: string; nom: string; children?: ReactNode }) {
  return (
    <Bouton aria-label={nom} {...reste}>
      <Icone nom={icone} />
      {children}
    </Bouton>
  );
}

export function Panneau({
  couleur,
  marge,
  long,
  children,
}: {
  couleur: string;
  marge?: boolean;
  /** Plus haut que l'écran : sans flou derrière lui, un téléphone modeste n'a pas le temps de le redessiner en défilant. */
  long?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={"g panel" + (long ? " long" : "")}
      style={teinte(couleur, marge ? { marginBottom: 12 } : undefined)}
    >
      {children}
    </div>
  );
}

/** Une suite de choix dont un seul est actif. */
export function Choix<T extends string | number | boolean>({
  options,
  valeur,
  choisir,
  couleur,
}: {
  options: (readonly [T, string])[];
  valeur: T | undefined;
  choisir: (valeur: T) => void;
  couleur?: string;
}) {
  return (
    <div className="chips" style={couleur ? teinte(couleur) : undefined}>
      {options.map(([cle, nom]) => (
        <Bouton key={String(cle)} classe="chip" actif={valeur === cle} onClick={() => choisir(cle)}>
          {nom}
        </Bouton>
      ))}
    </div>
  );
}

/** Message qui apparaît après une action ; annoncé par les lecteurs d'écran. */
export const Message = ({ children }: { children: ReactNode }) => (children ? <p role="status">{children}</p> : null);

export const LienExterne = ({ vers, style, ...reste }: AnchorHTMLAttributes<HTMLAnchorElement> & { vers: string }) => (
  <a href={vers} target="_blank" rel="noopener" style={{ color: "inherit", ...style }} {...reste} />
);
