# Navigateur maison

Un navigateur pour Windows 11, basé sur **Ungoogled Chromium**, avec une page d'accueil maison et des modules prêts à l'emploi : guide TV, médias, Amazon, livres, actualités, bloqueur de pub, fenêtre Tor, scripts maison et une carte **Grok Bot**. Il est pensé pour les foyers équipés d'une **Freebox** et pour les utilisateurs de **Grok** et de **Grok Bot**.

Tout tourne sur ton PC. Un petit service local (sur `127.0.0.1`, jamais ouvert au réseau) fait le lien entre le navigateur et tes appareils. Aucune API payante n'est utilisée, et rien n'est envoyé, publié ou acheté sans ton clic.

```mermaid
flowchart TB
    NAV["<b>Navigateur (Ungoogled Chromium)</b><br/>Page d'accueil maison et ses modules<br/>Guide TV, médias, Amazon, livres, actu<br/>Carte Grok Bot, bloqueur de pub, Tor<br/>Scripts maison (Tampermonkey)<br/>Assistant de premier démarrage"]
    SVC["<b>Service local (pilote.py)</b><br/>127.0.0.1:9223, jeton local chiffré (DPAPI)<br/>Pilote le navigateur par DevTools<br/>Lit et écrit la configuration locale<br/>Relais vers la Freebox et les médias<br/>Ouvre Edge quand un site l'exige"]
    FBX["<b>Freebox</b><br/>API officielle appairée<br/>Téléchargements, TV, réseau<br/>WireGuard, état en direct"]
    MED["<b>Médias</b><br/>Plex, Overseerr<br/>qBittorrent, Sonarr, Radarr<br/>Tautulli (tes adresses)"]
    EDGE["<b>Microsoft Edge</b><br/>Sites avec DRM (Netflix...)<br/>Sites bloqués par Cloudflare<br/>Diffusion Chromecast"]
    GROK["<b>Grok Bot et Grok</b><br/>Appli Grok Bot (grokbot://)<br/>Version web en repli<br/>Voix et images xAI"]
    NAV <-->|"API locale"| SVC
    SVC --> FBX
    SVC --> MED
    SVC --> EDGE
    SVC --> GROK
```

