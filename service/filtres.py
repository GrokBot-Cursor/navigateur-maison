# -*- coding: utf-8 -*-
"""
Navigateur maison - conversion des listes de filtres pour le bloqueur de pub (lot 3).

Entrée : listes au format Adblock Plus / AdGuard (EasyList, EasyPrivacy, Liste FR,
AdGuard Français, règles perso...).
Sortie : règles declarativeNetRequest (Manifest V3) pour Chromium + règles cosmétiques
(masquage d'éléments par sélecteur CSS).

La correspondance suit celle du convertisseur déclaratif d'AdGuard (tsurlfilter,
DeclarativeConverter) pour les cas courants : ||domaine^, @@ exceptions, $third-party,
$domain=, types de ressources, $important, $match-case, $document, $elemhide,
$generichide, $badfilter... Les règles impossibles en MV3 (redirections, $removeparam,
$csp, scriptlets, sélecteurs étendus, expressions régulières) sont ignorées et comptées.
Écrit en Python (sans Node.js) pour tourner dans le service local, sans dépendance.

Chaque règle produite est vérifiée (valider_regle) : sous Chromium, UNE règle invalide
dans un fichier de règles empêche le chargement de toute l'extension.
"""
import collections
import json
import re

TYPES_DNR = ["main_frame", "sub_frame", "stylesheet", "script", "image", "font", "object", "xmlhttprequest",
             "ping", "csp_report", "media", "websocket", "webtransport", "webbundle", "other"]
TYPES_OPTIONS = {
    "script": "script", "image": "image", "stylesheet": "stylesheet", "css": "stylesheet",
    "object": "object", "object-subrequest": "object", "xmlhttprequest": "xmlhttprequest", "xhr": "xmlhttprequest",
    "subdocument": "sub_frame", "frame": "sub_frame", "ping": "ping", "beacon": "ping", "media": "media",
    "font": "font", "websocket": "websocket", "webtransport": "webtransport", "webbundle": "webbundle",
    "other": "other", "csp_report": "csp_report",
}
METHODES = {"connect", "delete", "get", "head", "options", "patch", "post", "put"}
# options sans effet réseau (exceptions cosmétiques ou propres à AdGuard), gérées à part
OPTIONS_COSMETIQUES = {"elemhide", "ehide", "generichide", "ghide", "specifichide", "shide"}
OPTIONS_SANS_EFFET = {"content", "jsinject", "extension", "stealth", "~match-case", "genericblock", "network",
                      "inline-script", "inline-font", "webrtc"}
# options impossibles en MV3 statique : la règle entière est ignorée
OPTIONS_IMPOSSIBLES = {"redirect", "redirect-rule", "removeparam", "queryprune", "csp", "replace", "rewrite",
                       "header", "removeheader", "permissions", "cookie", "hls", "jsonprune", "xmlprune",
                       "urltransform", "app", "empty", "mp4", "sitekey", "popup", "popunder", "referrerpolicy",
                       "strict1p", "strict3p", "1p-strict", "3p-strict", "urlskip", "uritransform", "ipaddress",
                       "reason", "all"}
PSEUDOS_ETENDUS = (":has-text(", ":-abp-", ":contains(", ":xpath(", ":upward(", ":matches-css", ":matches-attr(",
                   ":matches-path(", ":min-text-length(", ":watch-attr(", ":nth-ancestor(", ":others(", ":if(",
                   ":if-not(", ":properties(", ":remove(", ":remove-attr(", ":remove-class(", ":style(",
                   ":matches-property(", ":is-empty", ":shadow(", ":matches-media(")
SEPARATEURS_COSMETIQUES = re.compile(r"^(.*?)(#@\$\?#|#\$\?#|#@\?#|#\?#|#@\$#|#\$#|#@%#|#%#|#@#|##)(.*)$")
MOTIF_DOMAINES = re.compile(r"^[a-z0-9.*,~_\-]*$", re.I)
MOTIF_HOTE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$")
MOTIF_HOTES_FICHIER = re.compile(r"^(?:0\.0\.0\.0|127\.0\.0\.1|::1?)\s+([a-z0-9.\-_]+)\s*(?:#.*)?$", re.I)
HOTE_DANS_MOTIF = re.compile(r"^\|\|([a-z0-9.\-]+)\^?\|?$|^\|https?://([a-z0-9.\-]+)/?\^?\|?$", re.I)

