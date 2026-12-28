"""Essai sur émulateur : saisir une émotion, mettre à jour l'app, vérifier qu'elle est toujours là."""
import json, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

v1, v2, shots = sys.argv[1:]
os.makedirs(shots, exist_ok=True)
APP = "fr.nisshin.app"


def adb(*args, check=True):
    return subprocess.run(["adb", *args], check=check, capture_output=True, timeout=120).stdout


def screen():
    adb("shell", "uiautomator dump /sdcard/ui.xml", check=False)
    try:
        return list(ET.fromstring(adb("exec-out", "cat /sdcard/ui.xml", check=False)).iter("node"))
    except ET.ParseError:
        return []


def label(node):
    return (node.get("text") or node.get("content-desc") or "").strip()


def shot(name):
    with open(f"{shots}/{name}.png", "wb") as f:
        data = adb("exec-out", "screencap", "-p", check=False)
        f.write(data)
    import base64
    print("IMAGE", name, base64.b64encode(data).decode(), flush=True)


def find(text, seconds=150, required=True, foreign=False):
    end = time.time() + seconds
    nodes = []
    while time.time() < end:
        nodes = screen()
        for n in nodes:
            # Hors de notre app, le titre « Allow Nisshin to… » ne doit pas être pris pour le bouton « Allow ».
            if label(n) == text or not foreign and label(n).startswith(text):
                print("Vu :", text, flush=True)
                return n
        # « Pixel Launcher ne répond pas » : on ferme, sauf si la fenêtre parle de notre app.
        titles = [label(n) for n in nodes]
        if "Wait" in titles and not any("Nisshin" in t for t in titles):
            tap(nodes[titles.index("Wait")])
        # L'écran d'accueil d'un émulateur qui finit de démarrer peut passer devant l'app.
        if not foreign and nodes and all(n.get("package") != APP for n in nodes):
            print("App masquée, on la ramène devant", flush=True)
            launch()
        time.sleep(2)
    if not required:
        return None
    print("Émulateur :", adb("devices").decode())
    shot("echec")
    print("Visible :", [label(n) for n in nodes if label(n)])
    print("--- Motif d'arrêt")
    print(adb("shell", "dumpsys", "activity", "exit-info", APP, check=False).decode(errors="replace"))
    # Ce que faisait le fil principal de l'app pendant un gel éventuel.
    adb("root", check=False)
    time.sleep(3)
    trace = adb("shell", "cat $(ls -t /data/anr/anr_* | head -1)", check=False).decode(errors="replace")
    main = re.search(r'Cmd line: ' + re.escape(APP) + r'\n.*?("main" prio.*?)\n\n', trace, re.S)
    print("--- Gel :", re.findall(r"^Subject:.*", trace, re.M), main[1][:3500] if main else "pas de trace")
    log = adb("logcat", "-d", check=False).decode(errors="replace").splitlines()
    print("\n".join([l for l in log if re.search(APP + "|ANR in|FATAL|lowmemorykiller", l)][-60:]))
    print("--- Fin")
    sys.exit(f"Introuvable à l'écran : {text}")


def etat(quoi):
    print("ETAT", quoi, [(label(n)[:30], n.get("class").split(".")[-1], n.get("bounds"), n.get("focused")) for n in screen() if "EditText" in n.get("class") or label(n)[:7] in ("Note-le", "Chiffre", "Le même", "Accueil")], flush=True)


