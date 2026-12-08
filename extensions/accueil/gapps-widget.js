// Widget G Apps intégré à côté de la barre de recherche sur la page Accueil
// Synchronisé en direct avec l'extension extensions/g-apps (ID fixe)

(function () {
  'use strict';

  const ID_GAPPS = 'piancdfbgcmfcokegliocihpopomnfli';
  const CLE_FALLBACK = 'nav_accueil_gapps_fallback_v1';

  const APPS_FALLBACK = [
    { id: 'console-xai', nom: 'console.x.ai', url: 'https://console.x.ai/', icone: 'xai', mode: 'auto' },
    { id: 'grok-dashboard', nom: 'grok dashboard', url: 'https://console.x.ai/team', icone: 'xai', mode: 'auto' },
    { id: 'gemini', nom: 'Gemini', url: 'https://gemini.google.com/', icone: 'gemini', mode: 'auto' },
    { id: 'mistral', nom: 'Mistral', url: 'https://chat.mistral.ai/', icone: 'mistral', mode: 'auto' },
    { id: 'x', nom: 'X', url: 'https://x.com/', icone: 'x', mode: 'auto' },
    { id: 'grok', nom: 'Grok', url: 'https://grok.com/', icone: 'grok', mode: 'auto' },
    { id: 'drive', nom: 'Drive', url: 'https://drive.google.com/', icone: 'drive', mode: 'auto' },
    { id: 'sharesub', nom: 'Sharesub', url: 'https://www.sharesub.com/', icone: 'sharesub', mode: 'auto' },
    { id: 'spliiit', nom: 'Spliiit+', url: 'https://www.spliiit.com/', icone: 'spliiit', mode: 'auto' },
    { id: 'remote-desktop', nom: 'Accès à distance', url: 'https://remotedesktop.google.com/access', icone: 'remote', mode: 'auto' },
    { id: 'youtube', nom: 'YouTube', url: 'https://www.youtube.com/', icone: 'youtube', mode: 'auto' },
    { id: 'maps', nom: 'Maps', url: 'https://maps.google.com/', icone: 'maps', mode: 'auto' },
    { id: 'play-store', nom: 'Play Store', url: 'https://play.google.com/', icone: 'playstore', mode: 'auto' },
    { id: 'gmail', nom: 'Gmail', url: 'https://mail.google.com/', icone: 'gmail', mode: 'auto' },
    { id: 'flow', nom: 'Flow', url: 'https://labs.google/fx/tools/flow', icone: 'flow', mode: 'auto' }
  ];

  const ICONES = {
    xai: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#ffffff"/><path d="M9 14h8.2l7.1 8.4L33.5 14H41L27.5 26.8 39.8 38H31.5l-7.7-8.7L15 38H7.8l12.9-12L9 14z" fill="#0b0b0c"/></svg>',
    gemini: '<svg viewBox="0 0 48 48"><defs><linearGradient id="gGemAcc" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fbbc04"/><stop offset="32%" stop-color="#ea4335"/><stop offset="66%" stop-color="#4285f4"/><stop offset="100%" stop-color="#34a853"/></linearGradient></defs><path d="M24 3c1.8 11.4 9.6 19.2 21 21-11.4 1.8-19.2 9.6-21 21-1.8-11.4-9.6-19.2-21-21 11.4-1.8 19.2-9.6 21-21z" fill="url(#gGemAcc)"/></svg>',
    mistral: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#fa520f"/><path d="M10 13h6v5h5v5h6v-5h5v-5h6v22h-7V24h-4v5h-6v-5h-4v11h-7V13z" fill="#ffffff"/></svg>',
    x: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#000000"/><path d="M26.9 21.8L37.8 9h-2.6l-9.5 11.1L18.1 9H9.4l11.4 16.7L9.4 39h2.6l10-11.7L30 39h8.7L26.9 21.8zm-3.5 4.1l-1.2-1.7-9.2-13.1h4l7.4 10.6 1.2 1.7 9.6 13.8h-4l-7.8-11.3z" fill="#ffffff"/></svg>',
    grok: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#000000"/><circle cx="24" cy="24" r="12.5" fill="none" stroke="#ffffff" stroke-width="3.6"/><line x1="12" y1="36" x2="36" y2="12" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/></svg>',
    drive: '<svg viewBox="0 0 48 48"><polygon points="17.2,8 30.8,8 43,29.4 36.2,29.4 24,8" fill="#ffc107"/><polygon points="17.2,8 24,19.8 11.8,41 5,29.4" fill="#0f9d58"/><polygon points="11.8,41 36.2,41 43,29.4 18.6,29.4" fill="#4285f4"/><polygon points="30.8,8 24,19.8 36.2,41 43,29.4" fill="#fbbc04"/></svg>',
    sharesub: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#1877f2"/><path d="M24 6A18 18 0 0 0 8.5 33.1C15.5 29.8 25.5 24 31.5 14.5A18 18 0 0 0 24 6z" fill="#10d48e"/><path d="M24 42a18 18 0 0 0 15.5-27.1C32.5 18.2 22.5 24 16.5 33.5A18 18 0 0 0 24 42z" fill="#0d6efd"/></svg>',
    spliiit: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#09090b"/><text x="24" y="33" text-anchor="middle" fill="#ffffff" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="28">S</text></svg>',
    remote: '<svg viewBox="0 0 48 48"><rect x="9" y="8" width="30" height="22" rx="3" fill="#9aa0a6"/><rect x="12" y="11" width="24" height="16" rx="1.5" fill="#e8eaed"/><rect x="6" y="16" width="28" height="20" rx="3" fill="#5f6368"/><rect x="9" y="19" width="22" height="14" rx="1.5" fill="#ffffff"/><circle cx="20" cy="26" r="5" fill="#4285f4"/><path d="M20 21a5 5 0 0 1 4.4 2.6H20V21z" fill="#ea4335"/><path d="M15.6 28.6A5 5 0 0 1 20 21v5l-4.4 2.6z" fill="#34a853"/><path d="M24.4 23.6A5 5 0 0 1 20 31v-5h4.4z" fill="#fbbc04"/><circle cx="20" cy="26" r="2.1" fill="#ffffff"/><circle cx="34" cy="34" r="7.5" fill="#ffffff" stroke="#3c4043" stroke-width="1.5"/><rect x="32.2" y="30.5" width="3.6" height="7" rx="1" fill="#3c4043"/></svg>',
    youtube: '<svg viewBox="0 0 48 48"><rect x="4" y="10" width="40" height="28" rx="8.5" fill="#ff0033"/><polygon points="20,17.5 32.5,24 20,30.5" fill="#ffffff"/></svg>',
    maps: '<svg viewBox="0 0 48 48"><path d="M24 5c-8.3 0-15 6.7-15 15 0 10.7 15 23 15 23s15-12.3 15-23c0-8.3-6.7-15-15-15z" fill="#34a853"/><path d="M24 5c-8.3 0-15 6.7-15 15 0 3.4 1.1 6.6 3.1 9.4L24 19V5z" fill="#ea4335"/><path d="M24 5v14l11.9 10.4c2-2.8 3.1-6 3.1-9.4 0-8.3-6.7-15-15-15z" fill="#4285f4"/><path d="M12.1 29.4L24 43l6.2-7.8-12.2-10.4-5.9 4.6z" fill="#fbbc04"/><circle cx="24" cy="20" r="5.5" fill="#ffffff"/></svg>',
    playstore: '<svg viewBox="0 0 48 48"><path d="M9 7.5c-.6.6-1 1.6-1 2.8v27.4c0 1.2.4 2.2 1 2.8l.2.2 15.4-15.4v-.6L9.2 7.3 9 7.5z" fill="#00d2ff"/><path d="M29.8 30.3l-5.2-5.2v-.4l5.2-5.2.2.1 6.1 3.5c1.7 1 1.7 2.6 0 3.6l-6.1 3.5-.2.1z" fill="#ffce00"/><path d="M30 30.2L24.6 24.8 9 40.5c.6.6 1.5.7 2.6.1L30 30.2z" fill="#ff3a44"/><path d="M30 19.6L11.6 9.2c-1.1-.6-2-.5-2.6.1l15.6 15.5L30 19.6z" fill="#00e676"/></svg>',
    gmail: '<svg viewBox="0 0 48 48"><rect x="4" y="10" width="40" height="28" rx="5" fill="#ffffff"/><path d="M4 15v18a5 5 0 0 0 5 5h4V22.5L4 15z" fill="#4285f4"/><path d="M44 15v18a5 5 0 0 1-5 5h-4V22.5L44 15z" fill="#34a853"/><path d="M35 22.5V10h4a5 5 0 0 1 5 5l-9 7.5z" fill="#fbbc04"/><path d="M13 22.5L24 31l11-8.5V10L24 18.5 13 10v12.5z" fill="#ea4335"/><path d="M4 15a5 5 0 0 1 5-5h4v12.5L4 15z" fill="#c5221f"/></svg>',
    flow: '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#ffffff"/><path d="M19 10h10v3h-2v6.4l7.6 12.2c1.1 1.8-.2 4.4-2.3 4.4H15.7c-2.1 0-3.4-2.6-2.3-4.4L21 19.4V13h-2v-3z" fill="none" stroke="#111827" stroke-width="2.8" stroke-linejoin="round"/><path d="M16.6 29h14.8l2.2 3.5c.4.7-.1 1.5-.9 1.5H15.3c-.8 0-1.3-.8-.9-1.5L16.6 29z" fill="#111827"/></svg>'
  };

  let apps = [];
  let options = { bulleActive: true, bullePortee: 'apps', modeOuvertureDefaut: 'appli', fermerOngletSource: true };
  let modeReglages = false;
  let extDisponible = false;

  function envoyerExt(msg) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(ID_GAPPS, msg, (rep) => {
          if (chrome.runtime.lastError || !rep) resolve(null);
          else resolve(rep);
        });
      } catch (_) {
        resolve(null);
      }
    });
  }

  function hoteUrl(u) {
    try { return new URL(u).hostname.replace(/^www\./i, ''); } catch (_) { return ''; }
  }

  async function chargerDonnees() {
    const rep = await envoyerExt({ type: 'GAPPS_LIRE' });
    if (rep && rep.ok) {
      extDisponible = true;
      apps = rep.apps || APPS_FALLBACK.slice();
      options = { ...options, ...(rep.options || {}) };
      return;
    }
    extDisponible = false;
    try {
      const brut = localStorage.getItem(CLE_FALLBACK);
      apps = brut ? JSON.parse(brut) : APPS_FALLBACK.slice();
    } catch (_) {
      apps = APPS_FALLBACK.slice();
    }
  }

  async function lancerApp(app, modeForce) {
    const mode = modeForce || (app.mode && app.mode !== 'auto' ? app.mode : options.modeOuvertureDefaut);
    if (extDisponible) {
      await envoyerExt({
        type: mode === 'appli' ? 'GAPPS_OUVRIR_APPLI' : 'GAPPS_OUVRIR_ONGLET',
        url: app.url,
        fermerOngletSource: false
      });
    } else if (mode === 'appli' && chrome.windows && chrome.windows.create) {
      chrome.windows.create({ url: app.url, type: 'popup', width: 1320, height: 860, focused: true });
    } else {
      window.open(app.url, '_blank', 'noopener');
    }
    fermerPopover();
  }

  const btn = document.getElementById('btn-gapps-accueil');
  const pop = document.getElementById('popover-gapps-accueil');
  if (!btn || !pop) return;

  function fermerPopover() {
    pop.hidden = true;
    btn.classList.remove('actif');
    btn.setAttribute('aria-expanded', 'false');
    modeReglages = false;
  }

  function creerIcone(app) {
    const d = document.createElement('div');
    d.className = 'gapps-pop-ic';
    if (app.icone && ICONES[app.icone]) {
      d.innerHTML = ICONES[app.icone];
      return d;
    }
    d.classList.add('fb');
    const img = document.createElement('img');
    img.src = app.favicon || ('https://www.google.com/s2/favicons?domain=' + encodeURIComponent(hoteUrl(app.url)) + '&sz=128');
    img.alt = '';
    d.appendChild(img);
    return d;
  }

  function rendreContenu() {
    const qInput = pop.querySelector('#gapps-acc-q');
    const filtre = (qInput ? qInput.value : '').trim().toLowerCase();
    const grille = pop.querySelector('#gapps-acc-grille');
    const reg = pop.querySelector('#gapps-acc-reg');
    const btnReg = pop.querySelector('#gapps-acc-btn-reg');
    if (!grille || !reg) return;

    btnReg.classList.toggle('actif', modeReglages);
    grille.hidden = modeReglages;
    reg.hidden = !modeReglages;

    if (!modeReglages) {
      grille.innerHTML = '';
      const liste = filtre
        ? apps.filter((a) => (a.nom || '').toLowerCase().includes(filtre) || (a.url || '').toLowerCase().includes(filtre))
        : apps;

      if (!liste.length) {
        grille.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:#9aa0a6; padding:28px 8px; font-size:13px;">Aucune application trouvée.</div>';
        return;
      }

      const modeDefaut = options.modeOuvertureDefaut || 'appli';
      for (const app of liste) {
        const t = document.createElement('div');
        t.className = 'gapps-pop-tuile';
        t.title = `${app.nom}\n${app.url}`;
        t.appendChild(creerIcone(app));

        const n = document.createElement('div');
        n.className = 'gapps-pop-nom';
        n.textContent = app.nom;
        t.appendChild(n);

        const modeP = app.mode && app.mode !== 'auto' ? app.mode : modeDefaut;
        const modeAlt = modeP === 'appli' ? 'onglet' : 'appli';
        const bAlt = document.createElement('button');
        bAlt.type = 'button';
        bAlt.className = 'gapps-pop-alt';
        bAlt.textContent = modeAlt === 'appli' ? '↗' : '⧉';
        bAlt.title = modeAlt === 'appli' ? "Ouvrir dans l'appli" : 'Ouvrir dans un onglet';
        bAlt.addEventListener('click', (e) => {
          e.stopPropagation();
          lancerApp(app, modeAlt);
        });
        t.appendChild(bAlt);

        t.addEventListener('click', () => lancerApp(app));
        grille.appendChild(t);
      }
    } else {
      reg.innerHTML = `
        <div class="gapps-pop-bloc">
          <label class="gapps-pop-ligne">
            <span>Bulle « Ouvrir dans l'appli » sur les sites</span>
            <input type="checkbox" id="ga-opt-bulle" ${options.bulleActive !== false ? 'checked' : ''}>
          </label>
          <label class="gapps-pop-ligne">
            <span>Clic sur une appli</span>
            <select id="ga-opt-mode">
              <option value="appli" ${options.modeOuvertureDefaut !== 'onglet' ? 'selected' : ''}>Fenêtre Appli</option>
              <option value="onglet" ${options.modeOuvertureDefaut === 'onglet' ? 'selected' : ''}>Nouvel onglet</option>
            </select>
          </label>
        </div>
        <form class="gapps-pop-bloc" id="ga-form-ajout">
          <div style="font-size:12px; font-weight:600; color:#d4d7dc;">Ajouter une application</div>
          <input type="text" id="ga-add-nom" placeholder="Nom (ex. YouTube, Claude…)" required>
          <input type="text" id="ga-add-url" placeholder="https://..." required>
          <div style="display:flex; justify-content:flex-end;">
            <button type="submit" class="gapps-pop-btn-blanc">+ Ajouter</button>
          </div>
        </form>
      `;

      const majOpts = async () => {
        options.bulleActive = reg.querySelector('#ga-opt-bulle').checked;
        options.modeOuvertureDefaut = reg.querySelector('#ga-opt-mode').value;
        if (extDisponible) {
          await envoyerExt({ type: 'GAPPS_SAUVER_OPTIONS', options });
        }
      };
      reg.querySelector('#ga-opt-bulle').addEventListener('change', majOpts);
      reg.querySelector('#ga-opt-mode').addEventListener('change', majOpts);

      reg.querySelector('#ga-form-ajout').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nom = reg.querySelector('#ga-add-nom').value.trim();
        let url = reg.querySelector('#ga-add-url').value.trim();
        if (!nom || !url) return;
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
        if (extDisponible) {
          const r = await envoyerExt({ type: 'GAPPS_AJOUTER_APP', app: { nom, url } });
          if (r && r.ok) apps = r.apps;
        } else {
          apps.push({ id: 'app-' + Date.now(), nom, url, icone: '', mode: 'auto' });
          localStorage.setItem(CLE_FALLBACK, JSON.stringify(apps));
        }
        modeReglages = false;
        rendreContenu();
      });
    }
  }

  function initialiserStructurePopover() {
    if (pop.dataset.pret) return;
    pop.dataset.pret = '1';
    pop.innerHTML = `
      <div class="gapps-pop-barre">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c4c7c5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7.5"></circle>
          <line x1="20" y1="20" x2="16.4" y2="16.4"></line>
        </svg>
        <input id="gapps-acc-q" type="text" placeholder="Rechercher et lancer" autocomplete="off">
        <button id="gapps-acc-btn-reg" class="gapps-pop-btn-ic" type="button" title="Réglages et ajout d'application">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </button>
      </div>
      <div id="gapps-acc-grille" class="gapps-pop-grille"></div>
      <div id="gapps-acc-reg" class="gapps-pop-reglages" hidden></div>
    `;

    const q = pop.querySelector('#gapps-acc-q');
    q.addEventListener('input', () => {
      if (modeReglages) modeReglages = false;
      rendreContenu();
    });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const f = q.value.trim().toLowerCase();
        const liste = f ? apps.filter((a) => (a.nom || '').toLowerCase().includes(f) || (a.url || '').toLowerCase().includes(f)) : apps;
        if (liste.length > 0) {
          e.preventDefault();
          lancerApp(liste[0]);
        }
      } else if (e.key === 'Escape') {
        fermerPopover();
      }
    });

    pop.querySelector('#gapps-acc-btn-reg').addEventListener('click', () => {
      modeReglages = !modeReglages;
      rendreContenu();
    });
  }

  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!pop.hidden) {
      fermerPopover();
      return;
    }
    initialiserStructurePopover();
    await chargerDonnees();
    modeReglages = false;
    pop.hidden = false;
    btn.classList.add('actif');
    btn.setAttribute('aria-expanded', 'true');
    const q = pop.querySelector('#gapps-acc-q');
    if (q) { q.value = ''; setTimeout(() => q.focus(), 20); }
    rendreContenu();
  });

  document.addEventListener('click', (e) => {
    if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) {
      fermerPopover();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) fermerPopover();
  });

  // Bouton d'ouverture rapide du panneau latéral Historique fonctionnel
  const btnHistLat = document.getElementById('btn-ouvrir-hist-lateral');
  if (btnHistLat) {
    btnHistLat.addEventListener('click', async () => {
      try {
        if (chrome.sidePanel && chrome.sidePanel.open && chrome.windows && chrome.windows.getCurrent) {
          const w = await chrome.windows.getCurrent();
          if (w && w.id) {
            await chrome.sidePanel.open({ windowId: w.id });
            return;
          }
        }
      } catch (_) {}
      chrome.tabs.create({ url: 'chrome://history', active: true });
    });
  }
})();