PRIORITE = {"blocage": 1, "exception": 2, "blocage_important": 3, "exception_importante": 4}
TAILLE_RULESET = 30000          # règles par fichier (minimum garanti par Chromium pour une extension)
SELECTEURS_PAR_REGLE_CSS = 40   # un sélecteur invalide n'annule que son paquet


def normaliser_domaine(brut):
    """Domaine en minuscules et en ASCII (punycode). None si inutilisable (joker, regex, caractères invalides)."""
    d = (brut or "").strip().lower().rstrip(".")
    if not d or "*" in d or "/" in d:
        return None
    try:
        d = d.encode("idna").decode("ascii")
    except UnicodeError:
        return None
    if not MOTIF_HOTE.match(d) or len(d) > 253:
        return None
    return d


def _ascii_imprimable(texte):
    return all(0x21 <= ord(c) <= 0x7E for c in texte)


def valider_regle(r):
    """Reproduit les contrôles de Chromium (indexed_rule.cc) qui feraient échouer le chargement."""
    a = r.get("action", {}).get("type")
    c = r.get("condition", {})
    if a not in ("block", "allow", "allowAllRequests"):
        return False
    if not isinstance(r.get("id"), int) or r["id"] < 1 or not isinstance(r.get("priority"), int) or r["priority"] < 1:
        return False
    uf = c.get("urlFilter")
    if uf is not None:
        if not uf or not _ascii_imprimable(uf) or uf.startswith("||*"):
            return False
    for cle in ("initiatorDomains", "excludedInitiatorDomains", "requestDomains", "excludedRequestDomains"):
        if cle in c:
            v = c[cle]
            if not isinstance(v, list) or (not v and not cle.startswith("excluded")):
                return False
            if any(not isinstance(d, str) or not d or not _ascii_imprimable(d) for d in v):
                return False
    if "requestMethods" in c and (not c["requestMethods"] or any(m not in METHODES for m in c["requestMethods"])):
        return False
    if "resourceTypes" in c and "excludedResourceTypes" in c:
        return False
    if "resourceTypes" in c:
        if not c["resourceTypes"] or any(t not in TYPES_DNR for t in c["resourceTypes"]):
            return False
    if "excludedResourceTypes" in c:
        ex = c["excludedResourceTypes"]
        if any(t not in TYPES_DNR for t in ex) or len(set(ex)) >= len(TYPES_DNR):
            return False
    if a == "allowAllRequests":
        t = c.get("resourceTypes")
        if not t or any(x not in ("main_frame", "sub_frame") for x in t):
            return False
    if c.get("domainType") not in (None, "firstParty", "thirdParty"):
        return False
    return True


def _domaines_option(valeur):
    """'a.com|~b.com' -> (positifs, negatifs, perdus) ; perdus = entrées inutilisables."""
    pos, neg, perdus = [], [], 0
    for brut in valeur.split("|"):
        brut = brut.strip()
        if not brut:
            continue
        negatif = brut.startswith("~")
        d = normaliser_domaine(brut[1:] if negatif else brut)
        if d is None:
            perdus += 1
            continue
        (neg if negatif else pos).append(d)
    return sorted(set(pos)), sorted(set(neg)), perdus


def _hote_du_motif(motif):
    m = HOTE_DANS_MOTIF.match(motif or "")
    if not m:
        return None
    return normaliser_domaine(m.group(1) or m.group(2))


