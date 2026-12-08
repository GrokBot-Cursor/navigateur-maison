# Service de pilotage : les routes (lots 1 à 4b)

- Adresse : `http://127.0.0.1:9223`, joignable uniquement depuis le PC.
- Chaque appel doit porter l'en-tête `X-Token` avec le jeton local, déchiffré depuis `secrets\api-token.dpapi`. Sans lui, la réponse est **401**. Si l'appel ne vient pas du PC lui-même, la réponse est **403**.
- Les corps de requête sont en JSON (UTF-8). Les réponses aussi.
- Le jeton, les textes saisis et les paramètres d'adresse ne sont jamais écrits dans `logs\service.log`.
- Aucune route n'exécute de JavaScript fourni par l'appelant (`/evaluer` n'existe pas, volontairement).

Exemple en PowerShell, pour toi seulement (n'affiche jamais le jeton) :
`Invoke-Pilote -Chemin '/etat' -Jeton (Get-JetonLocal -Racine $Racine)`, après avoir chargé `scripts\commun.ps1`.

## Navigateur

| Route | Corps | Rôle |
|---|---|---|
| `GET /etat` | - | Lot, version du service et de Chromium, navigateur ouvert ou non, onglets, modules, état de la surveillance |
| `POST /lancer` | - | Ouvre le navigateur via `scripts\lancer.ps1` et attend qu'il réponde (40 s maximum) |
| `POST /relancer` | - | Ferme proprement le navigateur et le rouvre |
| `GET /gpu` | - | Les informations de `chrome://gpu` : `acceleration_materielle`, `featureStatus`, cartes |
| `GET /aide` | - | Liste des routes |

## Onglets

| Route | Corps | Rôle |
|---|---|---|
| `GET /onglets` | - | Liste des onglets : `tab_id`, titre, url |
| `POST /ouvrir` | `{url, attendre=true}` | Ouvre un onglet (http/https ou about:blank) et attend la fin du chargement. Renvoie `tab_id` |
| `POST /lire` | `{tab_id, max_caracteres=200000}` | Titre, adresse et texte visible de la page |
| `POST /capture` | `{tab_id}` | Capture PNG enregistrée dans `logs\captures\`, renvoie le chemin |
| `POST /cliquer` | `{tab_id, selecteur}` | Clique sur l'élément (sélecteur CSS), comme une vraie souris |
| `POST /remplir` | `{tab_id, selecteur, texte}` | Vide le champ puis tape le texte |
| `POST /fermer` | `{tab_id}` | Ferme l'onglet |

## Téléchargement (lot 2)

| Route | Corps | Rôle |
|---|---|---|
| `POST /telecharger` | `{url, delai=300, ecraser=false}` | Télécharge le fichier avec le navigateur, donc avec les connexions du profil, dans `telechargements\` (modifiable dans `config\service.json`). Si le nom existe déjà : `nom (1).ext`, sauf avec `ecraser=true`. Un nouvel essai est fait si le navigateur annule. Renvoie chemin, nom et taille. Code **422** si le lien ouvre une page au lieu d'un fichier |

## Modules (lot 2)

Un module est une extension maison rangée dans `extensions\<nom>\`, avec un `manifest.json`. Mets-y un champ `key` (clé publique) : l'identifiant du module reste alors fixe, ce qui permet au service de le retrouver de façon fiable.

| Route | Corps | Rôle |
|---|---|---|
| `GET /modules?verifier=true` | - | Pour chaque module : version du fichier, actif ou non, identifiant, version et état réellement chargés (`charge`, `etat_chrome`). Indique si le mode développeur est actif, et l'active si besoin |
| `POST /modules/recharger` | `{nom}` | Recharge le module à chaud et renvoie la nouvelle version. Si le module a été désactivé, il est réactivé d'abord |

Comment ça marche : le service ouvre un instant `chrome://extensions` en arrière-plan et utilise l'API officielle `chrome.developerPrivate`, celle des boutons « Mode développeur » et « Recharger » de la page. Sans mode développeur, Chromium désactive une extension décompressée dès qu'on la recharge (raison « unsupportedDeveloperExtension »). Sous Windows, ce réglage est signé dans `Secure Preferences` : modifier le fichier `Preferences` ne marche pas, d'où cette méthode.
| `POST /modules/activer` | `{nom, actif, relancer=false}` | Active ou désactive le module dans `config\modules.json`. Le changement compte au prochain lancement, ou tout de suite avec `relancer=true` |

## Mise à jour automatique depuis le dépôt Git local (lot 2)

| Route | Corps | Rôle |
|---|---|---|
| `GET /maj` | - | Réglages (`config\maj.json`), derniers événements de la surveillance, dernier commit local |

Fonctionnement : le service vérifie toutes les 3 s les dossiers `extensions`, `service`, `scripts`, `config`, `docs`, `ressources` et `outils`.
- Un fichier d'un module change : le module est rechargé et sa nouvelle version est notée. Le module démo l'affiche aussi sur son badge.
- `service\pilote.py` change : le service vérifie que le fichier est correct, puis se relance tout seul.
- Après 15 s sans nouveau changement : **commit Git local automatique** (« Sauvegarde auto : ... »). Le contrôle anti-secrets s'applique ; s'il refuse, l'événement « commit refusé » apparaît dans `/maj` et dans le journal.
- GitHub : l'option `github.actif` existe dans `config\maj.json` mais reste à `false`. Elle sera branchée au lot 3, une fois la procédure locale validée.

## Bloqueur de pub (lot 3)

| Route | Corps | Rôle |
|---|---|---|
| `GET /bloqueur` | - | Listes configurées, dernière conversion (`infos` : règles par liste, règles ignorées et pourquoi), date de la dernière mise à jour, et état vivant du module (`extension` : actif, liste blanche, compteur par site, fichiers de règles actifs dans Chromium, erreurs) |
| `POST /bloqueur/actif` | `{actif}` | Allume ou coupe le bloqueur partout |
| `POST /bloqueur/site` | `{site, couper=true}` | Coupe le bloqueur sur un site (liste blanche, sous-domaines compris) ; `couper=false` le réactive. `site` : un nom (`lemonde.fr`) ou une adresse |
| `POST /bloqueur/compteur/remise` | - | Remet le compteur à zéro |
| `POST /bloqueur/listes/maj` | `{telecharger=true}` | Télécharge les listes gratuites (requête conditionnelle : rien n'est retéléchargé si elles n'ont pas changé), les convertit et recharge le module. Renvoie, pour chaque liste, `ok`, `source` (telechargee, inchangee, cache, fichier, erreur), le nombre de règles, et `rechargement` |
| `POST /bloqueur/listes` | `{nom, url ou fichier, titre, active=true}` | Ajoute ou modifie une liste (adresse http(s), ou fichier du dossier comme `config/ma-liste.txt`), puis l'applique |
| `POST /bloqueur/listes/retirer` | `{nom}` | Retire une liste, puis applique |

Fonctionnement :
- La conversion est faite par le service (`service\filtres.py`) et écrite dans `extensions\bloqueur\genere\` (hors Git : ces fichiers sont recréés). Chaque règle est contrôlée avant d'être écrite, car une seule règle invalide empêcherait Chromium de charger le module. Si Chromium refuse quand même les nouvelles règles, le service remet les précédentes et recharge le module (`retour_arriere` dans la réponse).
- Mise à jour automatique : toutes les 24 h par défaut (`config\bloqueur.json`, `maj_toutes_les_heures`), au plus un essai par heure en cas d'échec. Les listes sont des fichiers publics et gratuits, sans clé.
- Les réglages du module (actif, liste blanche, compteur) sont gardés par le module lui-même : il marche sans le service. Pour les lire ou les changer, le service ouvre un instant la page du module (`popup.html?api=1`) en arrière-plan, comme pour `chrome://extensions`.
- Modifier `config\bloqueur-perso.txt` ou `config\bloqueur.json` relance la conversion automatiquement (surveillance du dépôt local).

## Tor dans les fenêtres privées (lots 4 et 4b)

Tor (Tor Expert Bundle officiel, `tor\tor\tor.exe`) n'est lancé qu'à la demande : SOCKS `127.0.0.1:9150`, port de contrôle `127.0.0.1:9151` (authentification par cookie, dans `tor\donnees\`). Le module `tor` (mode « split ») règle le proxy des **fenêtres de navigation privée** du navigateur principal (`chrome.proxy`, portée `incognito_persistent`, SOCKS5 donc DNS par Tor, WebRTC limité au proxy, prédiction réseau coupée). Les fenêtres normales restent en direct. Tor arrêté : les pages privées échouent. Ce n'est pas le Tor Browser.

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/tor/etat` | installé, version, Tor lancé (connexion en %), Tor externe sur 9150, onglets privés ouverts, pays choisi, pays de sortie vérifié |
| POST | `/tor/ouvrir` | corps `{"url": "https://…"}` (facultatif) : démarre Tor si besoin, ouvre une fenêtre privée sur la page Tor du module ; la page confirme le proxy avant d'aller à l'adresse |
| POST | `/tor/arreter` | ferme les fenêtres privées et arrête Tor |
| POST | `/tor/pays` | corps `{"pays": "auto"|"fr"|"ch"|"de"|"nl"|"be"|"gb"|"se"|"ca"|"us"|"jp"}` : mémorisé dans `config\tor.json`, appliqué (SETCONF ExitNodes + StrictNodes 1, ou RESETCONF pour auto, puis NEWNYM ; sinon redémarrage de Tor), puis vérifié sur le relais de sortie (code pays seulement) |
| POST | `/tor/verifier` | check.torproject.org/api/ip depuis la fenêtre privée et depuis la fenêtre normale : `IsTor` seulement, et `ok` |
| POST | `/tor/nouveau-circuit` | Envoie le signal `SIGNAL NEWNYM` au contrôleur Tor pour renouveler l'identité et le circuit Tor |
| GET | `/tor/naviguer` | Paramètre `?url=https://...` : proxy web encapsulé dans Navigateur Maison transitant via SOCKS5 `127.0.0.1:9150` |
| POST | `/tor/tester-echec` | arrête Tor, ouvre une fenêtre privée et vérifie qu'elle ne charge rien (`echec_ferme`), puis la ferme |

Tor s'arrête tout seul 10 minutes après la fermeture de la dernière fenêtre privée. Journal : `logs\tor.log`.

## Accueil maison (lot 4)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/accueil/etat` | version du service et état de Tor (utilisé par la page d'accueil) |
| GET | `/accueil/verifier` | ouvre un Nouvel onglet en arrière-plan : est-ce l'accueil maison, a-t-il son jeton de session, le thème sombre est-il actif |

La page d'accueil n'a pas le jeton local. Le service lui remet un **jeton de session** (gardé en mémoire, nouveau à chaque démarrage du service) dans `chrome.storage.session`. Ce jeton n'ouvre que `/accueil/etat`, `/tor/etat`, `/tor/ouvrir`, `/tor/arreter`, `/tor/pays`, les routes `/scripts*` et `/wireguard*`, et seulement depuis l'origine `chrome-extension://` des modules accueil, tor et scripts (en-tête `X-Jeton-Page`). Toutes les autres routes demandent toujours le jeton local (`X-Token`).

## Scripts maison (lot 5)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/scripts` | Liste tous les scripts utilisateurs (`config\scripts\`), métadonnées et état actif |
| GET | `/scripts/{nom}` | Renvoie le code source et les métadonnées d'un script |
| POST | `/scripts/activer` | Active ou désactive un script (`{"nom": "nom-du-script", "actif": true\|false}`) |
| POST | `/scripts` | Enregistre ou modifie un script (`{"nom": "nom", "code": "..."}`) |
| DELETE | `/scripts/{nom}` | Supprime un script |

## WireGuard Freebox (lot 6)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/wireguard/etat` | État du client WireGuard, nom du tunnel actif et connectivité locale Freebox |
| POST | `/wireguard/connecter` | Lance le tunnel WireGuard vers la Freebox via `wireguard.exe /installtunnelservice` |
| POST | `/wireguard/deconnecter` | Coupe le tunnel WireGuard via `wireguard.exe /uninstalltunnelservice` |
| POST | `/wireguard/importer` | Importe une configuration Freebox (`{"contenu": "..."}`) dans `config\wireguard\freebox.conf` |

## Freebox (lot 7)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/freebox/etat` | État complet de la Freebox : modèle, version d'API, statut de connectivité, débits temps réel montant/descendant, volume cumulé, appareils connectés au réseau local et statut des téléchargements Freebox |
| GET | `/freebox/telechargements` | Liste complète et détaillée des téléchargements Freebox (nom, taille, débit, progression, état) |
| POST | `/freebox/telechargements/ajouter` | Ajoute un téléchargement (URL directe ou lien magnet) sans mot de passe |
| POST | `/freebox/telechargements/action` | Effectue une action sur un téléchargement : `pause`, `reprendre`, `supprimer` |
| GET | `/freebox/appareils` | Liste exhaustive des périphériques du réseau local (LAN) avec IP, type, connectivité |
| GET | `/freebox/vms` | Liste des machines virtuelles hébergées sur la Freebox Ultra |
| POST | `/freebox/vms/action` | Démarre ou arrête une machine virtuelle |
| GET | `/freebox/fichiers/disques` | Liste des disques internes et partitions |
| GET | `/freebox/fichiers/dossier` | Contenu d'un dossier de stockage Freebox |
| GET | `/freebox/appels` | Historique du journal des appels téléphoniques |
| GET | `/freebox/profils` | Profils et règles du contrôle parental |
| POST | `/freebox/associer` | Déclenche une demande d'autorisation d'application officielle sur la Freebox Ultra. Renvoie `track_id` et le statut d'attente |
| GET | `/freebox/associer/{track_id}` | Vérifie si l'utilisateur a appuyé sur la flèche droite de la Freebox pour valider l'association. Si oui, chiffre et enregistre le jeton de manière sécurisée avec Windows DPAPI |

## Médias (lot 8)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/medias/etat` | Statut de disponibilité de l'ensemble des services de la maison : qBittorrent, Plex, Overseerr, Tautulli et C411 |
| GET | `/medias/qbittorrent` | Informations de transfert en temps réel (débits dl/up globaux) et liste complète des torrents avec état et progression |
| POST | `/medias/qbittorrent/action` | Effectue une action sur qBittorrent : `add` (`{"action": "add", "urls": "magnet:..."}`), `pause`, `resume`, `delete` |
| GET | `/medias/plex/recents` | Derniers ajouts de films/séries sur le serveur Plex local |
| GET | `/medias/overseerr/demandes` | Liste des demandes récentes de médias sur le serveur Overseerr |
| GET | `/medias/tautulli/activite` | Statistiques de streaming en direct et flux actifs sur Tautulli |
| POST | `/medias/config` | Modifie ou personnalise les adresses IP et clés des services multimédias |

## Guide TV & TMDb (lot 9)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/guidetv/soir` | Programmes de première partie de soirée (21h10) pour l'ensemble des 27 chaînes de la TNT |
| GET | `/guidetv/direct` | Programmes en direct actuellement sur la TNT avec calcul du pourcentage de progression et minutes restantes |
| GET | `/guidetv/programme/{id}` | Fiche détaillée d'un programme TV spécifique avec enrichissement TMDb si disponible |
| GET | `/guidetv/config` | Configuration active du guide TV (favoris, état de la clé TMDb masquée, URL XMLTV) |
| POST | `/guidetv/config` | Enregistre la configuration (clé TMDb, source XMLTV, favoris) |
| POST | `/guidetv/actualiser` | Force le téléchargement et le rafraîchissement complet du flux XMLTV |

## Spotify (lot 10)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/spotify/etat` | État complet du lecteur Spotify (titre, artiste, pochette, progression, appareil actif, statut anti-pub) |
| POST | `/spotify/action` | Commande télécommande : `play`, `pause`, `next`, `previous`, `volume`, `shuffle` |
| GET | `/spotify/playlists` | Liste des playlists de l'utilisateur avec jaquettes et nombre de pistes |
| POST | `/spotify/lire` | Déclenche la lecture d'un URI ou d'une playlist |
| GET | `/spotify/config` | Configuration Spotify active (Client ID masqué, URL Web Player) |
| POST | `/spotify/config` | Enregistre la configuration Spotify (Client ID, URL personnalisée) |
| POST | `/spotify/jetons` | Enregistre les jetons d'accès chiffrés avec Windows DPAPI |

## Communication & Bots (lot 11)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/bots/liste` | Liste des bots configurés (Optimus, Rédacteur), bot actif et disponibilité de Google Gemini |
| GET | `/bots/config` | Paramètres actifs (modèle d'IA, température, état de la clé Google Gemini masquée) |
| POST | `/bots/config` | Met à jour les réglages des bots, le modèle ou enregistre la clé Gemini chiffrée DPAPI |
| GET | `/bots/page_courante` | Extrait le titre, l'URL et le texte épuré de l'onglet actif dans Chromium via DevTools |
| POST | `/bots/message` | Envoie un message à Optimus avec contexte optionnel de la page web active ; retourne la réponse formatée |
| GET | `/bots/historique` | Historique des messages échangés pour le bot demandé |
| POST | `/bots/historique/effacer` | Efface l'historique de discussion d'un bot ou de la session |

## Actions YouTube (lot 12)

| Méthode | Chemin | Rôle |
|---|---|---|
| POST | `/youtube/resumer` | Analyse une vidéo YouTube et produit une synthèse claire avec points clés |
| POST | `/youtube/commentaire` | Prépare une proposition de commentaire personnalisé (ton constructif, chaleureux ou question) |
| GET | `/youtube/config` | Configuration active pour les actions YouTube (ton par défaut, options de transcription) |
| POST | `/youtube/config` | Enregistre les préférences de l'utilisateur pour YouTube |

## Actu & Tendances (lot 13)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/actu/flux` | Flux d'articles agrégé avec filtrage par catégorie (`?categorie=Freebox`) ou recherche (`?recherche=mot`) |
| GET | `/actu/tendances` | Tendances de recherche en direct en France via Google Trends France gratuit |
| GET | `/actu/comptes` | Dernières actualités et publications des comptes officiels et spécialisés suivis |
| POST | `/actu/actualiser` | Force l'invalidation du cache et rafraîchit immédiatement tous les flux |
| GET | `/actu/config` | Configuration des sources RSS, comptes et paramètres de cache |
| POST | `/actu/config` | Enregistre les sources personnalisées (ajout, activation, désactivation) |

## Assistant de premier démarrage (lot 14)

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/assistant/etat` | État d'avancement de l'assistant et détection réelle des clés/services connectés |
| POST | `/assistant/valider` | Valide et termine le parcours d'onboarding avec sauvegarde des étapes franchies |
| POST | `/assistant/reinitialiser` | Réinitialise l'état pour permettre de relancer l'assistant pas-à-pas à la demande |








