# Journal des versions

## Lot 14 (service lot14-1.0)

- **Assistant de premier démarrage (Onboarding & Synchronisation des comptes et clés gratuites)** (`service/assistant.py`, `config/assistant.json`, `service/pilote.py`, `extensions/accueil/`) :
  - **Parcours pas-à-pas interactif en 6 étapes indépendantes** :
    - *Étape 1 : Profil & Moteur de recherche* : saisie du prénom (« l'utilisateur »), sous-titre et moteur par défaut (Qwant, Google, DuckDuckGo, Ecosia), confirmation de la protection anti-pub active.
    - *Étape 2 : Freebox Ultra* : association sans mot de passe en 1 clic avec guidage interactif sur l'écran tactile de la box.
    - *Étape 3 : Google Gemini (IA Optimus & YouTube)* : lien direct vers Google AI Studio (`https://aistudio.google.com/`), saisie sécurisée chiffrée par Windows DPAPI (`secrets/gemini-cle.dpapi`) ou fonctionnement autonome en local.
    - *Étape 4 : Spotify (Lecteur & Télécommande sans pub)* : liaison Client ID Spotify ou utilisation immédiate du Web Player anti-pub.
    - *Étape 5 : TMDb (Guide TV TNT enrichi)* : lien direct vers TheMovieDb pour enrichir les résumés et affiches de films TNT.
    - *Étape 6 : Récapitulatif global* : badges d'état en direct et bouton de finalisation.
  - **Liberté totale d'utilisation** :
    - Chaque étape possède son bouton « Passer cette étape » ; l'utilisateur n'est jamais bloqué.
    - Bandeau d'accueil non intrusif (`#bandeau-assistant`) avec option « Plus tard ».
    - Relance possible à tout moment depuis les réglages (`#vue-reglages`) ou via l'URL `#assistant`.
  - **Routes d'API backend** :
    - `GET /assistant/etat`, `POST /assistant/valider`, `POST /assistant/reinitialiser`.
  - **Script de mise à jour** : [`maj-lot14.cmd`](./maj-lot14.cmd) et mode `-Mode MajLot14` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 13 (service lot13-1.0)

- **Actu : tendances France, flux RSS et comptes choisis sans API payante** (`service/actu.py`, `config/actu.json`, `service/pilote.py`, `extensions/accueil/`) :
  - **Agrégateur de flux RSS multi-sources** :
    - Intégration par défaut de sources de référence : *Univers Freebox*, *Freebox Dev Blog*, *Numerama*, *Frandroid*, *Le Monde*, *Clubic*.
    - Analyseur XML/RSS robuste (`service/actu.py`) avec extraction des vignettes, résumés textuels propres, dates relatives (« Il y a 15 min ») et filtrage par thématique (*Freebox*, *Tech*, *Actu*).
    - Mise en cache intelligente paramétrable avec rechargement à chaud (`POST /actu/actualiser`).
  - **Tendances de recherche en direct en France** :
    - Extraction automatique des sujets tendances en temps réel via le flux officiel Google Trends France (`https://trends.google.fr/trending/rss?geo=FR`) sans aucune clé ni quota d'API payante.
    - Pilules de tendances cliquables menant directement aux résultats d'actualités et moteurs de recherche.
  - **Suivi des comptes officiels & spécialisés** :
    - Supervision des actualités de comptes majeurs (*@UniversFreebox*, *@FreeboxDev*, *@Free_1337*).
    - Affichage de la dernière publication, lien direct et date de parution.
  - **Interface utilisateur Navigateur Maison** :
    - **Colonne droite** : mini-widget « 📈 Tendances France » avec nuage de tags et dépêches rapides.
    - **Onglet Actu** : sélection rapide des articles dans la colonne centrale.
    - **Vue complète `#vue-actu`** : vue magazine complète avec recherche instantanée, barre de filtres par catégorie, nuage de tendances et panneau des comptes suivis.
    - **Gestion des sources** : modale de personnalisation permettant d'activer/désactiver les flux et d'ajouter de nouvelles adresses RSS en un clic.
  - **Routes d'API backend** :
    - `GET /actu/flux`, `GET /actu/tendances`, `GET /actu/comptes`, `POST /actu/actualiser`, `GET /actu/config`, `POST /actu/config`.
  - **Script de mise à jour** : [`maj-lot13.cmd`](./maj-lot13.cmd) et mode `-Mode MajLot13` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 12 (service lot12-1.0)

- **Actions YouTube (Résumé de vidéo & Commentaire avec Optimus / Gemini, publication sur clic)** (`service/youtube.py`, `service/pilote.py`, `config/scripts/youtube-actions.user.js`, `config/youtube.json`, `extensions/accueil/`) :
  - **Script utilisateur YouTube interactif** (`config/scripts/youtube-actions.user.js`) :
    - Injection automatique de boutons d'action discrets et élégants (« 🤖 Résumer » et « 💬 Commentaire ») directement sous le lecteur vidéo YouTube.
    - Volet latéral rétractable sombre intégré à la page pour consulter le résumé ou travailler sa proposition de commentaire.
  - **Synthèse et Résumé de vidéo** :
    - Extraction automatique des métadonnées (titre, chaîne, description étendue, transcription des sous-titres horodatés).
    - Route `POST /youtube/resumer` produisant une synthèse claire structurée en 3 parties (sujet central, points clés, conclusion).
    - Bouton pour copier le résumé dans le presse-papier en un clic.
  - **Préparation de commentaire intelligent** :
    - Route `POST /youtube/commentaire` proposant des commentaires naturels en français selon 3 tons au choix : *Constructif*, *Chaleureux* ou *Question ouverte*.
    - Zone de texte modifiable par l'utilisateur pour peaufiner son message avant insertion.
    - Bouton « ✍️ Insérer dans YouTube » pour coller le texte dans le champ de commentaire officiel.
    - **Contrôle absolu garanti** : Le commentaire n'est jamais publié automatiquement ; l'utilisateur reste seul maître à bord et clique lui-même sur « Publier ».
  - **Intégration d'accueil** :
    - Boutons d'actions rapides YouTube (« 🎥 Résumer YouTube », « 💬 Commentaire YouTube ») dans la vue Communication d'Optimus.
  - **Script de mise à jour** : [`maj-lot12.cmd`](./maj-lot12.cmd) et mode `-Mode MajLot12` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 11 (service lot11-1.0)

- **Panneau Communication & Optimus (Bots, discussion, envoi de page web, IA Gemini gratuite)** (`service/bots.py`, `service/pilote.py`, `extensions/accueil/`, `config/bots.json`) :
  - **Assistant Optimus & Bots personnalisables** :
    - Assistant réactif et convivial Optimus activé par défaut.
    - Gestion multi-bots (Optimus pour la navigation générale, Rédacteur pour la synthèse et réécriture).
    - Mémoire et historique des conversations par session.
    - Endpoints backend : `GET /bots/liste`, `GET /bots/config`, `POST /bots/config`, `GET /bots/historique`, `POST /bots/historique/effacer`, `POST /bots/message`.
  - **Fonction « 📄 Envoyer la page active »** :
    - Connexion directe au protocole DevTools Chromium pour extraire le titre, l'adresse URL et le texte nettoyé de l'onglet actif (`GET /bots/page_courante`).
    - Injection immédiate du contexte web dans la discussion d'un simple clic.
    - Raccourcis d'actions rapides : « Résumer la page », « Faits & Chiffres », « Expliquer simplement », « Traduire ».
  - **Moteur d'IA hybride (Local & Google Gemini)** :
    - **Mode local autonome** : résumé contextuel et réponses intelligentes sans aucune clé requise.
    - **Mode Google Gemini (gratuit)** : support officiel de l'API REST Google Gemini (`gemini-1.5-flash` et `gemini-1.5-pro`).
    - **Sécurité et protection des données** : chiffrement de la clé d'accès avec Windows DPAPI (`secrets/gemini-cle.dpapi`), strictement hors de Git.
  - **Interface utilisateur intégrée** :
    - Carte widget Optimus dans la colonne de droite (`#droite`) avec statut en direct, saisie rapide et raccourci « Envoyer la page ».
    - Vue dédiée complète « Communication » (`#vue-communication`) accessible depuis le menu latéral gauche, avec fil de discussion style messagerie, support du formatage markdown (code, gras, puces, citations) et boîte de réglages IA.
  - **Script de mise à jour** : [`maj-lot11.cmd`](./maj-lot11.cmd) et mode `-Mode MajLot11` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 10 (service lot10-1.0)

- **Spotify (Titre en cours, playlists, télécommande & lecteur sans pub)** (`service/spotify.py`, `service/pilote.py`, `extensions/accueil/`, `config/scripts/spotify-sans-pub.user.js`, `config/spotify.json`) :
  - **Lecteur & Télécommande intégrée** :
    - Détection de l'appareil actif et de l'état de lecture via l'API Spotify (`GET /spotify/etat`).
    - Contrôle distant complet : Play/Pause, Morceau suivant/précédent, Lecture aléatoire, Volume (`POST /spotify/action`).
    - Mini-lecteur réactif dans la colonne droite de l'accueil et grand lecteur immersif dans la vue dédiée.
  - **Playlists et Lancement direct** :
    - Récupération des playlists de l'utilisateur avec affichage des jaquettes et nombre de titres (`GET /spotify/playlists`).
    - Lancement de la lecture directe en un clic sur le lecteur actif (`POST /spotify/lire`).
  - **Lecteur Spotify Web Sans Publicité** :
    - Script Userscript spécialisé [`spotify-sans-pub.user.js`](./config/scripts/spotify-sans-pub.user.js) pour `open.spotify.com`.
    - Détection intelligente des annonces audio/vidéo : coupure immédiate du volume sonore, accélération de l'annonce (`playbackRate = 16.0`), et rétablissement du volume lors de la reprise du morceau.
    - Élimination des bannières visuelles et fermeture automatique des dialogues promotionnels.
  - **Sécurité et Authentification** :
    - Chiffrement au repos de tous les jetons applicatifs via Windows DPAPI (`secrets/spotify-jeton.dpapi`), strictement hors de Git.
  - **Script de mise à jour** : [`maj-lot10.cmd`](./maj-lot10.cmd) et mode `-Mode MajLot10` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 9 (service lot9-1.0)

- **Guide TV & TMDb (Télévision TNT française, soirée et direct)** (`service/guidetv.py`, `service/pilote.py`, `extensions/accueil/`, `config/guidetv.json`) :
  - **Flux XMLTV officiel France TNT** :
    - Téléchargement et analyse itérative légère du guide complet (>6 200 programmes) pour les 27 chaînes de la TNT française.
    - Mise en cache intelligente locale (`cache/guidetv/xmltv_tnt.xml`) avec rétention 12h et rechargement en arrière-plan.
  - **Programme du soir (21h10)** :
    - Algorithme de détection de première partie de soirée (sélection des programmes majeurs de durée >= 35 min débutant entre 20h40 et 22h00).
    - Route backend `GET /guidetv/soir`.
  - **Programme en direct** :
    - Calcul en temps réel de la progression du programme en cours (%) et des minutes restantes.
    - Route backend `GET /guidetv/direct`.
  - **Enrichissement cinématographique TMDb (The Movie Database)** :
    - Clé API optionnelle (gratuite) pour récupérer les affiches haute définition (`w500`), fonds d'écran cinématiques (`w780`), notes des spectateurs et résumés détaillés.
    - Repli transparent sur les visuels XMLTV et logos officiels en l'absence de clé.
    - Route `GET /guidetv/programme/{id}` et `POST /guidetv/config`.
  - **Interface utilisateur** :
    - Carrousel des programmes de soirée directement sur l'onglet « Pour moi » de la page d'accueil.
    - Vue dédiée complète « Guide TV » (`#vue-guidetv`) avec bascule Soir / En direct, filtres par genre (Tous, Films, Séries, Divertissement, Documentaires, Sport, Infos), jauges de progression en direct.
    - Fiche modale détaillée avec fond d'écran cinématique, notes et raccourci « Regarder sur Free TV ».
  - **Script de mise à jour** : [`maj-lot9.cmd`](./maj-lot9.cmd) et mode `-Mode MajLot9` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 8 (service lot8-1.0)

- **Médiathèque et Téléchargements maison** (`service/pilote.py`, `extensions/accueil/`, `config/medias.json`) :
  - **qBittorrent** (WebUI `http://ADRESSE-DU-SERVEUR:8080`) :
    - Surveillance en direct des débits montant et descendant, liste des téléchargements actifs avec statut et jauge de progression.
    - Ajout direct de torrents ou liens magnet via l'interface d'accueil (champ et bouton « Télécharger »).
    - Route backend `GET /medias/qbittorrent` et `POST /medias/qbittorrent/action` (actions `add`, `pause`, `resume`, `delete`).
  - **Plex Media Server** (`http://ADRESSE-DU-SERVEUR:32400`) :
    - Détection de présence et état du serveur sur le réseau local, raccourcis directs vers Plex Web local et en ligne (`app.plex.tv`).
    - Route `GET /medias/plex/recents` pour lister les derniers médias ajoutés.
  - **Overseerr** (`http://ADRESSE-DU-SERVEUR:5055`) :
    - Intégration du gestionnaire de demandes et découverte de médias, détection automatique de la version active.
    - Route `GET /medias/overseerr/demandes`.
  - **Tautulli** (`http://ADRESSE-DU-SERVEUR:8181`) :
    - Surveillance de l'activité du serveur Plex, flux actifs et statistiques de visionnage.
    - Route `GET /medias/tautulli/activite`.
  - **C411** :
    - Barre de recherche rapide de torrents intégrée à la vue Médiathèque, ouvrant directement la recherche C411 dans un nouvel onglet.
  - **Page d'accueil enrichie** :
    - Carte qBittorrent et carte Plex dans l'onglet « Moi ».
    - Vue dédiée « Médiathèque » complète (`#vue-medias`) accessible depuis le menu latéral gauche.
    - Bloc récapitulatif des statuts des 4 services multimédias dans la colonne droite.
  - **Script de mise à jour** : [`maj-lot8.cmd`](./maj-lot8.cmd) et mode `-Mode MajLot8` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 7 (service lot8-1.0)

- **Freebox Ultra et Réseau Local** (`service/pilote.py`, `extensions/accueil/`, `config/freebox.json`) :
  - Détection automatique et communication avec la Freebox Server (Freebox v9 Ultra sur `192.168.1.254` ou `mafreebox.freebox.fr`, API v16.1 / v8).
  - **Assistant d'appairage Freebox OS** :
    - Route `POST /freebox/associer` initiant la demande d'autorisation d'application officielle.
    - Validation physique sur l'écran tactile de la box (flèche droite), puis vérification automatique via `GET /freebox/associer/{track_id}`.
    - Chiffrement du jeton applicatif au repos via DPAPI Windows (`secrets/freebox-jeton.dpapi`), sans fuite de secrets dans Git.
    - Session authentifiée automatique par challenge HMAC-SHA1.
  - **Débits et état temps réel** :
    - Affichage de la bande passante descendante (Download) et montante (Upload) en temps réel, volume cumulé et IP publique IPv4/IPv6.
  - **Appareils connectés au LAN** :
    - Liste des hôtes connectés au réseau local avec nom, type d'équipement, adresse IP locale et pastille d'état actif/inactif.
  - **Vue dédiée Freebox OS** :
    - Carte d'état sur l'onglet « Maison », vue complète « Freebox » (`#vue-freebox`) accessible par raccourci et menu latéral gauche.
  - **Script de mise à jour** : [`maj-lot7.cmd`](./maj-lot7.cmd) et mode `-Mode MajLot7` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 6bis (service lot6bis-1.0)

- **Moteur de scripts utilisateurs étendu** (`extensions/scripts/`, `service/pilote.py`) :
  - **Polyfill Greasemonkey / Tampermonkey complet** ([`gm-polyfill.js`](./extensions/scripts/gm-polyfill.js)) : support des API `GM_addStyle`, `GM_setClipboard`, `GM_openInTab`, `GM_xmlhttpRequest` (contournement CORS via le service worker), `GM_getValue`, `GM_setValue`, `GM_deleteValue`, `GM_listValues`, `GM_log`, `GM_info`, `unsafeWindow` et de l'objet moderne `GM.*`.
  - Analyse complète des métadonnées `// ==UserScript==` : extraction de `@name`, `@description`, `@version`, `@author`, `@icon`, `@match`, `@include`, `@grant`, `@connect`, `@run-at`, `@world`, `@all-frames`.
  - Route d'inspection et édition de script : `GET /scripts/{nom}`.
  - Édition interactive intégrée dans la page d'accueil (bouton « Éditer » qui charge le code dans l'éditeur).
