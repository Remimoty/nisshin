"""Fabrique la version web (iPhone, ou tout navigateur) à partir de la maquette. Usage : construire.py dossier"""
import hashlib, json, pathlib, re, shutil, sys, urllib.request

ici = pathlib.Path(__file__).parent
racine = ici.parent
assets = racine / "android/app/src/main/assets"
sortie = pathlib.Path(sys.argv[1])
sortie.mkdir(parents=True, exist_ok=True)

for nom in ("oeuvres", "fonts"):
    shutil.copytree(assets / nom, sortie / nom, dirs_exist_ok=True)
shutil.copy(assets / "fonts.css", sortie)
# Polices que leur licence interdit de déposer dans le dépôt : téléchargées et vérifiées ici.
for ligne in (racine / "polices-fontshare.txt").read_text("utf-8").splitlines():
    if ligne and not ligne.startswith("#"):
        nom, somme, url = ligne.split()
        with urllib.request.urlopen(url, timeout=30) as reponse:
            police = reponse.read()
        assert hashlib.sha256(police).hexdigest() == somme, f"La police {nom} a changé"
        (sortie / "fonts" / f"{nom}.woff2").write_bytes(police)
for nom in ("web.css", "web.js", "manifest.webmanifest", "icone-180.png", "icone-512.png"):
    shutil.copy(ici / nom, sortie)

# Même verrou réseau que dans l'app Android : la page ne peut parler qu'à elle-même et à la météo.
csp = ("default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; "
       "img-src 'self' data:; manifest-src 'self'; worker-src 'self'; "
       "connect-src https://api.open-meteo.com https://geocoding-api.open-meteo.com; base-uri 'none'; form-action 'none'")
html = (racine / "nisshin-maquette.html").read_text("utf-8")
html = re.sub(r"<link[^>]*(?:fonts\.googleapis|api\.fontshare)\.com[^>]*>\s*", "", html)
html, n = re.subn("<style>", f"""<meta http-equiv="Content-Security-Policy" content="{csp}" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Nisshin" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="robots" content="noindex" />
    <link rel="manifest" href="manifest.webmanifest" />
    <link rel="icon" href="icone-180.png" />
    <link rel="apple-touch-icon" href="icone-180.png" />
    <link rel="stylesheet" href="fonts.css" />
    <style>""", html, count=1)
assert n == 1
html, n = re.subn("</style>", '</style>\n    <link rel="stylesheet" href="web.css" />', html, count=1)
assert n == 1
debut, fin = html.rsplit("</script>", 1)
html = debut + '</script><script src="web.js"></script>' + fin
(sortie / "index.html").write_text(html, "utf-8")

# Les pages changent à chaque version ; polices et tableaux ne sont téléchargés qu'une fois.
pages = ["./", "fonts.css", "web.css", "web.js", "manifest.webmanifest", "icone-180.png", "icone-512.png"]
medias = sorted(str(f.relative_to(sortie)) for d in ("fonts", "oeuvres") for f in (sortie / d).iterdir())
code = (ici / "sw.js").read_text("utf-8")
version = hashlib.sha256(html.encode() + code.encode() + b"".join((sortie / f).read_bytes() for f in pages[1:]))
code = (code.replace("__VERSION__", version.hexdigest()[:12])
            .replace("__PAGES__", json.dumps(pages)).replace("__MEDIAS__", json.dumps(medias)))
(sortie / "sw.js").write_text(code, "utf-8")
print("Site prêt :", sum(f.stat().st_size for f in sortie.rglob("*") if f.is_file()) // 1000, "Ko")
