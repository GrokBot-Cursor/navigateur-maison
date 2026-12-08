"""Module Routines & Macros automatiques (Enregistreur / Lecteur Souris & Clavier Windows).
Pur Python + ctypes Win32 (aucune dépendance externe, 100 % gratuit, local).
Permet d'enregistrer des clics souris, changements de fenêtres, raccourcis (Ctrl+C, Ctrl+V, Alt+Tab...)
et saisies clavier, puis de les rejouer automatiquement avec arrêt d'urgence (Échap / F10).
Ne capture jamais de frappe clavier dans une fenêtre de gestionnaire de mots de passe (1Password, etc.).
"""

from __future__ import annotations

import ctypes
import ctypes.wintypes as wt
import json
import logging
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

log = logging.getLogger("navigateur.routines")

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_CONFIG = RACINE / "config"
FICHIER_ROUTINES = DOSSIER_CONFIG / "routines-macros.json"

user32 = ctypes.windll.user32

# Constantes Win32 Souris & Clavier
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_RIGHTDOWN = 0x0008
MOUSEEVENTF_RIGHTUP = 0x0010

KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004
INPUT_KEYBOARD = 1

VK_LBUTTON = 0x01
VK_RBUTTON = 0x02
VK_BACK = 0x08
VK_TAB = 0x09
VK_RETURN = 0x0D
VK_SHIFT = 0x10
VK_CONTROL = 0x11
VK_MENU = 0x12  # Alt
VK_ESCAPE = 0x1B
VK_SPACE = 0x20
VK_DELETE = 0x2E
VK_F10 = 0x79

# Correspondance noms lisibles <-> codes VK
NOMS_VK = {
    "ctrl": VK_CONTROL,
    "alt": VK_MENU,
    "shift": VK_SHIFT,
    "entree": VK_RETURN,
    "enter": VK_RETURN,
    "tab": VK_TAB,
    "echap": VK_ESCAPE,
    "esc": VK_ESCAPE,
    "espace": VK_SPACE,
    "retour": VK_BACK,
    "suppr": VK_DELETE,
    "del": VK_DELETE,
}
for _c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789":
    NOMS_VK[_c.lower()] = ord(_c)
for _f in range(1, 13):
    NOMS_VK[f"f{_f}"] = 0x6F + _f

# Fenêtres sensibles où la capture clavier est automatiquement suspendue
MOTS_FENETRES_SENSIBLES = ("1password", "bitwarden", "keepass", "mot de passe", "password")

_verrou = threading.Lock()
_etat = {
    "enregistrement": False,
    "lecture": False,
    "routine_en_cours": "",
    "etape_courante": 0,
    "total_etapes": 0,
    "actions_capturees": [],
    "dernier_message": "",
}
_stop_enreg = threading.Event()
_stop_lect = threading.Event()


class _KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", wt.WORD),
        ("wScan", wt.WORD),
        ("dwFlags", wt.DWORD),
        ("time", wt.DWORD),
        ("dwExtraInfo", ctypes.c_void_p),
    ]


class _INPUT_UNION(ctypes.Union):
    _fields_ = [("ki", _KEYBDINPUT)]


class _INPUT(ctypes.Structure):
    _fields_ = [("type", wt.DWORD), ("union", _INPUT_UNION)]


def _titre_fenetre_active() -> str:
    """Retourne le titre de la fenêtre Windows actuellement au premier plan."""
    try:
        hwnd = user32.GetForegroundWindow()
        if not hwnd:
            return ""
        longueur = user32.GetWindowTextLengthW(hwnd)
        if longueur <= 0:
            return ""
        buf = ctypes.create_unicode_buffer(longueur + 1)
        user32.GetWindowTextW(hwnd, buf, longueur + 1)
        return buf.value.strip()
    except Exception:
        return ""


def _fenetre_est_sensible(titre: str) -> bool:
    t = (titre or "").lower()
    return any(m in t for m in MOTS_FENETRES_SENSIBLES)


