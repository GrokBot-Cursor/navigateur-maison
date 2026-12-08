// ==============================================================================
// Volets Social & Communication (Navigateur Maison)
// - Volet Social : Facebook, Instagram, TikTok, X, YouTube, LinkedIn, etc.
// - Volet Communication : WhatsApp Web, Discord, Telegram, Messenger, Meet, etc.
// - Ajout, suppression (tout service + Annuler) et déplacement (Drag & Drop)
// - Module "Passer un appel depuis le navigateur" (Audio/Vidéo WebRTC, WhatsApp,
//   Téléphone PC tel:, Meet, Discord, clavier numérique, récents, test Micro/Cam)
// ==============================================================================

(function () {
  'use strict';

  const CLE_SOCIAL = 'nm_social_services_v1';
  const CLE_COMM = 'nm_comm_services_v1';
  const CLE_RECENTS = 'nm_comm_recents_v1';

  const $ = (id) => document.getElementById(id);

  function echapper(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function svgLogo(fond, contenuSvg) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${fond}"/>${contenuSvg}</svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function lireJson(cle, defaut) {
    try {
      const brut = localStorage.getItem(cle);
      return brut ? JSON.parse(brut) : defaut;
    } catch (_) {
      return defaut;
    }
  }

  function sauverJson(cle, val) {
    try {
      localStorage.setItem(cle, JSON.stringify(val));
    } catch (_) {}
  }

  // --- Listes par défaut (logos SVG embarqués nets même hors ligne) ---
  const SOCIAL_DEFAUT = [
    {
      id: 'facebook',
      nom: 'Facebook',
      url: 'https://www.facebook.com',
      categorie: 'Réseau social',
      couleur: '#1877f2',
      logo: svgLogo('#1877f2', '<path d="M36 52V35h6l1-7h-7v-4.5c0-2 .6-3.5 3.6-3.5H43v-6.3c-.6-.1-2.8-.3-5.2-.3-5.1 0-8.6 3.1-8.6 8.8V28H23v7h6.2v17H36z" fill="#fff"/>'),
      description: 'Fil d’actualité, groupes, pages et événements',
      actif: true
    },
    {
      id: 'instagram',
      nom: 'Instagram',
      url: 'https://www.instagram.com',
      categorie: 'Photo & Vidéo',
      couleur: '#e4405f',
      logo: svgLogo('#e4405f', '<rect x="16" y="16" width="32" height="32" rx="9" fill="none" stroke="#fff" stroke-width="4"/><circle cx="32" cy="32" r="7.5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="42.5" cy="21.5" r="2.3" fill="#fff"/>'),
      description: 'Publications, Reels, Stories et messagerie Direct',
      actif: true
    },
    {
      id: 'tiktok',
      nom: 'TikTok',
      url: 'https://www.tiktok.com',
      categorie: 'Vidéo courte',
      couleur: '#fe2c55',
      logo: svgLogo('#111111', '<path d="M39 14c1.2 4.6 4.4 7.7 9 8.2v5.4c-3.3.1-6.4-.9-9-2.8V38c0 6.8-5.2 12-12 12s-12-5.2-12-12 5.2-12 12-12c.8 0 1.6.1 2.4.3v5.7c-.7-.3-1.5-.5-2.4-.5-3.6 0-6.4 2.8-6.4 6.5s2.8 6.5 6.4 6.5c3.8 0 6.4-2.6 6.4-6.9V14H39z" fill="#fff"/>'),
      description: 'Vidéos courtes, créateurs et lives',
      actif: true
    },
    {
      id: 'x',
      nom: '𝕏 (Twitter)',
      url: 'https://x.com',
      categorie: 'Actualités & Posts',
      couleur: '#ffffff',
      logo: svgLogo('#0f1419', '<path d="M18 16h7.5l8.2 11.4L43.2 16H48L36 30.2 49 48h-7.5l-9-12.5L21.8 48H17l13-15.2L18 16zm4.5 2.8l18.3 26.4h3.1L25.6 18.8h-3.1z" fill="#fff"/>'),
      description: 'Posts en direct, discussions et tendances',
      actif: true
    },
    {
      id: 'youtube',
      nom: 'YouTube',
      url: 'https://www.youtube.com',
      categorie: 'Vidéo',
      couleur: '#ff0000',
      logo: svgLogo('#ff0000', '<polygon points="26,21 45,32 26,43" fill="#fff"/>'),
      description: 'Chaînes, abonnements, Shorts et directs',
      actif: true
    },
    {
      id: 'linkedin',
      nom: 'LinkedIn',
      url: 'https://www.linkedin.com',
      categorie: 'Professionnel',
      couleur: '#0a66c2',
      logo: svgLogo('#0a66c2', '<circle cx="21" cy="21" r="3.2" fill="#fff"/><rect x="18" y="27" width="6" height="19" rx="1" fill="#fff"/><path d="M29 27h5.6v2.7h.1c.8-1.5 2.7-3.1 5.6-3.1 6 0 7.1 3.9 7.1 9V46h-6v-9.1c0-2.2 0-5-3-5s-3.5 2.4-3.5 4.8V46h-6V27z" fill="#fff"/>'),
      description: 'Réseau professionnel, articles et offres d’emploi',
      actif: true
    },
    {
      id: 'reddit',
      nom: 'Reddit',
      url: 'https://www.reddit.com',
      categorie: 'Communautés',
      couleur: '#ff4500',
      logo: svgLogo('#ff4500', '<ellipse cx="32" cy="36" rx="15" ry="11" fill="#fff"/><circle cx="26.5" cy="35.5" r="2.2" fill="#ff4500"/><circle cx="37.5" cy="35.5" r="2.2" fill="#ff4500"/><path d="M27 41c2 1.8 8 1.8 10 0" fill="none" stroke="#ff4500" stroke-width="2.2" stroke-linecap="round"/><path d="M32 25l3.5-8 6.5 1.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="44" cy="19" r="3" fill="#fff"/>'),
      description: 'Forums thématiques, actualités et échanges',
      actif: true
    },
    {
      id: 'pinterest',
      nom: 'Pinterest',
      url: 'https://www.pinterest.fr',
      categorie: 'Inspiration',
      couleur: '#e60023',
      logo: svgLogo('#e60023', '<path d="M32.4 15c-8.8 0-14 5.8-14 12.1 0 3 1.7 6.7 4.4 7.9.4.2.7 0 .8-.5l.6-2.5c.1-.3 0-.5-.2-.8-.9-1.1-1.5-2.8-1.5-4.7 0-4.6 3.5-9 9.3-9 5 0 8.5 3.4 8.5 8.1 0 5.4-2.8 9.2-6.4 9.2-2 0-3.5-1.6-3-3.6.6-2.4 1.7-5 1.7-6.7 0-1.6-.9-2.9-2.6-2.9-2.1 0-3.7 2.1-3.7 5 0 1.8.6 3 .6 3l-2.5 10.5c-.7 3.1-.1 7 0 7.3h.4c.2-.3 2.7-3.4 3.5-6.5l1.3-4.9c.7 1.3 2.7 2.4 4.8 2.4 6.3 0 10.9-5.7 10.9-12.8C45.3 20.6 40 15 32.4 15z" fill="#fff"/>'),
      description: 'Idées créatives, déco, recettes et tableaux',
      actif: true
    },
    {
      id: 'threads',
      nom: 'Threads',
      url: 'https://www.threads.net',
      categorie: 'Discussions',
      couleur: '#ffffff',
      logo: svgLogo('#111111', '<text x="32" y="43" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-weight="800" font-size="34">@</text>'),
      description: 'Discussions publiques et fils rapides',
      actif: true
    },
    {
      id: 'bluesky',
      nom: 'Bluesky',
      url: 'https://bsky.app',
      categorie: 'Réseau social',
      couleur: '#0085ff',
      logo: svgLogo('#0085ff', '<path d="M32 32c-3.8-7.4-11.2-13.2-15.6-15.4-1.8-.9-3.4.3-3.4 2.7 0 1.9 1.2 13.7 1.9 15.8 2.2 6.8 9.4 9 16.3 7.8-8.2 1.4-14.6 5-7 12.2 7.2 6.8 11.4-4 13.4-9.1 2 5.1 6.2 15.9 13.4 9.1 7.6-7.2 1.2-10.8-7-12.2 6.9 1.2 14.1-1 16.3-7.8.7-2.1 1.9-13.9 1.9-15.8 0-2.4-1.6-3.6-3.4-2.7C43.2 18.8 35.8 24.6 32 32z" transform="scale(0.84) translate(6,6)" fill="#fff"/>'),
      description: 'Réseau décentralisé et fils d’actualité',
      actif: true
    }
  ];

  const COMM_DEFAUT = [
    {
      id: 'whatsapp',
      nom: 'WhatsApp Web',
      url: 'https://web.whatsapp.com',
      categorie: 'Messagerie & Appels',
      couleur: '#25d366',
      appelWeb: true,
      logo: svgLogo('#25d366', '<path d="M32 15c-9.4 0-17 7.4-17 16.5 0 3 .8 5.9 2.3 8.4L15 49l9.4-2.4c2.4 1.3 5 1.9 7.6 1.9 9.4 0 17-7.4 17-16.5S41.4 15 32 15zm8.8 22.8c-.4 1.1-2 2-2.8 2.1-.7.1-1.6.2-2.6-.2-.7-.2-1.6-.5-2.7-1-4.8-2.1-7.9-7-8.1-7.3-.2-.3-1.9-2.6-1.9-4.9 0-2.3 1.2-3.5 1.6-4 .4-.5.9-.6 1.2-.6h.9c.3 0 .7-.1 1 .8.4.9 1.3 3.2 1.4 3.4.1.2.2.5 0 .8-.2.3-.3.5-.5.8-.3.3-.5.6-.7.8-.2.2-.5.5-.2 1 .3.5 1.3 2.1 2.8 3.5 1.9 1.7 3.6 2.3 4.1 2.5.5.2.8.2 1.1-.1.3-.3 1.2-1.4 1.6-1.9.3-.5.7-.4 1.2-.2.5.2 3.1 1.4 3.6 1.7.5.3.9.4 1 .7.1.2.1 1.4-.3 2.5z" fill="#fff"/>'),
      description: 'Messages, vocaux et appels WhatsApp sur le Web',
      actif: true
    },
    {
      id: 'discord',
      nom: 'Discord',
      url: 'https://discord.com/app',
      categorie: 'Vocal, Vidéo & Chat',
      couleur: '#5865f2',
      appelWeb: true,
      logo: svgLogo('#5865f2', '<path d="M44.5 21.5a24 24 0 0 0-5.9-1.9l-.8 1.6a22 22 0 0 0-11.6 0l-.8-1.6a24 24 0 0 0-5.9 1.9c-3.8 5.7-4.8 11.2-4.3 16.6a24 24 0 0 0 7.2 3.6l1.5-2.4c-1.1-.4-2.1-.9-3-1.5l.8-.6a17.5 17.5 0 0 0 20.6 0l.8.6c-.9.6-1.9 1.1-3 1.5l1.5 2.4a24 24 0 0 0 7.2-3.6c.6-6.2-1-11.7-4.3-16.6zM26.5 35c-1.4 0-2.6-1.3-2.6-2.9s1.2-2.9 2.6-2.9 2.6 1.3 2.6 2.9-1.1 2.9-2.6 2.9zm11 0c-1.4 0-2.6-1.3-2.6-2.9s1.2-2.9 2.6-2.9 2.6 1.3 2.6 2.9-1.1 2.9-2.6 2.9z" fill="#fff"/>'),
      description: 'Salons vocaux, appels privés, partage d’écran et serveurs',
      actif: true
    },
    {
      id: 'telegram',
      nom: 'Telegram Web',
      url: 'https://web.telegram.org',
      categorie: 'Messagerie & Appels',
      couleur: '#26a5e4',
      appelWeb: true,
      logo: svgLogo('#26a5e4', '<path d="M47.5 17.5L14.8 30.1c-2.2.9-2.2 2.2-.4 2.7l8.4 2.6 19.4-12.2c.9-.6 1.8-.3 1.1.4L27.6 37.8l-.6 8.8c.9 0 1.3-.4 1.8-.9l4.3-4.1 8.8 6.5c1.6.9 2.8.4 3.2-1.5l5.8-27.2c.6-2.4-.9-3.5-3.4-1.9z" transform="scale(0.92) translate(2,2)" fill="#fff"/>'),
      description: 'Messagerie chiffrée, canaux et appels audio',
      actif: true
    },
    {
      id: 'messenger',
      nom: 'Messenger',
      url: 'https://www.messenger.com',
      categorie: 'Messagerie & Appels',
      couleur: '#0084ff',
      appelWeb: true,
      logo: svgLogo('#0084ff', '<path d="M32 14c-9.9 0-18 7.5-18 16.8 0 5.3 2.6 10 6.8 13.1V50l6.2-3.4c1.6.5 3.3.7 5 .7 9.9 0 18-7.5 18-16.8S41.9 14 32 14zm1.8 22.5l-4.6-4.9-9 4.9 9.9-10.5 4.7 4.9 8.9-4.9-9.9 10.5z" fill="#fff"/>'),
      description: 'Discussions instantanées et appels vidéo Facebook',
      actif: true
    },
    {
      id: 'meet',
      nom: 'Google Meet',
      url: 'https://meet.google.com',
      categorie: 'Visio & Appels',
      couleur: '#00ac47',
      appelWeb: true,
      logo: svgLogo('#00ac47', '<rect x="14" y="21" width="24" height="22" rx="4" fill="#fff"/><polygon points="40,28 50,21 50,43 40,36" fill="#fff"/>'),
      description: 'Appels vidéo et réunions en 1 clic dans le navigateur',
      actif: true
    },
    {
      id: 'jitsi',
      nom: 'Jitsi Meet',
      url: 'https://meet.jit.si',
      categorie: 'Appel instantané',
      couleur: '#1d76ba',
      appelWeb: true,
      logo: svgLogo('#1d76ba', '<path d="M22 22a10 10 0 0 1 20 0v8a10 10 0 0 1-20 0v-8z" fill="none" stroke="#fff" stroke-width="4"/><circle cx="32" cy="24" r="3.5" fill="#fff"/><path d="M20 39c3.5 4 8 6 12 6s8.5-2 12-6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>'),
      description: 'Appels audio et vidéo gratuits sans inscription',
      actif: true
    },
    {
      id: 'signal',
      nom: 'Signal',
      url: 'https://signal.org',
      categorie: 'Messagerie privée',
      couleur: '#3a76f0',
      appelWeb: false,
      logo: svgLogo('#3a76f0', '<circle cx="32" cy="31" r="14" fill="none" stroke="#fff" stroke-width="3.2" stroke-dasharray="6 4"/><circle cx="32" cy="31" r="8.5" fill="#fff"/><polygon points="24,40 20,47 28,43" fill="#fff"/>'),
      description: 'Communication privée et chiffrement de bout en bout',
      actif: true
    },
    {
      id: 'teams',
      nom: 'Microsoft Teams',
      url: 'https://teams.live.com',
      categorie: 'Visio & Appels',
      couleur: '#6264a7',
      appelWeb: true,
      logo: svgLogo('#6264a7', '<rect x="17" y="23" width="22" height="20" rx="4" fill="#fff"/><path d="M24 29h8M28 29v10" stroke="#6264a7" stroke-width="3" stroke-linecap="round"/><circle cx="43" cy="22" r="4" fill="#fff"/><path d="M40 28h7a3 3 0 0 1 3 3v8h-6" fill="#fff"/>'),
      description: 'Appels audio, visio et réunions Teams sur le Web',
      actif: true
    }
  ];

  // --- Gestionnaire générique d'un volet (Social ou Communication) ---
  function creerGestionnaireVolet(cfg) {
    let dernierSupprime = null; // { item, index }
    let logoB64Nouveau = '';
    let dragIdEnCours = '';

    function clonerDefaut() {
      return cfg.defaut.map((it) => Object.assign({}, it));
    }

    function obtenirListe() {
      const brut = lireJson(cfg.cleStorage, null);
      if (Array.isArray(brut)) {
        return brut.filter((x) => x && x.id && x.nom && x.url);
      }
      const init = clonerDefaut();
      sauverJson(cfg.cleStorage, init);
      return init;
    }

    function sauverListe(liste) {
      sauverJson(cfg.cleStorage, liste);
    }

    function afficherBandeauUndo(nomSupprime) {
      const bandeau = $(cfg.ids.undoBandeau);
      const texte = $(cfg.ids.undoTexte);
      if (!bandeau || !texte) return;
      texte.textContent = `« ${nomSupprime} » supprimé.`;
      bandeau.hidden = false;
    }

    function masquerBandeauUndo() {
      const bandeau = $(cfg.ids.undoBandeau);
      if (bandeau) bandeau.hidden = true;
    }

    function supprimerService(id) {
      const liste = obtenirListe();
      const idx = liste.findIndex((x) => x.id === id);
      if (idx < 0) return;
      const retire = liste.splice(idx, 1)[0];
      dernierSupprime = { item: retire, index: idx };
      sauverListe(liste);
      afficherBandeauUndo(retire.nom);
      rendreGrille();
      rendreTiroirCfg();
    }

    function annulerSuppression() {
      if (!dernierSupprime || !dernierSupprime.item) return;
      const liste = obtenirListe();
      const deja = liste.some((x) => x.id === dernierSupprime.item.id);
      if (!deja) {
        const pos = Math.max(0, Math.min(liste.length, dernierSupprime.index));
        liste.splice(pos, 0, dernierSupprime.item);
        sauverListe(liste);
      }
      dernierSupprime = null;
      masquerBandeauUndo();
      rendreGrille();
      rendreTiroirCfg();
    }

    function rendreGrille() {
      const conteneur = $(cfg.ids.grille);
      if (!conteneur) return;

      const liste = obtenirListe();
      const visibles = liste.filter((x) => x.actif !== false);

      if (visibles.length === 0) {
        conteneur.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 40px 18px; background: #16181c; border: 1px dashed #2f3336; border-radius: 12px;">
            <div style="font-size: 32px; margin-bottom: 8px;">${echapper(cfg.iconeVide)}</div>
            <h3 style="margin: 0 0 6px 0; color: #fff; font-size: 15.5px;">Aucun service affiché dans ${echapper(cfg.titre)}</h3>
            <p class="doux" style="margin: 0 0 14px 0; font-size: 13px;">Ajoutez un service ou réaffichez les services par défaut.</p>
            <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
              <button type="button" class="pilule claire" data-sc-action="reinit" style="padding:7px 15px; font-weight:700;">↺ Rétablir par défaut</button>
              <button type="button" class="pilule" data-sc-action="ouvrir-ajout" style="padding:7px 15px; font-weight:700;">➕ Ajouter un service</button>
            </div>
          </div>
        `;
        conteneur.querySelector('[data-sc-action="reinit"]')?.addEventListener('click', () => {
          dernierSupprime = null;
          masquerBandeauUndo();
          sauverListe(clonerDefaut());
          rendreGrille();
          rendreTiroirCfg();
        });
        conteneur.querySelector('[data-sc-action="ouvrir-ajout"]')?.addEventListener('click', ouvrirTiroirAjout);
        return;
      }

      let html = '';
      visibles.forEach((p) => {
        const logoSrc = p.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(p.url)}&sz=128`;
        const cat = p.categorie || cfg.categorieDefaut;
        const desc = p.description || p.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '');
        const badgeAppel = (cfg.avecBadgeAppel && p.appelWeb)
          ? '<span class="sc-badge-appel" title="Supporte les appels audio/vidéo web">📞 Appel</span>'
          : '';

        html += `
          <div class="svod-tuile sc-tuile" data-sc-id="${echapper(p.id)}" draggable="true">
            <div class="svod-tuile-entete">
              <span class="svod-drag-poignee" title="Glisser pour déplacer ce service">⋮⋮</span>
              <div class="sc-entete-droite">
                ${badgeAppel}
                <span class="svod-badge-cat">${echapper(cat)}</span>
                <button type="button" class="sc-btn-tuile-suppr" data-sc-suppr="${echapper(p.id)}" title="Supprimer ${echapper(p.nom)}" aria-label="Supprimer ${echapper(p.nom)}">✕</button>
              </div>
            </div>

            <a href="${echapper(p.url)}" target="_blank" rel="noopener" class="svod-tuile-corps" title="Ouvrir ${echapper(p.nom)} dans un onglet">
              <div class="svod-logo-cadre" style="border-color: ${echapper(p.couleur || 'rgba(255,255,255,0.16)')};">
                <img src="${echapper(logoSrc)}" alt="${echapper(p.nom)}" class="svod-logo-img" onerror="this.onerror=null; this.src='icones/icone-96.png';" loading="lazy">
              </div>
              <div class="svod-tuile-infos">
                <h4 class="svod-tuile-nom">${echapper(p.nom)}</h4>
                <p class="svod-tuile-desc">${echapper(desc)}</p>
              </div>
            </a>

            <div class="svod-tuile-actions">
              <span class="svod-tag-fenetre" title="Ouverture dans une fenêtre/onglet du navigateur">Fenêtre navigateur</span>
              <a href="${echapper(p.url)}" target="_blank" rel="noopener" class="pilule claire svod-btn-visiter" title="Ouvrir dans un nouvel onglet">
                Visiter ↗
              </a>
            </div>
          </div>
        `;
      });

      conteneur.innerHTML = html;

      conteneur.querySelectorAll('[data-sc-suppr]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          supprimerService(btn.dataset.scSuppr);
        });
      });

      brancherDragDropTuiles(conteneur);
    }

    function enregistrerOrdreDom(conteneur) {
      const idsVisibles = Array.from(conteneur.querySelectorAll('.sc-tuile')).map((el) => el.dataset.scId);
      const liste = obtenirListe();
      const mapListe = new Map(liste.map((it) => [it.id, it]));
      const nouvelOrdre = [];
      idsVisibles.forEach((id) => {
        if (mapListe.has(id)) {
          nouvelOrdre.push(mapListe.get(id));
          mapListe.delete(id);
        }
      });
      // Conserver les éventuels services masqués à la fin
      mapListe.forEach((it) => nouvelOrdre.push(it));
      sauverListe(nouvelOrdre);
      rendreTiroirCfg();
    }

    function brancherDragDropTuiles(conteneur) {
      let tuileEnCours = null;
      conteneur.querySelectorAll('.sc-tuile').forEach((tuile) => {
        tuile.addEventListener('dragstart', (e) => {
          if (e.target.closest('button, a, input, select')) {
            e.preventDefault();
            return;
          }
          tuileEnCours = tuile;
          dragIdEnCours = tuile.dataset.scId || '';
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', dragIdEnCours);
          }
          tuile.classList.add('svod-tuile-en-glissement');
        });

        tuile.addEventListener('dragend', () => {
          tuile.classList.remove('svod-tuile-en-glissement');
          conteneur.querySelectorAll('.svod-tuile-survol').forEach((el) => el.classList.remove('svod-tuile-survol'));
          tuileEnCours = null;
          dragIdEnCours = '';
          enregistrerOrdreDom(conteneur);
        });

        tuile.addEventListener('dragover', (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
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
          if (!tuileEnCours && dragIdEnCours) {
            tuileEnCours = conteneur.querySelector(`.sc-tuile[data-sc-id="${CSS.escape(dragIdEnCours)}"]`);
          }
          if (tuileEnCours && tuileEnCours !== tuile) {
            const rect = tuile.getBoundingClientRect();
            const apres = e.clientX > (rect.left + rect.width / 2);
            conteneur.insertBefore(tuileEnCours, apres ? tuile.nextSibling : tuile);
            enregistrerOrdreDom(conteneur);
          }
        });
      });
    }

    function rendreTiroirCfg() {
      const listeEl = $(cfg.ids.cfgListe);
      if (!listeEl) return;

      const liste = obtenirListe();
      if (!liste.length) {
        listeEl.innerHTML = '<div class="doux petit" style="padding:8px;">Aucun service enregistré. Utilisez le formulaire ci-dessous ou « Réinitialiser par défaut ».</div>';
        return;
      }

      let html = '';
      liste.forEach((p) => {
        const coche = p.actif !== false ? 'checked' : '';
        const logoSrc = p.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(p.url)}&sz=64`;
        html += `
          <div class="svod-cfg-item" data-cfg-id="${echapper(p.id)}">
            <label class="svod-cfg-label" title="${echapper(p.url)}">
              <input type="checkbox" class="sc-cfg-cb" data-id="${echapper(p.id)}" ${coche}>
              <img src="${echapper(logoSrc)}" alt="" class="svod-cfg-mini-logo" onerror="this.src='icones/icone-32.png';">
              <span class="svod-cfg-nom">${echapper(p.nom)}</span>
              <span class="svod-cfg-cat-badge">${echapper(p.categorie || cfg.categorieDefaut)}</span>
            </label>
            <button type="button" class="svod-btn-suppr-plat sc-cfg-suppr" data-suppr-id="${echapper(p.id)}" title="Supprimer ${echapper(p.nom)}" aria-label="Supprimer ${echapper(p.nom)}">🗑️</button>
          </div>
        `;
      });

      listeEl.innerHTML = html;

      listeEl.querySelectorAll('.sc-cfg-cb').forEach((cb) => {
        cb.addEventListener('change', () => {
          const cur = obtenirListe();
          const item = cur.find((x) => x.id === cb.dataset.id);
          if (item) {
            item.actif = Boolean(cb.checked);
            sauverListe(cur);
            rendreGrille();
          }
        });
      });

      listeEl.querySelectorAll('.sc-cfg-suppr').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          supprimerService(btn.dataset.supprId);
        });
      });
    }

    function initialiserFormulaireAjout() {
      const inputNom = $(cfg.ids.inNom);
      const inputUrl = $(cfg.ids.inUrl);
      const selectCat = $(cfg.ids.inCat);
      const inputDesc = $(cfg.ids.inDesc);
      const inputLogoUrl = $(cfg.ids.inLogoUrl);
      const dropZone = $(cfg.ids.dropLogo);
      const inputFile = $(cfg.ids.inLogoFile);
      const apercuCont = $(cfg.ids.apercuWrap);
      const apercuImg = $(cfg.ids.apercuImg);
      const chkAppel = cfg.ids.inAppel ? $(cfg.ids.inAppel) : null;
      const btnAjouter = $(cfg.ids.btnAjouter);
      const msgStatut = $(cfg.ids.ajoutStatut);

      if (!btnAjouter || btnAjouter.dataset.init) return;
      btnAjouter.dataset.init = '1';

      function majApercu(src) {
        if (!apercuCont || !apercuImg) return;
        if (src) {
          apercuImg.src = src;
          apercuCont.style.display = 'flex';
        } else {
          apercuCont.style.display = 'none';
        }
      }

      function afficherMsg(txt, err) {
        if (!msgStatut) return;
        msgStatut.style.display = 'block';
        msgStatut.textContent = txt;
        msgStatut.style.color = err ? '#ef4444' : '#00ba7c';
        setTimeout(() => {
          if (msgStatut) msgStatut.style.display = 'none';
        }, 4200);
      }

      function traiterFichier(file) {
        if (!file || !file.type || !file.type.startsWith('image/')) {
          afficherMsg('Veuillez choisir une image valide (PNG, JPG, SVG, WebP).', true);
          return;
        }
        if (file.size > 2 * 1024 * 1024) {
          afficherMsg('Image trop volumineuse (2 Mo maximum).', true);
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          logoB64Nouveau = String((ev && ev.target && ev.target.result) || '');
          majApercu(logoB64Nouveau);
          if (inputLogoUrl) inputLogoUrl.value = '';
        };
        reader.readAsDataURL(file);
      }

      if (dropZone && inputFile) {
        dropZone.addEventListener('click', () => inputFile.click());
        inputFile.addEventListener('change', () => {
          if (inputFile.files && inputFile.files[0]) traiterFichier(inputFile.files[0]);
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
            traiterFichier(e.dataTransfer.files[0]);
          }
        });
      }

      if (inputLogoUrl) {
        inputLogoUrl.addEventListener('input', () => {
          const u = inputLogoUrl.value.trim();
          if (u) {
            logoB64Nouveau = '';
            majApercu(u);
          } else if (!logoB64Nouveau) {
            majApercu('');
          }
        });
      }

      if (inputUrl) {
        inputUrl.addEventListener('blur', () => {
          if (!logoB64Nouveau && (!inputLogoUrl || !inputLogoUrl.value.trim()) && inputUrl.value.trim()) {
            try {
              const brute = inputUrl.value.trim();
              const parsed = new URL(/^https?:\/\//i.test(brute) ? brute : ('https://' + brute));
              if (parsed.hostname) {
                majApercu(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=128`);
              }
            } catch (_) {}
          }
        });
      }

      btnAjouter.addEventListener('click', () => {
        const nom = (inputNom ? inputNom.value : '').trim();
        let urlBrute = (inputUrl ? inputUrl.value : '').trim();
        const cat = (selectCat ? selectCat.value : cfg.categorieDefaut) || cfg.categorieDefaut;
        const desc = (inputDesc ? inputDesc.value : '').trim();

        if (!nom) {
          afficherMsg('Veuillez indiquer le nom du service.', true);
          if (inputNom) inputNom.focus();
          return;
        }
        if (!urlBrute) {
          afficherMsg('Veuillez indiquer l’adresse Web (URL).', true);
          if (inputUrl) inputUrl.focus();
          return;
        }
        if (!/^https?:\/\//i.test(urlBrute)) {
          urlBrute = 'https://' + urlBrute;
        }

        let urlValide;
        try {
          urlValide = new URL(urlBrute);
          if (urlValide.protocol !== 'http:' && urlValide.protocol !== 'https:') {
            throw new Error('Protocole non autorisé');
          }
        } catch (_) {
          afficherMsg('Adresse URL invalide (exemple : https://mastodon.social).', true);
          if (inputUrl) inputUrl.focus();
          return;
        }

        let logoFinal = logoB64Nouveau || (inputLogoUrl ? inputLogoUrl.value.trim() : '');
        if (!logoFinal) {
          logoFinal = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(urlValide.hostname)}&sz=128`;
        }

        const id = 'sc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
        const nouveau = {
          id,
          nom,
          url: urlValide.href,
          categorie: cat,
          couleur: '#1d9bf0',
          logo: logoFinal,
          description: desc || urlValide.hostname.replace(/^www\./, ''),
          actif: true,
          appelWeb: chkAppel ? Boolean(chkAppel.checked) : false
        };

        const cur = obtenirListe();
        cur.push(nouveau);
        sauverListe(cur);

        if (inputNom) inputNom.value = '';
        if (inputUrl) inputUrl.value = '';
        if (inputDesc) inputDesc.value = '';
        if (inputLogoUrl) inputLogoUrl.value = '';
        logoB64Nouveau = '';
        majApercu('');

        afficherMsg(`✅ « ${nom} » ajouté avec succès !`, false);
        rendreTiroirCfg();
        rendreGrille();
      });
    }

    function ouvrirTiroirAjout() {
      const tiroir = $(cfg.ids.tiroir);
      const btnCfg = $(cfg.ids.btnCfg);
      if (!tiroir) return;
      tiroir.hidden = false;
      if (btnCfg) btnCfg.classList.add('actif');
      rendreTiroirCfg();
      initialiserFormulaireAjout();
      const inputNom = $(cfg.ids.inNom);
      if (inputNom) {
        inputNom.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => inputNom.focus(), 120);
      }
    }

    function initialiser() {
      rendreGrille();

      const btnCfg = $(cfg.ids.btnCfg);
      const btnHautAjouter = $(cfg.ids.btnHautAjouter);
      const tiroir = $(cfg.ids.tiroir);
      const btnUndo = $(cfg.ids.btnUndo);
      const btnResetVis = $(cfg.ids.btnResetVis);
      const btnReinitDefaut = $(cfg.ids.btnReinitDefaut);

      if (btnHautAjouter && !btnHautAjouter.dataset.init) {
        btnHautAjouter.dataset.init = '1';
        btnHautAjouter.addEventListener('click', (e) => {
          e.stopPropagation();
          ouvrirTiroirAjout();
        });
      }

      if (btnUndo && !btnUndo.dataset.init) {
        btnUndo.dataset.init = '1';
        btnUndo.addEventListener('click', annulerSuppression);
      }

      if (btnCfg && tiroir && !btnCfg.dataset.init) {
        btnCfg.dataset.init = '1';
        btnCfg.addEventListener('click', (e) => {
          e.stopPropagation();
          const ouvrir = tiroir.hidden;
          tiroir.hidden = !ouvrir;
          btnCfg.classList.toggle('actif', ouvrir);
          if (ouvrir) {
            rendreTiroirCfg();
            initialiserFormulaireAjout();
          }
        });

        if (btnResetVis) {
          btnResetVis.addEventListener('click', () => {
            const cur = obtenirListe().map((x) => Object.assign({}, x, { actif: true }));
            sauverListe(cur);
            rendreTiroirCfg();
            rendreGrille();
          });
        }

        if (btnReinitDefaut) {
          btnReinitDefaut.addEventListener('click', () => {
            dernierSupprime = null;
            masquerBandeauUndo();
            sauverListe(clonerDefaut());
            rendreTiroirCfg();
            rendreGrille();
          });
        }

        document.addEventListener('click', (e) => {
          if (!tiroir.hidden && !tiroir.contains(e.target) && !btnCfg.contains(e.target) && (!btnHautAjouter || !btnHautAjouter.contains(e.target))) {
            tiroir.hidden = true;
            btnCfg.classList.remove('actif');
          }
        });
      }
    }

    return { initialiser, obtenirListe, recharger: () => { rendreGrille(); rendreTiroirCfg(); } };
  }

  // --- Module « Passer un appel depuis le navigateur » ---
  function normaliserNumeroTelephone(brut) {
    const net = String(brut || '').trim().replace(/[\s.\-()]/g, '');
    if (!net) return { affichage: '', e164: '', waDigits: '', estNumero: false };
    let e164 = net;
    if (/^00\d{6,}$/.test(net)) {
      e164 = '+' + net.slice(2);
    } else if (/^0[1-9]\d{8}$/.test(net)) {
      e164 = '+33' + net.slice(1);
    } else if (/^\+\d{6,15}$/.test(net)) {
      e164 = net;
    } else if (!/^\+?\d{5,15}$/.test(net)) {
      return { affichage: String(brut || '').trim(), e164: '', waDigits: '', estNumero: false };
    }
    const waDigits = e164.replace(/[^\d]/g, '');
    return { affichage: e164, e164, waDigits, estNumero: true };
  }

  function nomSalonAleatoire() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffixe = '';
    for (let i = 0; i < 6; i++) {
      suffixe += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return 'NavigateurMaison-' + suffixe;
  }

  function construireUrlJitsi(saisieBrute, videoActive) {
    const net = String(saisieBrute || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '')
      .slice(0, 48);
    const salon = net.length >= 3 ? net : nomSalonAleatoire();
    const muteFlag = videoActive ? 'false' : 'true';
    return {
      salon,
      url: `https://meet.jit.si/${encodeURIComponent(salon)}#config.startWithVideoMuted=${muteFlag}&config.prejoinPageEnabled=true`
    };
  }

  let fluxMediaTest = null;
  let audioCtxTest = null;
  let rafVuMetre = 0;

  function arreterTestMediaComm() {
    if (rafVuMetre) {
      cancelAnimationFrame(rafVuMetre);
      rafVuMetre = 0;
    }
    if (fluxMediaTest) {
      try {
        fluxMediaTest.getTracks().forEach((tr) => tr.stop());
      } catch (_) {}
      fluxMediaTest = null;
    }
    if (audioCtxTest) {
      try { audioCtxTest.close(); } catch (_) {}
      audioCtxTest = null;
    }
    const videoEl = $('comm-preview-video');
    if (videoEl) {
      videoEl.srcObject = null;
      videoEl.hidden = true;
    }
    const barre = $('comm-vu-barre');
    if (barre) barre.style.width = '0%';
    const st = $('comm-test-media-statut');
    if (st && st.dataset.actif === '1') {
      st.dataset.actif = '0';
      st.textContent = 'Micro et caméra arrêtés.';
    }
  }
  window.arreterTestMediaComm = arreterTestMediaComm;

  function initialiserModuleAppel() {
    const zone = $('comm-zone-appel');
    if (!zone || zone.dataset.init) return;
    zone.dataset.init = '1';

    const inputTel = $('comm-tel-input');
    const btnToggleClavier = $('btn-comm-toggle-clavier');
    const zoneClavier = $('comm-clavier-zone');
    const chkIci = $('chk-comm-appel-ici');
    const statutEl = $('comm-appel-statut');
    const recentsEl = $('comm-recents-liste');

    function obtenirRecents() {
      const r = lireJson(CLE_RECENTS, []);
      return Array.isArray(r) ? r : [];
    }

    function enregistrerRecent(libelle, typeAppel) {
      const val = String(libelle || '').trim();
      if (!val) return;
      const cur = obtenirRecents().filter((x) => x && x.valeur !== val);
      cur.unshift({ valeur: val, type: typeAppel || 'web', ts: Date.now() });
      sauverJson(CLE_RECENTS, cur.slice(0, 6));
      rendreRecents();
    }

    function rendreRecents() {
      if (!recentsEl) return;
      const recents = obtenirRecents();
      if (!recents.length) {
        recentsEl.hidden = true;
        recentsEl.innerHTML = '';
        return;
      }
      recentsEl.hidden = false;
      recentsEl.replaceChildren();
      const lbl = document.createElement('span');
      lbl.className = 'doux petit';
      lbl.textContent = 'Récents :';
      recentsEl.appendChild(lbl);

      recents.forEach((it) => {
        const puce = document.createElement('span');
        puce.className = 'comm-recent-puce';
        const btnVal = document.createElement('button');
        btnVal.type = 'button';
        btnVal.className = 'comm-recent-btn';
        btnVal.textContent = it.valeur;
        btnVal.title = 'Réutiliser dans la barre d’appel';
        btnVal.addEventListener('click', () => {
          if (inputTel) {
            inputTel.value = it.valeur;
            inputTel.focus();
          }
        });
        const btnSup = document.createElement('button');
        btnSup.type = 'button';
        btnSup.className = 'comm-recent-suppr';
        btnSup.textContent = '×';
        btnSup.title = 'Retirer de l’historique';
        btnSup.addEventListener('click', () => {
          const suite = obtenirRecents().filter((x) => x.valeur !== it.valeur);
          sauverJson(CLE_RECENTS, suite);
          rendreRecents();
        });
        puce.appendChild(btnVal);
        puce.appendChild(btnSup);
        recentsEl.appendChild(puce);
      });
    }

    function afficherStatutAppel(texte, urlCopier, estErreur) {
      if (!statutEl) return;
      statutEl.hidden = false;
      statutEl.className = 'comm-appel-statut' + (estErreur ? ' err' : '');
      statutEl.replaceChildren();

      const spanTxt = document.createElement('span');
      spanTxt.textContent = texte;
      statutEl.appendChild(spanTxt);

      if (urlCopier) {
        const bCopier = document.createElement('button');
        bCopier.type = 'button';
        bCopier.className = 'pilule';
        bCopier.style.cssText = 'padding:3px 10px; font-size:11px;';
        bCopier.textContent = '📋 Copier le lien';
        bCopier.addEventListener('click', () => {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(urlCopier).then(() => {
              bCopier.textContent = '✓ Copié';
              setTimeout(() => { bCopier.textContent = '📋 Copier le lien'; }, 1800);
            }).catch(() => {});
          }
        });
        statutEl.appendChild(bCopier);
      }
    }

    async function ouvrirOngletWhatsAppCompatible(urlWa) {
      const estRacineWa = /^https?:\/\/web\.whatsapp\.com\/?(\?.*)?$/i.test(urlWa);
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        try {
          if (estRacineWa) {
            const existants = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
            if (existants && existants.length && typeof existants[0].id === 'number') {
              await chrome.tabs.update(existants[0].id, { active: true });
              return;
            }
          }
          await chrome.tabs.create({ url: urlWa, active: true });
          return;
        } catch (_) {}
      }
      window.open(urlWa, '_blank', 'noopener');
    }

    function ouvrirDestinationAppel(url, titreBrowser) {
      if (chkIci && chkIci.checked && typeof window.ouvrirDansBrowser === 'function') {
        window.ouvrirDansBrowser(url, titreBrowser || 'Appel', true);
      } else {
        window.open(url, '_blank', 'noopener');
      }
    }

    // Pavé numérique dépliable
    if (btnToggleClavier && zoneClavier) {
      btnToggleClavier.addEventListener('click', () => {
        const ouvrir = zoneClavier.hidden;
        zoneClavier.hidden = !ouvrir;
        btnToggleClavier.classList.toggle('actif', ouvrir);
      });

      zoneClavier.querySelectorAll('[data-touche]').forEach((btnT) => {
        btnT.addEventListener('click', () => {
          if (!inputTel) return;
          const t = btnT.dataset.touche;
          if (t === 'BACK') {
            inputTel.value = inputTel.value.slice(0, -1);
          } else if (t === 'CLR') {
            inputTel.value = '';
          } else {
            inputTel.value += t;
          }
          inputTel.focus();
        });
      });
    }

    function lancerWebRtc(videoActive) {
      const saisie = inputTel ? inputTel.value.trim() : '';
      const info = construireUrlJitsi(saisie, videoActive);
      enregistrerRecent(saisie || info.salon, videoActive ? 'vidéo' : 'audio');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(info.url).catch(() => {});
      }
      afficherStatutAppel(
        `${videoActive ? '📹 Appel vidéo' : '📞 Appel audio'} prêt · Salon « ${info.salon} » (lien d’invitation copié)`,
        info.url,
        false
      );
      ouvrirDestinationAppel(info.url, `Appel · ${info.salon}`);
    }

    $('btn-comm-appel-audio')?.addEventListener('click', () => lancerWebRtc(false));
    $('btn-comm-appel-video')?.addEventListener('click', () => lancerWebRtc(true));

    $('btn-comm-appel-whatsapp')?.addEventListener('click', () => {
      const brut = inputTel ? inputTel.value.trim() : '';
      const norm = normaliserNumeroTelephone(brut);
      const viaIframeDemande = Boolean(chkIci && chkIci.checked);
      if (norm.estNumero && norm.waDigits) {
        const urlWa = `https://web.whatsapp.com/send?phone=${encodeURIComponent(norm.waDigits)}`;
        enregistrerRecent(norm.affichage, 'whatsapp');
        afficherStatutAppel(
          viaIframeDemande
            ? `💬 WhatsApp Web bloque l’affichage iframe : ouverture de la conversation ${norm.affichage} dans un onglet dédié 100 % compatible (QR code, micro & appels actifs).`
            : `💬 Ouverture WhatsApp Web pour ${norm.affichage} dans un onglet dédié compatible (cliquez sur 📞 / 📹 dans la conversation).`,
          urlWa,
          false
        );
        ouvrirOngletWhatsAppCompatible(urlWa);
      } else {
        const urlWa = 'https://web.whatsapp.com';
        afficherStatutAppel(
          viaIframeDemande
            ? '💬 WhatsApp Web bloque l’affichage iframe : ouverture dans un onglet dédié 100 % compatible (saisissez un numéro comme 0612345678 pour cibler un contact).'
            : '💬 Ouverture de WhatsApp Web (saisissez un numéro comme 0612345678 pour cibler directement un contact).',
          urlWa,
          false
        );
        ouvrirOngletWhatsAppCompatible(urlWa);
      }
    });

    $('btn-comm-appel-tel')?.addEventListener('click', () => {
      const brut = inputTel ? inputTel.value.trim() : '';
      const norm = normaliserNumeroTelephone(brut);
      if (!norm.estNumero || !norm.e164) {
        afficherStatutAppel('⚠️ Saisissez un numéro de téléphone (ex : 06 12 34 56 78 ou +33 6 12 34 56 78) pour appeler via Windows / Téléphone PC.', '', true);
        if (inputTel) inputTel.focus();
        return;
      }
      const lienTel = 'tel:' + norm.e164;
      enregistrerRecent(norm.e164, 'tel');
      afficherStatutAppel(`📱 Lancement de l’appel système vers ${norm.e164} (Mobile Connecté Windows ou application téléphone par défaut).`, '', false);
      const a = document.createElement('a');
      a.href = lienTel;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    $('btn-comm-appel-meet')?.addEventListener('click', () => {
      const urlMeet = 'https://meet.google.com/new';
      enregistrerRecent('Google Meet', 'meet');
      afficherStatutAppel('🎥 Création d’une visioconférence Google Meet.', urlMeet, false);
      ouvrirDestinationAppel(urlMeet, 'Google Meet');
    });

    $('btn-comm-appel-discord')?.addEventListener('click', () => {
      const urlDisc = 'https://discord.com/channels/@me';
      enregistrerRecent('Discord Vocal', 'discord');
      afficherStatutAppel('🎧 Ouverture de Discord Web (salons vocaux & appels privés).', urlDisc, false);
      ouvrirDestinationAppel(urlDisc, 'Discord');
    });

    // Test Micro & Caméra
    const btnTestToggle = $('btn-comm-test-media');
    const zoneTestMedia = $('comm-test-media-zone');
    const statutTest = $('comm-test-media-statut');

    async function majListePeripheriques() {
      const infoEl = $('comm-periph-info');
      if (!infoEl || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
      try {
        const devs = await navigator.mediaDevices.enumerateDevices();
        const micros = devs.filter((d) => d.kind === 'audioinput').length;
        const cams = devs.filter((d) => d.kind === 'videoinput').length;
        infoEl.textContent = `Détectés : ${micros} microphone(s) · ${cams} caméra(s)`;
      } catch (_) {}
    }

    async function demarrerTestMedia(avecCamera) {
      arreterTestMediaComm();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (statutTest) statutTest.textContent = 'API média indisponible dans ce contexte.';
        return;
      }
      if (statutTest) statutTest.textContent = 'Demande d’accès micro' + (avecCamera ? ' & caméra' : '') + '…';
      try {
        fluxMediaTest = await navigator.mediaDevices.getUserMedia({ audio: true, video: Boolean(avecCamera) });
        if (statutTest) {
          statutTest.dataset.actif = '1';
          statutTest.textContent = avecCamera ? '✅ Micro & caméra actifs en direct.' : '✅ Microphone actif — parlez pour tester le niveau.';
        }
        await majListePeripheriques();

        const videoEl = $('comm-preview-video');
        if (avecCamera && videoEl) {
          videoEl.srcObject = fluxMediaTest;
          videoEl.hidden = false;
        }

        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) {
          audioCtxTest = new AudioCtor();
          const src = audioCtxTest.createMediaStreamSource(fluxMediaTest);
          const analyser = audioCtxTest.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const barre = $('comm-vu-barre');
          const boucle = () => {
            if (!fluxMediaTest || !analyser) return;
            analyser.getByteFrequencyData(buf);
            let somme = 0;
            for (let i = 0; i < buf.length; i++) somme += buf[i];
            const niveau = Math.min(100, Math.round((somme / buf.length) * 1.8));
            if (barre) barre.style.width = niveau + '%';
            rafVuMetre = requestAnimationFrame(boucle);
          };
          rafVuMetre = requestAnimationFrame(boucle);
        }
      } catch (err) {
        arreterTestMediaComm();
        if (statutTest) {
          statutTest.textContent = '⚠️ Accès refusé ou périphérique absent : ' + String((err && err.message) || err);
        }
      }
    }

    if (btnTestToggle && zoneTestMedia) {
      btnTestToggle.addEventListener('click', () => {
        const ouvrir = zoneTestMedia.hidden;
        zoneTestMedia.hidden = !ouvrir;
        btnTestToggle.classList.toggle('actif', ouvrir);
        if (ouvrir) {
          majListePeripheriques();
        } else {
          arreterTestMediaComm();
        }
      });
    }

    $('btn-comm-tester-micro')?.addEventListener('click', () => demarrerTestMedia(false));
    $('btn-comm-tester-video')?.addEventListener('click', () => demarrerTestMedia(true));
    $('btn-comm-tester-stop')?.addEventListener('click', arreterTestMediaComm);

    rendreRecents();
  }

  // --- Instanciation des deux volets ---
  const gestionSocial = creerGestionnaireVolet({
    cleStorage: CLE_SOCIAL,
    titre: 'Social',
    categorieDefaut: 'Réseau social',
    iconeVide: '🌐',
    avecBadgeAppel: false,
    defaut: SOCIAL_DEFAUT,
    ids: {
      grille: 'social-tuiles-conteneur',
      btnHautAjouter: 'btn-social-haut-ajouter',
      btnCfg: 'btn-cfg-social',
      tiroir: 'tiroir-cfg-social',
      cfgListe: 'social-cfg-liste',
      btnResetVis: 'btn-reset-vis-social',
      btnReinitDefaut: 'btn-reinit-defaut-social',
      undoBandeau: 'social-undo-bandeau',
      undoTexte: 'social-undo-texte',
      btnUndo: 'btn-social-undo',
      inNom: 'social-nouveau-nom',
      inUrl: 'social-nouveau-url',
      inCat: 'social-nouveau-cat',
      inDesc: 'social-nouveau-desc',
      inLogoUrl: 'social-nouveau-logo-url',
      dropLogo: 'social-logo-drop',
      inLogoFile: 'social-logo-file',
      apercuWrap: 'social-logo-preview-conteneur',
      apercuImg: 'social-logo-preview-img',
      btnAjouter: 'btn-social-ajouter',
      ajoutStatut: 'social-ajout-statut'
    }
  });

  const gestionComm = creerGestionnaireVolet({
    cleStorage: CLE_COMM,
    titre: 'Communication',
    categorieDefaut: 'Messagerie & Appels',
    iconeVide: '📞',
    avecBadgeAppel: true,
    defaut: COMM_DEFAUT,
    ids: {
      grille: 'comm-tuiles-conteneur',
      btnHautAjouter: 'btn-comm-haut-ajouter',
      btnCfg: 'btn-cfg-comm',
      tiroir: 'tiroir-cfg-comm',
      cfgListe: 'comm-cfg-liste',
      btnResetVis: 'btn-reset-vis-comm',
      btnReinitDefaut: 'btn-reinit-defaut-comm',
      undoBandeau: 'comm-undo-bandeau',
      undoTexte: 'comm-undo-texte',
      btnUndo: 'btn-comm-undo',
      inNom: 'comm-nouveau-nom',
      inUrl: 'comm-nouveau-url',
      inCat: 'comm-nouveau-cat',
      inDesc: 'comm-nouveau-desc',
      inLogoUrl: 'comm-nouveau-logo-url',
      dropLogo: 'comm-logo-drop',
      inLogoFile: 'comm-logo-file',
      apercuWrap: 'comm-logo-preview-conteneur',
      apercuImg: 'comm-logo-preview-img',
      inAppel: 'comm-nouveau-appel',
      btnAjouter: 'btn-comm-ajouter',
      ajoutStatut: 'comm-ajout-statut'
    }
  });

  function initialiserVueSocial() {
    gestionSocial.initialiser();
  }

  function initialiserVueComm() {
    gestionComm.initialiser();
    initialiserModuleAppel();
  }

  window.initialiserVueSocial = initialiserVueSocial;
  window.initialiserVueComm = initialiserVueComm;
  window.nmSocialCommUtils = {
    normaliserNumeroTelephone,
    construireUrlJitsi
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initialiserVueSocial();
      initialiserVueComm();
    });
  } else {
    initialiserVueSocial();
    initialiserVueComm();
  }
})();
