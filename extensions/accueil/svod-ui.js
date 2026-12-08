// ==============================================================================
// Module Plateformes S-VOD & Streaming (Navigateur Maison)
// - Tuiles déplaçables (Drag & Drop)
// - Activable / Désactivable via Roue Crantée
// - Ajout & Suppression de plateformes personnalisées avec logo
// - Ouverture intégrée (Vue Browser) ou nouvel onglet
// ==============================================================================

(function () {
  'use strict';

  const CLE_PLATEFORMES = 'nm_svod_plateformes_v2';
  const CLE_ACTIVES = 'nm_svod_actives_v2';
  const CLE_ORDRE = 'nm_svod_ordre_v2';

  const $ = (id) => document.getElementById(id);

  const PLATEFORMES_PAR_DEFAUT = [
    {
      id: 'canalplus',
      nom: 'Canal+',
      url: 'https://www.canalplus.com',
      logo: 'icones/streaming/plat-381.png',
      categorie: 'S-VOD & Direct',
      couleur: '#000000',
      description: 'Films, séries, création originale et directs'
    },
    {
      id: 'freetv',
      nom: 'Free TV (OQEE)',
      url: 'https://tv.free.fr/',
      logo: 'icones/logo-freetv.png',
      categorie: 'Direct & Replay',
      couleur: '#cd1519',
      fenetreNavigateurSeulement: true,
      description: 'Chaînes TV Freebox, Replay et OQEE Ciné'
    },
    {
      id: 'netflix',
      nom: 'Netflix',
      url: 'https://www.netflix.com',
      logo: 'icones/streaming/plat-8.png',
      categorie: 'S-VOD',
      couleur: '#e50914',
      fenetreNavigateurSeulement: true,
      description: 'Films, séries et documentaires exclusifs'
    },
    {
      id: 'disneyplus',
      nom: 'Disney+',
      url: 'https://www.disneyplus.com',
      logo: 'icones/streaming/plat-337.png',
      categorie: 'S-VOD',
      couleur: '#0063e5',
      fenetreNavigateurSeulement: true,
      description: 'Disney, Pixar, Marvel, Star Wars & Star'
    },
    {
      id: 'primevideo',
      nom: 'Prime Video',
      url: 'https://www.primevideo.com',
      logo: 'icones/streaming/plat-119.png',
      categorie: 'S-VOD',
      couleur: '#00a8e1',
      fenetreNavigateurSeulement: true,
      description: 'Films, séries Amazon Originals & Pass Warner'
    },
    {
      id: 'paramount',
      nom: 'Paramount+',
      url: 'https://www.paramountplus.com',
      logo: 'icones/streaming/plat-531.png',
      categorie: 'S-VOD',
      couleur: '#0064ff',
      fenetreNavigateurSeulement: true,
      description: 'Blockbusters, séries exclusives et univers Showtime'
    },
    {
      id: 'max',
      nom: 'Max (HBO)',
      url: 'https://www.max.com',
      logo: 'icones/streaming/plat-1899.png',
      categorie: 'S-VOD',
      couleur: '#002be7',
      fenetreNavigateurSeulement: true,
      description: 'Séries HBO, Warner Bros, Discovery & Eurosport'
    },
    {
      id: 'appletv',
      nom: 'Apple TV+',
      url: 'https://tv.apple.com',
      logo: 'icones/streaming/plat-350.png',
      categorie: 'S-VOD',
      couleur: '#000000',
      fenetreNavigateurSeulement: true,
      description: 'Créations originales primées Apple Originals'
    },
    {
      id: 'tf1plus',
      nom: 'TF1+',
      url: 'https://www.tf1.fr',
      logo: 'icones/streaming/plat-1754.png',
      categorie: 'Direct & Replay',
      couleur: '#004fb6',
      description: 'Replay gratuit, séries et chaînes en direct'
    },
    {
      id: 'm6plus',
      nom: 'M6+',
      url: 'https://www.m6.fr/',
      logo: 'icones/streaming/plat-147.png',
      categorie: 'Direct & Replay',
      couleur: '#e30613',
      fenetreNavigateurSeulement: true,
      description: 'Programmes M6, W9, 6ter et streaming gratuit'
    },
    {
      id: 'arte',
      nom: 'Arte',
      url: 'https://www.arte.tv',
      logo: 'icones/streaming/plat-234.png',
      categorie: 'Direct & Replay',
      couleur: '#fa500f',
      description: 'Cinéma d’auteur, documentaires et concerts'
    },
    {
      id: 'francetv',
      nom: 'France Télévisions',
      url: 'https://www.france.tv',
      logo: 'icones/streaming/plat-236.png',
      categorie: 'Direct & Replay',
      couleur: '#002d72',
      description: 'France 2, 3, 4, 5, séries et actualités'
    },
    {
      id: 'bfmplay',
      nom: 'BFM Play',
      url: 'https://rmcbfmplay.com',
      logo: 'icones/streaming/plat-bfmplay.png',
      categorie: 'Direct & Replay',
      couleur: '#003087',
      fenetreNavigateurSeulement: true,
      description: 'BFMTV, RMC Découverte, RMC Story en direct et replay'
    },
    {
      id: 'molotov',
      nom: 'Molotov',
      url: 'https://www.molotov.tv',
      logo: 'icones/streaming/plat-1967.png',
      categorie: 'TV en direct',
      couleur: '#ffbe00',
      description: 'La télévision en direct et à la demande'
    },
    {
      id: 'plutotv',
      nom: 'Pluto TV',
      url: 'https://pluto.tv',
      logo: 'icones/streaming/plat-300.png',
      categorie: 'Gratuit (FAST)',
      couleur: '#ffea00',
      description: 'Plus de 100 chaînes thématiques gratuites'
    },
    {
      id: 'rakutentv',
      nom: 'Rakuten TV',
      url: 'https://www.rakuten.tv/fr',
      logo: 'icones/streaming/plat-9902.png',
      categorie: 'Gratuit (FAST)',
      couleur: '#ffe600',
      description: 'Films gratuits, chaînes FAST et VOD'
    },
    {
      id: 'youtube',
      nom: 'YouTube',
      url: 'https://www.youtube.com',
      logo: 'icones/streaming/plat-192.png',
      categorie: 'Vidéos & Directs',
      couleur: '#ff0000',
      description: 'Vidéos, créateurs et directs du monde entier'
    },
    {
      id: 'crunchyroll',
      nom: 'Crunchyroll',
      url: 'https://www.crunchyroll.com',
      logo: 'https://www.google.com/s2/favicons?domain=crunchyroll.com&sz=128',
      categorie: 'Anime',
      couleur: '#f47521',
      description: 'Le plus grand catalogue d’animes en simulcast'
    }
  ];

  function echapper(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lireJson(cle, defaut) {
    try {
      const v = localStorage.getItem(cle);
      return v ? JSON.parse(v) : defaut;
    } catch (_) {
      return defaut;
    }
  }

  const RE_DOMAINES_INCOMPATIBLES_IFRAME = /(netflix\.com|tv\.free\.fr|oqee\.tv|m6\.fr|m6plus\.fr|disneyplus\.com|max\.com|hbomax\.com|primevideo\.com|paramountplus\.com|tv\.apple\.com|rmcbfmplay\.com|rmcplus\.fr)/i;

  function estIncompatibleEncapsulation(plat) {
    if (!plat) return false;
    if (plat.fenetreNavigateurSeulement) return true;
    return RE_DOMAINES_INCOMPATIBLES_IFRAME.test(String(plat.url || ''));
  }

  function sauverJson(cle, v) {
    try {
      localStorage.setItem(cle, JSON.stringify(v));
    } catch (_) {}
  }

  // --- Gestion des données ---
  function obtenirToutesPlateformes() {
    const perso = lireJson(CLE_PLATEFORMES, []);
    const carte = new Map();
    PLATEFORMES_PAR_DEFAUT.forEach((p) => carte.set(p.id, Object.assign({}, p)));
    perso.forEach((p) => {
      if (p && p.id) {
        carte.set(p.id, Object.assign({}, p, { personnalise: true }));
      }
    });
    return Array.from(carte.values());
  }

  function obtenirActives() {
    const brut = lireJson(CLE_ACTIVES, null);
    if (Array.isArray(brut)) {
      return new Set(brut);
    }
    // Par défaut toutes les plateformes sont actives
    return new Set(obtenirToutesPlateformes().map((p) => p.id));
  }

  function obtenirOrdre() {
    const ord = lireJson(CLE_ORDRE, null);
    if (Array.isArray(ord) && ord.length) return ord;
    return obtenirToutesPlateformes().map((p) => p.id);
  }

  // --- Rendu de la grille des tuiles ---
  function rendreGrilleSvod() {
    const conteneur = $('svod-tuiles-conteneur');
    if (!conteneur) return;

    const toutes = obtenirToutesPlateformes();
    const mapPlat = new Map(toutes.map((p) => [p.id, p]));
    const actives = obtenirActives();
    const ordre = obtenirOrdre();

    // Ordonner les plateformes selon l'ordre personnalisé
    const ordonnees = [];
    ordre.forEach((id) => {
      if (mapPlat.has(id)) {
        ordonnees.push(mapPlat.get(id));
        mapPlat.delete(id);
      }
    });
    // Ajouter les éventuelles nouvelles plateformes non encore dans l'ordre
    mapPlat.forEach((p) => ordonnees.push(p));

    // Filtrer pour la grille selon les actives
    const visibles = ordonnees.filter((p) => actives.has(p.id));

    if (visibles.length === 0) {
      conteneur.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: #16181c; border: 1px dashed #2f3336; border-radius: 12px;">
          <div style="font-size: 36px; margin-bottom: 10px;">📺</div>
          <h3 style="margin: 0 0 6px 0; color: #fff; font-size: 16px;">Toutes les plateformes sont actuellement masquées</h3>
          <p class="doux" style="margin: 0 0 16px 0; font-size: 13px;">Ouvrez la roue crantée en haut à droite pour activer les services de votre choix ou en ajouter de nouveaux.</p>
          <button type="button" id="btn-svod-reouvrir-cfg" class="pilule claire" style="padding: 8px 18px; font-weight: 700;">⚙ Ouvrir les paramètres S-VOD</button>
        </div>
      `;
      const btnReouvrir = $('btn-svod-reouvrir-cfg');
      if (btnReouvrir) {
        btnReouvrir.addEventListener('click', () => {
          const tiroir = $('tiroir-cfg-svod');
          const btnCfg = $('btn-cfg-svod');
          if (tiroir) {
            tiroir.hidden = false;
            if (btnCfg) btnCfg.classList.add('actif');
            rendreTiroirCfgSvod();
          }
        });
      }
      return;
    }

    let html = '';
    visibles.forEach((p) => {
      const logoSrc = p.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(p.url)}&sz=128`;
      const cat = p.categorie || 'S-VOD';
      const desc = p.description || p.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '');
      const incompatibleIframe = estIncompatibleEncapsulation(p);
      const urlDrm = p.id === 'netflix' ? (p.url.replace(/\/+$/, '') + '/browse') : p.url;
      let actionsHtml = '';
      if (incompatibleIframe) {
        actionsHtml = `
            <span class="svod-tag-fenetre" title="Lecture en Fenêtre DRM dédiée (Chrome Widevine / Edge 4K + audio Windows)">Moteur DRM</span>
            <button type="button" class="pilule svod-btn-fenetre-drm" data-drm-fenetre="${echapper(urlDrm)}" data-drm-nom="${echapper(p.nom)}" title="Ouvrir ${echapper(p.nom)} dans une fenêtre DRM dédiée">
              Fenêtre DRM ↗
            </button>`;
      } else {
        actionsHtml = `
            <button type="button" class="pilule svod-btn-ouvrir-ici" data-ouvrir-ici="${echapper(p.url)}" data-ouvrir-titre="${echapper(p.nom)}" title="Ouvrir dans le navigateur encapsulé intégré">
              <svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir ici
            </button>
            <button type="button" class="pilule svod-btn-fenetre-drm" data-drm-fenetre="${echapper(urlDrm)}" data-drm-nom="${echapper(p.nom)}" title="Ouvrir ${echapper(p.nom)} en Fenêtre DRM dédiée (Chrome / Edge)">
              Fenêtre DRM ↗
            </button>`;
      }

      html += `
        <div class="svod-tuile" data-svod-id="${echapper(p.id)}" draggable="true">
          <div class="svod-tuile-entete">
            <span class="svod-drag-poignee" title="Glisser pour réorganiser la tuile">⋮⋮</span>
            <span class="svod-badge-cat">${echapper(cat)}</span>
          </div>

          <a href="${echapper(p.url)}" target="_blank" rel="noopener" class="svod-tuile-corps" title="Visiter ${echapper(p.nom)}">
            <div class="svod-logo-cadre" style="border-color: ${echapper(p.couleur || 'rgba(255,255,255,0.15)')};">
              <img src="${echapper(logoSrc)}" alt="${echapper(p.nom)}" class="svod-logo-img" onerror="this.onerror=null; this.src='icones/icone-96.png';" loading="lazy">
            </div>
            <div class="svod-tuile-infos">
              <h4 class="svod-tuile-nom">${echapper(p.nom)}</h4>
              <p class="svod-tuile-desc">${echapper(desc)}</p>
            </div>
          </a>

          <div class="svod-tuile-actions">${actionsHtml}
          </div>
        </div>
      `;
    });

    conteneur.innerHTML = html;
    initialiserDragAndDropSvod();
  }

  // --- Glisser-Déposer (Drag & Drop) des tuiles S-VOD ---
  function initialiserDragAndDropSvod() {
    const conteneur = $('svod-tuiles-conteneur');
    if (!conteneur) return;

    let tuileEnCours = null;

    conteneur.querySelectorAll('.svod-tuile').forEach((tuile) => {
      tuile.addEventListener('dragstart', (e) => {
        if (e.target.closest('button, a, input, select')) {
          e.preventDefault();
          return;
        }
        tuileEnCours = tuile;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', tuile.dataset.svodId);
        tuile.classList.add('svod-tuile-en-glissement');
      });

      tuile.addEventListener('dragend', () => {
        tuile.classList.remove('svod-tuile-en-glissement');
        conteneur.querySelectorAll('.svod-tuile-survol').forEach((el) => el.classList.remove('svod-tuile-survol'));
        tuileEnCours = null;
        sauvegarderNouvelOrdre();
      });

      tuile.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (tuileEnCours && tuileEnCours !== tuile) {
          tuile.classList.add('svod-tuile-survol');
        }
      });

      tuile.addEventListener('dragleave', (e) => {
        if (!tuile.contains(e.relatedTarget)) {
          tuile.classList.remove('svod-tuile-survol');
        }
      });

      tuile.addEventListener('drop', (e) => {
        e.preventDefault();
        tuile.classList.remove('svod-tuile-survol');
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
      const idsVisibles = Array.from(conteneur.querySelectorAll('.svod-tuile')).map((el) => el.dataset.svodId);
      // Fusionner avec les plateformes non visibles pour préserver leur position relative
      const ordreExistant = obtenirOrdre();
      const setVisibles = new Set(idsVisibles);
      const nonVisibles = ordreExistant.filter((id) => !setVisibles.has(id));
      const nouvelOrdre = idsVisibles.concat(nonVisibles);
      sauverJson(CLE_ORDRE, nouvelOrdre);
    }
  }

  // --- Panneau de configuration (Roue Crantée) ---
  function rendreTiroirCfgSvod() {
    const listeEl = $('svod-cfg-liste');
    if (!listeEl) return;

    const toutes = obtenirToutesPlateformes();
    const actives = obtenirActives();
    const ordre = obtenirOrdre();

    const ordonnees = [];
    const mapPlat = new Map(toutes.map((p) => [p.id, p]));
    ordre.forEach((id) => {
      if (mapPlat.has(id)) {
        ordonnees.push(mapPlat.get(id));
        mapPlat.delete(id);
      }
    });
    mapPlat.forEach((p) => ordonnees.push(p));

    let html = '';
    ordonnees.forEach((p) => {
      const coche = actives.has(p.id) ? 'checked' : '';
      const logoSrc = p.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(p.url)}&sz=64`;
      const estPerso = Boolean(p.personnalise);

      html += `
        <div class="svod-cfg-item" data-cfg-id="${echapper(p.id)}">
          <label class="svod-cfg-label" title="${echapper(p.url)}">
            <input type="checkbox" class="svod-cfg-cb" data-id="${echapper(p.id)}" ${coche}>
            <img src="${echapper(logoSrc)}" alt="" class="svod-cfg-mini-logo" onerror="this.src='icones/icone-32.png';">
            <span class="svod-cfg-nom">${echapper(p.nom)}</span>
            <span class="svod-cfg-cat-badge">${echapper(p.categorie || 'S-VOD')}</span>
          </label>
          ${estPerso ? `
            <button type="button" class="svod-btn-suppr-plat" data-suppr-id="${echapper(p.id)}" title="Supprimer définitivement cette plateforme personnalisée">
              🗑️
            </button>
          ` : ''}
        </div>
      `;
    });

    listeEl.innerHTML = html;

    // Événements sur les cases à cocher
    listeEl.querySelectorAll('.svod-cfg-cb').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.id;
        if (cb.checked) {
          actives.add(id);
        } else {
          actives.delete(id);
        }
        sauverJson(CLE_ACTIVES, Array.from(actives));
        rendreGrilleSvod();
      });
    });

    // Événements sur la suppression de plateforme personnalisée
    listeEl.querySelectorAll('.svod-btn-suppr-plat').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.supprId;
        const plat = toutes.find((x) => x.id === id);
        const nom = plat ? plat.nom : id;
        if (!confirm(`Supprimer définitivement la plateforme "${nom}" ?`)) return;

        const persos = lireJson(CLE_PLATEFORMES, []).filter((x) => x.id !== id);
        sauverJson(CLE_PLATEFORMES, persos);

        actives.delete(id);
        sauverJson(CLE_ACTIVES, Array.from(actives));

        const nouvelOrdre = obtenirOrdre().filter((x) => x !== id);
        sauverJson(CLE_ORDRE, nouvelOrdre);

        rendreTiroirCfgSvod();
        rendreGrilleSvod();
      });
    });
  }

  // --- Initialisation du formulaire d'ajout de plateforme ---
  let logoB64Nouveau = '';

  function initialiserFormulaireAjoutSvod() {
    const inputNom = $('svod-nouveau-nom');
    const inputUrl = $('svod-nouveau-url');
    const selectCat = $('svod-nouveau-cat');
    const inputLogoUrl = $('svod-nouveau-logo-url');
    const dropZone = $('svod-logo-drop');
    const inputFile = $('svod-logo-file');
    const apercuImg = $('svod-logo-preview-img');
    const apercuCont = $('svod-logo-preview-conteneur');
    const btnAjouter = $('btn-svod-ajouter-plateforme');
    const msgStatut = $('svod-ajout-statut');

    if (!btnAjouter || btnAjouter.dataset.init) return;
    btnAjouter.dataset.init = '1';

    function mettreAJourApercu(src) {
      if (!apercuImg || !apercuCont) return;
      if (src) {
        apercuImg.src = src;
        apercuCont.style.display = 'flex';
      } else {
        apercuCont.style.display = 'none';
      }
    }

    function traiterFichierLogo(file) {
      if (!file || !file.type.startsWith('image/')) {
        if (msgStatut) {
          msgStatut.style.display = 'block';
          msgStatut.textContent = 'Veuillez choisir un fichier image valide (PNG, JPG, SVG, WebP...).';
          msgStatut.style.color = '#ef4444';
        }
        return;
      }
      const reader = new FileReader();
      reader.onload = function (e) {
        logoB64Nouveau = e.target.result;
        mettreAJourApercu(logoB64Nouveau);
        if (inputLogoUrl) inputLogoUrl.value = '';
        if (msgStatut) msgStatut.style.display = 'none';
      };
      reader.readAsDataURL(file);
    }

    if (dropZone && inputFile) {
      dropZone.addEventListener('click', () => inputFile.click());
      inputFile.addEventListener('change', () => {
        if (inputFile.files && inputFile.files[0]) {
          traiterFichierLogo(inputFile.files[0]);
        }
      });
      dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
      });
      dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          traiterFichierLogo(e.dataTransfer.files[0]);
        }
      });
    }

    if (inputLogoUrl) {
      inputLogoUrl.addEventListener('input', () => {
        const url = inputLogoUrl.value.trim();
        if (url) {
          logoB64Nouveau = '';
          mettreAJourApercu(url);
        } else if (!logoB64Nouveau) {
          mettreAJourApercu('');
        }
      });
    }

    if (inputUrl) {
      inputUrl.addEventListener('blur', () => {
        // Si aucun logo fourni, proposer automatiquement le favicon du domaine
        if (!logoB64Nouveau && (!inputLogoUrl || !inputLogoUrl.value.trim()) && inputUrl.value.trim()) {
          const domUrl = inputUrl.value.trim();
          try {
            const host = new URL(domUrl.startsWith('http') ? domUrl : 'https://' + domUrl).hostname;
            if (host) {
              const fav = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
              mettreAJourApercu(fav);
            }
          } catch (_) {}
        }
      });
    }

    btnAjouter.addEventListener('click', () => {
      const nom = (inputNom ? inputNom.value : '').trim();
      let url = (inputUrl ? inputUrl.value : '').trim();
      const cat = (selectCat ? selectCat.value : 'S-VOD') || 'S-VOD';

      if (!nom) {
        afficherMsg('Veuillez renseigner le nom de la plateforme.', true);
        if (inputNom) inputNom.focus();
        return;
      }
      if (!url) {
        afficherMsg('Veuillez renseigner l\'URL de la plateforme.', true);
        if (inputUrl) inputUrl.focus();
        return;
      }

      if (!/^https?:\/\//i.test(url)) {
        url = 'https://' + url;
      }

      let logoFinal = logoB64Nouveau || (inputLogoUrl ? inputLogoUrl.value.trim() : '');
      if (!logoFinal) {
        try {
          const host = new URL(url).hostname;
          logoFinal = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
        } catch (_) {
          logoFinal = 'icones/icone-96.png';
        }
      }

      const id = 'custom_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      const nouvellePlat = {
        id: id,
        nom: nom,
        url: url,
        logo: logoFinal,
        categorie: cat,
        couleur: '#1d9bf0',
        description: url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, ''),
        personnalise: true
      };

      const persos = lireJson(CLE_PLATEFORMES, []);
      persos.push(nouvellePlat);
      sauverJson(CLE_PLATEFORMES, persos);

      // Activer d'office
      const actives = obtenirActives();
      actives.add(id);
      sauverJson(CLE_ACTIVES, Array.from(actives));

      // Insérer au début ou à la fin de l'ordre
      const ordre = obtenirOrdre();
      ordre.push(id);
      sauverJson(CLE_ORDRE, ordre);

      // Réinitialiser le formulaire
      if (inputNom) inputNom.value = '';
      if (inputUrl) inputUrl.value = '';
      if (inputLogoUrl) inputLogoUrl.value = '';
      logoB64Nouveau = '';
      mettreAJourApercu('');

      afficherMsg(`✅ Plateforme "${nom}" ajoutée avec succès !`, false);

      rendreTiroirCfgSvod();
      rendreGrilleSvod();
    });

    function afficherMsg(txt, estErreur) {
      if (!msgStatut) return;
      msgStatut.style.display = 'block';
      msgStatut.textContent = txt;
      msgStatut.style.color = estErreur ? '#ef4444' : '#00ba7c';
      setTimeout(() => {
        if (msgStatut) msgStatut.style.display = 'none';
      }, 4000);
    }
  }

  // --- Contrôleur Netflix DRM Encapsulé (Chrome Widevine VMP / Edge PlayReady SL3000 4K) ---
  const BASE_SVC_DRM = 'http://127.0.0.1:9223';
  const nfEtat = {
    actif: false,
    moteur: 'chrome',
    mode: 'encapsule',
    url: 'https://www.netflix.com/browse',
    diag: null,
    cfg: null,
    jetonMem: '',
    timerGeo: null,
    observer: null,
    enMaj: false
  };

  async function obtenirJetonDrm() {
    if (nfEtat.jetonMem) return nfEtat.jetonMem;
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
        const res = await chrome.storage.session.get('jetonService');
        if (res && res.jetonService) {
          nfEtat.jetonMem = res.jetonService;
          return nfEtat.jetonMem;
        }
      }
    } catch (_) {}
    return '';
  }

  async function appelApiDrm(methode, chemin, corps) {
    if (typeof window.appelService === 'function') {
      const rep = await window.appelService(methode, chemin, corps);
      obtenirJetonDrm();
      return rep;
    }
    const jeton = await obtenirJetonDrm();
    const headers = corps ? { 'Content-Type': 'application/json' } : {};
    if (jeton) headers['X-Jeton-Page'] = jeton;
    const r = await fetch(BASE_SVC_DRM + chemin, {
      method: methode || 'GET',
      headers,
      body: corps ? JSON.stringify(corps) : undefined,
      cache: 'no-store'
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erreur || d.detail || ('HTTP ' + r.status));
    return d;
  }

  function badgeHtml(texte, ok, titre) {
    const cls = ok === true ? 'ok' : (ok === false ? 'warn' : '');
    return `<span class="nf-badge-codec ${cls}" title="${echapper(titre || texte)}">${echapper(texte)}</span>`;
  }

  function rendreBadgesDrm(moteurActif, diag, cfg) {
    const sonde = (cfg && cfg.sonde && cfg.sonde[moteurActif]) ? cfg.sonde[moteurActif] : null;
    const codecsSonde = (sonde && sonde.codecs) ? sonde.codecs : null;
    const drmSonde = (sonde && sonde.drm) ? sonde.drm : null;
    const extWin = (diag && diag.extensions_codecs_windows) ? diag.extensions_codecs_windows : {};
    const wvLocal = (diag && diag.widevine_local) ? diag.widevine_local : {};
    const infoMoteur = (diag && diag[moteurActif]) ? diag[moteurActif] : {};

    const badges = [];
    const wvVer = infoMoteur.widevine_version || wvLocal.version || '';
    const vmpOk = !!infoMoteur.vmp_ok;

    if (moteurActif === 'edge') {
      badges.push(badgeHtml(
        infoMoteur.present ? `Edge ${infoMoteur.version || ''}`.trim() : 'Edge absent',
        !!infoMoteur.present,
        infoMoteur.chemin || 'Microsoft Edge'
      ));
      const prInfo = (drmSonde && drmSonde.playready) ? drmSonde.playready : (drmSonde && drmSonde.playready_sl3000 ? drmSonde.playready_sl3000 : null);
      const pr3000 = !!(prInfo && prInfo.sl3000);
      const pr2000 = !!(prInfo && (prInfo.sl2000 || prInfo.supported));
      const prTxt = pr3000 ? 'PlayReady SL3000 ✓' : (pr2000 ? 'PlayReady SL2000 ✓' : 'PlayReady —');
      const prOk = prInfo ? (pr3000 || pr2000) : !!infoMoteur.present;
      badges.push(badgeHtml(
        prTxt,
        prOk,
        'PlayReady SL2000 vérifié ; SL3000 4K UHD s’active automatiquement sur écran HDCP 2.2 sans écran virtuel'
      ));
    } else {
      badges.push(badgeHtml(
        infoMoteur.present ? `Chrome ${infoMoteur.version || ''}`.trim() : 'Chrome absent',
        !!infoMoteur.present,
        infoMoteur.chemin || 'Google Chrome'
      ));
    }

    const wvOk = drmSonde && drmSonde.widevine ? !!drmSonde.widevine.supported : !!wvLocal.dll_ok;
    badges.push(badgeHtml(
      wvVer ? `Widevine v${wvVer}${vmpOk ? ' · VMP ✓' : ''}` : 'Widevine ?',
      wvOk && vmpOk,
      'Google Widevine CDM + Attestation VMP (.sig)'
    ));

    const h264Ok = codecsSonde && codecsSonde.h264 ? !!codecsSonde.h264.supported : !!infoMoteur.present;
    badges.push(badgeHtml(
      h264Ok ? 'H.264 ✓' : 'H.264 —',
      h264Ok,
      'Flux Netflix AVC/H.264'
    ));

    const hevcOk = codecsSonde && codecsSonde.hevc ? !!codecsSonde.hevc.supported : !!(extWin.hevc && extWin.hevc.installe);
    const hevc4k = codecsSonde && codecsSonde.hevc ? !!codecsSonde.hevc.uhd_4k : !!(extWin.hevc && extWin.hevc.installe);
    badges.push(badgeHtml(
      hevcOk ? (hevc4k ? 'HEVC/H.265 4K ✓' : 'HEVC ✓') : 'HEVC —',
      hevcOk,
      extWin.hevc && extWin.hevc.installe ? `Extension HEVC Windows v${extWin.hevc.version}` : 'Décodeur HEVC/H.265'
    ));

    const vp9Ok = codecsSonde && codecsSonde.vp9 ? !!codecsSonde.vp9.supported : !!(extWin.vp9 && extWin.vp9.installe);
    badges.push(badgeHtml(
      vp9Ok ? 'VP9 ✓' : 'VP9 —',
      vp9Ok,
      'Codec Google VP9'
    ));

    const av1Ok = codecsSonde && codecsSonde.av1 ? !!codecsSonde.av1.supported : !!(extWin.av1 && extWin.av1.installe);
    badges.push(badgeHtml(
      av1Ok ? 'AV1 ✓' : 'AV1 —',
      av1Ok,
      'Codec AV1 (haute efficacité)'
    ));

    const audioWin = (diag && diag.audio_windows) ? diag.audio_windows : null;
    if (audioWin) {
      const nomAudio = String(audioWin.defaut_nom || 'Sortie Windows').slice(0, 28);
      const audioOk = !audioWin.anomalie_detectee;
      badges.push(badgeHtml(
        audioOk ? `🔊 Son : ${nomAudio}` : '🔇 Routage son à réparer',
        audioOk,
        audioWin.detail || audioWin.defaut_nom || 'Périphérique audio Windows par défaut'
      ));
    }

    const htmlBadges = badges.join('');
    const bandeauBadges = $('svod-drm-bandeau-badges');
    if (bandeauBadges) bandeauBadges.innerHTML = htmlBadges;
    const lecteurBadges = $('nf-drm-badges');
    if (lecteurBadges) lecteurBadges.innerHTML = htmlBadges;

    const chip = $('svod-drm-statut-chip');
    if (chip) {
      if (sonde && sonde.resolution_max_netflix) {
        chip.textContent = sonde.resolution_max_netflix;
      } else if (moteurActif === 'edge' && infoMoteur.present) {
        chip.textContent = 'Prêt · PlayReady 4K HEVC';
      } else if (infoMoteur.present && vmpOk) {
        chip.textContent = 'Prêt · Chrome Widevine VMP';
      } else {
        chip.textContent = 'Vérification requise';
      }
    }

    const statutMot = $('nf-statut-moteur');
    if (statutMot) {
      statutMot.textContent = moteurActif === 'edge'
        ? 'Microsoft Edge · PlayReady SL3000 (4K HEVC)'
        : 'Google Chrome · Widevine VMP (1080p)';
    }

    [$('btn-svod-moteur-chrome'), $('btn-nf-moteur-chrome')].forEach((b) => {
      if (!b) return;
      b.classList.toggle('actif', moteurActif === 'chrome');
      b.disabled = !(diag && diag.chrome && diag.chrome.present);
    });
    [$('btn-svod-moteur-edge'), $('btn-nf-moteur-edge')].forEach((b) => {
      if (!b) return;
      b.classList.toggle('actif', moteurActif === 'edge');
      b.disabled = !(diag && diag.edge && diag.edge.present);
    });
  }

  const CLE_CACHE_DRM = 'nm_drm_etat_cache_v1';

  function chargerCacheDrmLocal() {
    const cache = lireJson(CLE_CACHE_DRM, null);
    if (cache && cache.diagnostic) {
      nfEtat.diag = cache.diagnostic;
      nfEtat.cfg = cache.config || nfEtat.cfg;
      if (!nfEtat.actif && nfEtat.cfg && nfEtat.cfg.moteur_prefere) {
        nfEtat.moteur = nfEtat.cfg.moteur_prefere;
      }
      rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
    }
  }

  async function chargerEtatDrmNetflix(forcer) {
    if (!nfEtat.diag) chargerCacheDrmLocal();
    try {
      const q = forcer ? '?forcer=true' : '';
      const r = await appelApiDrm('GET', '/drm/netflix/etat' + q);
      if (r && r.ok) {
        nfEtat.diag = r.diagnostic || null;
        nfEtat.cfg = r.config || null;
        if (!nfEtat.actif && r.config && r.config.moteur_prefere) {
          nfEtat.moteur = r.config.moteur_prefere;
        }
        if (r.session && r.session.actif) {
          nfEtat.actif = true;
          nfEtat.moteur = r.session.moteur || nfEtat.moteur;
          nfEtat.mode = r.session.mode || nfEtat.mode;
        }
        sauverJson(CLE_CACHE_DRM, { diagnostic: nfEtat.diag, config: nfEtat.cfg });
        rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
      }
    } catch (_) {
      setTimeout(() => {
        if (!nfEtat.diag) chargerEtatDrmNetflix(false);
      }, 1600);
    }
  }

  async function declencherMajWidevine() {
    if (nfEtat.enMaj) return;
    nfEtat.enMaj = true;
    const boutons = [$('btn-svod-maj-widevine'), $('btn-nf-maj-widevine')].filter(Boolean);
    const msgEl = $('svod-drm-msg') || $('nf-drm-msg');
    const chipEl = $('svod-drm-statut-chip');
    boutons.forEach((b) => { b.disabled = true; b.dataset.txtOrig = b.textContent; b.textContent = '⏳ Mise à jour & sonde…'; });
    if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Mise à jour Widevine + sonde H.264/HEVC/VP9/AV1…'; }
    if (chipEl) { chipEl.textContent = 'Sonde Widevine & Codecs en cours…'; }
    try {
      const r = await appelApiDrm('POST', '/drm/netflix/maj-widevine', {});
      if (r && r.ok) {
        nfEtat.diag = r.diagnostic || null;
        nfEtat.cfg = r.config || null;
        sauverJson(CLE_CACHE_DRM, { diagnostic: nfEtat.diag, config: nfEtat.cfg });
        rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
        const wvMsg = (r.diagnostic && r.diagnostic.widevine_local && r.diagnostic.widevine_local.message) || 'Widevine & Codecs vérifiés';
        if (msgEl) { msgEl.style.color = '#6ee7b7'; msgEl.textContent = '✓ ' + wvMsg; }
      }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#fca5a5'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
    } finally {
      nfEtat.enMaj = false;
      boutons.forEach((b) => { b.disabled = false; b.textContent = b.dataset.txtOrig || '🔄 Maj Widevine & Codecs'; });
    }
  }

  async function reparerAudioDrm() {
    const btn = $('btn-svod-reparer-audio');
    const msgEl = $('svod-drm-msg') || $('nf-drm-msg');
    if (btn) btn.disabled = true;
    if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Vérification du routage audio Windows…'; }
    try {
      const r = await appelApiDrm('POST', '/drm/netflix/reparer-audio', {});
      if (r && r.diagnostic) {
        nfEtat.diag = r.diagnostic;
        sauverJson(CLE_CACHE_DRM, { diagnostic: nfEtat.diag, config: nfEtat.cfg });
        rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
      }
      const det = (r && r.audio_windows && r.audio_windows.detail) || 'Sortie audio Windows synchronisée';
      if (msgEl) { msgEl.style.color = '#6ee7b7'; msgEl.textContent = '✓ ' + det; }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#fca5a5'; msgEl.textContent = 'Erreur audio : ' + (err.message || err); }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function choisirMoteurDrm(moteur) {
    if (moteur !== 'chrome' && moteur !== 'edge') return;
    nfEtat.moteur = moteur;
    rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
    try {
      await appelApiDrm('POST', '/drm/netflix/moteur', { moteur });
      if (nfEtat.cfg) nfEtat.cfg.moteur_prefere = moteur;
      sauverJson(CLE_CACHE_DRM, { diagnostic: nfEtat.diag, config: nfEtat.cfg });
      const msgEl = $('svod-drm-msg');
      if (msgEl) {
        msgEl.style.color = '#6ee7b7';
        msgEl.textContent = moteur === 'edge'
          ? '✓ Moteur sélectionné : Edge (PlayReady 4K HEVC)'
          : '✓ Moteur sélectionné : Chrome (Widevine VMP)';
      }
    } catch (_) {}
  }

  async function ouvrirFenetreDrm(url, opts) {
    const options = opts || {};
    const urlCible = (url && /^https?:\/\//i.test(url)) ? url : 'https://www.netflix.com/browse';
    const moteur = (options.moteur === 'chrome' || options.moteur === 'edge') ? options.moteur : nfEtat.moteur;
    const msgEl = $('svod-drm-msg') || $('nf-drm-msg');
    if (msgEl) {
      const nom = options.nom ? options.nom + ' ' : '';
      msgEl.style.color = '#9ca3af';
      msgEl.textContent = `Ouverture ${nom}en Fenêtre DRM (${moteur === 'edge' ? 'Edge 4K' : 'Chrome'})…`;
    }
    try {
      const rep = await appelApiDrm('POST', '/drm/ouvrir', {
        url: urlCible,
        moteur,
        mode: 'fenetre'
      });
      if (rep && rep.ok) {
        nfEtat.moteur = rep.moteur || moteur;
        rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
        if (msgEl) {
          msgEl.style.color = '#6ee7b7';
          msgEl.textContent = rep.moteur === 'edge'
            ? '✓ Fenêtre DRM ouverte sous Edge PlayReady 4K'
            : '✓ Fenêtre DRM ouverte sous Chrome Widevine';
        }
      }
      return rep;
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#fca5a5'; msgEl.textContent = 'Erreur DRM : ' + (err.message || err); }
      return null;
    }
  }

  function calculerGeometrieSlot() {
    const slot = $('svod-netflix-slot');
    if (!slot) return null;
    const r = slot.getBoundingClientRect();
    if (!r || r.width < 50 || r.height < 50) return null;
    return {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
      screenX: window.screenX,
      screenY: window.screenY
    };
  }

  function majPlaceholderSlot() {
    const ph = $('nf-slot-placeholder');
    const txt = $('nf-slot-texte');
    const btnReenc = $('btn-nf-reencapsuler');
    const btnMode = $('btn-nf-basculer-mode');
    if (btnMode) {
      btnMode.textContent = nfEtat.mode === 'fenetre' ? '↙ Encapsuler' : '↗ Détacher';
    }
    if (!ph || !txt || !btnReenc) return;
    if (nfEtat.mode === 'fenetre') {
      ph.classList.add('detache');
      txt.textContent = 'Netflix est ouvert dans sa fenêtre DRM dédiée (' + (nfEtat.moteur === 'edge' ? 'Edge 4K' : 'Chrome Widevine') + ').';
      btnReenc.hidden = false;
    } else {
      ph.classList.remove('detache');
      txt.textContent = nfEtat.actif
        ? 'Fenêtre DRM encapsulée active (' + (nfEtat.moteur === 'edge' ? 'Edge 4K HEVC' : 'Chrome Widevine') + ')…'
        : 'Démarrage du moteur DRM encapsulé…';
      btnReenc.hidden = true;
    }
  }

  function synchroniserGeometrieNetflix(visible, immediat) {
    if (!nfEtat.actif) return;
    if (nfEtat.timerGeo) {
      clearTimeout(nfEtat.timerGeo);
      nfEtat.timerGeo = null;
    }
    const envoyer = () => {
      if (!nfEtat.actif) return;
      const rect = visible ? calculerGeometrieSlot() : null;
      if (visible && !rect && nfEtat.mode === 'encapsule') return;
      appelApiDrm('POST', '/drm/netflix/geometrie', {
        visible: !!visible,
        mode: nfEtat.mode,
        rect: rect || undefined
      }).catch(() => {});
    };
    if (immediat) envoyer();
    else nfEtat.timerGeo = setTimeout(envoyer, 80);
  }

  async function ouvrirNetflixEncapsule(url, opts) {
    const options = opts || {};
    const urlCible = (url && /^https?:\/\//i.test(url)) ? url : (nfEtat.url || 'https://www.netflix.com/browse');
    nfEtat.url = urlCible;
    if (options.moteur === 'chrome' || options.moteur === 'edge') {
      nfEtat.moteur = options.moteur;
    }
    nfEtat.mode = (options.mode === 'fenetre') ? 'fenetre' : 'encapsule';

    const vueSvod = $('vue-svod');
    if (vueSvod && vueSvod.hidden) {
      const itemMenu = document.querySelector('.item[data-vue="svod"]');
      if (typeof window.vue === 'function') {
        window.vue('svod', itemMenu);
      } else {
        vueSvod.hidden = false;
      }
    }

    const carteGrille = document.querySelector('#vue-svod .svod-carte-principale');
    const lecteur = $('svod-netflix-lecteur');
    if (carteGrille) carteGrille.hidden = true;
    if (lecteur) lecteur.hidden = false;
    majPlaceholderSlot();
    rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);

    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const rect = calculerGeometrieSlot();

    const msgEl = $('nf-drm-msg');
    if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Ouverture de Netflix DRM (' + nfEtat.moteur + ')…'; }

    try {
      const rep = await appelApiDrm('POST', '/drm/netflix/ouvrir', {
        url: urlCible,
        moteur: nfEtat.moteur,
        mode: nfEtat.mode,
        rect: rect || undefined
      });
      if (rep && rep.ok) {
        nfEtat.actif = true;
        nfEtat.moteur = rep.moteur || nfEtat.moteur;
        nfEtat.mode = rep.mode || nfEtat.mode;
        majPlaceholderSlot();
        rendreBadgesDrm(nfEtat.moteur, nfEtat.diag, nfEtat.cfg);
        if (msgEl) {
          msgEl.style.color = '#6ee7b7';
          msgEl.textContent = nfEtat.moteur === 'edge'
            ? '✓ Edge PlayReady SL3000 actif (4K HEVC)'
            : '✓ Chrome Widevine VMP actif';
        }
        setTimeout(() => synchroniserGeometrieNetflix(true, true), 250);
      }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#fca5a5'; msgEl.textContent = 'Erreur DRM : ' + (err.message || err); }
    }
  }

  function masquerNetflixEncapsule() {
    if (!nfEtat.actif || nfEtat.mode !== 'encapsule') return;
    synchroniserGeometrieNetflix(false, true);
  }

  function restaurerNetflixEncapsuleSiActif() {
    const lecteur = $('svod-netflix-lecteur');
    const carteGrille = document.querySelector('#vue-svod .svod-carte-principale');
    if (!nfEtat.actif || nfEtat.mode !== 'encapsule') {
      if (lecteur) lecteur.hidden = true;
      if (carteGrille) carteGrille.hidden = false;
      return;
    }
    if (carteGrille) carteGrille.hidden = true;
    if (lecteur) lecteur.hidden = false;
    majPlaceholderSlot();
    requestAnimationFrame(() => requestAnimationFrame(() => synchroniserGeometrieNetflix(true, true)));
  }

  async function fermerNetflixEncapsule() {
    nfEtat.actif = false;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch (_) {}
    const lecteur = $('svod-netflix-lecteur');
    const carteGrille = document.querySelector('#vue-svod .svod-carte-principale');
    if (lecteur) lecteur.hidden = true;
    if (carteGrille) carteGrille.hidden = false;
    try {
      await appelApiDrm('POST', '/drm/netflix/fermer', {});
    } catch (_) {}
  }

  function initialiserControleurNetflix() {
    const vueSvod = $('vue-svod');
    if (!vueSvod || vueSvod.dataset.nfInit) return;
    vueSvod.dataset.nfInit = '1';

    chargerEtatDrmNetflix(false);
    obtenirJetonDrm();

    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      const a = e.target.closest('a[href]');
      if (!a || a.dataset.nfIgnore === '1') return;
      if (/^https?:\/\/([^/]+\.)?netflix\.com(\/|$)/i.test(a.href)) {
        e.preventDefault();
        e.stopPropagation();
        ouvrirFenetreDrm(a.href, { nom: 'Netflix' });
      }
    });

    const btnSvodChrome = $('btn-svod-moteur-chrome');
    if (btnSvodChrome) btnSvodChrome.addEventListener('click', () => choisirMoteurDrm('chrome'));
    const btnSvodEdge = $('btn-svod-moteur-edge');
    if (btnSvodEdge) btnSvodEdge.addEventListener('click', () => choisirMoteurDrm('edge'));

    const btnAudio = $('btn-svod-reparer-audio');
    if (btnAudio) btnAudio.addEventListener('click', () => reparerAudioDrm());

    const btnMelangeur = $('btn-svod-melangeur-son');
    if (btnMelangeur) {
      btnMelangeur.addEventListener('click', async () => {
        const msgEl = $('svod-drm-msg');
        try {
          await appelApiDrm('POST', '/drm/netflix/ouvrir-reglages-son', {});
          if (msgEl) {
            msgEl.style.color = '#9ca3af';
            msgEl.textContent = 'Mélangeur Windows ouvert (régler Edge sur « Par défaut » si besoin).';
          }
        } catch (err) {
          if (msgEl) { msgEl.style.color = '#fca5a5'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
        }
      });
    }

    [$('btn-svod-maj-widevine'), $('btn-nf-maj-widevine')].forEach((b) => {
      if (b) b.addEventListener('click', () => declencherMajWidevine());
    });

    const contTuiles = $('svod-tuiles-conteneur');
    if (contTuiles) {
      contTuiles.addEventListener('click', (e) => {
        const btnDrm = e.target.closest('[data-drm-fenetre]');
        if (btnDrm) {
          e.preventDefault();
          e.stopPropagation();
          ouvrirFenetreDrm(btnDrm.dataset.drmFenetre || 'https://www.netflix.com/browse', {
            nom: btnDrm.dataset.drmNom || ''
          });
          return;
        }
        const corps = e.target.closest('.svod-tuile-corps');
        const tuile = corps ? corps.closest('.svod-tuile') : null;
        if (corps && tuile) {
          const boutonDrmTuile = tuile.querySelector('[data-drm-fenetre]');
          const boutonOuvrirIciTuile = tuile.querySelector('[data-ouvrir-ici]');
          if (boutonDrmTuile && !boutonOuvrirIciTuile) {
            e.preventDefault();
            e.stopPropagation();
            ouvrirFenetreDrm(boutonDrmTuile.dataset.drmFenetre || 'https://www.netflix.com/browse', {
              nom: boutonDrmTuile.dataset.drmNom || ''
            });
          }
        }
      });
    }

    const btnRetour = $('btn-nf-retour-svod');
    if (btnRetour) btnRetour.addEventListener('click', () => fermerNetflixEncapsule());
    const btnFermer = $('btn-nf-fermer');
    if (btnFermer) btnFermer.addEventListener('click', () => fermerNetflixEncapsule());

    const btnChrome = $('btn-nf-moteur-chrome');
    if (btnChrome) btnChrome.addEventListener('click', () => {
      if (nfEtat.moteur !== 'chrome' || !nfEtat.actif) {
        ouvrirNetflixEncapsule(nfEtat.url, { moteur: 'chrome', mode: nfEtat.mode });
      }
    });
    const btnEdge = $('btn-nf-moteur-edge');
    if (btnEdge) btnEdge.addEventListener('click', () => {
      if (nfEtat.moteur !== 'edge' || !nfEtat.actif) {
        ouvrirNetflixEncapsule(nfEtat.url, { moteur: 'edge', mode: nfEtat.mode });
      }
    });

    const navActions = [
      ['btn-nf-nav-retour', 'retour'],
      ['btn-nf-nav-recharger', 'recharger'],
      ['btn-nf-nav-accueil', 'accueil'],
      ['btn-nf-composants', 'composants']
    ];
    navActions.forEach(([idBtn, act]) => {
      const elBtn = $(idBtn);
      if (elBtn) {
        elBtn.addEventListener('click', () => {
          appelApiDrm('POST', '/drm/netflix/naviguer', { action: act }).catch(() => {});
        });
      }
    });

    const btnBasculerMode = $('btn-nf-basculer-mode');
    if (btnBasculerMode) {
      btnBasculerMode.addEventListener('click', () => {
        nfEtat.mode = (nfEtat.mode === 'fenetre') ? 'encapsule' : 'fenetre';
        majPlaceholderSlot();
        synchroniserGeometrieNetflix(true, true);
      });
    }

    const btnReenc = $('btn-nf-reencapsuler');
    if (btnReenc) {
      btnReenc.addEventListener('click', () => {
        nfEtat.mode = 'encapsule';
        majPlaceholderSlot();
        synchroniserGeometrieNetflix(true, true);
      });
    }

    const btnFs = $('btn-nf-plein-ecran');
    const lecteur = $('svod-netflix-lecteur');
    if (btnFs && lecteur) {
      btnFs.addEventListener('click', async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await lecteur.requestFullscreen();
        } catch (_) {}
      });
    }

    const slot = $('svod-netflix-slot');
    if (slot && typeof ResizeObserver === 'function') {
      nfEtat.observer = new ResizeObserver(() => {
        if (nfEtat.actif && nfEtat.mode === 'encapsule' && !$('vue-svod')?.hidden && !$('svod-netflix-lecteur')?.hidden) {
          synchroniserGeometrieNetflix(true, false);
        }
      });
      nfEtat.observer.observe(slot);
    }

    window.addEventListener('resize', () => {
      if (nfEtat.actif && nfEtat.mode === 'encapsule' && !$('vue-svod')?.hidden && !$('svod-netflix-lecteur')?.hidden) {
        synchroniserGeometrieNetflix(true, false);
      }
    });

    document.addEventListener('scroll', () => {
      if (nfEtat.actif && nfEtat.mode === 'encapsule' && !$('vue-svod')?.hidden && !$('svod-netflix-lecteur')?.hidden) {
        synchroniserGeometrieNetflix(true, false);
      }
    }, { capture: true, passive: true });

    document.addEventListener('visibilitychange', () => {
      if (!nfEtat.actif || nfEtat.mode !== 'encapsule') return;
      const visible = !document.hidden && !$('vue-svod')?.hidden && !$('svod-netflix-lecteur')?.hidden;
      synchroniserGeometrieNetflix(visible, true);
    });

    window.addEventListener('beforeunload', () => {
      if (nfEtat.actif && nfEtat.jetonMem) {
        try {
          fetch(BASE_SVC_DRM + '/drm/netflix/geometrie', {
            method: 'POST',
            keepalive: true,
            headers: { 'X-Jeton-Page': nfEtat.jetonMem, 'Content-Type': 'application/json' },
            body: JSON.stringify({ visible: false })
          });
        } catch (_) {}
      }
    });
  }

  window.ouvrirFenetreDrm = ouvrirFenetreDrm;
  window.ouvrirNetflixEncapsule = function (url, opts) { return ouvrirFenetreDrm(url, opts); };
  window.masquerNetflixEncapsule = masquerNetflixEncapsule;
  window.restaurerNetflixEncapsuleSiActif = restaurerNetflixEncapsuleSiActif;
  window.fermerNetflixEncapsule = fermerNetflixEncapsule;

  // --- Initialisation globale de la vue S-VOD ---
  function initialiserVueSvod() {
    initialiserControleurNetflix();
    chargerEtatDrmNetflix(false);
    rendreGrilleSvod();

    const btnCfg = $('btn-cfg-svod');
    const tiroir = $('tiroir-cfg-svod');

    if (btnCfg && tiroir && !btnCfg.dataset.init) {
      btnCfg.dataset.init = '1';

      btnCfg.addEventListener('click', (e) => {
        e.stopPropagation();
        const ouvrir = tiroir.hidden;
        tiroir.hidden = !ouvrir;
        btnCfg.classList.toggle('actif', ouvrir);
        if (ouvrir) {
          rendreTiroirCfgSvod();
          initialiserFormulaireAjoutSvod();
        }
      });

      const btnResetVis = $('btn-reset-vis-svod');
      if (btnResetVis) {
        btnResetVis.addEventListener('click', () => {
          const toutes = obtenirToutesPlateformes();
          const tousIds = toutes.map((p) => p.id);
          sauverJson(CLE_ACTIVES, tousIds);
          rendreTiroirCfgSvod();
          rendreGrilleSvod();
        });
      }

      const btnMasquerTout = $('btn-masquer-tout-svod');
      if (btnMasquerTout) {
        btnMasquerTout.addEventListener('click', () => {
          sauverJson(CLE_ACTIVES, []);
          rendreTiroirCfgSvod();
          rendreGrilleSvod();
        });
      }

      const btnResetOrdre = $('btn-reset-ordre-svod');
      if (btnResetOrdre) {
        btnResetOrdre.addEventListener('click', () => {
          try { localStorage.removeItem(CLE_ORDRE); } catch (_) {}
          rendreTiroirCfgSvod();
          rendreGrilleSvod();
        });
      }

      // Fermer le tiroir au clic extérieur
      document.addEventListener('click', (e) => {
        if (!tiroir.hidden && !tiroir.contains(e.target) && !btnCfg.contains(e.target)) {
          tiroir.hidden = true;
          btnCfg.classList.remove('actif');
        }
      });
    }
  }

  // Rendre la fonction accessible globalement pour accueil.js
  window.initialiserVueSvod = initialiserVueSvod;

  // Démarrer dès que le DOM est prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiserVueSvod);
  } else {
    initialiserVueSvod();
  }
})();