- **Scripts spéciaux intégrés** :
  - **Freebox OS - Dashboard Freebox Ultra Custom** (v5.1 par Steven17200) : personnalisation avancée du tableau de bord Freebox OS (`mafreebox.freebox.fr`, `192.168.1.254`), injection de styles personnalisés, détection des mises à jour du firmware du serveur Freebox via le flux RSS de dev.freebox.fr.
  - **Expert Editor Universal V4 + Footer dans le contenu** (v6.5.0 par Steven17200 / l'utilisateur) : analyse et copie des actualités Univers Freebox (`universfreebox.com`), intégration HTML Tiny Editor, Archive.org et logos.
  - **YouTube Sans Pub** (v1.0.0) : neutralisation du lecteur de pub et bannières YouTube en contexte `MAIN`.
- **Raccourcis Freebox & Maison** : carte d'accès rapide Freebox OS & Univers Freebox ajoutée dans l'onglet « Maison » de la page d'accueil.
- **Script de mise à jour** : [`maj-lot6bis.cmd`](./maj-lot6bis.cmd) et mode `-Mode MajLot6bis` dans [`scripts/install.ps1`](./scripts/install.ps1).

## Lot 6 (service lot6-1.0)

- Tunnel **WireGuard vers la Freebox** : pilotage du client Windows officiel (`C:\Program Files\WireGuard\wireguard.exe`), montage et démontage de tunnel automatique sans fenêtre (`/wireguard/connecter`, `/wireguard/deconnecter`), vérification de la connectivité locale (`mafreebox.freebox.fr`).
- Carte **VPN maison** sur l'accueil (onglet « Maison ») : statut de connexion, bouton bascule, importateur de configuration Freebox `.conf`, lien direct Free TV multiposte.
- Protection anti-secrets : exclusion des configurations WireGuard (`config/wireguard/*.conf`) et blocage des clés privées dans Git.

## Lot 5 (service lot6-1.0)

- **Scripts maison** (gestionnaire type Tampermonkey) : module `extensions/scripts/` (Manifest V3), injection dynamique via `chrome.scripting.registerContentScripts`, support des contextes `MAIN` et `ISOLATED`.
- Script préinstallé **YouTube Sans Pub** : neutralisation des annonces vidéo, avance rapide automatique, fermeture des bandeaux et contournement des fenêtres d'avertissement.
- Gestion depuis l'accueil (vue « Scripts ») et popup de l'extension avec compteur par onglet.
- Dossier `config/scripts/` synchronisé et sauvegardé automatiquement dans le dépôt Git local.

## Lot 4c (service lot4c-1.0)

- Correction de la vérification du pays de sortie Tor (`/tor/pays`, `verifier_pays_sortie`) : prise en compte de la résolution de l'hôte `check.torproject.org` en adresse IP dans `stream-status` du port de contrôle de Tor, avec résolution DNS de secours par SOCKS5.

## Lot 4b (service lot4b-1.0)

- Accueil 1.1.0 pleine largeur (colonnes fixes, centre fluide, grille de raccourcis adaptative), menu du pays de sortie Tor.
- Nouveau module `tor` 1.0.0 (mode split) : les fenêtres privées du navigateur principal passent par Tor (proxy SOCKS5 incognito_persistent, WebRTC limité, prédiction réseau coupée), badge TOR, page d'accueil privée « Tor ». Échec fermé si Tor est arrêté.
- Le service autorise le module en navigation privée via chrome://extensions (developerPrivate.updateExtensionConfiguration), jamais par Preferences.
- Fin de la 2e instance Chromium (`profil-tor`, port 9224, flag --host-resolver-rules) : plus de bandeau jaune.
- Pays de sortie (`/tor/pays`, `config\tor.json`) par le port de contrôle local (cookie) ; vérification par le relais de sortie, sans IP.
- Routes `/tor/tester-echec` ; `/tor/verifier` passe par la fenêtre privée.

## Lot 4 (service lot4-1.0)

- Thème sombre noir et gris (module `theme`, Manifest V3).
- Page d'accueil maison sur le Nouvel onglet (module `accueil` 1.0.0) : trois colonnes, colonnes repliables (boutons, touches [ et ]), recherche (DuckDuckGo par défaut), raccourcis, favoris, emplacements des prochains modules, bandeau pour choisir le moteur de la barre d'adresse.
- Bloqueur 1.1.0 : la page d'accueil peut lire son compteur (lecture seule).
- Fenêtre privée Tor : Tor Expert Bundle officiel (SHA256 + signature OpenPGP vérifiées), routes `/tor/*`, raccourci Bureau « Fenêtre privée Tor », arrêt automatique.
- Jeton de session pour la page d'accueil, limité à 4 routes.
- Le thème actif est lu dans Preferences (lecture seule) : un thème n'apparaît pas dans chrome://extensions.
- Correctif : `_metadata\` (écrit par Chromium) ignoré par la surveillance et retiré du dépôt Git.
- `--force-dark-mode` au lancement.

## Lot 3 (service lot3-1.0)
- Bloqueur de pub maison (`extensions\bloqueur`, Manifest V3) : règles `declarativeNetRequest` statiques (jusqu'à 150 000 règles de blocage + 30 000 exceptions), masquage d'éléments (CSS générique injecté par Chromium, CSS propre au site injecté à la demande), liste blanche par site (règle dynamique prioritaire), interrupteur général, compteur par onglet (badge) et par site.
- Listes gratuites : EasyList, EasyPrivacy, Liste FR, AdGuard Français, règles perso (`config\bloqueur-perso.txt`) ; AdGuard Base prévue, désactivée. Téléchargement conditionnel, copie locale dans `cache\bloqueur\`, mise à jour automatique toutes les 24 h.
- Convertisseur `service\filtres.py` (syntaxe Adblock Plus / AdGuard, même correspondance que tsurlfilter pour les cas courants), contrôle de chaque règle et retour automatique aux règles précédentes si Chromium refuse.
- Routes `/bloqueur`, `/bloqueur/actif`, `/bloqueur/site`, `/bloqueur/compteur/remise`, `/bloqueur/listes/maj`, `/bloqueur/listes`, `/bloqueur/listes/retirer`.
- La surveillance relance le service quand n'importe quel `service\*.py` change, et ignore les fichiers générés (`genere\`).
- Tests : module chargé, mise à jour des listes, fausse pub bloquée sur une page locale 127.0.0.1, liste blanche qui débloque, site réactivé, compteur.
- `maj-lot3.cmd` : applique le lot, commit local, relance le service, tests.

## Lot 2, correctif (service lot2-1.1)
- Rechargement à chaud via `chrome://extensions` (API officielle `chrome.developerPrivate`) : le mode développeur est activé par Chromium lui-même, et le module est réactivé s'il avait été désactivé. Avant, le rechargement désactivait le module (« unsupportedDeveloperExtension », mode développeur non pris en compte sous Windows).
- Téléchargement : fichier écrit d'abord sous un nom temporaire, puis renommé (`nom (1).ext` si le nom existe, ou `ecraser=true`), nouvel essai si le navigateur annule. Le test nettoie ses anciens fichiers.
- `service\outils\prefs_dev.py` retiré : sous Windows, Chromium ignorait la modification du fichier `Preferences`.

## Lot 2 (service lot2-1.0)
- Modules : liste, version chargée, activer ou désactiver, rechargement à chaud (mode développeur activé automatiquement dans le profil).
- Module démo (`extensions\demo`) : affiche sa version sur son badge, sert aux tests.
- Téléchargement par le navigateur (`/telecharger`).
- Mise à jour automatique depuis le dépôt Git local : rechargement du module modifié, relance du service si `pilote.py` change, commit local automatique. GitHub prévu, désactivé.
- Icône maison noir et blanc (`ressources\navigateur.ico`, de 16 à 256 px) sur les raccourcis, AppUserModelID pour la barre des tâches, icône appliquée aux fenêtres.
- Correctifs : détection de Python 3.12 avec `--version` (PowerShell 5.1 retire les guillemets dans les arguments des programmes) ; le résumé cite la vraie carte graphique AMD, NVIDIA ou Intel et ignore les écrans virtuels (spacedesk, Virtual Desktop Monitor, Meta Virtual Monitor).
- `maj-lot2.cmd` : applique le lot, commit local, relance le service, tests.

## Lot 1 (service lot1-1.0)
- Ungoogled Chromium portable, profil dédié, lanceur et raccourcis, accélération GPU.
- Service de pilotage local (127.0.0.1:9223, jeton DPAPI) : ouvrir, lire, capturer, cliquer, remplir, fermer.
- Dépôt Git local et contrôle anti-secrets.
