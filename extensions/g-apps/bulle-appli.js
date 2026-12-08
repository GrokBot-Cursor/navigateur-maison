// Bulle flottante « Ouvrir dans l'appli » façon Photo 2
// S'intègre discrètement dans la barre supérieure des sites web (Shadow DOM isolé, déplaçable)

(function () {
  'use strict';

  if (window.top !== window.self) return;
  if (!/^https?:/i.test(window.location.protocol)) return;

  const { ICONES_SVG, extraireHote, urlFaviconPour } = window.GAPPS_COMMUN || {};
  if (!ICONES_SVG) return;

  const ID_HOTE = 'nav-gapps-bulle-hote';
  const CLE_POS = 'nav_gapps_bulle_pos_v1';

  let masqueSession = false;
  let hoteEl = null;
  let shadow = null;
  let piluleEl = null;

  function positionParDefaut() {
    const h = extraireHote(window.location.href);
    // Sur YouTube, placer la pilule pile dans la barre haute sans couvrir Créer / Cloche / Avatar
    if (h === 'youtube.com' || h.endsWith('.youtube.com')) {
      return { top: 12, right: 225 };
    }
    if (h === 'mail.google.com' || h === 'drive.google.com') {
      return { top: 16, right: 245 };
    }
    if (h === 'gemini.google.com' || h === 'grok.com' || h === 'chat.mistral.ai') {
      return { top: 12, right: 165 };
    }
    if (h === 'x.com' || h === 'twitter.com') {
      return { top: 10, right: 22 };
    }
    return { top: 11, right: 20 };
  }

  function lirePosition() {
    try {
      const brut = localStorage.getItem(CLE_POS);
      if (brut) {
        const p = JSON.parse(brut);
        if (typeof p.top === 'number' && typeof p.right === 'number') {
          return {
            top: Math.max(4, Math.min(window.innerHeight - 44, p.top)),
            right: Math.max(6, Math.min(window.innerWidth - 190, p.right))
          };
        }
      }
    } catch (_) {}
    return positionParDefaut();
  }

  function sauverPosition(top, right) {
    try {
      localStorage.setItem(CLE_POS, JSON.stringify({ top: Math.round(top), right: Math.round(right) }));
    } catch (_) {}
  }

  function supprimerBulle() {
    if (hoteEl && hoteEl.parentNode) {
      hoteEl.parentNode.removeChild(hoteEl);
    }
    hoteEl = null;
    shadow = null;
    piluleEl = null;
  }

  function construireHtmlIcone(appCourante) {
    if (appCourante && appCourante.icone && ICONES_SVG[appCourante.icone]) {
      return ICONES_SVG[appCourante.icone];
    }
    const lienFav = document.querySelector('link[rel~="icon"], link[rel="shortcut icon"]');
    const src = (appCourante && appCourante.favicon)
      || (lienFav && lienFav.href)
      || urlFaviconPour(window.location.href);
    const s = String(src || '').replace(/"/g, '&quot;');
    return `<img src="${s}" alt="" referrerpolicy="no-referrer">`;
  }

  function monterBulle(appCourante) {
    supprimerBulle();
    if (masqueSession || document.fullscreenElement) return;

    const pos = lirePosition();
    hoteEl = document.createElement('div');
    hoteEl.id = ID_HOTE;
    hoteEl.style.cssText = [
      'position:fixed',
      `top:${pos.top}px`,
      `right:${pos.right}px`,
      'z-index:2147483640',
      'pointer-events:auto',
      'margin:0',
      'padding:0'
    ].join(';');

    shadow = hoteEl.attachShadow({ mode: 'open' });
    const nomAffiche = appCourante ? appCourante.nom : extraireHote(window.location.href);

    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap {
          display: inline-flex;
          align-items: center;
          background: rgba(54, 62, 66, 0.92);
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 999px;
          padding: 3px 4px 3px 3px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
          user-select: none;
          transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease, opacity 0.16s ease;
        }
        .wrap:hover {
          background: rgba(74, 84, 90, 0.96);
          border-color: rgba(255, 255, 255, 0.28);
        }
        .wrap.glisse {
          cursor: grabbing;
          opacity: 0.9;
        }
        .btn-ouvrir {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 26px;
          padding: 0 10px 0 8px;
          border: 0;
          border-radius: 999px;
          background: rgba(110, 124, 130, 0.34);
          color: #ffffff;
          font-family: inherit;
          font-size: 12.5px;
          font-weight: 500;
          letter-spacing: 0.1px;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s ease;
        }
        .btn-ouvrir:hover {
          background: rgba(132, 148, 156, 0.52);
        }
        .ic {
          width: 17px;
          height: 17px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border-radius: 4px;
          overflow: hidden;
        }
        .ic svg, .ic img {
          width: 17px;
          height: 17px;
          display: block;
          object-fit: contain;
        }
        .btn-fermer {
          width: 22px;
          height: 22px;
          margin-left: 2px;
          border: 0;
          border-radius: 50%;
          background: transparent;
          color: rgba(255, 255, 255, 0.68);
          font-size: 13px;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .btn-fermer:hover {
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }
      </style>
      <div class="wrap" id="wrap" title="Cliquer pour ouvrir ${nomAffiche} dans l'appli • Glisser pour déplacer">
        <button class="btn-ouvrir" id="btn-ouvrir" type="button">
          <span class="ic">${construireHtmlIcone(appCourante)}</span>
          <span>Ouvrir dans l'appli</span>
        </button>
        <button class="btn-fermer" id="btn-fermer" type="button" title="Masquer sur cet onglet" aria-label="Masquer">×</button>
      </div>
    `;

    piluleEl = shadow.getElementById('wrap');
    const btnOuvrir = shadow.getElementById('btn-ouvrir');
    const btnFermer = shadow.getElementById('btn-fermer');

    // Glisser-déposer doux pour ajuster la bulle dans la barre du site
    let enDeplacement = false;
    let aBouge = false;
    let departX = 0;
    let departY = 0;
    let departTop = pos.top;
    let departRight = pos.right;

    piluleEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target === btnFermer) return;
      enDeplacement = true;
      aBouge = false;
      departX = e.clientX;
      departY = e.clientY;
      departTop = parseFloat(hoteEl.style.top) || pos.top;
      departRight = parseFloat(hoteEl.style.right) || pos.right;
    });

    window.addEventListener('mousemove', (e) => {
      if (!enDeplacement || !hoteEl) return;
      const dx = e.clientX - departX;
      const dy = e.clientY - departY;
      if (!aBouge && Math.hypot(dx, dy) > 5) {
        aBouge = true;
        piluleEl.classList.add('glisse');
      }
      if (!aBouge) return;
      const nTop = Math.max(4, Math.min(window.innerHeight - 40, departTop + dy));
      const nRight = Math.max(6, Math.min(window.innerWidth - 190, departRight - dx));
      hoteEl.style.top = nTop + 'px';
      hoteEl.style.right = nRight + 'px';
    }, { passive: true });

    window.addEventListener('mouseup', () => {
      if (!enDeplacement) return;
      enDeplacement = false;
      if (piluleEl) piluleEl.classList.remove('glisse');
      if (aBouge && hoteEl) {
        sauverPosition(parseFloat(hoteEl.style.top) || pos.top, parseFloat(hoteEl.style.right) || pos.right);
      }
    });

    btnOuvrir.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (aBouge) {
        aBouge = false;
        return;
      }
      chrome.runtime.sendMessage({
        type: 'GAPPS_OUVRIR_APPLI',
        url: window.location.href
      }).catch(() => {});
    });

    btnFermer.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      masqueSession = true;
      supprimerBulle();
    });

    (document.documentElement || document.body).appendChild(hoteEl);
  }

  // Détection d'une page de vérification Cloudflare (page entière de challenge, pas un simple widget
  // Turnstile dans un formulaire). Le script /cdn-cgi/challenge-platform/scripts/jsd/ est présent sur
  // beaucoup de pages normales : il n'est plus pris en compte seul.
  function estEcranAttenteCompat() {
    const t = String(document.title || '').trim().toLowerCase();
    if (t === 'un instant...' || t === 'un instant…' || t === 'just a moment...' || t === 'just a moment…' || t === 'attention required! | cloudflare') {
      return true;
    }
    if (t.indexOf('vérification de sécurité') !== -1 && document.querySelector('iframe[src*="challenges.cloudflare.com"], script[src*="/cdn-cgi/challenge-platform/"]')) {
      return true;
    }
    if (/[?&]__cf_chl_/i.test(window.location.search)) {
      return true;
    }
    if (document.querySelector('#challenge-form, #challenge-running, #challenge-stage, #cf-challenge-running, #challenge-error-text, form[action*="__cf_chl_"], script[src*="/challenge-platform/h/"][src*="chl_page"]')) {
      return true;
    }
    return false;
  }

  // Bascule automatique vers Edge (même démarrage que les plateformes DRM), une seule fois par onglet et URL.
  // L'onglet d'origine reste ouvert avec un petit message. Option : cfEdgeAuto=false dans les options G Apps.
  const CLE_CF_EDGE = 'nav_gapps_cf_edge_v1';
  let cfTraite = false;

  function cleCfEdge() {
    return CLE_CF_EDGE + ':' + window.location.origin + window.location.pathname;
  }

  async function gererCloudflare() {
    if (cfTraite) return;
    cfTraite = true;
    let auto = true;
    try {
      const rep = await chrome.runtime.sendMessage({ type: 'GAPPS_LIRE', url: window.location.href });
      if (rep && rep.options && rep.options.cfEdgeAuto === false) auto = false;
    } catch (_) {}
    let deja = false;
    try { deja = window.sessionStorage.getItem(cleCfEdge()) === '1'; } catch (_) {}
    if (!auto || deja) {
      monterBulleEdge(deja ? 'Page déjà rouverte dans Microsoft Edge.' : 'Vérification Cloudflare détectée.');
      return;
    }
    try { window.sessionStorage.setItem(cleCfEdge(), '1'); } catch (_) {}
    monterBulleEdge('Vérification Cloudflare détectée : ouverture dans Microsoft Edge…');
    let rep = null;
    try {
      rep = await chrome.runtime.sendMessage({ type: 'GAPPS_OUVRIR_EDGE', url: window.location.href, auto: true, fermerOngletSource: false });
    } catch (_) {}
    if (rep && rep.ok) {
      monterBulleEdge('Vérification Cloudflare : page rouverte dans Microsoft Edge. Cet onglet reste ouvert.');
    } else if (rep && rep.deja) {
      monterBulleEdge('Page déjà rouverte dans Microsoft Edge.');
    } else {
      monterBulleEdge('Ouverture dans Edge impossible : ' + ((rep && rep.erreur) || 'service local injoignable'));
    }
  }

  function monterBulleEdge(message) {
    supprimerBulle();
    if (masqueSession || document.fullscreenElement) return;

    hoteEl = document.createElement('div');
    hoteEl.id = ID_HOTE;
    hoteEl.style.cssText = 'position:fixed;top:14px;right:18px;z-index:2147483647;pointer-events:auto;margin:0;padding:0';
    shadow = hoteEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap {
          display: inline-flex; align-items: center; gap: 8px; max-width: 520px;
          background: rgba(32, 36, 40, 0.96); border: 1px solid rgba(255, 255, 255, 0.24);
          border-radius: 999px; padding: 4px 6px 4px 12px;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
          font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
        }
        .msg { color: #ffffff; font-size: 12.5px; line-height: 1.3; }
        .btn-edge {
          display: inline-flex; align-items: center; gap: 7px; height: 28px; padding: 0 12px 0 9px;
          border: 0; border-radius: 999px; background: #ffffff; color: #111315;
          font-family: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
        }
        .btn-edge:hover { background: #e8eaed; }
        .btn-fermer {
          width: 24px; height: 24px; border: 0; border-radius: 50%; background: transparent;
          color: rgba(255,255,255,0.72); font-size: 14px; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .btn-fermer:hover { background: rgba(255,255,255,0.16); color: #ffffff; }
      </style>
      <div class="wrap">
        <span class="msg" id="msg-edge"></span>
        <button class="btn-edge" id="btn-edge" type="button" title="Ouvrir cette page dans Microsoft Edge">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="#0C59A4"/>
            <path d="M4 13.5C4 8.5 8 5 12.5 5c4 0 7.5 2.8 7.5 6.5 0 2.3-1.8 3.8-4 3.8-1.8 0-3-0.8-3-2.1h-5c0 3.3 2.9 6.3 7.3 6.8A10 10 0 0 1 4 13.5z" fill="#35C1F1"/>
          </svg>
          <span>Rouvrir dans Edge</span>
        </button>
        <button class="btn-fermer" id="btn-fermer" type="button" title="Masquer" aria-label="Masquer">×</button>
      </div>
    `;
    shadow.getElementById('msg-edge').textContent = message || '';
    shadow.getElementById('btn-edge').addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      let rep = null;
      try {
        rep = await chrome.runtime.sendMessage({ type: 'GAPPS_OUVRIR_EDGE', url: window.location.href, fermerOngletSource: false });
      } catch (_) {}
      const el = shadow && shadow.getElementById('msg-edge');
      if (el) el.textContent = (rep && rep.ok) ? 'Page ouverte dans Microsoft Edge.' : ('Ouverture dans Edge impossible : ' + ((rep && rep.erreur) || 'service local injoignable'));
    });
    shadow.getElementById('btn-fermer').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      masqueSession = true;
      supprimerBulle();
    });
    (document.documentElement || document.body).appendChild(hoteEl);
  }

  function monterBulleChrome() {
    supprimerBulle();
    if (masqueSession || document.fullscreenElement) return;

    hoteEl = document.createElement('div');
    hoteEl.id = ID_HOTE;
    hoteEl.style.cssText = 'position:fixed;top:14px;right:18px;z-index:2147483647;pointer-events:auto;margin:0;padding:0';
    shadow = hoteEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap {
          display: inline-flex; align-items: center; gap: 4px;
          background: rgba(32, 36, 40, 0.96); border: 1px solid rgba(255, 255, 255, 0.24);
          border-radius: 999px; padding: 4px 6px 4px 4px;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
          font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
        }
        .btn-chrome {
          display: inline-flex; align-items: center; gap: 7px; height: 28px; padding: 0 12px 0 9px;
          border: 0; border-radius: 999px; background: #ffffff; color: #111315;
          font-family: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
        }
        .btn-chrome:hover { background: #e8eaed; }
        .btn-fermer {
          width: 24px; height: 24px; border: 0; border-radius: 50%; background: transparent;
          color: rgba(255,255,255,0.72); font-size: 14px; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .btn-fermer:hover { background: rgba(255,255,255,0.16); color: #ffffff; }
      </style>
      <div class="wrap">
        <button class="btn-chrome" id="btn-chrome" type="button" title="Ouvrir cette page dans Google Chrome officiel">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="#4285F4"/>
            <path d="M12 2a10 10 0 0 1 8.66 5H12a5 5 0 0 0-4.33 2.5L4.34 3.74A9.97 9.97 0 0 1 12 2z" fill="#EA4335"/>
            <path d="M4.34 3.74 7.67 9.5A5 5 0 0 0 12 17l-3.33 5.77A10 10 0 0 1 4.34 3.74z" fill="#34A853"/>
            <path d="M12 7h8.66A10 10 0 0 1 8.67 22.77L12 17a5 5 0 0 0 0-10z" fill="#FBBC05"/>
            <circle cx="12" cy="12" r="4.2" fill="#4285F4" stroke="#ffffff" stroke-width="1.5"/>
          </svg>
          <span>Ouvrir dans Google Chrome</span>
        </button>
        <button class="btn-fermer" id="btn-fermer" type="button" title="Masquer" aria-label="Masquer">×</button>
      </div>
    `;
    shadow.getElementById('btn-chrome').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime.sendMessage({
        type: 'GAPPS_OUVRIR_CHROME',
        url: window.location.href,
        fermerOngletSource: true
      }).catch(() => {});
    });
    shadow.getElementById('btn-fermer').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      masqueSession = true;
      supprimerBulle();
    });
    (document.documentElement || document.body).appendChild(hoteEl);
  }

  async function verifierEtAfficher() {
    if (masqueSession) return;
    if (estEcranAttenteCompat()) {
      // monterBulleChrome() masqué le 05/12 : remplacé par la bascule Edge
      gererCloudflare();
      return;
    }
    try {
      const rep = await chrome.runtime.sendMessage({
        type: 'GAPPS_LIRE',
        url: window.location.href
      });
      if (!rep || !rep.ok) {
        supprimerBulle();
        return;
      }
      const opts = rep.options || {};
      if (rep.estFenetreAppli || opts.bulleActive === false) {
        supprimerBulle();
        return;
      }
      const portee = opts.bullePortee || 'apps';
      const appCourante = rep.appCourante || null;
      if (portee === 'apps' && !appCourante) {
        supprimerBulle();
        return;
      }
      monterBulle(appCourante);
    } catch (_) {}
  }

  // Masquer automatiquement en plein écran vidéo
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      if (hoteEl) hoteEl.style.display = 'none';
    } else if (hoteEl && !masqueSession) {
      hoteEl.style.display = 'block';
    }
  });

  // Rafraîchir quand les réglages ou la liste d'apps changent
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'GAPPS_RAFRAICHIR_BULLE') {
      verifierEtAfficher();
    }
  });

  // Support navigation SPA (YouTube, X, Grok, Gmail)
  window.addEventListener('yt-navigate-finish', verifierEtAfficher);
  window.addEventListener('popstate', verifierEtAfficher);

  verifierEtAfficher();

  // Le challenge Cloudflare peut finir de se construire après document_idle : deux vérifications de plus
  [1500, 4000].forEach((ms) => {
    setTimeout(() => {
      if (!cfTraite && !masqueSession && estEcranAttenteCompat()) gererCloudflare();
    }, ms);
  });
})();
