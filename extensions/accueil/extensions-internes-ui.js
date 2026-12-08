// ==============================================================================
// Module Extensions Internes & Pages Personnelles (Navigateur Maison)
// - Intégration de projets HTML locaux (ex: Permis Bateau, Calculs, Outils)
// - Tuiles déplaçables (Drag & Drop)
// - Accès direct aux pages secondaires (ex: Calcul Marée, Calcul Hauturier)
// - Ouverture intégrée (Vue Browser) ou nouvel onglet
// - Auto-détection et analyse des dossiers / fichiers HTML
// ==============================================================================

(function () {
  'use strict';

  const SERVICE = 'http://127.0.0.1:9223';
  const CLE_ORDRE = 'nm_ext_internes_ordre_v1';

  const ICONE_PUZZLE_NB = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11H19V7a2 2 0 0 0-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4a2 2 0 0 0-2 2v3.8h1.5a2.5 2.5 0 0 1 0 5H2V20a2 2 0 0 0 2 2h3.8v-1.5a2.5 2.5 0 0 1 5 0V22H17a2 2 0 0 0 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z"/></svg>';

  // Pictogrammes vectoriels N&B modernes pour les modules intégrés et leurs sous-pages
  const ICONES_SVG_MODULES_NB = {
    'permis-bateau':
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="12" y1="3" x2="12" y2="15"/>' +
      '<path d="M12 4L19 14H12Z" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff"/>' +
      '<path d="M12 6.5L6.5 14H12Z" stroke="#d4d4d8"/>' +
      '<path d="M3.5 16.5H20.5L18.2 19.5C17.7 20.1 17 20.4 16.2 20.4H7.8C7 20.4 6.3 20.1 5.8 19.5L3.5 16.5Z" fill="#ffffff" fill-opacity="0.12" stroke="#ffffff"/>' +
      '</svg>',
    'jeux-retro':
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="6.5" width="18" height="11" rx="5.5" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff"/>' +
      '<path d="M8.5 9.5v5M6 12h5" stroke="#ffffff"/>' +
      '<circle cx="15" cy="11" r="1.15" fill="#ffffff" stroke="none"/>' +
      '<circle cx="17.5" cy="13.2" r="1.15" fill="#d4d4d8" stroke="none"/>' +
      '</svg>',
    'emulateur-retro':
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="4" y="3" width="16" height="18" rx="3" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff"/>' +
      '<rect x="7" y="6" width="10" height="6.5" rx="1.2" stroke="#ffffff"/>' +
      '<circle cx="9.5" cy="16.2" r="1.3" fill="#ffffff" stroke="none"/>' +
      '<circle cx="14" cy="15.5" r="0.9" fill="#ffffff" stroke="none"/>' +
      '<circle cx="16.2" cy="17" r="0.9" fill="#d4d4d8" stroke="none"/>' +
      '</svg>',
    'outils-audio-scripts':
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="5" y1="20" x2="5" y2="14" stroke="#ffffff"/>' +
      '<line x1="5" y1="10" x2="5" y2="4" stroke="#d4d4d8"/>' +
      '<line x1="12" y1="20" x2="12" y2="11" stroke="#ffffff"/>' +
      '<line x1="12" y1="7" x2="12" y2="4" stroke="#d4d4d8"/>' +
      '<line x1="19" y1="20" x2="19" y2="15" stroke="#ffffff"/>' +
      '<line x1="19" y1="11" x2="19" y2="4" stroke="#d4d4d8"/>' +
      '<rect x="3" y="10" width="4" height="4" rx="1" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff"/>' +
      '<rect x="10" y="7" width="4" height="4" rx="1" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff"/>' +
      '<rect x="17" y="11" width="4" height="4" rx="1" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff"/>' +
      '</svg>',
    'jeux-retro-local':
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="6.5" width="18" height="11" rx="5.5" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff"/>' +
      '<path d="M8.5 9.5v5M6 12h5" stroke="#ffffff"/>' +
      '<circle cx="15" cy="11" r="1.15" fill="#ffffff" stroke="none"/>' +
      '<circle cx="17.5" cy="13.2" r="1.15" fill="#d4d4d8" stroke="none"/>' +
      '<line x1="12" y1="3" x2="12" y2="6" stroke="#d4d4d8"/>' +
      '</svg>'
  };

  const ICONES_SVG_SOUSPAGES_NB = {
    maree: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>',
    hauturier: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" fill="currentColor" stroke="none"/></svg>',
    invader: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="7" width="12" height="8" rx="2"/><line x1="9" y1="4" x2="10" y2="7"/><line x1="15" y1="4" x2="14" y2="7"/><circle cx="9.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="11" r="1" fill="currentColor" stroke="none"/><path d="M6 15l-2 3M18 15l2 3M10 15v3M14 15v3"/></svg>',
    arkanoid: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="7" height="3.5" rx="0.8"/><rect x="13" y="5" width="7" height="3.5" rx="0.8"/><circle cx="12" cy="13" r="1.4" fill="currentColor" stroke="none"/><line x1="7" y1="19" x2="17" y2="19" stroke-width="2.4"/></svg>',
    pacman: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 16.5A8.5 8.5 0 1 1 19.5 7.5L12 12Z" fill="currentColor" fill-opacity="0.18"/><circle cx="12.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="19.5" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>',
    mame: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18L7 6l5 6 5-6 4 12"/></svg>',
    capcom: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 7.5A7 7 0 1 0 17.5 16.5"/><rect x="3" y="4" width="18" height="16" rx="3" stroke-opacity="0.45"/></svg>',
    atari: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="4" x2="12" y2="20"/><path d="M9 4c0 8-1.5 13-5 16"/><path d="M15 4c0 8 1.5 13 5 16"/></svg>',
    console: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="7" width="19" height="10" rx="5"/><path d="M7.5 10v4M5.5 12h4"/><circle cx="15" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="17.5" cy="13" r="1" fill="currentColor" stroke="none"/></svg>',
    doc: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'
  };

  function iconeModuleNbSvg(m) {
    if (!m || !m.id) return '';
    return ICONES_SVG_MODULES_NB[String(m.id)] || '';
  }

  function iconeSousPageNbSvg(sp) {
    const ref = ((sp && (sp.nom || '') + ' ' + (sp.fichier || '') + ' ' + (sp.url || '')) || '').toLowerCase();
    if (/m\.?a\.?m\.?e/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.mame;
    if (/capcom|cps/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.capcom;
    if (/atari/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.atari;
    if (/nintendo|sega|snes|nes|megadrive/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.console;
    if (/mar[ée]e|maree/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.maree;
    if (/hauturier|nav/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.hauturier;
    if (/invader/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.invader;
    if (/arkanoid|casse/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.arkanoid;
    if (/pac.?man/.test(ref)) return ICONES_SVG_SOUSPAGES_NB.pacman;
    return ICONES_SVG_SOUSPAGES_NB.doc;
  }

  async function appelApiExt(methode, chemin, corps) {
    if (typeof window.appelService === 'function') {
      return await window.appelService(methode, chemin, corps);
    }
    const headers = corps ? { 'Content-Type': 'application/json' } : undefined;
    const r = await fetch(SERVICE + chemin, {
      method: methode || 'GET',
      headers: headers,
      body: corps ? JSON.stringify(corps) : undefined
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(d.detail || d.erreur || ('HTTP ' + r.status));
    }
    return d;
  }

  const $ = (id) => document.getElementById(id);

  function echapper(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lireJsonLocal(cle, defaut) {
    try {
      const v = localStorage.getItem(cle);
      return v ? JSON.parse(v) : defaut;
    } catch (_) {
      return defaut;
    }
  }

  function sauverJsonLocal(cle, v) {
    try {
      localStorage.setItem(cle, JSON.stringify(v));
    } catch (_) {}
  }

  let modulesActuels = [];
  let logoB64Nouveau = '';

  // --- Chargement des modules depuis le service ---
  async function chargerModules() {
    try {
      const data = await appelApiExt('GET', '/modules-perso');
      if (data && Array.isArray(data.modules)) {
        modulesActuels = data.modules;
        return modulesActuels;
      }
    } catch (e) {
      console.debug('Service non disponible pour les modules perso, fallback local :', e);
    }
    // Fallback par défaut si service injoignable
    if (!modulesActuels.length) {
      modulesActuels = [
        {
          id: 'permis-bateau',
          nom: 'Permis Bateau (Manuel & Calculs)',
          chemin: 'ressources\\module-permis-bateau',
          fichier_entree: 'index.html',
          icone: '⛵',
          logo: '/perso/permis-bateau/index.png',
          categorie: 'Formation & Navigation',
          description: 'Manuel complet du permis plaisance avec audios, fiches et modules de calcul de marée et hauturier.',
          pages_secondaires: [
            { nom: 'Calcul Marée', fichier: 'Calcul Maree.html', icone: '🌊' },
            { nom: 'Calcul Hauturier', fichier: 'Calcul_Hauturier.html', icone: '🧭' }
          ],
          actif: true
        },
        {
          id: 'jeux-retro',
          nom: 'Jeux Rétro (Online)',
          url: 'https://jeu-retro.grok.me/',
          chemin: '',
          fichier_entree: '',
          icone: '🕹️',
          logo: 'https://jeu-retro.grok.me/__grok/icon-180.png',
          categorie: 'Jeux & Arcade',
          description: "Salle d'arcade rétro (" + ((window.NM_PERSO && window.NM_PERSO.credit_arcade) || 'Navigateur Maison') + ") : Space Invaders, Arkanoid et Pac-Man jouables directement dans le navigateur.",
          pages_secondaires: [
            { nom: 'Space Invaders', fichier: 'space-invaders.html', url: 'https://jeu-retro.grok.me/space-invaders.html', icone: '👾' },
            { nom: 'Arkanoid', fichier: 'arkanoid.html', url: 'https://jeu-retro.grok.me/arkanoid.html', icone: '🧱' },
            { nom: 'Pac-Man', fichier: 'pacman.html', url: 'https://jeu-retro.grok.me/pacman.html', icone: '🟡' }
          ],
          actif: true
        },
        {
          // Émulateur multi-consoles (id gardé), affiché « JEU RETRO »
          id: 'emulateur-retro',
          nom: 'JEU RETRO',
          url: '',
          chemin: 'ressources\\emulateur-retro',
          fichier_entree: 'index.html',
          icone: '🕹️',
          logo: '',
          categorie: 'Jeux & Arcade',
          description: 'Émulateur multi-consoles intégré (M.A.M.E., Capcom CPS-1/2, Neo Geo, Atari, NES, SNES, Mega Drive, Game Boy, PS1) avec catalogue Retrostic, mise à jour en 1 clic et support manette.',
          pages_secondaires: [
            { nom: 'M.A.M.E. Arcade', fichier: 'index.html#mame', icone: '🕹️' },
            { nom: 'Capcom CPS-1/2', fichier: 'index.html#cps1', icone: '🥊' },
            { nom: 'Atari 2600', fichier: 'index.html#atari2600', icone: '🚀' },
            { nom: 'Nintendo & Sega', fichier: 'index.html#snes', icone: '🎮' }
          ],
          actif: true
        },
        {
          id: 'outils-audio-scripts',
          nom: 'OUTILS AUDIO & SCRIPTS',
          url: '',
          chemin: 'ressources\\outils-audio-scripts',
          fichier_entree: 'index.html',
          icone: '🎛️',
          logo: '',
          categorie: 'Outils & Médias',
          description: 'Boîte à outils locale regroupant les scripts FFmpeg (vidéo, GIF, sous-titres, audio), la suite livres audio/PDF et le montage multivoix.',
          pages_secondaires: [],
          actif: true,
          date_ajout: '2026-12-07T19:00:00'
        }
      ];
    }
    return modulesActuels;
  }

  // --- Rendu de la grille des tuiles ---
  async function rendreGrilleExtInternes() {
    const conteneur = $('ext-internes-tuiles-conteneur');
    if (!conteneur) return;

    await chargerModules();

    const ordre = lireJsonLocal(CLE_ORDRE, []);
    const mapMods = new Map(modulesActuels.map((m) => [m.id, m]));

    const ordonnes = [];
    ordre.forEach((id) => {
      if (mapMods.has(id)) {
        ordonnes.push(mapMods.get(id));
        mapMods.delete(id);
      }
    });
    mapMods.forEach((m) => ordonnes.push(m));

    const visibles = ordonnes.filter((m) => m.actif !== false);

    if (visibles.length === 0) {
      conteneur.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: #16181c; border: 1px dashed #2f3336; border-radius: 14px;">
          <div style="width: 48px; height: 48px; margin: 0 auto 12px auto; border-radius: 12px; background: #1f2229; border: 1px solid rgba(255,255,255,0.14); color: #ffffff; display: flex; align-items: center; justify-content: center;">${ICONE_PUZZLE_NB}</div>
          <h3 style="margin: 0 0 6px 0; color: #fff; font-size: 16px;">Aucun module actif dans JEUX &amp; SOFT</h3>
          <p class="doux" style="margin: 0 0 16px 0; font-size: 13px;">Ouvrez les paramètres pour réactiver vos modules ou cliquez sur "Ajouter un module" ci-dessus.</p>
          <button type="button" id="btn-ext-int-reouvrir-cfg" class="pilule claire" style="padding: 8px 18px; font-weight: 700;">Paramètres des modules</button>
        </div>
      `;
      const btnReouvrir = $('btn-ext-int-reouvrir-cfg');
      if (btnReouvrir) {
        btnReouvrir.addEventListener('click', () => {
          const tiroir = $('tiroir-cfg-ext-internes');
          const btnCfg = $('btn-cfg-ext-internes');
          if (tiroir) {
            tiroir.hidden = false;
            if (btnCfg) btnCfg.classList.add('actif');
            rendreTiroirCfgExtInternes();
          }
        });
      }
      return;
    }

    let html = '';
    visibles.forEach((m) => {
      const estWeb = Boolean(m.url && /^https?:\/\//i.test(m.url));
      const urlBase = estWeb ? m.url : (SERVICE + '/perso/' + encodeURIComponent(m.id) + '/');
      const logoNbSvg = iconeModuleNbSvg(m);
      const logoSrc = m.logo
        ? (m.logo.startsWith('/') ? SERVICE + m.logo : m.logo)
        : '';
      const iconeEmoji = m.icone || '';
      const visuelModuleHtml = logoNbSvg
        ? logoNbSvg
        : (logoSrc
          ? `<img src="${echapper(logoSrc)}" alt="" class="ext-logo-img" onerror="this.onerror=null; this.src='icones/icone-96.png';" loading="lazy">`
          : (iconeEmoji ? `<span style="font-size: 24px;">${echapper(iconeEmoji)}</span>` : ICONE_PUZZLE_NB));
      const cat = m.categorie || (estWeb ? 'Application Web' : 'Application locale');
      const desc = m.description || m.url || m.chemin || '';

      // Construction des sous-pages (boutons rapides avec icônes N&B)
      let sousPagesHtml = '';
      if (Array.isArray(m.pages_secondaires) && m.pages_secondaires.length > 0) {
        sousPagesHtml = '<div class="ext-sous-pages-liste" style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">';
        m.pages_secondaires.forEach((sp) => {
          let urlSp = '';
          if (sp.url && /^https?:\/\//i.test(sp.url)) {
            urlSp = sp.url;
          } else if (estWeb) {
            try { urlSp = new URL(sp.fichier || '', urlBase).href; } catch (_) { urlSp = urlBase; }
          } else {
            const brut = String(sp.fichier || '');
            const idxHash = brut.indexOf('#');
            const cheminPart = idxHash >= 0 ? brut.slice(0, idxHash) : brut;
            const hashPart = idxHash >= 0 ? brut.slice(idxHash) : '';
            urlSp = urlBase + encodeURIComponent(cheminPart) + hashPart;
          }
          const titreSp = sp.nom || sp.fichier;
          const svgSp = iconeSousPageNbSvg(sp);
          sousPagesHtml += `
            <button type="button" class="ext-sous-page-puce" data-ouvrir-ici="${echapper(urlSp)}" data-ouvrir-titre="${echapper(m.nom + ' — ' + titreSp)}" title="Ouvrir ${echapper(titreSp)} dans le Browser">
              <span class="ext-sp-ic-nb">${svgSp}</span>
              <span>${echapper(titreSp)}</span>
            </button>
          `;
        });
        sousPagesHtml += '</div>';
      }

      html += `
        <div class="ext-interne-tuile" data-ext-id="${echapper(m.id)}" draggable="true">
          <div class="ext-interne-entete">
            <span class="ext-drag-poignee" title="Glisser pour réorganiser">⋮⋮</span>
            <span class="ext-badge-cat">${echapper(cat)}</span>
          </div>

          <a href="${echapper(urlBase)}" target="_blank" rel="noopener" class="ext-interne-corps" title="Ouvrir ${echapper(m.nom)}">
            <div class="ext-logo-cadre">
              ${visuelModuleHtml}
            </div>
            <div class="ext-interne-infos">
              <h4 class="ext-interne-nom">${echapper(m.nom)}</h4>
              <p class="ext-interne-desc">${echapper(desc)}</p>
            </div>
          </a>

          ${sousPagesHtml}

          <div class="ext-interne-actions">
            <button type="button" class="pilule ext-btn-ouvrir-ici" data-ouvrir-ici="${echapper(urlBase)}" data-ouvrir-titre="${echapper(m.nom)}" title="Ouvrir dans le navigateur encapsulé intégré">
              <svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir ici
            </button>
            <a href="${echapper(urlBase)}" target="_blank" rel="noopener" class="pilule claire ext-btn-visiter" title="Ouvrir dans un nouvel onglet">
              Ouvrir ↗
            </a>
          </div>
        </div>
      `;
    });

    conteneur.innerHTML = html;
    initialiserDragAndDropExtInternes();
  }

  // --- Drag & Drop des tuiles ---
  function initialiserDragAndDropExtInternes() {
    const conteneur = $('ext-internes-tuiles-conteneur');
    if (!conteneur) return;

    let tuileEnCours = null;

    conteneur.querySelectorAll('.ext-interne-tuile').forEach((tuile) => {
      tuile.addEventListener('dragstart', (e) => {
        if (e.target.closest('button, a, input, select')) {
          e.preventDefault();
          return;
        }
        tuileEnCours = tuile;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', tuile.dataset.extId);
        tuile.classList.add('ext-tuile-en-glissement');
      });

      tuile.addEventListener('dragend', () => {
        tuile.classList.remove('ext-tuile-en-glissement');
        conteneur.querySelectorAll('.ext-tuile-survol').forEach((el) => el.classList.remove('ext-tuile-survol'));
        tuileEnCours = null;
        sauvegarderNouvelOrdre();
      });

      tuile.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (tuileEnCours && tuileEnCours !== tuile) {
          tuile.classList.add('ext-tuile-survol');
        }
      });

      tuile.addEventListener('dragleave', (e) => {
        if (!tuile.contains(e.relatedTarget)) {
          tuile.classList.remove('ext-tuile-survol');
        }
      });

      tuile.addEventListener('drop', (e) => {
        e.preventDefault();
        tuile.classList.remove('ext-tuile-survol');
        if (tuileEnCours && tuileEnCours !== tuile) {
          const rect = tuile.getBoundingClientRect();
          const apres = (e.clientX > rect.left + rect.width / 2);
          if (apres) {
            conteneur.insertBefore(tuileEnCours, tuile.nextSibling);
          } else {
            conteneur.insertBefore(tuileEnCours, tuile);
          }
          sauvegarderNouvelOrdre();
        }
      });
    });

    function sauvegarderNouvelOrdre() {
      const idsVisibles = Array.from(conteneur.querySelectorAll('.ext-interne-tuile')).map((el) => el.dataset.extId);
      const ordreExistant = lireJsonLocal(CLE_ORDRE, []);
      const setVisibles = new Set(idsVisibles);
      const nonVisibles = ordreExistant.filter((id) => !setVisibles.has(id));
      const nouvelOrdre = idsVisibles.concat(nonVisibles);
      sauverJsonLocal(CLE_ORDRE, nouvelOrdre);
    }
  }

  // --- Panneau de configuration (Roue Crantée) ---
  function rendreTiroirCfgExtInternes() {
    const listeEl = $('ext-internes-cfg-liste');
    if (!listeEl) return;

    let html = '';
    modulesActuels.forEach((m) => {
      const coche = m.actif !== false ? 'checked' : '';
      const logoNbSvg = iconeModuleNbSvg(m);
      const logoSrc = m.logo
        ? (m.logo.startsWith('/') ? SERVICE + m.logo : m.logo)
        : '';
      const iconeEmoji = m.icone || '';
      const miniVisuel = logoNbSvg
        ? `<span style="display:inline-flex;width:15px;height:15px;color:#fff;">${logoNbSvg}</span>`
        : (logoSrc
          ? `<img src="${echapper(logoSrc)}" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:4px;" onerror="this.style.display='none';">`
          : (iconeEmoji ? `<span style="font-size:13px;">${echapper(iconeEmoji)}</span>` : `<span style="display:inline-flex;width:14px;height:14px;color:#fff;">${ICONE_PUZZLE_NB}</span>`));

      html += `
        <div class="ext-cfg-item" data-cfg-id="${echapper(m.id)}">
          <label class="ext-cfg-label" title="${echapper(m.url || m.chemin || '')}">
            <input type="checkbox" class="ext-cfg-cb" data-id="${echapper(m.id)}" ${coche}>
            <div class="ext-cfg-mini-logo">
              ${miniVisuel}
            </div>
            <span class="ext-cfg-nom">${echapper(m.nom)}</span>
            <span class="ext-cfg-cat-badge">${echapper(m.categorie || 'Perso')}</span>
          </label>
          ${(m.id !== 'permis-bateau' && m.id !== 'jeux-retro' && m.id !== 'emulateur-retro' && m.id !== 'outils-audio-scripts' && m.id !== 'jeux-retro-local') ? `
            <button type="button" class="ext-btn-suppr-mod" data-suppr-id="${echapper(m.id)}" title="Supprimer ce module personnalisé">
              ✕
            </button>
          ` : ''}
        </div>
      `;
    });

    listeEl.innerHTML = html;

    // Événements checkboxes
    listeEl.querySelectorAll('.ext-cfg-cb').forEach((cb) => {
      cb.addEventListener('change', async () => {
        const id = cb.dataset.id;
        const actif = cb.checked;
        const mod = modulesActuels.find((x) => x.id === id);
        if (mod) mod.actif = actif;
        try {
          await appelApiExt('POST', '/modules-perso/toggle', { id: id, actif: actif });
        } catch (_) {}
        rendreGrilleExtInternes();
      });
    });

    // Événements suppression
    listeEl.querySelectorAll('.ext-btn-suppr-mod').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.supprId;
        const mod = modulesActuels.find((x) => x.id === id);
        const nom = mod ? mod.nom : id;
        if (!confirm(`Supprimer définitivement le module "${nom}" ?`)) return;

        try {
          await appelApiExt('POST', '/modules-perso/supprimer', { id: id });
        } catch (_) {}

        modulesActuels = modulesActuels.filter((x) => x.id !== id);
        rendreTiroirCfgExtInternes();
        rendreGrilleExtInternes();
      });
    });
  }

  // --- Initialisation du formulaire d'ajout / détection ---
  function initialiserFormulaireAjoutExtInternes() {
    const inputChemin = $('ext-nouveau-chemin');
    const btnAnalyser = $('btn-ext-analyser-chemin');
    const inputNom = $('ext-nouveau-nom');
    const inputFichierEntree = $('ext-nouveau-entree');
    const selectCat = $('ext-nouveau-cat');
    const inputIcone = $('ext-nouveau-icone');
    const dropLogo = $('ext-logo-drop');
    const fileLogo = $('ext-logo-file');
    const inputLogoUrl = $('ext-nouveau-logo-url');
    const apercuLogo = $('ext-logo-preview-img');
    const contApercu = $('ext-logo-preview-conteneur');
    const btnEnregistrer = $('btn-ext-enregistrer-module');
    const msgStatut = $('ext-ajout-statut');
    const zoneSousPages = $('ext-sous-pages-detectees');

    if (!btnEnregistrer || btnEnregistrer.dataset.init) return;
    btnEnregistrer.dataset.init = '1';

    let pagesDetectees = [];

    function afficherApercuLogo(src) {
      if (!apercuLogo || !contApercu) return;
      if (src) {
        apercuLogo.src = src;
        contApercu.style.display = 'flex';
      } else {
        contApercu.style.display = 'none';
      }
    }

    function traiterFichierLogo(file) {
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = function (e) {
        logoB64Nouveau = e.target.result;
        afficherApercuLogo(logoB64Nouveau);
        if (inputLogoUrl) inputLogoUrl.value = '';
      };
      reader.readAsDataURL(file);
    }

    if (dropLogo && fileLogo) {
      dropLogo.addEventListener('click', () => fileLogo.click());
      fileLogo.addEventListener('change', () => {
        if (fileLogo.files && fileLogo.files[0]) {
          traiterFichierLogo(fileLogo.files[0]);
        }
      });
      dropLogo.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropLogo.classList.add('dragover');
      });
      dropLogo.addEventListener('dragleave', () => dropLogo.classList.remove('dragover'));
      dropLogo.addEventListener('drop', (e) => {
        e.preventDefault();
        dropLogo.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          traiterFichierLogo(e.dataTransfer.files[0]);
        }
      });
    }

    if (inputLogoUrl) {
      inputLogoUrl.addEventListener('input', () => {
        const u = inputLogoUrl.value.trim();
        if (u) {
          logoB64Nouveau = '';
          afficherApercuLogo(u);
        } else if (!logoB64Nouveau) {
          afficherApercuLogo('');
        }
      });
    }

    // Bouton Analyser / Détecter le chemin
    async function analyserChemin() {
      const chemin = (inputChemin ? inputChemin.value : '').trim().replace(/^["']|["']$/g, '');
      if (!chemin) {
        afficherMsg('Veuillez d\'abord saisir ou coller un chemin de dossier ou fichier.', true);
        if (inputChemin) inputChemin.focus();
        return;
      }

      btnAnalyser.disabled = true;
      btnAnalyser.textContent = 'Analyse…';

      try {
        const res = await appelApiExt('POST', '/modules-perso/analyser', { chemin: chemin });
        if (res && res.ok) {
          if (inputNom && !inputNom.value.trim() && res.nom_suggere) {
            inputNom.value = res.nom_suggere;
          }
          if (inputFichierEntree && res.fichier_entree) {
            inputFichierEntree.value = res.fichier_entree;
          }
          if (res.logo_detecte && !logoB64Nouveau && (!inputLogoUrl || !inputLogoUrl.value.trim())) {
            const urlLogoDet = SERVICE + '/perso/' + encodeURIComponent('temp') + '/' + encodeURIComponent(res.logo_detecte);
            afficherApercuLogo(urlLogoDet);
          }
          if (Array.isArray(res.pages_secondaires) && res.pages_secondaires.length > 0) {
            pagesDetectees = res.pages_secondaires;
            if (zoneSousPages) {
              zoneSousPages.style.display = 'block';
              zoneSousPages.innerHTML = `
                <div style="font-size:11.5px; font-weight:600; color:#e4e4e7; margin-bottom:4px;">
                  ✓ ${pagesDetectees.length} sous-pages / outils détectés automatiquement :
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:6px;">
                  ${pagesDetectees.map((p) => `<span class="ext-sous-page-puce"><span class="ext-sp-ic-nb">${iconeSousPageNbSvg(p)}</span><span>${echapper(p.nom)}</span></span>`).join('')}
                </div>
              `;
            }
          } else {
            pagesDetectees = [];
            if (zoneSousPages) zoneSousPages.style.display = 'none';
          }
          afficherMsg(`✓ Dossier analysé avec succès ! Entrée: ${res.fichier_entree}`, false);
        } else {
          afficherMsg(res?.erreur || 'Erreur lors de l\'analyse.', true);
        }
      } catch (err) {
        afficherMsg('Erreur de communication : ' + err.message, true);
      } finally {
        btnAnalyser.disabled = false;
        btnAnalyser.textContent = 'Détecter';
      }
    }

    if (btnAnalyser) {
      btnAnalyser.addEventListener('click', analyserChemin);
    }

    if (inputChemin) {
      inputChemin.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          analyserChemin();
        }
      });
    }

    // Bouton Enregistrer le module
    btnEnregistrer.addEventListener('click', async () => {
      const chemin = (inputChemin ? inputChemin.value : '').trim().replace(/^["']|["']$/g, '');
      const nom = (inputNom ? inputNom.value : '').trim();
      const entree = (inputFichierEntree ? inputFichierEntree.value : 'index.html').trim() || 'index.html';
      const cat = (selectCat ? selectCat.value : 'Personnel') || 'Personnel';
      const icone = (inputIcone ? inputIcone.value : '🧩').trim() || '🧩';

      if (!chemin) {
        afficherMsg('Veuillez renseigner le chemin du dossier ou fichier sur votre PC.', true);
        if (inputChemin) inputChemin.focus();
        return;
      }
      if (!nom) {
        afficherMsg('Veuillez renseigner un nom pour ce module.', true);
        if (inputNom) inputNom.focus();
        return;
      }

      btnEnregistrer.disabled = true;
      btnEnregistrer.textContent = 'Enregistrement…';

      try {
        const estUrlWeb = /^https?:\/\//i.test(chemin);
        const logoFinal = logoB64Nouveau || (inputLogoUrl ? inputLogoUrl.value.trim() : '');
        const corps = {
          nom: nom,
          chemin: estUrlWeb ? '' : chemin,
          url: estUrlWeb ? chemin : '',
          fichier_entree: entree,
          icone: icone,
          logo: logoFinal,
          categorie: cat,
          description: estUrlWeb ? `Application Web : ${chemin}` : `Application locale : ${chemin.split('\\').pop()}`,
          pages_secondaires: pagesDetectees
        };

        await appelApiExt('POST', '/modules-perso/ajouter', corps);
        afficherMsg(`✓ Module "${nom}" intégré avec succès !`, false);

        // Réinitialiser champs
        if (inputChemin) inputChemin.value = '';
        if (inputNom) inputNom.value = '';
        if (inputFichierEntree) inputFichierEntree.value = 'index.html';
        if (inputLogoUrl) inputLogoUrl.value = '';
        logoB64Nouveau = '';
        afficherApercuLogo('');
        pagesDetectees = [];
        if (zoneSousPages) zoneSousPages.style.display = 'none';

        await chargerModules();
        rendreTiroirCfgExtInternes();
        rendreGrilleExtInternes();
      } catch (err) {
        afficherMsg('Erreur : ' + (err && err.message ? err.message : 'Erreur lors de l\'enregistrement.'), true);
      } finally {
        btnEnregistrer.disabled = false;
        btnEnregistrer.textContent = 'Enregistrer et intégrer le module';
      }
    });

    function afficherMsg(txt, estErreur) {
      if (!msgStatut) return;
      msgStatut.style.display = 'block';
      msgStatut.textContent = txt;
      msgStatut.style.color = estErreur ? '#ef4444' : '#00ba7c';
      msgStatut.style.background = estErreur ? 'rgba(239,68,68,0.1)' : 'rgba(0,186,124,0.1)';
      msgStatut.style.border = estErreur ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(0,186,124,0.3)';
      msgStatut.style.padding = '8px 12px';
      msgStatut.style.borderRadius = '6px';
    }
  }

  // --- Initialisation globale de la vue ---
  function initialiserVueExtensionsInternes() {
    rendreGrilleExtInternes();

    const btnCfg = $('btn-cfg-ext-internes');
    const tiroir = $('tiroir-cfg-ext-internes');
    const btnAjouterHaut = $('btn-ext-haut-ajouter');

    if (btnCfg && tiroir && !btnCfg.dataset.init) {
      btnCfg.dataset.init = '1';

      btnCfg.addEventListener('click', (e) => {
        e.stopPropagation();
        const ouvrir = tiroir.hidden;
        tiroir.hidden = !ouvrir;
        btnCfg.classList.toggle('actif', ouvrir);
        if (ouvrir) {
          rendreTiroirCfgExtInternes();
          initialiserFormulaireAjoutExtInternes();
        }
      });

      if (btnAjouterHaut) {
        btnAjouterHaut.addEventListener('click', (e) => {
          e.stopPropagation();
          tiroir.hidden = false;
          btnCfg.classList.add('actif');
          rendreTiroirCfgExtInternes();
          initialiserFormulaireAjoutExtInternes();
          const inp = $('ext-nouveau-chemin');
          if (inp) inp.focus();
        });
      }

      const btnResetVis = $('btn-reset-vis-ext-internes');
      if (btnResetVis) {
        btnResetVis.addEventListener('click', async () => {
          for (const m of modulesActuels) {
            m.actif = true;
            try {
              await appelApiExt('POST', '/modules-perso/toggle', { id: m.id, actif: true });
            } catch (_) {}
          }
          rendreTiroirCfgExtInternes();
          rendreGrilleExtInternes();
        });
      }

      const btnResetOrdre = $('btn-reset-ordre-ext-internes');
      if (btnResetOrdre) {
        btnResetOrdre.addEventListener('click', () => {
          try { localStorage.removeItem(CLE_ORDRE); } catch (_) {}
          rendreGrilleExtInternes();
        });
      }

      document.addEventListener('click', (e) => {
        if (!tiroir.hidden && !tiroir.contains(e.target) && !btnCfg.contains(e.target) && (!btnAjouterHaut || !btnAjouterHaut.contains(e.target))) {
          tiroir.hidden = true;
          btnCfg.classList.remove('actif');
        }
      });
    }
  }

  // Relais sécurisé pour les modules locaux ouverts dans le Browser intégré (« Ouvrir ici »)
  window.addEventListener('message', async (e) => {
    if (e.origin !== SERVICE && e.origin !== 'http://localhost:9223') return;
    const d = e.data;
    if (!d || d.action !== 'nm-outils-ouvrir-fichier' || typeof d.chemin !== 'string' || !d.chemin.trim()) return;
    try {
      const r = await fetch(SERVICE + '/outils/ouvrir-fichier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chemin: d.chemin,
          dossier: Boolean(d.dossier)
        }),
        cache: 'no-store'
      });
      const res = await r.json().catch(() => ({}));
      const ok = Boolean(r.ok && res && res.ok !== false);
      if (e.source && typeof e.source.postMessage === 'function') {
        e.source.postMessage({
          action: 'nm-outils-ouvrir-fichier-reponse',
          reqId: d.reqId,
          ok: ok,
          data: res,
          erreur: ok ? '' : ((res && (res.erreur || res.detail)) || ('Le pilote a répondu HTTP ' + r.status + '.'))
        }, e.origin);
      }
    } catch (err) {
      if (e.source && typeof e.source.postMessage === 'function') {
        e.source.postMessage({
          action: 'nm-outils-ouvrir-fichier-reponse',
          reqId: d.reqId,
          ok: false,
          erreur: err && err.message ? err.message : 'Erreur lors de la communication avec le pilote.'
        }, e.origin);
      }
    }
  });

  window.initialiserVueExtensionsInternes = initialiserVueExtensionsInternes;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiserVueExtensionsInternes);
  } else {
    initialiserVueExtensionsInternes();
  }
})();