def _position_souris() -> tuple[int, int]:
    pt = wt.POINT()
    user32.GetCursorPos(ctypes.byref(pt))
    return int(pt.x), int(pt.y)


def _touche_enfoncee(vk: int) -> bool:
    return bool(user32.GetAsyncKeyState(vk) & 0x8000)


def _activer_fenetre_par_titre(motif: str) -> bool:
    """Met au premier plan la première fenêtre visible dont le titre contient le motif."""
    cible_low = (motif or "").strip().lower()
    if not cible_low:
        return False
    trouve = [None]

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def _cb(hwnd, _lp):
        if not user32.IsWindowVisible(hwnd):
            return True
        lg = user32.GetWindowTextLengthW(hwnd)
        if lg <= 0:
            return True
        buf = ctypes.create_unicode_buffer(lg + 1)
        user32.GetWindowTextW(hwnd, buf, lg + 1)
        if cible_low in buf.value.lower():
            trouve[0] = hwnd
            return False
        return True

    user32.EnumWindows(_cb, 0)
    if trouve[0]:
        user32.ShowWindow(trouve[0], 9)  # SW_RESTORE
        user32.SetForegroundWindow(trouve[0])
        return True
    return False


def _envoyer_clic(x: int, y: int, bouton: str = "gauche", double: bool = False) -> None:
    user32.SetCursorPos(int(x), int(y))
    time.sleep(0.03)
    down = MOUSEEVENTF_RIGHTDOWN if bouton == "droit" else MOUSEEVENTF_LEFTDOWN
    up = MOUSEEVENTF_RIGHTUP if bouton == "droit" else MOUSEEVENTF_LEFTUP
    nb = 2 if double else 1
    for _ in range(nb):
        user32.mouse_event(down, 0, 0, 0, 0)
        time.sleep(0.025)
        user32.mouse_event(up, 0, 0, 0, 0)
        if double:
            time.sleep(0.06)


def _envoyer_raccourci(combo: str) -> None:
    """Exécute un raccourci clavier du type 'Ctrl+C', 'Ctrl+V', 'Alt+Tab', 'Entree'."""
    parts = [p.strip().lower() for p in (combo or "").split("+") if p.strip()]
    vks = [NOMS_VK[p] for p in parts if p in NOMS_VK]
    if not vks:
        return
    for vk in vks:
        user32.keybd_event(vk, 0, 0, 0)
        time.sleep(0.02)
    for vk in reversed(vks):
        user32.keybd_event(vk, 0, KEYEVENTF_KEYUP, 0)
        time.sleep(0.02)


def _envoyer_texte_unicode(texte: str) -> None:
    """Saisit du texte Unicode (accents français inclus) via SendInput sans toucher au presse-papiers."""
    for ch in str(texte or ""):
        if ch == "\n":
            _envoyer_raccourci("entree")
            continue
        code = ord(ch)
        inp_down = _INPUT(type=INPUT_KEYBOARD, union=_INPUT_UNION(ki=_KEYBDINPUT(wVk=0, wScan=code, dwFlags=KEYEVENTF_UNICODE, time=0, dwExtraInfo=None)))
        inp_up = _INPUT(type=INPUT_KEYBOARD, union=_INPUT_UNION(ki=_KEYBDINPUT(wVk=0, wScan=code, dwFlags=KEYEVENTF_UNICODE | KEYEVENTF_KEYUP, time=0, dwExtraInfo=None)))
        arr = (_INPUT * 2)(inp_down, inp_up)
        user32.SendInput(2, ctypes.byref(arr), ctypes.sizeof(_INPUT))
        time.sleep(0.012)


# ── Persistance JSON (sans secret) ────────────────────────────────────────────

def charger_routines() -> list[dict[str, Any]]:
    """Charge la liste des routines enregistrées (non archivées)."""
    if not FICHIER_ROUTINES.is_file():
        return []
    try:
        lu = json.loads(FICHIER_ROUTINES.read_text(encoding="utf-8"))
        if isinstance(lu, list):
            return [r for r in lu if isinstance(r, dict) and not r.get("archivee")]
        return []
    except Exception as e:
        log.warning("Routines : erreur lecture JSON : %s", e)
        return []


