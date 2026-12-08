// ==============================================================================
// Tutoriels audio par module & par fonction (Style N&B + xAI / Google)
// ==============================================================================
(function () {
  'use strict';

  const API_BASE = 'http://127.0.0.1:9223';
  const CACHE_NAME = 'nm-tuto-audio-xai-v1';
  const NM_PERSO = (window.NM_PERSO && typeof window.NM_PERSO === 'object') ? window.NM_PERSO : {};
  const VOIX_REPLI_GOOGLE = 'Google Femme — Français';
  const VOIX_DEFAUT = (typeof NM_PERSO.xai_voix_tuto === 'string' && NM_PERSO.xai_voix_tuto.trim())
    ? NM_PERSO.xai_voix_tuto.trim()
    : ((typeof NM_PERSO.xai_voix_fr === 'string' && NM_PERSO.xai_voix_fr.trim())
      ? NM_PERSO.xai_voix_fr.trim()
      : VOIX_REPLI_GOOGLE);

  const SVG_HP_MINI =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>' +
    '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>' +
    '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>' +
    '</svg>';

  const cacheAudioMem = new Map();
  let reqTutoSeq = 0;
  let audioElCourant = null;
  let lectureEnCours = false;
  let tutoIdEnCours = null;
  let voixConfigCache = null;

  function el(id) {
    return document.getElementById(id);
  }

  function estTutoAudioActif() {
    return localStorage.getItem('tuto_audio_desactive') !== '1';
  }

  function synchroniserClasseMasque() {
    const actif = estTutoAudioActif();
    document.documentElement.classList.toggle('tuto-audio-masque', !actif);
  }

  function nomCourtVoix(voix) {
    const v = String(voix || VOIX_DEFAUT);
    const iTiret = v.indexOf(' - ');
    if (iTiret > 0) return v.slice(0, iTiret).trim();
    return v;
  }

  async function obtenirVoixPreferee() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1800);
      const rep = await fetch(API_BASE + '/voix/xai/config', { signal: ctrl.signal });
      clearTimeout(t);
      if (rep.ok) {
        const data = await rep.json();
        const cfg = (data && data.config) || {};
        if (cfg.voix_fr && typeof cfg.voix_fr === 'string') {
          voixConfigCache = cfg.voix_fr;
          return voixConfigCache;
        }
      }
    } catch (_) {}
    return voixConfigCache || VOIX_DEFAUT;
  }

  function majEtatBoutons(idActif) {
    tutoIdEnCours = idActif || null;
    document.querySelectorAll('.btn-tuto-section-hp').forEach(btn => {
      const enLecture = Boolean(idActif && btn.dataset.tutoId === idActif);
      btn.classList.toggle('en-lecture', enLecture);
      btn.setAttribute('aria-pressed', enLecture ? 'true' : 'false');
    });
    const btnGlobal = el('btn-audio-tuto');
    if (btnGlobal) {
      btnGlobal.classList.toggle('en-lecture', Boolean(idActif));
    }
  }

  function afficherToast(texte) {
    const toastAudio = el('toast-tuto-audio');
    const toastTxt = el('toast-tuto-audio-texte');
    if (toastTxt) toastTxt.textContent = texte;
    if (toastAudio) toastAudio.hidden = false;
  }

  function arreterTutorielAudio() {
    reqTutoSeq++;
    if (audioElCourant) {
      try {
        audioElCourant.onended = null;
        audioElCourant.onerror = null;
        audioElCourant.pause();
        audioElCourant.src = '';
      } catch (_) {}
      audioElCourant = null;
    }
    if (typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    lectureEnCours = false;
    majEtatBoutons(null);
    const toastAudio = el('toast-tuto-audio');
    if (toastAudio) toastAudio.hidden = true;
  }

  function cleCacheUrl(id, voix, texte) {
    return (
      'https://local.navigateur/tuto-module?id=' +
      encodeURIComponent(id || 'general') +
      '&voix=' +
      encodeURIComponent(voix) +
      '&len=' +
      String((texte || '').length)
    );
  }

  async function lireAudioCache(id, voix, texte) {
    const memCle = id + '::' + voix + '::' + String((texte || '').length);
    if (cacheAudioMem.has(memCle)) return cacheAudioMem.get(memCle);
    if (typeof caches === 'undefined') return '';
    try {
      const cache = await caches.open(CACHE_NAME);
      const rep = await cache.match(cleCacheUrl(id, voix, texte));
      if (rep) {
        const dataUrl = await rep.text();
        if (dataUrl && dataUrl.startsWith('data:audio')) {
          cacheAudioMem.set(memCle, dataUrl);
          return dataUrl;
        }
      }
    } catch (_) {}
    return '';
  }

  async function sauverAudioCache(id, voix, texte, dataUrl) {
    const memCle = id + '::' + voix + '::' + String((texte || '').length);
    cacheAudioMem.set(memCle, dataUrl);
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(
        cleCacheUrl(id, voix, texte),
        new Response(dataUrl, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        })
      );
    } catch (_) {}
  }

  async function demanderSyntheseLocale(texte, voix, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 22000);
    try {
      const rep = await fetch(API_BASE + '/voix/xai/lire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texte: texte, voix: voix }),
        signal: ctrl.signal
      });
      if (!rep.ok) return null;
      const data = await rep.json();
      if (data && data.ok && data.audio_b64) {
        const mime = data.mime || 'audio/mpeg';
        return {
          dataUrl: 'data:' + mime + ';base64,' + data.audio_b64,
          voixReelle: data.voix || voix
        };
      }
    } catch (_) {
    } finally {
      clearTimeout(timer);
    }
    return null;
  }

  function lireDataUrl(dataUrl, titre, voix, reqId) {
    if (reqId !== reqTutoSeq || !lectureEnCours) return;
    const audio = new Audio(dataUrl);
    audioElCourant = audio;
    afficherToast('Tutoriel : ' + titre + ' (' + nomCourtVoix(voix) + ')');
    audio.onended = function () {
      if (audioElCourant === audio) arreterTutorielAudio();
    };
    audio.onerror = function () {
      if (audioElCourant === audio) arreterTutorielAudio();
    };
    audio.play().catch(function () {
      if (audioElCourant === audio) arreterTutorielAudio();
    });
  }

  function lancerRepliNavigateur(texte, titre, reqId) {
    if (reqId !== reqTutoSeq || !lectureEnCours) return;
    if (typeof window.speechSynthesis === 'undefined') {
      arreterTutorielAudio();
      return;
    }
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = 'fr-FR';
    u.rate = 1.05;
    u.pitch = 1.0;

    const voixListe = window.speechSynthesis.getVoices();
    const voixFr = voixListe.find(v => v.lang === 'fr-FR' || v.lang.startsWith('fr'));
    if (voixFr) u.voice = voixFr;

    u.onstart = function () {
      if (reqId === reqTutoSeq && lectureEnCours) {
        afficherToast('Tutoriel : ' + titre + ' (voix locale)');
      }
    };
    u.onend = function () {
      if (reqId === reqTutoSeq) arreterTutorielAudio();
    };
    u.onerror = function () {
      if (reqId === reqTutoSeq) arreterTutorielAudio();
    };
    window.speechSynthesis.speak(u);
  }

  async function jouerTutorielAudio(options) {
    const opts = options || {};
    const id = String(opts.id || 'general');
    const titre = String(opts.titre || 'Module');
    const texte = String(opts.texte || '').trim();
    if (!texte) return;

    // Si on reclique sur le même bouton déjà en lecture, on arrête simplement
    if (lectureEnCours && tutoIdEnCours === id) {
      arreterTutorielAudio();
      return;
    }

    if (typeof window.arreterLectureArticleActu === 'function') {
      try { window.arreterLectureArticleActu(); } catch (_) {}
    }

    arreterTutorielAudio();
    const reqId = ++reqTutoSeq;
    lectureEnCours = true;
    majEtatBoutons(id);
    afficherToast('Préparation vocale : ' + titre + '…');

    const voixPref = opts.voix || (await obtenirVoixPreferee());
    if (reqId !== reqTutoSeq || !lectureEnCours) return;

    afficherToast('Préparation vocale (' + nomCourtVoix(voixPref) + ') : ' + titre + '…');

    // 1) Cache pour la voix préférée
    const cachePref = await lireAudioCache(id, voixPref, texte);
    if (reqId !== reqTutoSeq || !lectureEnCours) return;
    if (cachePref) {
      lireDataUrl(cachePref, titre, voixPref, reqId);
      return;
    }

    // 2) Synthèse via le service local (xAI Studio ou voix Google configurée)
    const synthese = await demanderSyntheseLocale(texte, voixPref, 22000);
    if (reqId !== reqTutoSeq || !lectureEnCours) return;
    if (synthese && synthese.dataUrl) {
      await sauverAudioCache(id, synthese.voixReelle, texte, synthese.dataUrl);
      lireDataUrl(synthese.dataUrl, titre, synthese.voixReelle, reqId);
      return;
    }

    // 3) Repli rapide vers Google Femme — Français via le service local si xAI indisponible
    if (voixPref !== VOIX_REPLI_GOOGLE) {
      const cacheGoogle = await lireAudioCache(id, VOIX_REPLI_GOOGLE, texte);
      if (reqId !== reqTutoSeq || !lectureEnCours) return;
      if (cacheGoogle) {
        lireDataUrl(cacheGoogle, titre, VOIX_REPLI_GOOGLE, reqId);
        return;
      }
      afficherToast('Repli vocal Google FR : ' + titre + '…');
      const syntheseGoogle = await demanderSyntheseLocale(texte, VOIX_REPLI_GOOGLE, 12000);
      if (reqId !== reqTutoSeq || !lectureEnCours) return;
      if (syntheseGoogle && syntheseGoogle.dataUrl) {
        await sauverAudioCache(id, syntheseGoogle.voixReelle, texte, syntheseGoogle.dataUrl);
        lireDataUrl(syntheseGoogle.dataUrl, titre, syntheseGoogle.voixReelle, reqId);
        return;
      }
    }

    // 4) Repli navigateur si le service local 9223 est arrêté
    lancerRepliNavigateur(texte, titre, reqId);
  }

  // ============================================================================
  // Catalogue complet des tutoriels par vue et par fonction de module
  // ============================================================================
  const TUTOS_VUES = {
    'vue-accueil': {
      id: 'zone-haut',
      titre: 'Zone du haut & Accueil',
      texte:
        "Bienvenue sur votre zone de navigation haute. Les onglets vous permettent d'accéder rapidement à vos flux : Pour moi, Maison, Actualités, navigation Tor sécurisée et Journaux de logs. Utilisez le bouton avec la flèche pour réduire ou déplier cette zone haute afin de gagner un maximum d'espace à l'écran. À droite, accédez à votre profil personnalisé et au menu de changement d'adresse IP avec le VPN WireGuard, CyberGhost et le Tunnel Tor. Pour couper ou désactiver les tutoriels vocaux à tout moment, cliquez sur ce petit haut-parleur."
    },
    'vue-freebox': {
      id: 'freebox-os',
      titre: 'Freebox OS & Ultra',
      texte:
        "Vous êtes dans le module Freebox OS. Retrouvez ici l'état en temps réel de votre Freebox Ultra, l'appairage sans mot de passe, vos applications Freebox OS en un clic, l'import automatique Free Ciné, le tableau de bord complet processeur et débits, ainsi que la liste de tous vos appareils connectés au réseau local."
    },
    'vue-guidetv': {
      id: 'guidetv-entete',
      titre: 'Guide TV & Streaming',
      texte:
        "Vous êtes dans le Guide TV TNT, Cinéma et Streaming. Passez du programme de ce soir au direct instantané, explorez le guide complet de plus de trois cents chaînes, parcourez vos catalogues streaming et vos favoris, lancez le magnéto numérique Free TV, ou ouvrez n'importe quelle chaîne dans le mini-écran à droite."
    },
    'vue-medias': {
      id: 'medias-entete',
      titre: 'CMS & NAS',
      texte:
        "Vous êtes dans CMS & NAS. Ce module centralise la recherche directe C411 sans mot de passe, la gestion des torrents qBittorrent, votre serveur Plex, Overseerr, Tautulli, ainsi que vos outils d'automatisation Radarr, Sonarr, Lidarr, Readarr et Prowlarr."
    },
    'vue-browser': {
      id: 'browser-barre',
      titre: 'Navigateur encapsulé',
      texte:
        "Vous êtes dans le Navigateur encapsulé intégré. Gérez plusieurs onglets dans la page, revenez au module précédent via la petite maison, utilisez l'auto-login 1Password, changez votre adresse IP à la volée, ou basculez la vue en mode large."
    },
    'vue-scripts': {
      id: 'scripts-perso',
      titre: 'Scripts, 1Password & Voix',
      texte:
        "Vous êtes dans le module Scripts et Automatisations. Gérez vos scripts utilisateurs, configurez la connexion automatique chiffrée de votre coffre 1Password, et choisissez votre voix de synthèse audio entre xAI Studio et les voix gratuites Google Français, Canadien ou US."
    },
    'vue-svod': {
      id: 'svod-catalogue',
      titre: 'Plateformes S-VOD',
      texte:
        "Vous êtes dans le module Plateformes S-VOD et Streaming. Lancez vos services préférés, réorganisez les tuiles par glisser-déposer et ajoutez de nouvelles plateformes avec leur logo via la roue crantée."
    },
    'vue-social': {
      id: 'social-catalogue',
      titre: 'Réseaux Sociaux',
      texte:
        "Vous êtes dans le volet Social. Retrouvez Facebook, Instagram, TikTok et vos réseaux favoris, déplacez les tuiles par glisser-déposer, supprimez un service avec la croix ou ajoutez-en de nouveaux."
    },
    'vue-comm': {
      id: 'comm-catalogue',
      titre: 'Communication & Appels',
      texte:
        "Vous êtes dans le volet Communication. Accédez à WhatsApp Web, Discord et Telegram, gérez vos services et utilisez le module en haut pour passer un appel audio, vidéo ou téléphonique directement depuis le navigateur."
    },
    'vue-extensions-internes': {
      id: 'extensions-internes',
      titre: 'JEUX & SOFT',
      texte:
        "Vous êtes dans JEUX et SOFT. Retrouvez vos applications intégrées comme le manuel du permis bateau ou vos jeux rétro d'arcade, et ouvrez-les directement dans le navigateur intégré."
    },
    'vue-tor': {
      id: 'tor-entete',
      titre: 'Navigation Anonyme & VPN',
      texte:
        "Vous êtes dans le centre Navigation Anonyme et VPN. Comparez en direct votre IP publique, votre circuit Tor, votre tunnel WireGuard et votre profil isolé CyberGhost sans jamais modifier la connexion du reste du PC."
    },
    'vue-actu': {
      id: 'actu-entete',
      titre: 'Actualités & Tendances',
      texte:
        "Vous êtes dans Actualités et Tendances. Filtrez les articles par rubrique, lancez une recherche instantanée et personnalisez vos sources RSS ou comptes suivis depuis le bouton Gérer les sources."
    },
    'vue-spotify': {
      id: 'spotify-recherche',
      titre: 'Lecteur Spotify',
      texte:
        "Vous êtes dans le module Spotify. Recherchez un titre, un album ou un artiste, puis lancez la lecture directement dans le lecteur web intégré sans publicité."
    },
    'vue-applemusic': {
      id: 'applemusic-recherche',
      titre: 'Lecteur Apple Music',
      texte:
        "Vous êtes dans le module Apple Music. Trouvez rapidement vos morceaux ou playlists et pilotez l'écoute depuis le lecteur intégré."
    },
    'vue-amazon': {
      id: 'amazon-compte',
      titre: 'Amazon & Surveillance Prix',
      texte:
        "Vous êtes dans le module Amazon. Accédez à vos commandes et listes d'envies, et surveillez automatiquement l'évolution des prix de vos produits favoris avec alerte de prix cible."
    },
    'vue-communication': {
      id: 'google-ia-barre',
      titre: 'Google Mode IA',
      texte:
        "Vous êtes dans Google Mode IA encapsulé. Posez vos questions directement à l'intelligence artificielle de Google ou demandez-lui de résumer votre onglet web ou vidéo YouTube actif."
    },
    'vue-youtubemusic': {
      id: 'ytm-barre',
      titre: 'YouTube Music',
      texte:
        "Vous êtes dans YouTube Music encapsulé. Écoutez vos mix, albums et playlists directement dans l'interface du navigateur sans changer de fenêtre."
    },
    'vue-reglages': {
      id: 'reglages-accueil',
      titre: 'Réglages & Diagnostic Logs',
      texte:
        "Vous êtes dans les Réglages et Journaux de diagnostic. Personnalisez votre moteur de recherche, votre profil affiché, ouvrez la page d'aide, activez ou désactivez le compagnon IA, relancez l'assistant de démarrage ou consultez les logs techniques du service."
    },
    'vue-assistant': {
      id: 'assistant-demarrage-v2',
      titre: 'Assistant de configuration Navigateur Maison',
      texte:
        "Bienvenue dans l'assistant de configuration pas à pas. Toutes les étapes sont facultatives et peuvent être passées en un clic : choix de l'agent IA d'aide, inventaire des services, accès NAS en lecture seule, box TV et abonnements, gestionnaire de mots de passe, anti-pub avec exceptions Free TV, livres et Cafeyn, outils audio FFmpeg, dossier vocal, voix et page d'aide. Aucune action sensible n'est lancée sans votre clic explicite."
    },
    'vue-aide': {
      id: 'aide-page',
      titre: 'Page d\'aide & Compagnon IA',
      texte:
        "Vous êtes sur la page d'aide du Navigateur Maison. Vous y retrouvez le rôle de chaque module, les commandes vocales ou clavier du compagnon IA comme lis-moi un livre, ouvre Le Monde sur Cafeyn ou mets TF1, ainsi qu'un bouton pour relancer l'assistant de configuration à tout moment."
    }
  };

  const CATALOGUE_TUTOS_MODULES = [
    // ---- ACCUEIL ----
    {
      id: 'accueil-raccourcis',
      titre: 'Raccourcis & Fonds IA',
      selecteur: '#carte-raccourcis .titre-carte > div:first-child',
      mode: 'append',
      texte:
        "La carte Raccourcis regroupe tous vos sites favoris et dossiers personnalisés. Utilisez le bouton Fond et IA pour choisir un fond d'écran ou en générer un sur mesure avec Nano Banana ou Grok Imagine, importez un export Bonjourr en un clic, créez de nouveaux dossiers et réorganisez vos tuiles librement."
    },
    {
      id: 'accueil-qbittorrent',
      titre: 'Téléchargements qBittorrent (Accueil)',
      selecteur: '#carte-qbittorrent .titre-carte',
      mode: 'append',
      texte:
        "Cette carte de l'accueil, masquée par défaut car elle double le module CMS & NAS, affiche vos téléchargements qBittorrent. Vous pouvez la réafficher dans Réglages de l'accueil, coller un lien magnet, ou ouvrir l'interface Web complète."
    },
    {
      id: 'accueil-freecine',
      titre: 'Nouveautés Free Ciné',
      selecteur: '#carte-freecine-news .titre-carte > span:first-child',
      mode: 'append',
      texte:
        "Retrouvez ici les derniers films et séries ajoutés gratuitement sur Free Ciné. Cliquez sur une affiche pour consulter sa fiche, ou utilisez Tout voir dans Guide TV pour explorer l'ensemble du catalogue."
    },
    {
      id: 'accueil-guidetv-soir',
      titre: 'Ce soir à la télé',
      selecteur: '#carte-guidetv-soir .titre-carte > span:first-child',
      mode: 'after-flex',
      texte:
        "Ce carrousel résume les programmes phares diffusés ce soir à vingt-et-une heures dix sur la TNT et Freebox TV. Cliquez sur un programme pour voir les détails, enregistrer ou lancer le direct."
    },
    {
      id: 'accueil-maison-server',
      titre: 'Freebox Server (Onglet Maison)',
      selecteur: '#carte-freebox-etat .titre-carte',
      mode: 'append',
      texte:
        "Retrouvez sur cette fiche les débits descendant et montant en direct de votre Freebox, votre adresse IP publique et les tuiles d'accès rapide vers les applications Freebox OS encapsulées."
    },
    {
      id: 'accueil-maison-vpn',
      titre: 'VPN WireGuard (Onglet Maison)',
      selecteur: '#carte-vpn .titre-carte',
      mode: 'append',
      texte:
        "Ce bloc pilote votre connexion VPN WireGuard maison. Importez ou collez votre fichier point conf exporté depuis Freebox OS, connectez le tunnel en un clic ou téléchargez la playlist M3U de Free TV."
    },
    {
      id: 'accueil-maison-scripts',
      titre: 'Scripts Freebox OS & Univers Freebox',
      selecteur: '#carte-freebox-scripts .titre-carte',
      mode: 'append',
      texte:
        "Accédez ici à vos scripts d'amélioration dédiés à l'écosystème Free, avec les raccourcis directs vers Freebox OS et l'actualité Univers Freebox."
    },
    {
      id: 'accueil-actu-carte',
      titre: "Flux d'actualités (Accueil)",
      selecteur: '#onglet-actu .titre-carte > span:first-child',
      mode: 'after-flex',
      texte:
        "Consultez votre fil d'actualités rapide filtré par catégories Freebox, Tech, Actualités ou comptes X. Cliquez sur Vue complète pour ouvrir le lecteur d'actualités détaillé."
    },

    // ---- MODULE FREEBOX OS ----
    {
      id: 'freebox-os',
      titre: 'Freebox OS',
      selecteur: '#vue-freebox .fb-header-bar > div:first-child .titre-carte',
      mode: 'append',
      texte:
        "L'en-tête Freebox OS indique l'état de connexion avec votre box, le modèle exact et la version du firmware. Utilisez Actualiser pour rafraîchir les capteurs, Ouvrir ici pour encapsuler Freebox OS dans le navigateur intégré, ou Ouvrir Freebox OS dans un nouvel onglet."
    },
    {
      id: 'freebox-appairage',
      titre: 'Appairage Freebox sans mot de passe',
      selecteur: '#fb-appairage-en-tete > div:nth-child(2)',
      mode: 'prepend',
      texte:
        "Le bloc d'appairage permet d'autoriser Navigateur Maison à dialoguer localement avec votre Freebox via l'API officielle sans saisir de mot de passe. Cliquez sur Associer ce navigateur puis validez d'une simple pression sur la flèche droite de l'écran de votre Freebox."
    },
    {
      id: 'freebox-tuiles',
      titre: 'Applications Freebox OS en 1 clic',
      selecteur: '#acc-tuiles .fb-accordeon-titre > .fb-acc-gauche',
      mode: 'append',
      texte:
        "Cette section rassemble les raccourcis directs vers les applications natives de Freebox OS : état de la ligne, téléchargements, explorateur de fichiers sur le disque dur, paramètres réseau, périphériques, machines virtuelles et Free TV."
    },
    {
      id: 'freebox-freecine',
      titre: 'Free Ciné (OQEE Ciné)',
      selecteur: '#acc-freecine .fb-accordeon-titre > .fb-acc-gauche',
      mode: 'append',
      texte:
        "Le module Free Ciné synchronise automatiquement les films et séries gratuits inclus avec votre abonnement Freebox vers le Guide TV. Vous pouvez lancer une importation ou parcourir les nouveautés disponibles à tout moment."
    },
    {
      id: 'freebox-ultra',
      titre: 'Tableau de bord Freebox Ultra',
      selecteur: '#acc-ultra .fb-accordeon-titre > .fb-acc-gauche',
      mode: 'append',
      texte:
        "Le tableau de bord Freebox Ultra supervise en temps réel la version système et les mises à jour, l'état du Wi-Fi, les débits fibre montants et descendants jusqu'à huit gigabits par seconde, les températures des quatre processeurs, l'espace libre sur le disque NVMe, la vitesse du ventilateur, les tunnels VPN et les ports du switch Ethernet."
    },
    {
      id: 'freebox-lan',
      titre: 'Appareils du réseau local LAN',
      selecteur: '#acc-lan .fb-accordeon-titre > .fb-acc-gauche',
      mode: 'append',
      texte:
        "Cette liste affiche tous les équipements détectés sur votre réseau local domestique, avec leur nom, leur adresse IP locale, leur connexion filaire ou Wi-Fi et leur état actif ou hors ligne."
    },

    // ---- MODULE GUIDE TV ----
    {
      id: 'guidetv-entete',
      titre: 'Guide TV TNT, Cinéma & Streaming',
      selecteur: '#vue-guidetv h2.guidetv-titre',
      mode: 'append',
      texte:
        "Bienvenue dans le Guide TV complet. Ce module réunit les chaînes de la TNT, Freebox TV, Pluto TV, Rakuten TV et l'ensemble de vos catalogues de streaming sur une seule interface avec enrichissement automatique des affiches via TMDb."
    },
    {
      id: 'guidetv-modes',
      titre: 'Modes du Guide TV',
      selecteur: '#vue-guidetv .guidetv-selecteur-mode',
      mode: 'before',
      texte:
        "Ces onglets changent instantanément la vue du guide : Ce soir pour le prime-time à vingt-et-une heures dix, En direct pour voir ce qui passe en ce moment même, Guide complet pour la grille horaire de toutes les chaînes, Catalogue Streaming pour vos plateformes à la demande, et Favoris pour vos programmes sauvegardés."
    },
    {
      id: 'guidetv-magneto',
      titre: 'Magnéto Numérique & Enregistrements Free TV',
      selecteur: '#guidetv-bloc-k7',
      mode: 'append',
      texte:
        "Le bloc Magnéto pilote vos enregistrements cloud Free TV. Cliquez sur Magnéto pour gérer vos enregistrements programmés et votre quota d'heures disponibles, et activez Lecteur Enregistrables pour filtrer les chaînes autorisant l'enregistrement. Lorsque vous cliquez sur Enregistrer sur un programme, le menu de programmation s'ouvre automatiquement."
    },
    {
      id: 'guidetv-tmdb-config',
      titre: 'Configuration TMDb & Abonnements',
      selecteur: '#btn-guidetv-config',
      mode: 'after',
      texte:
        "Utilisez ce bouton pour configurer votre clé API TMDb afin d'afficher les bandes-annonces, notes et castings complets, ainsi que pour régler vos comptes streaming."
    },
    {
      id: 'guidetv-recherche-film',
      titre: 'Recherche Films, Séries & Acteurs',
      selecteur: '#vue-guidetv .gtv-recherches-grid > div:first-child',
      mode: 'append',
      texte:
        "Saisissez ou dictez au micro le nom d'un film, d'une série ou d'un acteur pour trouver immédiatement sa fiche, ses prochaines diffusions TV et les plateformes sur lesquelles il est disponible."
    },
    {
      id: 'guidetv-recherche-presse',
      titre: 'Recherche Presse & Magazines Cafeyn',
      selecteur: '#bloc-recherche-cafeyn',
      mode: 'append',
      texte:
        "Ce champ dédié interroge votre kiosque presse Cafeyn inclus pour retrouver instantanément un journal, un magazine ou une revue et l'ouvrir en lecture numérique."
    },
    {
      id: 'guidetv-abonnements',
      titre: 'Mes Abonnements Streaming',
      selecteur: '#zone-guidetv-abos > div:first-child > div:first-child',
      mode: 'append',
      texte:
        "Cochez ou décochez vos abonnements par un double-clic sur les logos, et réorganisez leur ordre par glisser-déposer. Cliquer sur un logo ouvre directement le catalogue associé ou vous permet de lancer un programme."
    },
    {
      id: 'guidetv-filtres',
      titre: 'Filtres par bouquets & genres',
      selecteur: '#guidetv-filtres',
      mode: 'prepend',
      texte:
        "Ces filtres rapides affinent l'affichage par bouquet — TNT, Freebox TV, Pluto TV ou Rakuten — ou par genre : Films, Séries, Divertissement, Documentaires, Sport et Informations."
    },

    // ---- MODULE MÉDIATHÈQUE ----
    {
      id: 'medias-entete',
      titre: 'CMS & NAS',
      selecteur: '#vue-medias > .carte > div:first-child > div:first-child .titre-carte',
      mode: 'append',
      texte:
        "Le module CMS & NAS rassemble tous vos outils multimédia locaux. Utilisez la roue crantée à droite pour activer ou masquer chaque service et glissez les cartes par la poignée pour personnaliser leur ordre."
    },
    {
      id: 'medias-c411',
      titre: 'Recherche directe C411 (Sans mot de passe)',
      selecteur: '#media-carte-c411 h4',
      mode: 'append',
      texte:
        "Le module C411 permet de rechercher films, séries et fichiers directement depuis l'interface via votre clé API Torznab, sans jamais avoir à ressaisir vos identifiants sur le tracker."
    },
    {
      id: 'medias-qbit',
      titre: 'qBittorrent (Vue CMS & NAS)',
      selecteur: '#media-carte-qbittorrent h4',
      mode: 'append',
      texte:
        "Supervisez ici la file complète de vos torrents dans qBittorrent, suivez les débits montant et descendant, ajoutez de nouveaux liens magnet ou encapsulez l'interface complète avec Ouvrir ici."
    },
    {
      id: 'medias-plex',
      titre: 'Plex Media Server',
      selecteur: '#media-carte-plex h4',
      mode: 'append',
      texte:
        "Accédez au statut de votre serveur Plex Media Server et lancez votre médiathèque de films, séries et musiques directement dans le navigateur encapsulé ou dans un nouvel onglet."
    },
    {
      id: 'medias-overseerr',
      titre: 'Overseerr',
      selecteur: '#media-carte-overseerr h4',
      mode: 'append',
      texte:
        "Overseerr vous permet de découvrir les sorties populaires et de soumettre en un clic des demandes de téléchargement vers Radarr et Sonarr pour votre serveur Plex."
    },
    {
      id: 'medias-tautulli',
      titre: 'Tautulli',
      selecteur: '#media-carte-tautulli h4',
      mode: 'append',
      texte:
        "Tautulli surveille l'activité de votre serveur Plex en direct : nombre de lectures en cours, statistiques de visionnage des utilisateurs et bande passante consommée."
    },
    {
      id: 'medias-radarr',
      titre: 'Radarr (Gestion Films)',
      selecteur: '#arr-carte-radarr h4',
      mode: 'append',
      texte:
        "Radarr automatise le suivi et le téléchargement de vos films. Visualisez ici les films surveillés et téléchargés, ou ouvrez la console Radarr complète."
    },
    {
      id: 'medias-sonarr',
      titre: 'Sonarr (Gestion Séries)',
      selecteur: '#arr-carte-sonarr h4',
      mode: 'append',
      texte:
        "Sonarr gère le suivi automatique des nouveaux épisodes de vos séries TV préférées dès leur sortie et suit l'état de votre collection."
    },
    {
      id: 'medias-lidarr',
      titre: 'Lidarr (Gestion Musique)',
      selecteur: '#arr-carte-lidarr h4',
      mode: 'append',
      texte:
        "Lidarr suit vos artistes et albums musicaux préférés afin de compléter et classer automatiquement votre bibliothèque audio."
    },
    {
      id: 'medias-readarr',
      titre: 'Readarr (Gestion Livres & Audiobooks)',
      selecteur: '#arr-carte-readarr h4',
      mode: 'append',
      texte:
        "Readarr automatise le suivi de vos auteurs favoris pour organiser vos livres numériques et livres audio."
    },
    {
      id: 'medias-prowlarr',
      titre: 'Prowlarr (Gestionnaire d\'indexeurs)',
      selecteur: '#arr-carte-prowlarr h4',
      mode: 'append',
      texte:
        "Prowlarr centralise tous vos indexeurs torrent et Usenet et les synchronise automatiquement avec Radarr, Sonarr, Lidarr et Readarr."
    },
    {
      id: 'medias-libreseerr',
      titre: 'Libreseerr (Demandes de livres)',
      selecteurFn: function () { return window.c411LibreseerrActif ? document.querySelector('#arr-carte-libreseerr h4') : null; },
      mode: 'append',
      texte:
        "Libreseerr sert à demander des livres et des livres audio, comme Overseerr pour les films. Il n'est pas encore installé : la pastille indique Hors ligne tant qu'il ne répond pas à l'adresse réglée dans API."
    },

    // ---- MODULE BROWSER ENCAPSULÉ ----
    {
      id: 'browser-barre',
      titre: "Barre d'outils du Navigateur encapsulé",
      selecteur: '#form-browser-nav',
      mode: 'append',
      texte:
        "Cette barre contrôle le navigateur encapsulé : le bouton Maison revient sur votre module précédent, les flèches Retour et Avance parcourent votre historique, le bouton Changer d'IP bascule vers un VPN ou Tor, le bouton 1Password déclenche la connexion automatique sur les pages de login, et Large agrandit l'écran."
    },

    // ---- MODULE S-VOD & EXTENSIONS INTERNES ----
    {
      id: 'svod-catalogue',
      titre: 'Plateformes S-VOD & Streaming',
      selecteur: '#vue-svod .titre-carte',
      mode: 'append',
      texte:
        "Ce module rassemble toutes vos plateformes S-VOD comme Netflix, Canal+, Disney+, Prime Video ou Apple TV. Réordonnez les tuiles par glisser-déposer et ouvrez la roue crantée pour masquer des services ou ajouter une nouvelle plateforme avec son logo personnalisé."
    },
    {
      id: 'extensions-internes',
      titre: 'JEUX & SOFT',
      selecteur: '#vue-extensions-internes .titre-carte',
      mode: 'append',
      texte:
        "JEUX et SOFT vous permet d'intégrer directement vos propres pages HTML locales ou manuels interactifs, comme le module Permis Bateau. Cliquez sur Ajouter un module et indiquez le dossier sur votre disque : le navigateur détecte automatiquement le fichier d'index et les images."
    },

    // ---- MODULE SCRIPTS, 1PASSWORD & VOIX IA ----
    {
      id: 'scripts-perso',
      titre: 'Scripts utilisateur',
      selecteur: '#vue-scripts > .carte > .titre-carte',
      mode: 'append',
      texte:
        "Créez, activez ou éditez ici vos propres scripts JavaScript et CSS injectés automatiquement sur vos sites favoris pour automatiser des actions ou personnaliser l'affichage."
    },
    {
      id: 'scripts-1password',
      titre: 'Auto-login 1Password Web (DPAPI)',
      selecteur: '#bloc-config-1password > div:first-child > div:first-child',
      mode: 'append',
      texte:
        "Configurez ici l'auto-login 1Password Web pour vos pages et lecteurs encapsulés. Votre mot de passe maître est chiffré localement sur votre ordinateur par Windows DPAPI, et peut être rempli automatiquement sur les formulaires compatibles, même à l'intérieur des iframes."
    },
    {
      id: 'scripts-xai-voice',
      titre: 'Studio Audio xAI & Voix Google gratuites',
      selecteur: '#bloc-config-xai-voice > div:first-child > div:first-child',
      mode: 'append',
      texte:
        "Choisissez ici la voix utilisée pour la lecture de vos articles, résumés et tutoriels : les voix expressives xAI Studio" +
        (VOIX_DEFAUT && !VOIX_DEFAUT.startsWith('Google ') ? (" comme " + nomCourtVoix(VOIX_DEFAUT)) : "") +
        ", ainsi que six voix gratuites Google pour Homme et Femme en Français, Canadien et Anglais US sans connexion requise."
    },

    // ---- MODULE NAVIGATION ANONYME / TOR / VPN ----
    {
      id: 'tor-entete',
      titre: 'Centre Anonymat, Tor & VPN',
      selecteur: '#vue-tor h2',
      mode: 'append',
      texte:
        "Ce centre gère vos connexions isolées. Saisissez une adresse cible en haut, puis choisissez comment l'ouvrir : en direct, via le tunnel anonyme Tor, via un profil WireGuard point conf, ou dans une fenêtre dédiée CyberGhost."
    },
    {
      id: 'tor-ip-directe',
      titre: 'Tunnel IP Publique Directe',
      selecteur: '#vue-tor-ips-zone .tor-ip-carte:nth-child(1) .tor-ip-entete',
      mode: 'append',
      texte:
        "Cette carte vérifie votre adresse IP publique actuelle sur votre ligne Freebox directe et vous permet d'ouvrir l'URL saisie sans aucun proxy."
    },
    {
      id: 'tor-tunnel',
      titre: 'Tunnel Tor anonyme',
      selecteur: '#vue-tor-ips-zone .tor-ip-carte:nth-child(2) .tor-ip-entete',
      mode: 'append',
      texte:
        "Le module Tor chiffre et fait rebondir votre trafic sur plusieurs relais mondiaux sans exposer votre IP réelle. Démarrez Tor puis ouvrez votre site directement dans le Browser encapsulé ou dans une fenêtre privée isolée."
    },
    {
      id: 'tor-wireguard',
      titre: 'VPN WireGuard isolé',
      selecteur: '#vue-tor-ips-zone .tor-ip-carte:nth-child(3) .tor-ip-entete',
      mode: 'append',
      texte:
        "Importez ici un ou plusieurs fichiers WireGuard point conf. Chaque navigation lancée via ce bouton passe exclusivement par ce tunnel VPN sans impacter les autres logiciels de votre ordinateur."
    },
    {
      id: 'tor-cyberghost',
      titre: 'CyberGhost VPN isolé',
      selecteur: '#vue-tor-ips-zone .tor-ip-carte:nth-child(4) .tor-ip-entete',
      mode: 'append',
      texte:
        "Choisissez un pays de sortie pour ouvrir une fenêtre Chromium dédiée équipée de l'extension CyberGhost VPN de manière totalement isolée."
    },
    {
      id: 'tor-circuit',
      titre: 'Pays de sortie & Nouveau circuit Tor',
      selecteurFn: () => {
        const s = el('vue-tor-pays');
        return s ? s.closest('.carte')?.querySelector('.titre-carte > span:first-child') : null;
      },
      mode: 'after-flex',
      texte:
        "Sélectionnez un pays de sortie précis pour vos nœuds Tor, forcez la création d'un nouveau circuit afin d'obtenir immédiatement une nouvelle adresse IP anonyme, ou testez votre anonymat sur check point torproject point org."
    },
    {
      id: 'tor-recherche-onion',
      titre: 'Recherche anonyme & Services .Onion',
      selecteurFn: () => {
        const q = el('vue-tor-requete');
        return q ? q.closest('.carte')?.querySelector('.titre-carte') : null;
      },
      mode: 'append',
      texte:
        "Effectuez vos recherches sans pistage publicitaire via DuckDuckGo Onion, Ahmia pour les services point onion, SearXNG ou Brave Search."
    },

    // ---- MODULE ACTU ----
    {
      id: 'actu-entete',
      titre: 'Actualités & Tendances',
      selecteur: '#vue-actu .titre-carte > div:first-child',
      mode: 'append',
      texte:
        "Consultez toute l'actualité en continu. Filtrez les articles par thème Freebox, Tech, Actu ou comptes X, filtrez par mot-clé dans la barre de droite et ajoutez vos propres flux RSS depuis Gérer les sources."
    },

    // ---- MODULES MUSIQUE, AMAZON & GOOGLE IA ----
    {
      id: 'spotify-recherche',
      titre: 'Spotify — Recherche & Lecteur intégré',
      selecteur: '#sp-embed-titre',
      mode: 'after-flex',
      texte:
        "Utilisez la barre supérieure de Spotify pour rechercher un titre, un album, un artiste ou une playlist par texte ou par voix, puis cliquez sur un résultat pour le charger instantanément dans ce lecteur web sans publicité."
    },
    {
      id: 'applemusic-recherche',
      titre: 'Apple Music — Recherche & Playlists',
      selecteur: '#vue-applemusic .sp-entete-recherche',
      mode: 'append',
      texte:
        "Recherchez dans le catalogue Apple Music et lancez directement les extraits, albums ou playlists populaires depuis le lecteur intégré."
    },
    {
      id: 'amazon-compte',
      titre: 'Compte Amazon.fr & Raccourcis',
      selecteur: '#vue-amazon > .carte:first-child .titre-carte > span:first-child',
      mode: 'append',
      texte:
        "Accédez en un clic à votre compte Amazon France, vos commandes, votre panier, vos listes d'envies ou encadrez directement Amazon dans le navigateur intégré."
    },
    {
      id: 'amazon-prix',
      titre: 'Surveillance automatique des prix Amazon',
      selecteur: '#vue-amazon > .carte:nth-child(2) .titre-carte > span:first-child',
      mode: 'after-flex',
      texte:
        "Collez ici l'adresse d'un produit Amazon ou son code ASIN avec un prix cible optionnel : le navigateur suit l'évolution du tarif et vous signale les baisses."
    },
    {
      id: 'google-ia-barre',
      titre: 'Google Mode IA encapsulé',
      selecteur: '#vue-communication .carte-communication > div:first-child > div:first-child',
      mode: 'append',
      texte:
        "Google Mode IA est directement intégré ici. Cliquez sur Résumer l'onglet actif pour envoyer automatiquement le contenu de la page web ou de la vidéo YouTube ouverte vers l'intelligence artificielle."
    },
    {
      id: 'ytm-barre',
      titre: 'YouTube Music encapsulé',
      selecteur: '#vue-youtubemusic .carte > div:first-child > div:first-child',
      mode: 'append',
      texte:
        "Profitez de YouTube Music directement dans l'application avec accès rapide à l'accueil musical et au rechargement instantané."
    },

    // ---- RÉGLAGES & LOGS ----
    {
      id: 'reglages-accueil',
      titre: "Réglages de l'accueil",
      selecteur: '#vue-reglages > .carte:first-child .titre-carte',
      mode: 'append',
      texte:
        "Personnalisez ici le moteur de recherche par défaut, le prénom et le libellé affichés en haut à droite, et relancez si besoin l'assistant de configuration Freebox et comptes."
    },
    {
      id: 'reglages-logs',
      titre: 'Journal d’erreurs & Diagnostic Logs',
      selecteur: '#section-logs-diag .titre-carte',
      mode: 'after-flex',
      texte:
        "Ce journal enregistre les événements techniques et erreurs éventuelles dans le fichier service point log. Vous pouvez activer ou suspendre l'enregistrement, actualiser l'affichage, copier les logs ou vider le fichier."
    },

    // ---- PANNEAU LATERAL DROIT ----
    {
      id: 'panneau-tv',
      titre: 'Direct TV & Vidéo (Panneau droit)',
      selecteur: '#ltv-hp-slot',
      mode: 'append',
      texte:
        "Ce mini-écran au format seize neuvièmes vous permet de regarder en direct vos chaînes Free TV, Canal+ ou une vidéo YouTube sans quitter la page courante. Sélectionnez la source, choisissez une chaîne et cliquez sur Agrandir ou Envoyer vers le Browser à tout moment."
    },
    {
      id: 'panneau-x',
      titre: 'Actualités X (Twitter)',
      selecteur: '#boite-droite-x h3',
      mode: 'append',
      texte:
        "Retrouvez dans cette boîte le statut de votre session X et un accès direct à vos fils et comptes suivis."
    },
    {
      id: 'panneau-abos',
      titre: 'Messagerie Spliiit & Sharesub',
      selecteur: '#boite-messagerie-abos h3',
      mode: 'append',
      texte:
        "Suivez ici vos conversations de partage d'abonnements Spliiit et Sharesub avec le compteur de messages non lus et les raccourcis directs vers les messageries."
    },
    {
      id: 'panneau-ligue1',
      titre: 'Sport : Ligue 1, Top 14, F1…',
      selecteur: '#boite-ligue1 #l1-comps',
      mode: 'append',
      texte:
        "Choisissez la compétition avec les pastilles : Ligue 1, Ligue 2, National, Top 14, Pro D2, Ligue des Champions ou Formule 1. Consultez les résultats, les matchs à venir et le classement (pour la F1 : courses, pilotes et écuries), avec les accès rapides vers les diffuseurs connus."
    },
    {
      id: 'panneau-tendances',
      titre: 'Tendances France & Dépêches',
      selecteur: '#boite-actu h3',
      mode: 'append',
      texte:
        "Cette boîte affiche les sujets tendances du moment en France, vos comptes suivis et les dernières dépêches d'actualité en continu."
    },
    {
      id: 'panneau-medias',
      titre: 'CMS & NAS (Statuts)',
      selecteur: '#boite-medias h3',
      mode: 'append',
      texte:
        "Vérifiez d'un seul coup d'œil si vos services locaux qBittorrent, Plex, Overseerr, Tautulli et vos applications Arr sont bien en ligne et accessibles."
    }
  ];

  function creerBoutonHp(entree) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-tuto-section-hp';
    if (entree.mode === 'after-flex') {
      btn.classList.add('tuto-hp-flex-gauche');
    }
    btn.dataset.tutoId = entree.id;
    btn.innerHTML = SVG_HP_MINI;
    btn.title = 'Écouter le tutoriel audio : ' + entree.titre;
    btn.setAttribute('aria-label', 'Écouter le tutoriel audio : ' + entree.titre);
    btn.setAttribute('aria-pressed', lectureEnCours && tutoIdEnCours === entree.id ? 'true' : 'false');
    if (lectureEnCours && tutoIdEnCours === entree.id) {
      btn.classList.add('en-lecture');
    }

    const stopperPropagation = function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }
    };

    btn.addEventListener('pointerdown', stopperPropagation);
    btn.addEventListener('mousedown', stopperPropagation);
    btn.addEventListener('click', function (e) {
      stopperPropagation(e);
      jouerTutorielAudio(entree);
    });
    return btn;
  }

  function injecterBoutonsTutosModules() {
    synchroniserClasseMasque();
    let ajoutes = 0;

    for (const entree of CATALOGUE_TUTOS_MODULES) {
      // Ne jamais dupliquer un bouton déjà présent dans le DOM
      if (document.querySelector('.btn-tuto-section-hp[data-tuto-id="' + entree.id + '"]')) {
        continue;
      }

      let ancre = null;
      if (typeof entree.selecteurFn === 'function') {
        try {
          ancre = entree.selecteurFn();
        } catch (_) {}
      } else if (entree.selecteur) {
        ancre = document.querySelector(entree.selecteur);
      }
      if (!ancre) continue;

      const btn = creerBoutonHp(entree);
      const mode = entree.mode || 'append';

      if (mode === 'prepend') {
        ancre.insertBefore(btn, ancre.firstChild);
      } else if (mode === 'after' || mode === 'after-flex') {
        if (ancre.parentNode) {
          ancre.parentNode.insertBefore(btn, ancre.nextSibling);
        }
      } else if (mode === 'before') {
        if (ancre.parentNode) {
          ancre.parentNode.insertBefore(btn, ancre);
        }
      } else {
        ancre.appendChild(btn);
      }
      ajoutes++;
    }

    return ajoutes;
  }

  function trouverVueActiveId() {
    const vues = document.querySelectorAll('section[id^="vue-"]');
    for (const sec of vues) {
      if (!sec.hidden) return sec.id;
    }
    return 'vue-accueil';
  }

  function lancerTutoVueActive() {
    const vueId = trouverVueActiveId();
    const spec = TUTOS_VUES[vueId] || TUTOS_VUES['vue-accueil'];
    return jouerTutorielAudio(spec);
  }

  // Exposer l'API globale pour accueil.js et les widgets dynamiques
  window.jouerTutorielAudio = jouerTutorielAudio;
  window.arreterTutorielAudio = arreterTutorielAudio;
  window.estTutoAudioActif = estTutoAudioActif;
  window.lancerTutoVueActive = lancerTutoVueActive;
  window.injecterBoutonsTutosModules = injecterBoutonsTutosModules;
  window.CATALOGUE_TUTOS_MODULES = CATALOGUE_TUTOS_MODULES;
  window.TutoAudioModules = {
    lireTuto: function (id) {
      const spec = Object.values(TUTOS_VUES).find(function (t) { return t && t.id === id; })
        || CATALOGUE_TUTOS_MODULES.find(function (t) { return t && t.id === id; });
      if (spec) return jouerTutorielAudio(spec);
      return lancerTutoVueActive();
    }
  };

  function demarrerObservationEtInjection() {
    injecterBoutonsTutosModules();

    // Observer les rares re-rendus dynamiques sans boucle coûteuse
    let timerObs = null;
    const obs = new MutationObserver(function (mutations) {
      let pertinent = false;
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          for (const n of m.addedNodes) {
            if (n.nodeType === 1 && !n.classList.contains('btn-tuto-section-hp')) {
              pertinent = true;
              break;
            }
          }
        }
        if (pertinent) break;
      }
      if (!pertinent) return;
      clearTimeout(timerObs);
      timerObs = setTimeout(injecterBoutonsTutosModules, 250);
    });

    const cibleObs = document.querySelector('.col-centre') || document.body;
    if (cibleObs) {
      obs.observe(cibleObs, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', demarrerObservationEtInjection);
  } else {
    demarrerObservationEtInjection();
  }
})();
