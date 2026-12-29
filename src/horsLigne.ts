/* Version web seulement : garde l'app sur le téléphone pour qu'elle marche sans réseau. */
navigator.storage?.persist?.().catch(() => {});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const gardien = await navigator.serviceWorker.register("sw.js");
  // Une app d'écran d'accueil reste ouverte longtemps : chercher la nouvelle version à chaque retour.
  addEventListener("visibilitychange", () => document.hidden || gardien.update().catch(() => {}));
  (await navigator.serviceWorker.ready).active?.postMessage("medias");
}
