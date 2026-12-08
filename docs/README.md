# Navigateur maison - lots 1 à 14

## Ce qu'ajoute le lot 14 : Assistant de premier démarrage (Onboarding & Comptes)

- **Assistant interactif pas-à-pas en 6 étapes indépendantes** :
  - *Étape 1 : Profil & Recherche* : réglage du prénom (« l'utilisateur »), du sous-titre et du moteur par défaut.
  - *Étape 2 : Freebox Ultra* : association en 1 clic sans mot de passe avec validation sur l'écran tactile de la box.
  - *Étape 3 : Google Gemini* : saisie sécurisée de la clé Google AI Studio gratuite (chiffrée Windows DPAPI) pour Optimus et résumé YouTube.
  - *Étape 4 : Spotify* : association du Client ID Spotify gratuit ou utilisation directe du Web Player sans pub.
  - *Étape 5 : TMDb* : saisie du jeton TheMovieDb pour enrichir le Guide TV avec jaquettes HD et synopsis complets.
  - *Étape 6 : Récapitulatif* : état visuel de chaque service et validation finale.
- **Liberté totale** : chaque étape peut être sautée (« Passer cette étape »). L'assistant peut être relancé à tout moment depuis les réglages.
- **Script de mise à jour** : `maj-lot14.cmd`.

## Ce qu'ajoute le lot 13 : Actu (Tendances France, Flux RSS & Comptes choisis)

- **Agrégateur RSS multi-sources sans API payante** :
  - Flux RSS intégrés par défaut : *Univers Freebox*, *Freebox Dev Blog*, *Numerama*, *Frandroid*, *Le Monde*, *Clubic*.
  - Moteur d'extraction et de nettoyage (`service/actu.py`) avec vignettes, dates relatives et filtrage par catégorie (*Freebox*, *Tech*, *Actu*).
  - Gestion personnalisée : ajout d'adresses RSS sur mesure et interrupteurs d'activation par source.
- **Tendances France en direct** :
  - Extraction temps réel depuis le flux Google Trends France (`https://trends.google.fr/trending/rss?geo=FR`) sans clé ni abonnement payant.
  - Pilules de tendances cliquables menant aux recherches d'actualités.
- **Comptes choisis & veille spécialisée** :
  - Veille automatique sur les publications de comptes majeurs (*@UniversFreebox*, *@FreeboxDev*, *@Free_1337*).
- **Interface visuelle ergonomique** :
  - Mini-widget « 📈 Tendances France » et dernières dépêches dans la colonne droite.
  - Onglet « Actu » rapide sur la page d'accueil.
  - Vue complète dédiée `#vue-actu` avec recherche instantanée, filtres et modale de gestion des sources.
- **Script de mise à jour** : `maj-lot13.cmd`.

## Ce qu'ajoute le lot 12 : Actions YouTube (Résumé & Commentaire)

- **Boutons intégrés sous le lecteur YouTube** :
  - Script utilisateur [`youtube-actions.user.js`](./config/scripts/youtube-actions.user.js) injectant deux boutons discrets : **« 🤖 Résumer »** et **« 💬 Commentaire »**.
  - Volet sombre rétractable sur la page pour consulter le résumé ou travailler son commentaire sans quitter la vidéo.
- **Résumé intelligent de vidéo** :
  - Analyse le titre, la chaîne, la description et la transcription de la vidéo.
  - Structure en 3 temps : sujet central, points clés essentiels, conclusion.
  - Copie instantanée dans le presse-papier.
- **Préparation de commentaire personnalisé** :
  - Choix du ton : *Constructif*, *Chaleureux* ou *Question*.
  - Zone de prévisualisation et d'ajustement du texte avant insertion.
  - Bouton **« ✍️ Insérer dans YouTube »** pour remplir le champ de commentaire officiel.
  - **Engagement de sécurité** : Aucun commentaire n'est posté automatiquement. l'utilisateur valide et clique lui-même sur « Publier ».
- **Script de mise à jour** : `maj-lot12.cmd`.

## Ce qu'ajoute le lot 11 : Panneau Communication & Optimus

- **Assistant Optimus & Discussion interactive** :
  - Assistant de navigation rapide et bienveillant **Optimus**, toujours à disposition dans le navigateur.
  - Multi-bots supportés : Optimus (copilote web général) et Rédacteur (synthèse et rédaction soignée).
  - Fil de discussion complet style messagerie avec mise en forme markdown (titres, gras, italique, puces, citations, blocs de code).
  - Mini-widget réactif dans la colonne de droite (`#droite`) pour poser une question en un clin d'œil.
  - Vue dédiée complète « Communication » (`#vue-communication`) accessible via le menu latéral gauche.
- **Fonctionnalité « 📄 Envoyer la page active »** :
  - Extraction automatique du contenu textuel de l'onglet actif dans le navigateur via DevTools sans quitter l'accueil.
  - Injection directe du contexte de la page web pour demander une synthèse, des explications ou des réponses précises.
  - Boutons d'actions rapides : « Résumer la page », « Faits & Chiffres », « Expliquer simplement », « Traduire ».
- **Moteur IA Hybride (Local & Google Gemini)** :
  - Fonctionne immédiatement en mode autonome hors-ligne grâce au moteur d'analyse de texte local.
  - Intégration de l'API gratuite Google Gemini (`gemini-1.5-flash` / `gemini-1.5-pro`) avec saisie de clé protégée par Windows DPAPI (`secrets/gemini-cle.dpapi`).
- **Script de mise à jour** : `maj-lot11.cmd`.

## Ce qu'ajoute le lot 10 : Spotify & Lecteur Sans Pub

- **Télécommande & Lecteur Spotify** :
  - Détection automatique de l'état de lecture : titre du morceau, artiste, pochette d'album en haute qualité et jauge de progression.
  - Contrôles complets de lecture : Lecture/Pause, Suivant, Précédent, Mode aléatoire et réglage du volume.
  - Mini-lecteur dédié sur la page d'accueil et vue complète Spotify (`#vue-spotify`) accessible depuis le menu latéral.
  - Consultation des playlists de l'utilisateur avec démarrage immédiat de la lecture.
- **Lecteur Spotify Web Sans Publicité** :
  - Script utilisateur spécialisé [`spotify-sans-pub.user.js`](./config/scripts/spotify-sans-pub.user.js) pour `open.spotify.com`.
  - Coupure automatique du son lors du démarrage d'une réclame, accélération x16 de l'annonce et restauration instantanée du volume dès la reprise de la musique.
  - Suppression automatique des bannières publicitaires et des bannières promotionnelles.
- **Sécurité** :
  - Chiffrement au repos DPAPI des jetons d'accès (`secrets/spotify-jeton.dpapi`).
- **Script de mise à jour** : `maj-lot10.cmd`.

## Ce qu'ajoute le lot 9 : Guide TV & TMDb

- **Guide TV de la TNT française (27 chaînes)** :
  - Flux XMLTV France officiel complet mis en cache localement et mis à jour automatiquement.
  - **Programme de première partie de soirée (21h10)** : sélection intelligente des films, séries et grands divertissements sur chaque chaîne.
  - **Programme en direct** : calcul dynamique de la progression (%) du programme en cours et des minutes restantes.
- **Enrichissement TMDb (The Movie Database)** :
  - Support de clé API gratuite pour récupérer affiches HD, fonds d'écran grand format, notes des spectateurs et résumés détaillés.
  - Repli élégant sur les visuels XMLTV et logos officiels en l'absence de clé.
- **Intégration d'accueil complète** :
  - Carrousel horizontal « Ce soir à la télé » sur l'onglet « Pour moi » avec clic direct vers la fiche complète.
  - Vue dédiée « Guide TV » (`#vue-guidetv`) avec bascule Soirée / Direct, filtres par catégorie (Films, Séries, Divertissement, Documentaires, Sport, Infos), et modale détaillée.
  - Bouton « Regarder sur Free TV » synchronisé avec Freebox TV sans mot de passe.
- **Script de mise à jour** : `maj-lot9.cmd`.

## Ce qu'ajoute le lot 8 : Médiathèque & Téléchargements

- **qBittorrent** (`http://ADRESSE-DU-SERVEUR:8080`) :
  - Débits temps réel en direct sur l'accueil (download et upload).
  - Liste interactive des téléchargements en cours avec pourcentage et barres de progression.
  - Champ de saisie direct pour ajouter des liens magnet ou des URLs de torrents en un clic.
- **Plex Media Server** (`http://ADRESSE-DU-SERVEUR:32400`) :
  - Carte Plex intégrée avec état de connexion et raccourcis d'ouverture Plex Web local et en ligne.
- **Overseerr** (`http://ADRESSE-DU-SERVEUR:5055`) :
  - Détection du serveur de demandes de médias et statut d'accessibilité.
- **Tautulli** (`http://ADRESSE-DU-SERVEUR:8181`) :
  - Suivi de l'activité du serveur et récapitulatif dans la colonne de droite.
- **C411** :
  - Module de recherche rapide de torrents intégré ouvrant directement le moteur C411.
- **Vue dédiée Médiathèque** : accessible depuis le menu de navigation gauche (`#vue-medias`).
- **Script de mise à jour** : `maj-lot8.cmd`.

## Ce qu'ajoute le lot 7 : Freebox Ultra en direct & Réseau Local

- **Connexion directe Freebox Server** (`192.168.1.254` / `mafreebox.freebox.fr`, Freebox v9 Ultra) :
  - Affichage des débits temps réel de la box (débit descendant et montant).
  - Détection automatique du modèle, de la version d'API (v16.1) et de l'IP publique.
- **Assistant d'association sécurisé** :
  - Bouton « Associer » déclenchant la demande officielle sur l'écran tactile de la box.
  - Stockage chiffré du jeton d'authentification avec Windows DPAPI (`secrets/freebox-jeton.dpapi`).
- **Appareils connectés au réseau local (LAN)** :
  - Liste détaillée des équipements connectés (nom, adresse IP locale, type d'appareil, état en ligne).
- **Vue dédiée Freebox OS** : accessible depuis le menu de navigation gauche (`#vue-freebox`).
- **Script de mise à jour** : `maj-lot7.cmd`.

## Ce qu'ajoute le lot 6bis : Moteur de scripts étendu & scripts Freebox

- **Moteur de Userscripts avec polyfill Greasemonkey/Tampermonkey complet** (`gm-polyfill.js`) : support des API `GM_addStyle`, `GM_setClipboard`, `GM_openInTab`, `GM_xmlhttpRequest` (contournement CORS via le service worker), `GM_getValue`, `GM_setValue`, `GM_deleteValue`, etc.
- **Scripts spéciaux intégrés** :
  - **Freebox OS - Dashboard Freebox Ultra Custom** (v5.1) pour `mafreebox.freebox.fr` et `192.168.1.254` (styles personnalisés, switch pastilles et détection automatique des mises à jour du firmware Freebox).
  - **Expert Editor Universal V4** (v6.5.0) pour `universfreebox.com` (analyse et copie des articles, intégration HTML Tiny Editor et Archive.org).
  - **YouTube Sans Pub** (v1.0.0) : élimination des publicités vidéo sans déclencher les alertes anti-bloqueur.
- **Accès rapide Freebox & Univers Freebox** dans l'onglet « Maison » de la page d'accueil.
- **Édition interactive** des scripts directement depuis la page d'accueil (bouton « Éditer » et route `GET /scripts/{nom}`).
- **Script de mise à jour** : `maj-lot6bis.cmd`.

## Ce qu'ajoute le lot 6 : WireGuard Freebox

- **Tunnel WireGuard vers la Freebox** : pilotage direct de `wireguard.exe` pour connecter le PC au réseau local de la maison à distance.
- **Free TV multiposte** et services locaux disponibles directement depuis le navigateur.
- **Carte VPN maison** dans l'onglet « Maison » de la page d'accueil (statut en direct, bouton bascule, importateur de configuration).

## Ce qu'ajoute le lot 5 : Scripts maison & YouTube sans pub

- **Gestionnaire de scripts maison** (module `extensions\scripts\`) façon Tampermonkey en Manifest V3.
- **Script YouTube Sans Pub** par défaut : suppression des annonces vidéo, avance rapide automatique, fermeture des bandeaux publicitaires sans déclencher les alertes anti-bloqueurs de YouTube.
- **Interface de gestion intégrée** sur la page d'accueil (menu « Scripts ») et badge sur l'icône de l'extension.

## Ce que change le lot 4c

- **Correctif vérification Tor** : résolution du problème de détection du flux de vérification sur Tor (`check.torproject.org:443`). Le service prend en compte la résolution en adresse IP dans `stream-status` ainsi que le DNS Tor de secours.

## Ce que fait le lot 1

- Vérifie le PC : Windows, mémoire, 5 Go libres au minimum, carte graphique.
- Installe **Git** et **Python 3.12** avec winget, seulement s'ils manquent, pour ton compte seulement quand c'est possible (pas de fenêtre administrateur).
- Télécharge la dernière version portable d'**Ungoogled Chromium** depuis GitHub, vérifie son empreinte SHA256 et la range dans `bin\`.
- Crée les dossiers `profil\`, `extensions\`, `service\`, `config\`, `secrets\`, `logs\` et `docs\`.
- Crée les raccourcis **« Navigateur maison »** sur le Bureau et dans le menu Démarrer.
- Installe le **service de pilotage** : un petit programme Python qui tourne en arrière-plan, sans fenêtre, sur `127.0.0.1:9223`. Il n'est joignable que depuis ton PC et démarre tout seul quand tu ouvres ta session.
- Crée un **jeton local** aléatoire, chiffré pour ton compte Windows (DPAPI) dans `secrets\api-token.dpapi`. Il n'est jamais affiché.
- Crée un **dépôt Git local** (pas de GitHub pour l'instant) avec un contrôle qui refuse tout fichier contenant un secret.
- Lance les **tests** et affiche un résumé : `OK` ou `À FAIRE`.

## Ce qu'ajoute le lot 2

- **Modules** : chaque extension maison va dans `extensions\<nom>\`. Le service les liste, donne leur version, les active ou désactive, et les recharge à chaud. Le service active pour cela le « mode développeur » des extensions, par la page `chrome://extensions`. Un **module démo** sert aux tests ; il affiche sa version sur son badge.
- **Téléchargement** d'un fichier par le navigateur, dans `telechargements\`.
- **Mise à jour automatique depuis le dépôt Git local** : quand un fichier change, le module concerné est rechargé, le service se relance si besoin, et un commit local est fait tout seul, avec le contrôle anti-secrets. GitHub est prévu mais **désactivé** tant que la procédure locale n'est pas validée (`config\maj.json`, `github.actif = false`).
- **Icône maison** noir et blanc (un « N » dans une boussole) sur les raccourcis, et autant que possible sur les fenêtres et la barre des tâches. Le fichier est dans `ressources\navigateur.ico`, généré par `outils\generer_icone.py`.
- Réglages modifiables, jamais écrasés par une mise à jour : `config\maj.json`, `config\modules.json`, `config\service.json`. Ils sont créés à partir des fichiers `*.defaut.json`.
- Toutes les routes du service sont expliquées dans `docs\API.md`. L'historique des versions est dans `docs\VERSIONS.md`.

## Ce que change le lot 4b

- **Page d'accueil pleine largeur** : elle occupe toute la fenêtre. Les colonnes de gauche et de droite gardent une largeur fixe (plus larges sur très grand écran), le centre s'étire, les raccourcis se rangent selon la place. Le repli des colonnes (⟨ ⟩, touches [ et ]) est inchangé.
- **Tor dans le même navigateur** : plus de deuxième Chromium ni de bandeau jaune. Le bouton « Fenêtre privée Tor » (accueil ou raccourci du Bureau) démarre Tor si besoin et ouvre une **fenêtre de navigation privée** du Navigateur maison, sur une page « Tor » (état, pays de sortie, vérification).
  - C'est le module `extensions\tor\` qui fait passer **toutes les fenêtres privées** par Tor (même celles ouvertes avec Ctrl+Maj+N), et elles seules : les fenêtres normales restent en direct. Les recherches DNS des fenêtres privées passent aussi par Tor.
  - Ces fenêtres sont marquées : cadre violet (thème), badge **TOR** sur l'icône du module, page d'accueil titrée « Tor ».
  - **Si Tor est arrêté ou tombe, les fenêtres privées ne chargent rien** (message « problème de serveur proxy ») : jamais de chargement en direct. Relance Tor avec le bouton.
  - Le service autorise lui-même le module en navigation privée (comme le bouton de `chrome://extensions`). Si tu désactives ce module, les fenêtres privées redeviennent des fenêtres privées normales, sans Tor.
  - Ce n'est toujours **pas le Tor Browser** : l'adresse IP est cachée, l'empreinte du navigateur beaucoup moins.
- **Pays de sortie** : menu sur la carte Tor de l'accueil et sur la page Tor : Automatique, France, Suisse, Allemagne, Pays-Bas, Belgique, Royaume-Uni, Suède, Canada, États-Unis, Japon. Le choix est gardé (`config\tor.json`), appliqué tout de suite (port de contrôle local de Tor) et vérifié sur le relais de sortie ; aucune adresse IP n'est affichée. Un pays précis peut rendre Tor plus lent.
- L'ancien dossier `profil-tor\` du lot 4 est supprimé.

### Mettre à jour vers le lot 4b

1. Décompresse `lot4b.zip` par-dessus le dossier `Navigateur` (accepte de remplacer les fichiers).
2. Double-clic sur **`maj-lot4b.cmd`**. Réponds O pour fermer le navigateur (il faut le relancer pour charger le module Tor).
3. Les tests ouvrent une fenêtre privée Tor, vérifient IsTor (vrai en privé, faux en normal), passent la sortie en France puis en Automatique, vérifient qu'avec Tor arrêté la fenêtre privée ne charge rien, puis arrêtent Tor. En cas de souci, envoie le dernier `logs\maj-lot4b-*.log`, le dernier `logs\test-*.log` et `logs\tor.log`.

## Ce qu'ajoute le lot 4 : le look et la fenêtre privée Tor

- **Thème sombre** noir et gris (module `extensions\theme\`) : barre d'onglets, barre d'adresse et pages en sombre.
- **Page d'accueil maison** à chaque Nouvel onglet (module `extensions\accueil\`), en trois colonnes :
  - à gauche, les raccourcis des modules (Actu, Guide TV, Médias, Freebox, Spotify, Communication, Scripts : leur place est prête, ils arrivent dans les prochains lots) ;
  - au centre, la recherche, tes raccourcis (les plus visités au départ, modifiables avec « Modifier ») et ta barre de favoris ;
  - à droite, la fenêtre privée Tor, le compteur anti-pub et les emplacements prévus pour l'actu, Spotify, les médias et les bots.
  - Les deux colonnes se replient avec les boutons ⟨ et ⟩ en haut, ou avec les touches **[** et **]** (quand le curseur n'est pas dans la recherche). Le navigateur s'en souvient.
  - Ton nom et le moteur de la recherche se changent dans **Réglages** (colonne de gauche). Rien n'est envoyé ailleurs qu'au moteur choisi.
- **Moteur de recherche** : Ungoogled Chromium n'en met aucun dans la barre d'adresse. La recherche de la page d'accueil utilise **DuckDuckGo** par défaut. Pour la barre d'adresse, un bandeau t'explique : « Ouvrir le réglage », puis choisis DuckDuckGo dans la liste. (On ne modifie jamais les fichiers de réglages de Chromium à la main : Chromium les signe.)
- **Fenêtre privée Tor** : bouton « Fenêtre privée Tor » sur la page d'accueil, ou raccourci du même nom sur le Bureau.
  - Le service démarre **Tor** (le Tor Expert Bundle officiel de torproject.org, rangé dans `tor\`) seulement à ce moment-là, joignable uniquement depuis ton PC (`127.0.0.1:9150`). Il s'arrête tout seul 10 minutes après la fermeture de la fenêtre Tor, ou tout de suite avec « Arrêter Tor ».
  - (Lot 4 : fenêtre Chromium séparée `profil-tor\`. Remplacée au lot 4b par les fenêtres privées du navigateur principal, voir plus haut.)
  - Au téléchargement, l'installateur vérifie l'empreinte SHA256 publiée par torproject.org et, si `gpg` est disponible (il est fourni avec Git pour Windows), la **signature** des développeurs de Tor.
  - **Attention : ce n'est pas le Tor Browser.** Ton adresse IP est cachée, mais l'empreinte du navigateur (taille d'écran, polices, carte graphique…) est bien moins protégée qu'avec le Tor Browser, et un site peut reconnaître qu'il s'agit d'un Chromium. Pour un vrai anonymat, utilise le Tor Browser officiel.
- **Correctif** : Chromium écrit un dossier `_metadata\` dans chaque module. Il est maintenant ignoré par la surveillance (plus de rechargements inutiles du bloqueur) et retiré du dépôt Git (les fichiers restent sur le disque).

### Mettre à jour vers le lot 4

1. Décompresse `lot4.zip` par-dessus le dossier `Navigateur` (accepte de remplacer les fichiers). L'archive ne contient ni `profil\`, ni `secrets\`, ni `bin\`, ni `logs\`.
2. Double-clic sur **`maj-lot4.cmd`**. Si le navigateur est ouvert, réponds O pour le fermer (il faut le relancer pour charger le thème et la page d'accueil).
3. L'installation télécharge Tor (environ 20 Mo). Les tests ouvrent une fenêtre Tor, vérifient avec check.torproject.org que la fenêtre Tor passe par Tor et que la fenêtre normale **non**, puis arrêtent Tor. À la fin : résumé OK / À FAIRE. En cas de souci, envoie le dernier `logs\maj-lot4-*.log` et le dernier `logs\test-*.log` (et `logs\tor.log` si c'est Tor).
4. Au premier Nouvel onglet, Chromium peut demander s'il faut garder la page modifiée par l'extension « Navigateur maison - accueil » : réponds **Conserver**.

## Ce qu'ajoute le lot 3 : le bloqueur de pub

- Un **module maison** `extensions\bloqueur\` bloque les pubs et les pisteurs avec les listes de filtres **gratuites** : EasyList, EasyPrivacy, Liste FR, AdGuard Français, et **tes règles perso** (`config\bloqueur-perso.txt`). AdGuard Base est prévue mais désactivée (très grosse).
- Le **service** télécharge ces listes (une fois par jour, seulement si elles ont changé), les **convertit** en règles Chromium (Manifest V3, `declarativeNetRequest`) et recharge le module tout seul. Il garde une copie dans `cache\bloqueur\` : sans internet, le module garde ses dernières règles.
- Il **masque aussi les encarts** de pub restants (règles `##` des listes).
- **Couper sur un site en un clic** : clique sur l'icône du bouclier, puis « Couper sur ce site ». La page se recharge sans blocage. Même bouton pour réactiver.
- **Compteur** : le badge de l'icône montre ce qui est bloqué sur l'onglet ; la fenêtre du bouclier montre le total et le chiffre du site ; le service donne le détail par site.
- Tes règles perso : ouvre `config\bloqueur-perso.txt`, ajoute une ligne (exemples dans le fichier), enregistre. Le service les applique tout seul en quelques secondes.
- Réglages : `config\bloqueur.json` (listes actives, fréquence de mise à jour, nombre maximal de règles).
- Le moteur : un convertisseur maison (`service\filtres.py`) qui suit les règles de conversion du moteur d'AdGuard (tsurlfilter) pour les cas courants. Ce qui est impossible en Manifest V3 (redirections, scripts injectés, sélecteurs étendus) est ignoré et compté dans `GET /bloqueur`.

### Mettre à jour vers le lot 3

1. Décompresse `lot3.zip` par-dessus le dossier `Navigateur` (accepte de remplacer les fichiers). L'archive ne contient ni `profil\`, ni `secrets\`, ni `bin\`, ni `logs\`.
2. Double-clic sur **`maj-lot3.cmd`**. Si le navigateur est ouvert, réponds O pour le fermer (il faut le relancer pour charger le nouveau module).
3. Les tests téléchargent les listes (quelques Mo) et vérifient le blocage sur une page de test locale. À la fin : résumé OK / À FAIRE. En cas de souci, envoie le dernier `logs\maj-lot3-*.log` et le dernier `logs\test-*.log`.

### Mettre à jour un PC qui a déjà le lot 1 (lot 2)

1. Décompresse `lot2.zip` par-dessus le dossier `Navigateur` (accepte de remplacer les fichiers). L'archive ne contient ni `profil\`, ni `secrets\`, ni `bin\`, ni `logs\`.
2. Double-clic sur **`maj-lot2.cmd`**. Si le navigateur est ouvert, réponds O pour le fermer.
3. À la fin : résumé OK / À FAIRE. En cas de souci, envoie le dernier `logs\maj-lot2-*.log` et le dernier `logs\test-*.log`.

Si le test « Mode développeur » échoue quand même : ouvre `chrome://extensions` dans le Navigateur maison, active l'interrupteur « Mode développeur » en haut à droite, puis relance `scripts\test.ps1`.

Pour que la barre des tâches garde l'icône maison, épingle le navigateur depuis le raccourci du menu Démarrer (clic droit, « Épingler à la barre des tâches ») plutôt que depuis la fenêtre ouverte.

## Comment lancer

Le plus simple : **double-clic sur `installer.cmd`**, dans le dossier `Navigateur`. La fenêtre reste ouverte à la fin pour que tu lises le résumé.

Autres façons de faire :
- Clic droit sur `scripts\install.ps1`, puis **« Exécuter avec PowerShell »**.
- Dans une fenêtre PowerShell :
  `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\Downloads\Grok\Navigateur\scripts\install.ps1"`

Tu peux relancer l'installation autant de fois que tu veux : ce qui est déjà en place est gardé.

Invites possibles :
- **SmartScreen** (« Windows a protégé votre ordinateur ») : clique sur « Informations complémentaires », puis « Exécuter quand même ».
- **Fenêtre « Autoriser les modifications »** : elle n'apparaît que si Git ou Python ne peut pas s'installer pour ton compte seul. Clique sur Oui.
- **Pare-feu Windows** : normalement rien, car tout reste sur 127.0.0.1. Si une fenêtre apparaît quand même, choisis **Annuler** (aucun accès réseau n'est nécessaire).

## Les autres scripts (dossier `scripts\`)

| Script | Rôle |
|---|---|
| `test.ps1` | Refait tous les tests. Code 0 si tout est OK. |
| `update.ps1` | Met Chromium à jour et garde l'ancienne version dans `bin.old\`. `update.ps1 -Retour` revient à l'ancienne version. |
| `uninstall.ps1` | Retire la tâche, les raccourcis, `bin\` et le service. Demande avant d'effacer `profil\` et `secrets\`. |
| `lancer.ps1` | Ouvre le navigateur, c'est ce qu'utilisent les raccourcis. |

## Où sont les journaux

Dans `logs\` :
- `install-AAAAMMJJ-HHMMSS.log` : un fichier par installation ;
- `test-*.log`, `update-*.log`, `uninstall-*.log` ;
- `service.log` : le service de pilotage ;
- `lancer.log` : chaque ouverture du navigateur ;
- `captures\` : les captures d'écran faites par le service.

## En cas d'erreur, quoi m'envoyer

Envoie seulement **le dernier fichier `logs\install-*.log`** (et `logs\service.log` si c'est le service qui coince). Ils ne contiennent aucun secret.

## La règle d'or

**Aucun secret dans Git, ni dans le chat.** Ne copie jamais le contenu de `secrets\`, ni le jeton, ni un mot de passe. Le dossier `secrets\` est exclu de Git, et un contrôle bloque automatiquement tout commit qui contiendrait un secret (liste dans `config\motifs-secrets.txt`).

## Pour les curieux : le service de pilotage

Il est accessible uniquement sur `http://127.0.0.1:9223`, et chaque appel doit contenir l'en-tête `X-Token` avec le jeton local. Sans lui, la réponse est 401 (seule exception : 4 routes ouvertes à la page d'accueil maison avec son jeton de session, voir `docs\API.md`).

| Route | Rôle |
|---|---|
| `GET /etat` | Version, navigateur ouvert ou non, onglets |
| `POST /lancer` | Ouvre le navigateur |
| `POST /ouvrir` `{url}` | Ouvre un onglet (http/https seulement) |
| `GET /onglets` | Liste des onglets |
| `POST /lire` `{tab_id}` | Titre et texte de la page |
| `POST /capture` `{tab_id}` | Capture PNG dans `logs\captures\` |
| `POST /cliquer` `{tab_id, selecteur}` | Clique sur un élément |
| `POST /remplir` `{tab_id, selecteur, texte}` | Remplit un champ (le texte n'est jamais écrit dans le journal) |
| `POST /fermer` `{tab_id}` | Ferme un onglet |
| `GET /gpu` | Les informations de `chrome://gpu` (accélération matérielle) |

Le lot 2 ajoute `/telecharger`, `/modules`, `/modules/recharger`, `/modules/activer`, `/relancer`, `/maj` et `/aide`. Le lot 3 ajoute les routes `/bloqueur...`. Le détail de chaque route est dans `docs\API.md`.

Il n'existe volontairement aucune route pour exécuter du JavaScript à la demande.

Le jeton est déchiffré par le service lui-même, avec la fonction Windows `CryptUnprotectData` appelée depuis Python. Il ne passe donc ni par une variable d'environnement ni par la ligne de commande, et si le jeton est recréé, le service relit le fichier tout seul.
