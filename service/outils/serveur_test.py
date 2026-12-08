# -*- coding: utf-8 -*-
"""Mini serveur de test (127.0.0.1 uniquement) utilisé par test.ps1. Il s'arrête tout seul.
- /fichier-test.txt         : fichier « en pièce jointe » pour tester /telecharger (lot 2)
- /page-pub.html            : page avec une fausse pub (script + 2 encarts) pour tester le bloqueur (lot 3)
- /pub-test-navigateur/...  : la fausse pub
- /liste-test.txt           : petite liste de filtres qui bloque la fausse pub
Le titre de la page donne le résultat : « RESULTAT script=BLOQUE|CHARGE specifique=CACHE|VISIBLE generique=... ».
Usage : python serveur_test.py [port] [durée en secondes]   (par défaut 9231, 300 s)
"""
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9231
DUREE = int(sys.argv[2]) if len(sys.argv) > 2 else 300
FICHIER = "Navigateur maison - fichier de test du lot 2\n"
LISTE = """[Adblock Plus 2.0]
! Title: Liste de test du Navigateur maison (lot 3)
! Ne bloque que la fausse pub de la page de test locale.
/pub-test-navigateur/$script,domain=127.0.0.1
127.0.0.1##.banniere-pub-test-navigateur
##.encart-pub-generique-test-navigateur
"""
PUB = "window.etatPubTest = 'CHARGE';\n"
PAGE = """<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>attente</title>
<script>window.etatPubTest = 'BLOQUE';</script>
<script src="/pub-test-navigateur/annonce.js?n=%(n)s"></script>
</head><body>
<h1>Page de test du bloqueur</h1>
<div class="banniere-pub-test-navigateur">PUB SPECIFIQUE</div>
<div class="encart-pub-generique-test-navigateur">PUB GENERIQUE</div>
<p id="resultat">...</p>
<script>
function vu(sel) { var e = document.querySelector(sel); return e && getComputedStyle(e).display !== 'none' ? 'VISIBLE' : 'CACHE'; }
setTimeout(function () {
  var t = 'RESULTAT script=' + window.etatPubTest + ' specifique=' + vu('.banniere-pub-test-navigateur') +
          ' generique=' + vu('.encart-pub-generique-test-navigateur');
  document.title = t;
  document.getElementById('resultat').textContent = t;
}, 1500);
</script>
</body></html>
"""


class Gestionnaire(BaseHTTPRequestHandler):
    compteur = 0

    def envoyer(self, code, type_contenu, corps, entetes=None):
        donnees = corps.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", type_contenu)
        self.send_header("Cache-Control", "no-store")
        for k, v in (entetes or {}).items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(donnees)))
        self.end_headers()
        self.wfile.write(donnees)

    def do_GET(self):
        chemin = self.path.split("?", 1)[0]
        if chemin == "/fichier-test.txt":
            self.envoyer(200, "application/octet-stream", FICHIER,
                         {"Content-Disposition": "attachment; filename=fichier-test-navigateur.txt"})
        elif chemin == "/page-pub.html":
            Gestionnaire.compteur += 1
            self.envoyer(200, "text/html; charset=utf-8", PAGE % {"n": Gestionnaire.compteur})
        elif chemin.startswith("/pub-test-navigateur/"):
            self.envoyer(200, "application/javascript", PUB)
        elif chemin == "/liste-test.txt":
            self.envoyer(200, "text/plain; charset=utf-8", LISTE)
        else:
            self.envoyer(404, "text/plain", "introuvable")

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    serveur = ThreadingHTTPServer(("127.0.0.1", PORT), Gestionnaire)
    threading.Timer(DUREE, serveur.shutdown).start()
    serveur.serve_forever()
