"""Mesure temporaire : gels et temps d'image pendant 40 changements de page."""
import re, subprocess, sys, time
import xml.etree.ElementTree as ET

APP = "fr.nisshin.app"


def adb(*a):
    try:
        return subprocess.run(["adb", *a], capture_output=True, timeout=60).stdout.decode(errors="replace")
    except subprocess.TimeoutExpired:
        print("adb bloqué :", a[:4], flush=True)
        return ""


def find(text):
    for _ in range(50):
        adb("shell", "uiautomator dump /sdcard/ui.xml")
        try:
            nodes = list(ET.fromstring(adb("exec-out", "cat /sdcard/ui.xml")).iter("node"))
        except ET.ParseError:
            nodes = []
        for n in nodes:
            if (n.get("text") or n.get("content-desc") or "").strip() == text:
                a, b, c, d = map(int, re.findall(r"\d+", n.get("bounds")))
                return str((a + c) // 2), str((b + d) // 2)
        if nodes and all(n.get("package") != APP for n in nodes):
            print("masquée", flush=True)
            adb("shell", "am", "start", "-n", f"{APP}/.MainActivity")
        time.sleep(2)
    sys.exit("introuvable " + text)


anr = lambda: adb("shell", "dumpsys", "activity", "exit-info", APP).count("(ANR)")
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("shell", "wm", "size", "540x1200")
adb("shell", "wm", "density", "210")
time.sleep(10)
adb("install", sys.argv[1])
adb("shell", "am", "start", "-n", f"{APP}/.MainActivity")
start = find("Commencer la journée")
time.sleep(10)
before = anr()
adb("shell", "input", "tap", *start)
time.sleep(3)
tabs = [find(t) for t in ("Cercle", "Bibliothèque", "Réglages", "Accueil")]
adb("shell", "dumpsys", "gfxinfo", APP, "reset")
for i in range(40):
    adb("shell", "input", "tap", *tabs[i % 4])
    time.sleep(1.5)
info = adb("shell", "dumpsys", "gfxinfo", APP)
time.sleep(8)
print("RESULTAT gels démarrage", before, "gels navigation", anr() - before, "|",
      " ; ".join(re.findall(r"^(?:Total frames rendered|50th percentile|90th percentile|99th percentile): .*", info, re.M)[:4]))
