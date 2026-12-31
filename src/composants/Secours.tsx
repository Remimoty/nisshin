import { Component, type ReactNode } from "react";
import { tr } from "../outils/langue";
import { reparer } from "../outils/reparer";
import { Bouton } from "./Base";

/** Une page qui plante ne doit jamais emporter l'app : ce message prend sa place, et le menu reste là. */
export class Secours extends Component<{ children: ReactNode; revenir?: () => void }, { erreur: Error | null }> {
  state = { erreur: null as Error | null };
  static getDerivedStateFromError = (erreur: Error) => ({ erreur });
  /** Ce qui plante pendant qu'il cachait l'app ne doit pas la laisser figée. */
  componentDidCatch() {
    document.getElementById("racine")!.inert = false;
    // Une donnée abîmée ne doit pas empêcher l'app de s'ouvrir : écartée, la page se redessine.
    if (reparer()) this.setState({ erreur: null });
  }
  render() {
    const { erreur } = this.state;
    if (!erreur) return this.props.children;
    // Un ornement qui plante disparaît, sans rien dire.
    if (!this.props.revenir) return null;
    const revenir = () => {
      this.setState({ erreur: null });
      this.props.revenir!();
    };
    return (
      <div className="g panel secours" role="alert">
        <h3>{tr("Cette page n'a pas pu s'ouvrir")}</h3>
        <p>{tr("Ton journal n'a rien perdu. Reviens en arrière, et montre cette ligne à Claude si ça recommence.")}</p>
        <p>
          <small>{String(erreur.message).slice(0, 200)}</small>
        </p>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={revenir}>
          {tr("Retour")}
        </Bouton>
      </div>
    );
  }
}