## Sommaire
1. [Fonctions principales](#fonctions-principales)
2. [Optimisé pour la Freebox et les comptes Grok](#optimisé-pour-la-freebox-et-les-comptes-grok)
3. [Sites protégés : la fenêtre Edge](#sites-protégés--la-fenêtre-edge)
4. [Installation pas à pas](#installation-pas-à-pas)
5. [L'assistant de premier démarrage](#lassistant-de-premier-démarrage)
6. [Grok Bot : configuration](#grok-bot--configuration)
7. [Configuration et vie privée](#configuration-et-vie-privée)
8. [Dépannage](#dépannage)

## Fonctions principales

| Module | Ce qu'il fait |
|---|---|
| **Page d'accueil** | Recherche, raccourcis et dossiers, fond d'écran (y compris généré par IA), colonnes repliables, roue crantée pour afficher ou masquer chaque module. |
| **Guide TV** | Programmes du soir et en direct, recherche, plateformes de streaming selon tes abonnements, magazines et journaux Cafeyn. |
| **Médias** | Tableau de bord Plex, Overseerr, qBittorrent, Sonarr, Radarr et Tautulli, avec tes propres adresses. |
| **Amazon** | Articles sous surveillance de prix : prix actuel, prix cible, alerte quand l'objectif est atteint. |
| **Livres** | Bibliothèque, lecteur, traduction, livres audio, lecture sur une enceinte Chromecast. |
| **Actu** | Tendances, flux RSS et comptes choisis. |
| **Grok Bot** | Ouvre le bot de ton choix, dans l'appli Grok Bot du PC ou sur le web, avec ta question pré-remplie. |
| **Bloqueur de pub** | Listes de filtres gratuites, liste blanche par site, compteur. |
| **Tor** | Navigation privée qui passe par Tor, avec choix du pays de sortie. |
| **Scripts maison** | Scripts Tampermonkey fournis (YouTube, X, sites de streaming...), activables un par un. |
| **Jeux & outils** | Pages et outils perso intégrés (borne d'arcade, outils audio...). |

## Optimisé pour la Freebox et les comptes Grok

**Freebox (Ultra, Delta, Pop...)**
- Appairage avec l'API officielle de la Freebox : tu valides une seule fois sur l'écran de la box.
- État de la box en direct, appareils connectés, téléchargements de la Freebox.
- Serveur VPN WireGuard de la Freebox pris en charge.
- Le guide TV tient compte de ton forfait Freebox et de tes options.
- Les adresses standard de la Freebox (`mafreebox.freebox.fr`) sont reconnues d'office.

**Grok et Grok Bot**
- Carte **Grok Bot** sur la page d'accueil : menu de tes bots, champ de question, ouverture dans l'appli ou sur le web.
- Voix de la **console xAI** (connexion avec ton compte X) pour la lecture à voix haute.
- Fonds d'écran générés par IA (Grok Imagine ou Gemini, avec ta propre clé, quotas gratuits).
- Outils pour X : rédaction de posts, téléchargement de vidéos (sur ton clic).

```mermaid
flowchart TD
    A["<b>Carte Grok Bot</b> de la page d'accueil"] --> B["Menu des bots<br/>par exemple Optimus"]
    B --> C["Champ « Demander à Grok Bot... »<br/>et bouton micro"]
    C --> D{"Ouvrir Grok Bot dans"}
    D -->|"Appli PC"| E["Appli Grok Bot<br/>texte pré-rempli"]
    D -->|"Web"| F["Version web<br/>texte pré-rempli"]
    E --> G["Ligne d'état :<br/>« Ouvert dans l'appli, Optimus »<br/>Rien ne s'est ouvert ? Ouvrir sur le web"]
    F --> G
    G --> H["Tu envoies toi-même le message"]
    R["Roue crantée<br/>Appli PC / Web<br/>Ajouter un bot (nom + id)"] -.-> D
```

## Sites protégés : la fenêtre Edge

Certains sites ne fonctionnent pas dans Ungoogled Chromium :
- les plateformes vidéo protégées par **DRM** (Netflix, Disney+ et autres), qui exigent un module de lecture que Chromium sans Google n'a pas ;
- les sites dont la **vérification Cloudflare** reste bloquée.

Pour ces sites, le navigateur **bascule automatiquement sur une fenêtre Microsoft Edge** (installé avec Windows) qui ouvre la même adresse. La détection se fait une seule fois par onglet. Rien n'est contourné : si le site demande une connexion, tu te connectes toi-même dans Edge.

```mermaid
flowchart LR
    A["<b>1. Tu ouvres le site</b><br/>dans le navigateur maison<br/>(Chromium sans Google)"] --> B["<b>2. Détection</b><br/>Lecture protégée par DRM<br/>ou défi Cloudflare bloquant<br/>(une seule fois par onglet)"]
    B --> C["<b>3. Fenêtre Edge</b><br/>Le site s'ouvre dans Edge<br/>avec la même adresse<br/>Edge est déjà dans Windows"]
```

## Installation pas à pas

```mermaid
flowchart LR
    A["<b>1. Lancer le Setup</b><br/>NavigateurMaison-V1.1-Setup.exe<br/>SmartScreen : Informations<br/>complémentaires, puis Exécuter"] --> B["<b>2. Choisir le dossier</b><br/>Par défaut dans ton dossier<br/>AppData Local NavigateurMaison<br/>Bouton Installer"]
    B --> C["<b>3. Installation auto</b><br/>Python, service local, jeton<br/>chiffré, raccourcis Bureau<br/>et tâche de démarrage"]
    C --> D["<b>4. Assistant</b><br/>Premier lancement guidé<br/>Chaque étape a « Passer »<br/>Tout se règle ensuite"]
```

1. **Télécharge** `NavigateurMaison-V1.1-Setup.exe` depuis la page des versions (Releases).
2. **Lance-le.** Si Windows affiche « Windows a protégé votre ordinateur », clique sur **Informations complémentaires**, puis **Exécuter quand même**.
3. **Choisis le dossier** d'installation. Par défaut : `%LOCALAPPDATA%\NavigateurMaison`. Aucun droit administrateur n'est demandé.
4. **Clique sur Installer.** Le programme installe Python pour ton compte si besoin, prépare le service local, crée un jeton local chiffré avec ton compte Windows, les raccourcis « Navigateur maison » (Bureau et menu Démarrer) et une tâche qui démarre le service à l'ouverture de ta session.
5. À la fin, le navigateur s'ouvre et **l'assistant de premier démarrage** se lance.

Tu peux relancer l'installation autant de fois que tu veux : ce qui est déjà en place est gardé.

> Un seul Navigateur maison par session Windows : le service local utilise toujours le même port et la même tâche planifiée.

## L'assistant de premier démarrage

L'assistant te guide étape par étape. Chaque étape a un bouton **Passer**, et tu peux le relancer plus tard depuis les Réglages.

```mermaid
flowchart TB
    subgraph G1["Première partie"]
        direction TB
        S1["N1 · Agent IA (guidé ou non)"] --> S2["Profil"] --> S3["N2 · Services"] --> S4["N3 · NAS"] --> S5["Freebox (appairage sur l'écran de la box)"] --> S6["N4 · Box & TV"] --> S7["Gemini (gratuit)"] --> S8["Spotify"] --> S9["TMDb"]
    end
    subgraph G2["Seconde partie"]
        direction TB
        T1["N5 · Mots de passe"] --> T2["N6 · Anti-pub"] --> T3["N7 · Livres & Cafeyn"] --> T4["N11 · FFmpeg"] --> T5["N8 · Dossier vocal"] --> T6["N9 · Voix (console xAI, compte X)"] --> T7["N10 · Aide"] --> T8["<b>N12 · Grok Bot</b>"] --> T9["Récapitulatif"]
    end
    S9 --> T1
```

- **Profil** : ton prénom ou pseudo, utilisé dans les textes du navigateur.
- **Services, NAS, Box & TV** : adresses de tes services (Plex, Overseerr, qBittorrent...) et de ton NAS.
- **Freebox** : appairage avec la box (validation sur l'écran de la Freebox).
- **Gemini, Spotify, TMDb** : clés gratuites, à créer sur chaque site si tu veux ces fonctions.
- **Mots de passe** : lien avec ton gestionnaire de mots de passe, si tu en as un.
- **Anti-pub, Livres & Cafeyn, FFmpeg, Dossier vocal** : réglages des modules correspondants.
- **Voix** : voix de la console xAI (connexion avec ton compte X) et/ou voix Google.
- **Grok Bot** : voir la section suivante.
- **Récapitulatif** : ce qui est prêt et ce qui reste à faire.

## Grok Bot : configuration

L'étape **N12 · Grok Bot** de l'assistant fait tout ceci :

1. **Installer l'appli Grok Bot et se connecter** : le bouton ouvre la page officielle `https://x.ai/bot`. La connexion se termine dans le navigateur, avec le compte rattaché à ton abonnement (ton compte X si ton abonnement passe par X). Un second bouton ouvre la version web `https://grok.com/`.
2. **Ajouter tes bots** : pour chaque bot, un nom et un identifiant. Pour trouver l'identifiant : dans Grok Bot, clique sur le nom du bot, choisis **Partager**, puis **Copier le lien**. L'identifiant est la fin du lien (tu peux aussi coller le lien entier).
3. **Tester** : choisis **Appli PC** ou **Web**, puis **Tester l'ouverture**. Le bot s'ouvre avec le texte « Test du navigateur maison », que tu n'es pas obligé d'envoyer.

Ensuite, dans la carte Grok Bot :
- choisis le bot dans le menu, tape ta question et valide : le bot s'ouvre avec la question **pré-remplie**, tu l'envoies toi-même ;
- une ligne sous la carte indique ce qui s'est passé, par exemple « Ouvert dans l'appli, Optimus. » ;
- au-delà de 1000 caractères, la question est copiée dans le presse-papiers et le bot s'ouvre sans texte ;
- la **roue crantée** permet de choisir **Ouvrir Grok Bot dans : Appli PC / Web**, de changer l'adresse web de repli et d'ajouter un bot.

Sans bot ajouté, la carte ouvre l'accueil de Grok Bot. La première fois, Chromium demande l'autorisation d'ouvrir l'appli Grok Bot : accepte (et coche « toujours » si tu veux).

> La version web ouvre `grok.com`, l'appli de chat Grok. Il n'existe pas aujourd'hui d'adresse web officielle qui ouvre directement un bot Grok Bot précis : pour parler à un bot précis, utilise l'appli.

## Configuration et vie privée

- Le service local n'écoute que sur `127.0.0.1:9223` et exige un jeton local, chiffré avec ton compte Windows.
- Tes adresses, comptes et clés sont saisis par toi et restent dans des fichiers locaux du dossier d'installation (`config\`, `secrets\`). Les clés sont chiffrées.
- Les valeurs propres à ton installation (adresses de tes appareils, voix, prénom...) peuvent aussi être placées dans `config\perso-local.json` ; ce fichier n'est jamais inclus dans une version publiée.
- Aucune API payante, aucune carte bancaire, aucun envoi automatique.

## Dépannage

| Problème | Que faire |
|---|---|
| La page d'accueil affiche « service indisponible » | Ferme ta session Windows et rouvre-la : la tâche planifiée relance le service. Sinon, relance `installer.cmd` dans le dossier d'installation. |
| Le bot ne s'ouvre pas dans l'appli | Vérifie que l'appli Grok Bot est installée et connectée, accepte l'invite « Ouvrir Grok Bot », ou passe la carte en mode **Web** dans la roue crantée. |
| Mauvais bot ouvert | Vérifie l'identifiant du bot (fin du lien de partage) dans la roue crantée ou dans l'étape Grok Bot de l'assistant. |
| Un site vidéo reste noir ou refuse la lecture | C'est un site avec DRM : il doit s'ouvrir dans la fenêtre Edge. Recharge la page une fois. |
| Vérification Cloudflare sans fin | Le site s'ouvre dans Edge automatiquement ; sinon recharge l'onglet. |
| La Freebox n'est pas trouvée | Vérifie que le PC est sur le réseau de la box, puis refais l'étape Freebox de l'assistant et valide sur l'écran de la box. |
| Windows SmartScreen bloque le Setup | **Informations complémentaires**, puis **Exécuter quand même**. |
| Pare-feu Windows | Normalement rien : tout reste sur `127.0.0.1`. Si une fenêtre apparaît, tu peux choisir **Annuler**. |

Les journaux sont dans le dossier `logs\` de l'installation. Ils ne contiennent ni jeton, ni mot de passe, ni texte saisi.

## Licence et crédits
Basé sur Ungoogled Chromium. Les extensions tierces livrées gardent leurs licences respectives. Les marques citées (Freebox, Grok, Grok Bot, X, Netflix, Disney+, Microsoft Edge, Plex...) appartiennent à leurs propriétaires.