def _charger_toutes_routines_brut() -> list[dict[str, Any]]:
    if not FICHIER_ROUTINES.is_file():
        return []
    try:
        lu = json.loads(FICHIER_ROUTINES.read_text(encoding="utf-8"))
        return lu if isinstance(lu, list) else []
    except Exception:
        return []


def _sauver_toutes_routines(liste: list[dict[str, Any]]) -> None:
    DOSSIER_CONFIG.mkdir(parents=True, exist_ok=True)
    FICHIER_ROUTINES.write_text(json.dumps(liste, indent=2, ensure_ascii=False), encoding="utf-8")


def sauver_routine(nom: str, actions: list[dict[str, Any]], routine_id: str = "") -> dict[str, Any]:
    """Enregistre ou met à jour une routine nommée."""
    nom_propre = (nom or "").strip() or "Routine sans nom"
    liste = _charger_toutes_routines_brut()
    rid = (routine_id or "").strip() or ("rt_" + uuid.uuid4().hex[:8])
    maintenant = datetime.now().strftime("%Y-%m-%d %H:%M")
    objet = {
        "id": rid,
        "nom": nom_propre,
        "actions": list(actions or []),
        "maj_le": maintenant,
        "archivee": False,
    }
    remplace = False
    for i, r in enumerate(liste):
        if isinstance(r, dict) and r.get("id") == rid:
            liste[i] = objet
            remplace = True
            break
    if not remplace:
        liste.append(objet)
    _sauver_toutes_routines(liste)
    return {"ok": True, "routine": objet}


def archiver_routine(routine_id: str) -> dict[str, Any]:
    """Masque/archive une routine sans supprimer le fichier."""
    liste = _charger_toutes_routines_brut()
    trouve = False
    for r in liste:
        if isinstance(r, dict) and r.get("id") == routine_id:
            r["archivee"] = True
            trouve = True
    if trouve:
        _sauver_toutes_routines(liste)
    return {"ok": trouve}


# ── Enregistreur en direct (Souris, Fenêtres, Raccourcis) ─────────────────────

