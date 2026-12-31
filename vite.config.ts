import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Polices que leur licence interdit de déposer dans le dépôt public : téléchargées et vérifiées à la fabrication. */
function policesFontshare(): Plugin {
  return {
    name: "polices-fontshare",
    apply: "build",
    async generateBundle() {
      const lignes = readFileSync("polices-fontshare.txt", "utf8").split("\n");
      for (const ligne of lignes.filter(l => l && !l.startsWith("#"))) {
        const [nom, empreinte, adresse] = ligne.split(" ");
        const reponse = await fetch(adresse, { signal: AbortSignal.timeout(30_000) });
        const police = new Uint8Array(await reponse.arrayBuffer());
        if (createHash("sha256").update(police).digest("hex") !== empreinte) this.error(`La police ${nom} a changé`);
        this.emitFile({ type: "asset", fileName: `fonts/${nom}.woff2`, source: police });
      }
    },
  };
}

/** Marche hors ligne de la version web : remplit la liste des fichiers à garder dans sw.js. */
function horsLigne(): Plugin {
  return {
    name: "hors-ligne",
    apply: "build",
    closeBundle() {
      const fichiers = readdirSync("dist", { recursive: true, withFileTypes: true })
        .filter(f => f.isFile() && f.name != "sw.js")
        .map(f => join(f.parentPath, f.name).slice("dist/".length))
        // Des mégaoctets de régions et de signes japonais : seulement ce qu'on demande.
        .filter(f => !/^(monde\/regions|pinceau\/tous)\//.test(f))
        .sort();
      const lourds = fichiers.filter(f => /^(fonts|oeuvres|univers)\//.test(f)),
        pages = fichiers.filter(f => !lourds.includes(f)),
        version = createHash("sha256");
      pages.forEach(f => version.update(readFileSync(join("dist", f))));
      writeFileSync(
        "dist/sw.js",
        readFileSync("src/sw.js", "utf8")
          .replace("__VERSION__", version.digest("hex").slice(0, 12))
          .replace("__PAGES__", JSON.stringify(["./", ...pages.filter(f => f != "index.html")]))
          .replace("__MEDIAS__", JSON.stringify(lourds)),
      );
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), policesFontshare(), horsLigne()],
  build: { target: ["chrome111", "safari16.4"], modulePreload: { polyfill: false } },
});