def tap(node):
    print("TOUCHE", label(node)[:30], node.get("bounds"), flush=True)
    # Hors de l'écran, Android donne une position nulle : on fait défiler jusqu'à l'élément.
    for _ in range(6):
        if node.get("bounds") != "[0,0][0,0]":
            break
        adb("shell", "input", "swipe", "270", "1000", "270", "500", "400")
        time.sleep(2)
        node = find(label(node))
    a, b, c, d = map(int, re.findall(r"\d+", node.get("bounds")))
    adb("shell", "input", "tap", str((a + c) // 2), str((b + d) // 2))
    time.sleep(2)


def tap_field(rank=0):
    for _ in range(20):
        fields = [n for n in screen() if n.get("class") == "android.widget.EditText"]
        if len(fields) > rank:
            return tap(fields[rank])
        time.sleep(1)
    shot("echec")
    print("Visible :", [(label(n), n.get("class"), n.get("bounds")) for n in screen() if label(n)])
    sys.exit("Champ de texte introuvable")


def close_keyboard(beside):
    # Toucher à côté du champ range le clavier sans quitter la page. Celle-ci se décale ensuite : on attend qu'elle se pose.
    tap(find(beside))
    time.sleep(8)


def launch():
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")


def open_mental():
    # Si l'émulateur a relancé l'app entre-temps, elle revient à la page d'accueil : on recommence.
    for _ in range(3):
        tap(find("Commencer la journée"))
        tile = find("Mental", 30, required=False)
        if tile is not None:
            return tap(tile)
    sys.exit("La page des tuiles ne s'ouvre pas")


def exits():
    return adb("shell", "dumpsys", "activity", "exit-info", APP).decode(errors="replace")


# Sans ça, « Pixel Launcher ne répond pas » recouvre l'écran quand l'émulateur est lent.
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
# Pas de vraie carte graphique ici : à pleine résolution, les flous de la page bloquent l'émulateur.
adb("shell", "wm", "size", "540x1200")
adb("shell", "wm", "density", "210")
time.sleep(10)
adb("install", v1)
launch()
open_mental()
tap(find("Joie"))
find("Joie : pourquoi")
time.sleep(8)
adb("shell", "am", "force-stop", APP)
launch()
# Copie : créer le fichier par le sélecteur d'Android, vérifier son contenu, puis le relire après une réinstallation.
def open_copy():
    tap(find("Réglages"))
    for _ in range(4):
        adb("shell", "input", "swipe", "270", "1000", "270", "200", "400")
    time.sleep(2)
    tap(find("Google Drive"))
    adb("shell", "input", "swipe", "270", "900", "270", "500", "400")
    time.sleep(2)


def in_downloads():
    # Le sélecteur s'ouvre parfois ailleurs : on passe par son menu.
    if not any(label(n) in ("Downloads", "Files in Downloads") for n in screen()):
        tap(find("Show roots", foreign=True))
        tap(find("Downloads", foreign=True))


def back_in_app(text):
    # Laisser le sélecteur se fermer seul : relancer l'app trop tôt annulerait le choix.
    for _ in range(40):
        nodes = screen()
        if any(n.get("package") == APP for n in nodes):
            break
        time.sleep(2)
    return find(text)


tap(find("Commencer la journée"))
open_copy()
tap(find("Connecter Google Drive"))
in_downloads()
tap(next(n for n in screen() if label(n).upper() == "SAVE"))
back_in_app("✓ Copie automatique")
find("Dernière copie")
shot("10-copie")
saved = adb("shell", "cat /sdcard/Download/nisshin-sauvegarde.json").decode()
assert '"Joie"' in saved and json.loads(saved)["d"], saved[:300]

# Mot de passe : le fichier doit devenir illisible, puis se rouvrir après réinstallation avec ce mot de passe seulement.
SECRET = "karting-1234-nuit"
adb("shell", "input", "swipe", "270", "1000", "270", "200", "400")
time.sleep(2)
tap(find("Mot de passe de la copie"))
adb("shell", "input", "swipe", "270", "1000", "270", "200", "400")
time.sleep(2)
for rank in (0, 1):
    tap_field(rank)
    etat(f"champ {rank} touché")
    adb("shell", "input", "text", SECRET)
    etat(f"champ {rank} rempli")
    shot(f"t-champ{rank}")
    close_keyboard("Note-le ailleurs")
tap(find("Chiffrer la copie"))
find("✓ La copie est chiffrée")
for _ in range(20):
    saved = adb("shell", "cat /sdcard/Download/nisshin-sauvegarde.json").decode()
    if '"chiffre"' in saved:
        break
    time.sleep(2)
shot("11-chiffree")
assert set(json.loads(saved)) == {"nisshin", "version", "sel", "iv", "donnees"} and "Joie" not in saved, saved[:300]
print("Copie chiffrée", flush=True)
adb("uninstall", APP)
adb("install", v2)
launch()
tap(find("Commencer la journée"))
open_copy()
tap(find("J'ai déjà une sauvegarde"))
in_downloads()
tap(find("nisshin-sauvegarde.json", foreign=True))
back_in_app("Cette sauvegarde est chiffrée")
for attempt, answer in (("pas-le-bon", "Ce n'est pas le bon mot de passe"), (SECRET, "Remplacer par la sauvegarde")):
    tap_field()
    adb("shell", "input", "text", attempt)
    close_keyboard("Cette sauvegarde est chiffrée")
    tap(find("Ouvrir"))
    result = find(answer)
tap(result)
tap(find("Accueil"))
tap(find("Mental"))
find("Joie : pourquoi")
print("Copie écrite, puis journal retrouvé après réinstallation", flush=True)
tap(find("Accueil"))
tap(find("Page d’accueil"))

# Verrou : code du téléphone à l'ouverture et à l'entrée du Cercle.
def asked():
    return any(label(n) == "Open Nisshin" and n.get("package") != APP for n in screen())


def identity(code):
    """Répond à l'écran d'Android, qui n'appartient pas à l'app. Sans code, on annule."""
    for _ in range(40):
        if asked():
            break
        time.sleep(1)
    else:
        shot("echec")
        sys.exit(f"Android ne demande pas le code : {[label(n) for n in screen()]}")
    if code:
        adb("shell", "input", "text", code)
        adb("shell", "input", "keyevent", "ENTER")
    for _ in range(6):
        time.sleep(3)
        if not asked():
            return
        # Un premier Retour ferme le clavier, le suivant l'écran de code.
        if not code:
            adb("shell", "input", "keyevent", "BACK")
    sys.exit("L'écran de code ne se ferme pas")


adb("shell", "locksettings", "set-pin", "1234")
tap(find("Commencer la journée"))
tap(find("Réglages"))
for _ in range(4):
    adb("shell", "input", "swipe", "270", "1000", "270", "200", "400")
time.sleep(2)
tap(find("Verrou de l'app"))
tap(find("Avec verrou"))
identity("1234")
for _ in range(10):
    if any(label(n) == "Avec verrou" and n.get("checked") == "true" for n in screen()):
        break
    time.sleep(1)
else:
    print("Le verrou n'est pas mis ?", [n.attrib for n in screen() if label(n) in ("Avec verrou", "Sans verrou")], flush=True)
shot("12-verrou")
adb("shell", "am", "force-stop", APP)
launch()
identity(None)
curtain = find("Unlock")
assert not any(label(n).startswith("Commencer") for n in screen()), "Le journal est visible sous le verrou"
shot("13-rideau")
tap(curtain)
identity("1234")
tap(find("Commencer la journée"))
tap(find("Cercle"))
identity(None)
find("Sommeil et rêves")
tap(find("Cercle"))
identity("1234")
find("+ Ajouter quelqu")
print("Verrou demandé à l'ouverture et au Cercle", flush=True)
# Code retiré du téléphone : l'app doit se rouvrir, sans enfermer la personne dehors.
adb("shell", "locksettings", "clear", "--old", "1234")
adb("shell", "am", "force-stop", APP)
launch()
find("Commencer la journée")

print("FIN TEMP OK")
