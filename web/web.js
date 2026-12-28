// Ce qui ne concerne que la version web : marche hors ligne, protection du stockage, aide à l'installation sur iPhone.
navigator.storage?.persist?.().catch(() => {});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then(reg => {
    navigator.serviceWorker.ready.then(r => r.active.postMessage("medias"));
    // Une app d'écran d'accueil reste ouverte longtemps : chercher la nouvelle version à chaque retour.
    addEventListener("visibilitychange", () => document.hidden || reg.update().catch(() => {}));
  });
}

// Dans Safari, le journal est séparé de celui de l'app installée et peut être effacé après quelques jours : on guide d'abord.
const onIphone = /iPhone|iPad|iPod/.test(navigator.userAgent),
  installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
if (onIphone && !installed) {
  const guide = document.createElement("div");
  guide.className = "guide";
  guide.innerHTML = `<div class="guide-card" role="dialog" aria-label="Installer Nisshin">
    <img src="icone-180.png" alt="" width="84" height="84">
    <h1>Installer Nisshin</h1>
    <ol>
      <li>Ouvre cette page dans <b>Safari</b>.</li>
      <li>Touche <b>Partager</b> (le carré avec une flèche vers le haut). Si tu ne le vois pas, il est dans le menu <b>•••</b>.</li>
      <li>Choisis <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.</li>
      <li>Ouvre Nisshin depuis sa nouvelle icône.</li>
    </ol>
    <p>Commence ton journal dans l'app installée : ce que tu écris ici, dans Safari, n'y sera pas.</p>
    <button class="btn" type="button">Juste essayer</button>
  </div>`;
  document.body.append(guide);
  guide.querySelector("button").onclick = () => guide.remove();
}