class Convertisseur:
    def __init__(self):
        self.lignes_reseau = []                 # (liste, texte)
        self.badfilter = set()
        self.generique = set()
        self.generique_exceptions = set()
        self.specifique = collections.defaultdict(set)
        self.exceptions = collections.defaultdict(set)
        self.sans = {"cosmetique": set(), "generique": set(), "specifique": set()}
        self.stats = collections.Counter()
        self.par_liste = collections.Counter()

    # ------------------------------------------------------------------ lecture
    def ajouter_liste(self, nom, texte):
        for ligne in texte.splitlines():
            ligne = ligne.strip()
            if not ligne or ligne.startswith("!") or (ligne.startswith("[") and ligne.endswith("]") and "#" not in ligne):
                continue
            if ligne.startswith("#") and not ligne.startswith(("##", "#@#", "#?#", "#$#", "#%#", "#@")):
                continue  # commentaire au format hosts
            self.stats["lignes"] += 1
            m = MOTIF_HOTES_FICHIER.match(ligne)
            if m:
                d = normaliser_domaine(m.group(1))
                if d and d not in ("localhost", "local", "broadcasthost"):
                    self.lignes_reseau.append((nom, "||%s^" % d))
                continue
            mc = SEPARATEURS_COSMETIQUES.match(ligne)
            if mc and MOTIF_DOMAINES.match(mc.group(1)) and not ligne.startswith(("|", "@@")):
                self._cosmetique(nom, mc.group(1), mc.group(2), mc.group(3))
                continue
            if re.match(r"^[a-z0-9.,~*\-_]*\$@?\$", ligne, re.I):
                self.stats["ignore:filtrage_html"] += 1
                continue
            if ligne.endswith("$badfilter") or ",badfilter" in ligne or "$badfilter," in ligne:
                self.badfilter.add(self._sans_badfilter(ligne))
                continue
            self.lignes_reseau.append((nom, ligne))

    @staticmethod
    def _sans_badfilter(ligne):
        i = ligne.rfind("$")
        opts = [o for o in ligne[i + 1:].split(",") if o.strip().lower() != "badfilter"]
        return ligne[:i] + ("$" + ",".join(opts) if opts else "")

    # ------------------------------------------------------------------ cosmétique
    def _cosmetique(self, nom, domaines, sep, sel):
        sel = sel.strip()
        if sep not in ("##", "#@#"):
            self.stats["ignore:cosmetique_avancee"] += 1
            return
        bas = sel.lower()
        if (not sel or sel.startswith(("+js(", "^", "%")) or "{" in sel or "}" in sel or len(sel) > 1000
                or any(p in bas for p in PSEUDOS_ETENDUS) or sel.startswith("[$")):
            self.stats["ignore:selecteur_etendu"] += 1
            return
        pos, neg, perdus = _domaines_option(domaines.replace(",", "|")) if domaines else ([], [], 0)
        if domaines and not pos and not neg:
            self.stats["ignore:domaine_joker"] += 1
            return
        if sep == "#@#":
            if not domaines:
                self.generique_exceptions.add(sel)
            for d in pos:
                self.exceptions[d].add(sel)
            self.stats["cosmetique:exception"] += 1
            return
        if not pos:
            if perdus:          # uniquement des domaines à joker : on n'élargit pas à tous les sites
                self.stats["ignore:domaine_joker"] += 1
                return
            self.generique.add(sel)
            for d in neg:
                self.exceptions[d].add(sel)
        else:
            for d in pos:
                self.specifique[d].add(sel)
            for d in neg:
                self.exceptions[d].add(sel)
        self.par_liste[nom + ":cosmetique"] += 1
        self.stats["cosmetique:masquage"] += 1

    # ------------------------------------------------------------------ réseau
    def _reseau(self, texte):
        """Une ligne réseau -> (genre, règle sans id) ou (None, raison)."""
        exception = texte.startswith("@@")
        corps = texte[2:] if exception else texte
        motif, options = corps, []
        if corps.startswith("/") and len(corps) > 2:
            # /.../ : expression régulière si elle contient des caractères spéciaux, sinon simple chemin
            fin = len(corps) - 1 if corps.endswith("/") else corps.rfind("/$")
            if fin > 0 and re.search(r"[\\()\[\]{}?+|$^]", corps[1:fin]):
                return None, "regex"
        i = corps.rfind("$")
        if i >= 0 and re.match(r"^[a-z0-9~_\-]+(=|,|$)", corps[i + 1:], re.I):
            motif, options = corps[:i], [o.strip() for o in corps[i + 1:].split(",") if o.strip()]
        cond = {}
        types_pos, types_neg = set(), set()
        important = document = urlblock = False
        cosm = set()
        for o in options:
            nom_o, _, valeur = o.partition("=")
            nom_o = nom_o.lower()
            neg = nom_o.startswith("~")
            base = nom_o[1:] if neg else nom_o
            if base in TYPES_OPTIONS:
                (types_neg if neg else types_pos).add(TYPES_OPTIONS[base])
            elif base in ("document", "doc"):
                if neg:
                    types_neg.add("main_frame")
                else:
                    document = True
            elif base in ("third-party", "3p"):
                cond["domainType"] = "firstParty" if neg else "thirdParty"
            elif base in ("first-party", "1p"):
                cond["domainType"] = "thirdParty" if neg else "firstParty"
            elif base == "match-case":
                if not neg:
                    cond["isUrlFilterCaseSensitive"] = True
            elif base == "important":
                important = True
            elif base in ("domain", "from"):
                pos, negd, perdus = _domaines_option(valeur)
                if perdus and not pos and not negd:
                    return None, "domaine_joker"
                if perdus and not pos:
                    return None, "domaine_joker"     # éviter d'élargir une règle limitée à des domaines
                if pos:
                    cond["initiatorDomains"] = pos
                if negd:
                    cond["excludedInitiatorDomains"] = negd
            elif base == "to":
                pos, negd, perdus = _domaines_option(valeur)
                if perdus and not pos:
                    return None, "domaine_joker"
                if pos:
                    cond["requestDomains"] = pos
                if negd:
                    cond["excludedRequestDomains"] = negd
            elif base == "denyallow":
                pos, negd, perdus = _domaines_option(valeur)
                if pos:
                    cond["excludedRequestDomains"] = sorted(set(cond.get("excludedRequestDomains", [])) | set(pos))
            elif base == "method":
                pos_m, neg_m = [], []
                for m in valeur.lower().split("|"):
                    m = m.strip()
                    if m.startswith("~") and m[1:] in METHODES:
                        neg_m.append(m[1:])
                    elif m in METHODES:
                        pos_m.append(m)
                if pos_m:
                    cond["requestMethods"] = sorted(set(pos_m))
                elif neg_m:
                    cond["excludedRequestMethods"] = sorted(set(neg_m))
                else:
                    return None, "option:method"
            elif base in OPTIONS_COSMETIQUES:
                cosm.add({"ehide": "elemhide", "ghide": "generichide", "shide": "specifichide"}.get(base, base))
            elif base == "urlblock":
                urlblock = True
            elif base in OPTIONS_SANS_EFFET:
                continue
            elif base in OPTIONS_IMPOSSIBLES:
                return None, "option:" + base
            else:
                return None, "option_inconnue"

        # exceptions cosmétiques ($elemhide, $generichide, $specifichide, @@...$document)
        if exception and (cosm or document):
            hotes = [_hote_du_motif(motif)] if _hote_du_motif(motif) else cond.get("initiatorDomains", [])
            for h in hotes:
                if document or "elemhide" in cosm:
                    self.sans["cosmetique"].add(h)
                if "generichide" in cosm:
                    self.sans["generique"].add(h)
                if "specifichide" in cosm:
                    self.sans["specifique"].add(h)
            if not document and not urlblock and not types_pos:
                return None, "cosmetique_seulement"
        elif cosm and not exception:
            return None, "option_cosmetique_sur_blocage"

        # motif -> urlFilter
        if any(c.isspace() for c in motif):
            return None, "espace"
        if motif.startswith("||*"):
            motif = motif[2:]
        elif motif.startswith("|*"):
            motif = motif[1:]
        coeur = motif.strip("*|^")
        if not _ascii_imprimable(motif or "a"):
            return None, "non_ascii"
        limite = any(k in cond for k in ("initiatorDomains", "requestDomains"))
        if not coeur:
            if not limite:
                return None, "trop_large"
            motif = ""
        elif len(coeur) < 4 and not motif.startswith("||") and not limite:
            return None, "trop_court"

        if exception and (document or urlblock):
            regle = {"action": {"type": "allowAllRequests"}, "condition": dict(cond)}
            regle["condition"]["resourceTypes"] = ["main_frame", "sub_frame"]
            for k in ("excludedResourceTypes",):
                regle["condition"].pop(k, None)
            h = _hote_du_motif(motif)
            if h:
                regle["condition"]["requestDomains"] = [h]
            elif motif:
                regle["condition"]["urlFilter"] = motif
            elif "initiatorDomains" in cond:
                regle["condition"]["requestDomains"] = cond["initiatorDomains"]
                regle["condition"].pop("initiatorDomains", None)
            else:
                return None, "trop_large"
            regle["condition"].pop("domainType", None)
            regle["priority"] = PRIORITE["exception_importante" if important else "exception"]
            return "exception", regle

        if document:
            types_pos.add("main_frame")
        if motif:
            cond["urlFilter"] = motif
        if types_pos:
            cond["resourceTypes"] = sorted(types_pos)
        elif types_neg:
            cond["excludedResourceTypes"] = sorted(types_neg)
        genre = "exception" if exception else "blocage"
        cle = ("exception_importante" if exception else "blocage_important") if important else genre
        regle = {"priority": PRIORITE[cle], "action": {"type": "allow" if exception else "block"}, "condition": cond}
        return genre, regle

    # ------------------------------------------------------------------ résultat
    def resultat(self, max_blocage=150000, max_exceptions=TAILLE_RULESET, max_generiques=30000):
        vus = set()
        blocage, exceptions = [], []
        for nom, texte in self.lignes_reseau:
            if texte in self.badfilter:
                self.stats["ignore:badfilter"] += 1
                continue
            genre, regle = self._reseau(texte)
            if genre is None:
                self.stats["ignore:" + regle] += 1
                continue
            cle = json.dumps(regle, sort_keys=True)
            if cle in vus:
                self.stats["doublon"] += 1
                continue
            vus.add(cle)
            regle_test = dict(regle, id=1)
            if not valider_regle(regle_test):
                self.stats["ignore:invalide"] += 1
                continue
            (exceptions if genre == "exception" else blocage).append(regle)
            self.par_liste[nom + ":reseau"] += 1
        if len(blocage) > max_blocage:
            self.stats["coupe:blocage"] = len(blocage) - max_blocage
            blocage = blocage[:max_blocage]
        if len(exceptions) > max_exceptions:
            self.stats["coupe:exceptions"] = len(exceptions) - max_exceptions
            exceptions = exceptions[:max_exceptions]
        rulesets = {}
        for i in range(0, max(len(blocage), 1), TAILLE_RULESET):
            paquet = blocage[i:i + TAILLE_RULESET]
            rulesets["blocage_%d" % (i // TAILLE_RULESET + 1)] = [dict(r, id=j + 1) for j, r in enumerate(paquet)]
        rulesets["exceptions"] = [dict(r, id=j + 1) for j, r in enumerate(exceptions)]

        generique = sorted(self.generique - self.generique_exceptions)
        if len(generique) > max_generiques:
            self.stats["coupe:generiques"] = len(generique) - max_generiques
            generique = generique[:max_generiques]
        gen_set = set(generique)
        exceptions_c = {h: sorted(s) for h, s in self.exceptions.items() if s}
        # sites où une exception touche un sélecteur générique : le CSS générique y est remplacé par une version filtrée
        generique_filtre = sorted(h for h, s in exceptions_c.items() if gen_set.intersection(s) and MOTIF_HOTE.match(h))
        cosmetique = {
            "generique": generique,
            "specifique": {h: sorted(s) for h, s in self.specifique.items()},
            "exceptions": exceptions_c,
            "sans_cosmetique": sorted(self.sans["cosmetique"]),
            "sans_generique": sorted(self.sans["generique"]),
            "sans_specifique": sorted(self.sans["specifique"]),
            "generique_filtre": generique_filtre,
        }
        css = css_masquage(generique)
        totaux = {"blocage": len(blocage), "exceptions": len(exceptions), "generiques": len(generique),
                  "sites_specifiques": len(self.specifique)}
        return {"rulesets": rulesets, "cosmetique": cosmetique, "css_generique": css, "totaux": totaux,
                "stats": dict(self.stats), "par_liste": dict(self.par_liste)}


def css_masquage(selecteurs):
    morceaux = []
    for i in range(0, len(selecteurs), SELECTEURS_PAR_REGLE_CSS):
        morceaux.append(",\n".join(selecteurs[i:i + SELECTEURS_PAR_REGLE_CSS]) + "\n{display:none !important}")
    return "\n".join(morceaux) + ("\n" if morceaux else "")
