// Catalogue par défaut et icônes SVG haute définition du module G Apps
// Partagé entre background.js, popup.js et bulle-appli.js

(function (racine) {
  'use strict';

  const APPS_DEFAUT = [
    {
      id: 'console-xai',
      nom: 'console.x.ai',
      url: 'https://console.x.ai/',
      domaines: ['console.x.ai'],
      icone: 'xai',
      mode: 'auto'
    },
    {
      id: 'grok-dashboard',
      nom: 'grok dashboard',
      url: 'https://console.x.ai/team',
      domaines: ['console.x.ai'],
      icone: 'xai',
      mode: 'auto'
    },
    {
      id: 'gemini',
      nom: 'Gemini',
      url: 'https://gemini.google.com/',
      domaines: ['gemini.google.com'],
      icone: 'gemini',
      mode: 'auto'
    },
    {
      id: 'mistral',
      nom: 'Mistral',
      url: 'https://chat.mistral.ai/',
      domaines: ['chat.mistral.ai', 'mistral.ai'],
      icone: 'mistral',
      mode: 'auto'
    },
    {
      id: 'x',
      nom: 'X',
      url: 'https://x.com/',
      domaines: ['x.com', 'twitter.com'],
      icone: 'x',
      mode: 'auto'
    },
    {
      id: 'grok',
      nom: 'Grok',
      url: 'https://grok.com/',
      domaines: ['grok.com'],
      icone: 'grok',
      mode: 'auto'
    },
    {
      id: 'drive',
      nom: 'Drive',
      url: 'https://drive.google.com/',
      domaines: ['drive.google.com'],
      icone: 'drive',
      mode: 'auto'
    },
    {
      id: 'sharesub',
      nom: 'Sharesub',
      url: 'https://www.sharesub.com/',
      domaines: ['sharesub.com'],
      icone: 'sharesub',
      mode: 'auto'
    },
    {
      id: 'spliiit',
      nom: 'Spliiit+',
      url: 'https://www.spliiit.com/',
      domaines: ['spliiit.com'],
      icone: 'spliiit',
      mode: 'auto'
    },
    {
      id: 'remote-desktop',
      nom: 'Accès à distance',
      url: 'https://remotedesktop.google.com/access',
      domaines: ['remotedesktop.google.com'],
      icone: 'remote',
      mode: 'auto'
    },
    {
      id: 'youtube',
      nom: 'YouTube',
      url: 'https://www.youtube.com/',
      domaines: ['youtube.com', 'youtu.be'],
      icone: 'youtube',
      mode: 'auto'
    },
    {
      id: 'maps',
      nom: 'Maps',
      url: 'https://maps.google.com/',
      domaines: ['maps.google.com', 'maps.google.fr'],
      icone: 'maps',
      mode: 'auto'
    },
    {
      id: 'play-store',
      nom: 'Play Store',
      url: 'https://play.google.com/',
      domaines: ['play.google.com'],
      icone: 'playstore',
      mode: 'auto'
    },
    {
      id: 'gmail',
      nom: 'Gmail',
      url: 'https://mail.google.com/',
      domaines: ['mail.google.com'],
      icone: 'gmail',
      mode: 'auto'
    },
    {
      id: 'flow',
      nom: 'Flow',
      url: 'https://labs.google/fx/tools/flow',
      domaines: ['labs.google'],
      icone: 'flow',
      mode: 'auto'
    }
  ];

  const OPTIONS_DEFAUT = {
    bulleActive: true,
    bullePortee: 'apps',           // 'apps' (sites enregistrés dans G Apps) ou 'tous' (tous les sites)
    fermerOngletSource: true,      // fermer l'onglet navigateur quand on bascule vers la fenêtre Appli
    modeOuvertureDefaut: 'appli',  // 'appli' (fenêtre dédiée) ou 'onglet'
    largeurFenetre: 1320,
    hauteurFenetre: 860
  };

  // Icônes vectorielles propres (fidèles à la Photo 1 & Photo 2)
  const ICONES_SVG = {
    xai: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" rx="11" fill="#ffffff"/><path d="M9 14h8.2l7.1 8.4L33.5 14H41L27.5 26.8 39.8 38H31.5l-7.7-8.7L15 38H7.8l12.9-12L9 14z" fill="#0b0b0c"/></svg>',
    gemini: '<svg viewBox="0 0 48 48" width="100%" height="100%"><defs><linearGradient id="gGem" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fbbc04"/><stop offset="32%" stop-color="#ea4335"/><stop offset="66%" stop-color="#4285f4"/><stop offset="100%" stop-color="#34a853"/></linearGradient></defs><path d="M24 3c1.8 11.4 9.6 19.2 21 21-11.4 1.8-19.2 9.6-21 21-1.8-11.4-9.6-19.2-21-21 11.4-1.8 19.2-9.6 21-21z" fill="url(#gGem)"/></svg>',
    mistral: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" rx="11" fill="#fa520f"/><path d="M10 13h6v5h5v5h6v-5h5v-5h6v22h-7V24h-4v5h-6v-5h-4v11h-7V13z" fill="#ffffff"/></svg>',
    x: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" rx="11" fill="#000000"/><path d="M26.9 21.8L37.8 9h-2.6l-9.5 11.1L18.1 9H9.4l11.4 16.7L9.4 39h2.6l10-11.7L30 39h8.7L26.9 21.8zm-3.5 4.1l-1.2-1.7-9.2-13.1h4l7.4 10.6 1.2 1.7 9.6 13.8h-4l-7.8-11.3z" fill="#ffffff"/></svg>',
    grok: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" rx="11" fill="#000000"/><circle cx="24" cy="24" r="12.5" fill="none" stroke="#ffffff" stroke-width="3.6"/><line x1="12" y1="36" x2="36" y2="12" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/></svg>',
    drive: '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M17.5 8h13l12.5 22-6.5 11H11.5L5 30 17.5 8z" fill="none"/><polygon points="17.2,8 30.8,8 43,29.4 36.2,29.4 24,8" fill="#ffc107"/><polygon points="17.2,8 24,19.8 11.8,41 5,29.4" fill="#0f9d58"/><polygon points="11.8,41 36.2,41 43,29.4 18.6,29.4" fill="#4285f4"/><polygon points="30.8,8 24,19.8 36.2,41 43,29.4" fill="#fbbc04"/></svg>',
    sharesub: '<svg viewBox="0 0 48 48" width="100%" height="100%"><circle cx="24" cy="24" r="18" fill="#1877f2"/><path d="M24 6A18 18 0 0 0 8.5 33.1C15.5 29.8 25.5 24 31.5 14.5A18 18 0 0 0 24 6z" fill="#10d48e"/><path d="M24 42a18 18 0 0 0 15.5-27.1C32.5 18.2 22.5 24 16.5 33.5A18 18 0 0 0 24 42z" fill="#0d6efd"/></svg>',
    spliiit: '<svg viewBox="0 0 48 48" width="100%" height="100%"><circle cx="24" cy="24" r="20" fill="#09090b"/><text x="24" y="33" text-anchor="middle" fill="#ffffff" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="28">S</text></svg>',
    remote: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect x="9" y="8" width="30" height="22" rx="3" fill="#9aa0a6"/><rect x="12" y="11" width="24" height="16" rx="1.5" fill="#e8eaed"/><rect x="6" y="16" width="28" height="20" rx="3" fill="#5f6368"/><rect x="9" y="19" width="22" height="14" rx="1.5" fill="#ffffff"/><circle cx="20" cy="26" r="5" fill="#4285f4"/><path d="M20 21a5 5 0 0 1 4.4 2.6H20V21z" fill="#ea4335"/><path d="M15.6 28.6A5 5 0 0 1 20 21v5l-4.4 2.6z" fill="#34a853"/><path d="M24.4 23.6A5 5 0 0 1 20 31v-5h4.4z" fill="#fbbc04"/><circle cx="20" cy="26" r="2.1" fill="#ffffff"/><circle cx="34" cy="34" r="7.5" fill="#ffffff" stroke="#3c4043" stroke-width="1.5"/><rect x="32.2" y="30.5" width="3.6" height="7" rx="1" fill="#3c4043"/></svg>',
    youtube: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect x="4" y="10" width="40" height="28" rx="8.5" fill="#ff0033"/><polygon points="20,17.5 32.5,24 20,30.5" fill="#ffffff"/></svg>',
    maps: '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M24 5c-8.3 0-15 6.7-15 15 0 10.7 15 23 15 23s15-12.3 15-23c0-8.3-6.7-15-15-15z" fill="#34a853"/><path d="M24 5c-8.3 0-15 6.7-15 15 0 3.4 1.1 6.6 3.1 9.4L24 19V5z" fill="#ea4335"/><path d="M24 5v14l11.9 10.4c2-2.8 3.1-6 3.1-9.4 0-8.3-6.7-15-15-15z" fill="#4285f4"/><path d="M12.1 29.4L24 43l6.2-7.8-12.2-10.4-5.9 4.6z" fill="#fbbc04"/><circle cx="24" cy="20" r="5.5" fill="#ffffff"/></svg>',
    playstore: '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M9 7.5c-.6.6-1 1.6-1 2.8v27.4c0 1.2.4 2.2 1 2.8l.2.2 15.4-15.4v-.6L9.2 7.3 9 7.5z" fill="#00d2ff"/><path d="M29.8 30.3l-5.2-5.2v-.4l5.2-5.2.2.1 6.1 3.5c1.7 1 1.7 2.6 0 3.6l-6.1 3.5-.2.1z" fill="#ffce00"/><path d="M30 30.2L24.6 24.8 9 40.5c.6.6 1.5.7 2.6.1L30 30.2z" fill="#ff3a44"/><path d="M30 19.6L11.6 9.2c-1.1-.6-2-.5-2.6.1l15.6 15.5L30 19.6z" fill="#00e676"/></svg>',
    gmail: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect x="4" y="10" width="40" height="28" rx="5" fill="#ffffff"/><path d="M4 15v18a5 5 0 0 0 5 5h4V22.5L4 15z" fill="#4285f4"/><path d="M44 15v18a5 5 0 0 1-5 5h-4V22.5L44 15z" fill="#34a853"/><path d="M35 22.5V10h4a5 5 0 0 1 5 5l-9 7.5z" fill="#fbbc04"/><path d="M13 22.5L24 31l11-8.5V10L24 18.5 13 10v12.5z" fill="#ea4335"/><path d="M4 15a5 5 0 0 1 5-5h4v12.5L4 15z" fill="#c5221f"/></svg>',
    flow: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect width="48" height="48" rx="11" fill="#ffffff"/><path d="M19 10h10v3h-2v6.4l7.6 12.2c1.1 1.8-.2 4.4-2.3 4.4H15.7c-2.1 0-3.4-2.6-2.3-4.4L21 19.4V13h-2v-3z" fill="none" stroke="#111827" stroke-width="2.8" stroke-linejoin="round"/><path d="M16.6 29h14.8l2.2 3.5c.4.7-.1 1.5-.9 1.5H15.3c-.8 0-1.3-.8-.9-1.5L16.6 29z" fill="#111827"/></svg>'
  };

  function extraireHote(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function urlFaviconPour(url) {
    const hote = extraireHote(url);
    if (!hote) return '';
    return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(hote) + '&sz=128';
  }

  function trouverAppPourUrl(apps, url) {
    if (!url || !Array.isArray(apps)) return null;
    let parsed;
    try { parsed = new URL(url); } catch (_) { return null; }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const hote = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const chemin = parsed.pathname.toLowerCase();

    // Correspondance la plus précise d'abord (ex. google.com/maps ou console.x.ai/team)
    let meilleur = null;
    let meilleurScore = 0;

    for (const app of apps) {
      const appHote = extraireHote(app.url);
      const listeDom = Array.isArray(app.domaines) && app.domaines.length
        ? app.domaines
        : (appHote ? [appHote] : []);

      for (const domRaw of listeDom) {
        const dom = String(domRaw || '').replace(/^www\./i, '').toLowerCase().trim();
        if (!dom) continue;
        if (dom.includes('/')) {
          const [dHote, ...rest] = dom.split('/');
          const dChemin = '/' + rest.join('/');
          if ((hote === dHote || hote.endsWith('.' + dHote)) && chemin.startsWith(dChemin)) {
            if (3 > meilleurScore) { meilleur = app; meilleurScore = 3; }
          }
        } else if (hote === dom) {
          if (2 > meilleurScore) { meilleur = app; meilleurScore = 2; }
        } else if (hote.endsWith('.' + dom)) {
          if (1 > meilleurScore) { meilleur = app; meilleurScore = 1; }
        }
      }
    }
    return meilleur;
  }

  racine.GAPPS_COMMUN = {
    APPS_DEFAUT,
    OPTIONS_DEFAUT,
    ICONES_SVG,
    extraireHote,
    urlFaviconPour,
    trouverAppPourUrl
  };
})(typeof self !== 'undefined' ? self : window);