def _boucle_enregistrement() -> None:
    """Thread d'enregistrement à 50 Hz. Arrêt immédiat par F10 ou appel API."""
    actions: list[dict[str, Any]] = []
    dernier_t = time.time()
    derniere_fen = ""
    prev_l = False
    prev_r = False
    prev_keys: dict[int, bool] = {}

    # Touches surveillées pour raccourcis et navigation
    touches_suivies = [
        ("c", ord("C")),
        ("v", ord("V")),
        ("x", ord("X")),
        ("a", ord("A")),
        ("z", ord("Z")),
        ("s", ord("S")),
        ("entree", VK_RETURN),
        ("tab", VK_TAB),
        ("retour", VK_BACK),
        ("suppr", VK_DELETE),
    ]

    def _ajouter_delai_et_fenetre(fen: str):
        nonlocal dernier_t, derniere_fen
        maintenant = time.time()
        dt = round(min(maintenant - dernier_t, 10.0), 2)
        if dt >= 0.25 and actions:
            actions.append({"type": "pause", "secondes": dt})
        dernier_t = maintenant
        if fen and fen != derniere_fen:
            derniere_fen = fen
            # Garder un motif court du titre de fenêtre
            motif = fen[:60]
            actions.append({"type": "activer_fenetre", "titre": motif})

    try:
        while not _stop_enreg.is_set():
            # Touche d'arrêt d'urgence F10
            if _touche_enfoncee(VK_F10):
                _stop_enreg.set()
                break

            fen = _titre_fenetre_active()
            sensible = _fenetre_est_sensible(fen)

            # Clic gauche
            l_down = _touche_enfoncee(VK_LBUTTON)
            if l_down and not prev_l:
                x, y = _position_souris()
                _ajouter_delai_et_fenetre(fen)
                actions.append({"type": "clic", "x": x, "y": y, "bouton": "gauche", "fenetre": fen[:45]})
                with _verrou:
                    _etat["actions_capturees"] = list(actions)
            prev_l = l_down

            # Clic droit
            r_down = _touche_enfoncee(VK_RBUTTON)
            if r_down and not prev_r:
                x, y = _position_souris()
                _ajouter_delai_et_fenetre(fen)
                actions.append({"type": "clic_droit", "x": x, "y": y, "bouton": "droit", "fenetre": fen[:45]})
                with _verrou:
                    _etat["actions_capturees"] = list(actions)
            prev_r = r_down

            # Raccourcis clavier (Ctrl+C, Ctrl+V, Ctrl+A, Alt+Tab, Entrée, Tab...)
            if not sensible:
                ctrl = _touche_enfoncee(VK_CONTROL)
                alt = _touche_enfoncee(VK_MENU)
                for nom_k, vk in touches_suivies:
                    enfonce = _touche_enfoncee(vk)
                    if enfonce and not prev_keys.get(vk, False):
                        if ctrl and nom_k in ("c", "v", "x", "a", "z", "s"):
                            _ajouter_delai_et_fenetre(fen)
                            actions.append({"type": "raccourci", "touches": f"Ctrl+{nom_k.upper()}"})
                            with _verrou:
                                _etat["actions_capturees"] = list(actions)
                        elif alt and nom_k == "tab":
                            _ajouter_delai_et_fenetre(fen)
                            actions.append({"type": "raccourci", "touches": "Alt+Tab"})
                            with _verrou:
                                _etat["actions_capturees"] = list(actions)
                        elif not ctrl and not alt and nom_k in ("entree", "tab"):
                            _ajouter_delai_et_fenetre(fen)
                            actions.append({"type": "raccourci", "touches": nom_k.capitalize()})
                            with _verrou:
                                _etat["actions_capturees"] = list(actions)
                    prev_keys[vk] = enfonce

            time.sleep(0.02)
    finally:
        with _verrou:
            _etat["enregistrement"] = False
            _etat["actions_capturees"] = list(actions)
            _etat["dernier_message"] = f"Enregistrement terminé ({len(actions)} étape(s) capturée(s))."


def demarrer_enregistrement() -> dict[str, Any]:
    with _verrou:
        if _etat["enregistrement"]:
            return {"ok": False, "erreur": "Un enregistrement est déjà en cours."}
        if _etat["lecture"]:
            return {"ok": False, "erreur": "Une routine est en cours d'exécution."}
        _etat["enregistrement"] = True
        _etat["actions_capturees"] = []
        _etat["dernier_message"] = "Enregistrement en cours… (appuyez sur F10 ou Arrêter pour terminer)"
    _stop_enreg.clear()
    t = threading.Thread(target=_boucle_enregistrement, daemon=True, name="routines-recorder")
    t.start()
    return {"ok": True, "enregistrement": True}


def arreter_enregistrement() -> dict[str, Any]:
    _stop_enreg.set()
    time.sleep(0.08)
    with _verrou:
        return {
            "ok": True,
            "enregistrement": False,
            "actions": list(_etat["actions_capturees"]),
        }


# ── Lecteur / Exécution de routine ────────────────────────────────────────────

def _attendre_interruptible(secondes: float) -> bool:
    """Attend `secondes` par tranches de 50 ms. Retourne False si arrêt d'urgence (Échap/F10/Stop)."""
    fin = time.time() + max(0.0, float(secondes))
    while time.time() < fin:
        if _stop_lect.is_set() or _touche_enfoncee(VK_ESCAPE) or _touche_enfoncee(VK_F10):
            _stop_lect.set()
            return False
        time.sleep(0.05)
    return True


def _boucle_lecture(nom: str, actions: list[dict[str, Any]], vitesse: float, repetitions: int) -> None:
    try:
        v = max(0.25, min(4.0, float(vitesse or 1.0)))
        reps = max(1, min(50, int(repetitions or 1)))
        total = len(actions) * reps
        compteur = 0

        for _rep in range(reps):
            for act in actions:
                if _stop_lect.is_set() or _touche_enfoncee(VK_ESCAPE) or _touche_enfoncee(VK_F10):
                    _stop_lect.set()
                    with _verrou:
                        _etat["dernier_message"] = "Routine interrompue (arrêt d'urgence)."
                    return
                compteur += 1
                with _verrou:
                    _etat["etape_courante"] = compteur
                    _etat["total_etapes"] = total

                typ = (act.get("type") or "").strip().lower()
                if typ == "pause":
                    if not _attendre_interruptible(float(act.get("secondes", 0.5)) / v):
                        return
                elif typ == "activer_fenetre":
                    _activer_fenetre_par_titre(str(act.get("titre") or ""))
                    if not _attendre_interruptible(0.25 / v):
                        return
                elif typ == "clic":
                    _envoyer_clic(int(act.get("x", 0)), int(act.get("y", 0)), "gauche", False)
                elif typ == "double_clic":
                    _envoyer_clic(int(act.get("x", 0)), int(act.get("y", 0)), "gauche", True)
                elif typ == "clic_droit":
                    _envoyer_clic(int(act.get("x", 0)), int(act.get("y", 0)), "droit", False)
                elif typ == "raccourci":
                    _envoyer_raccourci(str(act.get("touches") or ""))
                elif typ == "texte":
                    _envoyer_texte_unicode(str(act.get("texte") or ""))

                if not _attendre_interruptible(0.1 / v):
                    return

        with _verrou:
            _etat["dernier_message"] = f"Routine « {nom} » terminée avec succès."
    except Exception as e:
        log.warning("Erreur lecture routine %s : %s", nom, e)
        with _verrou:
            _etat["dernier_message"] = f"Erreur routine : {e}"
    finally:
        with _verrou:
            _etat["lecture"] = False
            _etat["routine_en_cours"] = ""


def executer_routine(routine_id: str = "", actions_directes: list[dict[str, Any]] | None = None, vitesse: float = 1.0, repetitions: int = 1) -> dict[str, Any]:
    with _verrou:
        if _etat["enregistrement"]:
            return {"ok": False, "erreur": "Arrêtez l'enregistrement avant de lancer une routine."}
        if _etat["lecture"]:
            return {"ok": False, "erreur": "Une routine est déjà en cours d'exécution."}

    nom = "Routine"
    actions = list(actions_directes or [])
    if routine_id and not actions:
        for r in charger_routines():
            if r.get("id") == routine_id:
                nom = r.get("nom") or nom
                actions = list(r.get("actions") or [])
                break
    if not actions:
        return {"ok": False, "erreur": "Aucune étape à exécuter dans cette routine."}

    _stop_lect.clear()
    with _verrou:
        _etat["lecture"] = True
        _etat["routine_en_cours"] = nom
        _etat["etape_courante"] = 0
        _etat["total_etapes"] = len(actions) * max(1, min(50, int(repetitions or 1)))
        _etat["dernier_message"] = f"Exécution de « {nom} »… (Échap ou F10 pour arrêter)"

    t = threading.Thread(target=_boucle_lecture, args=(nom, actions, vitesse, repetitions), daemon=True, name="routines-player")
    t.start()
    return {"ok": True, "lecture": True, "nom": nom}


def arreter_lecture() -> dict[str, Any]:
    _stop_lect.set()
    return {"ok": True, "arrete": True}


def etat_routines() -> dict[str, Any]:
    with _verrou:
        return {
            "ok": True,
            "enregistrement": _etat["enregistrement"],
            "lecture": _etat["lecture"],
            "routine_en_cours": _etat["routine_en_cours"],
            "etape_courante": _etat["etape_courante"],
            "total_etapes": _etat["total_etapes"],
            "nb_actions_capturees": len(_etat["actions_capturees"]),
            "actions_capturees": list(_etat["actions_capturees"]),
            "dernier_message": _etat["dernier_message"],
        }
