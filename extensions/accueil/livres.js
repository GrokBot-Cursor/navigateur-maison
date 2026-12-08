/* Lecteur livres maison (onglet dédié, style Cafeyn)
 * - Bibliothèque plex/Livres en grille de couvertures (service local, lecture seule).
 * - Page livre : couverture, chapitres, texte ; lecture à voix haute continue (tout le livre ou depuis un chapitre),
 *   surlignage du passage lu, reprise ; voix de la barre des voix (Auto, xAI Studio, Google gratuit) + voix Windows.
 * - Livres audio mp3/m4b : lecture, ±30 s, vitesse, chapitres m4b, reprise.
 * - Fusion d'un livre audio en plusieurs fichiers (M4B avec chapitres ou MP3 unique), via le service local.
 * - Couverture : intégrée au livre, ou téléversée / téléchargée et enregistrée à côté du livre en .jpeg.
 * - Bibliothèque façon Plex : barre latérale des dossiers (Politique, SF…), tri, taille des vignettes, coche « lu »,
 *   déplacement des livres par glisser-déposer ou menu « Déplacer vers… » (jamais d'écrasement ni de suppression).
 */
(function () {
  'use strict';

  const SERVICE = 'http://127.0.0.1:9223';
  const VITESSES = [0.75, 1, 1.25, 1.5, 1.75, 2];
  const ICONES = {
    livre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/><path d="M8 6.5h8M8 9.5h6"/></svg>',
    lecture: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
    hp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>',
    haut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
    bas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    gauche: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    droite: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    accueil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10.5V20h11V10.5"/><path d="M10 20v-6h4v6"/></svg>',
    replier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l6 6-6 6"/><path d="M13 6l6 6-6 6"/></svg>',
    fermer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    dossier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>',
    boite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7.5l2-3.5h14l2 3.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 7.5h18M9.5 11.5h5"/></svg>'
  };

  function lireLocalInit(cle, defaut) {
    try { const v = localStorage.getItem(cle); return v == null ? defaut : JSON.parse(v); } catch (_) { return defaut; }
  }
  const etat = {
    livres: [], ticket: '', filtre: 'tous', recherche: '', categories: [],
    vue: lireLocalInit('livres-vue', 'tous'), tri: lireLocalInit('livres-tri', 'ajout'), vignette: Number(lireLocalInit('livres-vignette', 170)) || 170,
    livre: null, texte: null, chapitresAudio: [], pisteIndex: 0, audioMulti: false,
    voixListe: [], couvVersion: Date.now(),
    tts: { mode: 'stop', para: 0, jeton: 0, audio: null, prefetch: null, chapSuivant: null, continu: true, chronoFin: 0, dernierDelaiMs: null }
  };

  /* ---------------------------------------------------------------- Outils */
  const $ = function (id) { return document.getElementById(id); };
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lireLocal(cle, defaut) {
    try { const v = localStorage.getItem(cle); return v == null ? defaut : JSON.parse(v); } catch (_) { return defaut; }
  }
  function ecrireLocal(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (_) {} }
  function formaterTemps(s) {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  }
  let minuteurToast = null;
  function toast(txt, ms) {
    const t = $('lv-toast');
    t.textContent = txt;
    t.classList.add('visible');
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(function () { t.classList.remove('visible'); }, ms || 3200);
  }
  function progression(frac) { $('lv-barre').style.width = Math.max(0, Math.min(1, frac || 0)) * 100 + '%'; }

  async function jeton() {
    for (let i = 0; i < 60; i++) {
      try {
        const r = await chrome.storage.session.get('jetonService');
        if (r.jetonService) return r.jetonService;
      } catch (_) {}
      await new Promise(function (res) { setTimeout(res, 100); });
    }
    return '';
  }
  async function api(methode, chemin, corps) {
    const j = await jeton();
    if (!j) throw new Error('service local pas encore connecté (ouvre un onglet d\u2019accueil puis recharge)');
    const r = await fetch(SERVICE + chemin, {
      method: methode,
      headers: Object.assign({ 'X-Jeton-Page': j }, corps ? { 'Content-Type': 'application/json' } : {}),
      body: corps ? JSON.stringify(corps) : undefined, cache: 'no-store'
    });
    const d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(d.erreur || d.detail || ('erreur ' + r.status));
    return d;
  }
  function urlFichierId(id) { return SERVICE + '/livres/fichier?id=' + encodeURIComponent(id) + '&ticket=' + encodeURIComponent(etat.ticket); }
  function urlFichier(l) { return urlFichierId(l.id); }
  function urlCouverture(l) { return SERVICE + '/livres/couverture?id=' + encodeURIComponent(l.id) + '&ticket=' + encodeURIComponent(etat.ticket) + '&v=' + (l.couvV || etat.couvVersion); }
  function couvHtml(l) {
    return '<div class="lv-couv" data-couv-boite="' + esc(l.id) + '"><div class="lv-couv-vide">' + ICONES.livre + '<span>' + esc(titreLivre(l)) + '</span>'
      + '<span class="lv-couv-etat lv-doux"></span>'
      + '<span class="lv-pilule claire lv-couv-televerser" role="button" tabindex="0" hidden>Téléverser une couverture</span></div>'
      + '<img alt="" loading="lazy" data-couv="' + esc(l.id) + '" hidden><div class="lv-couv-badges"><span class="lv-puce">' + esc(l.type === 'audio' ? 'Audio' : l.ext) + '</span>'
      + (l.type !== 'audio' && l.a_audio ? '<span class="lv-puce lv-puce-audio" title="Version AUDIO disponible dans le dossier">AUDIO</span>' : '')
      + '</div></div>';
  }
  // Ordre des jaquettes : 1) déjà présente (Readarr cover.jpg, .jpeg à côté du livre, couverture intégrée)
  // 2) recherche automatique en ligne (Open Library, Google Books, Readarr) puis enregistrement en .jpeg
  // 3) sinon, proposition de téléverser une image
  const fileRecherche = [];
  let rechercheEnCours = false;
  function brancherCouvertures(racine) {
    racine.querySelectorAll('img[data-couv]').forEach(function (img) {
      const l = etat.livres.find(function (x) { return x.id === img.dataset.couv; });
      if (!l) return;
      const boite = img.parentElement;
      const btnTel = boite.querySelector('.lv-couv-televerser');
      if (btnTel) {
        const ouvrir = function (e) { e.preventDefault(); e.stopPropagation(); choisirFichierCouv(l); };
        btnTel.addEventListener('click', ouvrir);
        btnTel.addEventListener('keydown', function (e) { if (e.key === 'Enter') ouvrir(e); });
      }
      img.addEventListener('load', function () { img.hidden = false; const v = boite.querySelector('.lv-couv-vide'); if (v) v.hidden = true; });
      img.addEventListener('error', function () {
        img.hidden = true;
        l.sansCouv = true;
        majBoutonsCouv();
        if (l.rechercheFaite) { proposerTeleversement(l); return; }
        if (fileRecherche.indexOf(l) < 0) fileRecherche.push(l);
        majEtatCouv(l, 'Recherche d\u2019une jaquette en ligne…');
        traiterFileRecherche();
      });
      img.src = urlCouverture(l);
    });
  }
  function boitesCouv(l) { return Array.prototype.filter.call(document.querySelectorAll('[data-couv-boite]'), function (b) { return b.dataset.couvBoite === l.id; }); }
  function majEtatCouv(l, txt) { boitesCouv(l).forEach(function (b) { const e = b.querySelector('.lv-couv-etat'); if (e) e.textContent = txt || ''; }); }
  function proposerTeleversement(l) {
    majEtatCouv(l, 'Aucune jaquette trouvée');
    boitesCouv(l).forEach(function (b) { const t = b.querySelector('.lv-couv-televerser'); if (t) t.hidden = false; });
  }
  function rafraichirCouv(l) {
    l.couvV = Date.now();
    boitesCouv(l).forEach(function (b) {
      const img = b.querySelector('img[data-couv]');
      if (img) { img.hidden = true; img.src = urlCouverture(l); }
    });
  }
  async function traiterFileRecherche() {
    if (rechercheEnCours) return;
    rechercheEnCours = true;
    while (fileRecherche.length) {
      const l = fileRecherche.shift();
      l.rechercheFaite = true;
      try {
        const rep = await api('POST', '/livres/couverture', { id: l.id, source: 'recherche', donnees: '' });
        if (rep.ok) {
          l.jpeg = true;
          l.sansCouv = false;
          majEtatCouv(l, '');
          rafraichirCouv(l);
          if (etat.livre === l) toast('Jaquette trouvée (' + (rep.origine || 'en ligne') + ') et enregistrée : ' + rep.fichier, 5000);
        } else if (rep.existe) {
          l.sansCouv = false;
          rafraichirCouv(l);
        } else {
          proposerTeleversement(l);
        }
      } catch (e) {
        proposerTeleversement(l);
      }
      majBoutonsCouv();
    }
    rechercheEnCours = false;
  }

  /* ---------------------------------------------------------------- Bibliothèque */
  async function chargerBibliotheque() {
    try {
      const rep = await api('GET', '/livres/liste');
      if (!rep.ok) {
        etat.livres = [];
        $('lv-contenu').innerHTML = '<p class="lv-doux lv-centre">' + esc(rep.erreur || 'Bibliothèque indisponible.') + '</p>';
        $('lv-cfg').hidden = false;
        chargerCfg();
        return false;
      }
      etat.livres = rep.livres || [];
      etat.ticket = rep.ticket || '';
      etat.categories = rep.categories || [];
      etat.collections = rep.collections || [];
      etat.suggestions = rep.suggestions_collections || [];
      if (etat.vue.indexOf('col:') === 0 && !etat.collections.some(function (c) { return 'col:' + c.cle === etat.vue; })) etat.vue = 'tous';
      if (etat.vue.indexOf('cat:') === 0 && !etat.categories.some(function (c) { return 'cat:' + c.nom === etat.vue; })) etat.vue = 'tous';
      return true;
    } catch (e) {
      $('lv-contenu').innerHTML = '<p class="lv-doux lv-centre">Service local injoignable : ' + esc(e.message || e) + '</p>';
      return false;
    }
  }

  /* ---------------------------------------------------------------- Présentation façon Plex */
  function estLu(l) { return !!lireLocal('livres-lu:' + l.id, false); }
  function marquerLu(l, lu) { if (l) ecrireLocal('livres-lu:' + l.id, !!lu); }
  function titrePropre(nom, auteur) {
    var t = String(nom || '').replace(/\[[^\]]*\]/g, ' ').replace(/-[A-Za-z0-9]+\s*$/g, ' ');
    t = t.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/\s*\((?:19|20)\d{2}\)\s*/g, ' ').replace(/\s+(?:19|20)\d{2}(?!\d)/g, ' ');
    t = t.split(/\s+/).filter(function (w) {
      return w && !/^(fr|french|truefrench|vff|vf|vfq|vfi|multi|epub|pdf|mobi|azw3|mp3|m4b|flac|notag|integrale|intégrale|complete|ebook|audiobook|audio|retail|web|kbps)$/i.test(w)
        && !/^\d+kbps$/i.test(w);
    }).join(' ').trim();
    if (auteur) {
      var escA = String(auteur).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[._]+/g, ' ');
      var t2 = t.replace(new RegExp('\\s*[-–—]\\s*' + escA + '\\s*$', 'i'), '')
        .replace(new RegExp('(?:^|\\s)' + escA + '\\s*$', 'i'), '')
        .replace(new RegExp('^' + escA + '\\s*[-–—]\\s*', 'i'), '')
        .trim();
      if (t2.length >= 3) t = t2;
    }
    return t;
  }
  /* Titre affiché : calculé automatiquement à l'affichage pour tous les livres (actuels et futurs,
     bibliothèque et page livre, EPUB/PDF/audio). Les fichiers ne sont jamais renommés. */
  function titreLivre(l) {
    if (l && l.titre_affiche) return String(l.titre_affiche);
    var meta = l && l.titre && String(l.titre).trim();
    var brut = (meta && !/[._]/.test(meta)) ? meta : (meta || (l && l.nom) || '');
    return titrePropre(brut, l && l.auteur) || brut || (l && l.nom) || '';
  }
  function estLivreAudioMultiple(l) {
    return !!(l && l.type === 'audio' && ((Number(l.nbPistes) || 0) > 1 || (l.pistes && l.pistes.length > 1)));
  }
  function nbPistesLivre(l) { return (l && (Number(l.nbPistes) || (l.pistes && l.pistes.length) || 1)) || 1; }
  function ligneMetaLivre(l) {
    const bits = [];
    const auteur = String((l && l.auteur) || '').trim();
    if (auteur) bits.push(auteur);
    const dossier = String((l && l.dossier) || '').trim();
    if (dossier) {
      const restants = dossier.split(/[\\/]/).map(function (p) { return p.trim(); }).filter(Boolean).filter(function (p) {
        return !auteur || p.toLowerCase() !== auteur.toLowerCase();
      });
      if (restants.length) bits.push(restants.join(' / '));
    }
    return bits.join(' · ');
  }
  function titreChapitreDepuisNom(id, i) {
    const nom = (String(id || '').split('/').pop() || '').replace(/\.[^.]+$/, '');
    const m = nom.match(/(?:chapitre|chapter|part|partie)\s*\d+\s*$/i);
    if (m) return m[0];
    return 'Chapitre ' + (i + 1);
  }
  function chapitresDepuisPistes(pistes) {
    return (pistes || []).map(function (id, i) {
      return { titre: titreChapitreDepuisNom(id, i), debut: 0, duree: 0, id: id };
    });
  }
  function lirePosAudio(livreId) {
    const v = lireLocal('livres-pos:' + livreId, 0);
    if (v && typeof v === 'object') return { i: Number(v.i) || 0, t: Number(v.t) || 0 };
    return { i: 0, t: Number(v) || 0 };
  }
  function ecrirePosAudio(livreId, i, t) {
    ecrireLocal('livres-pos:' + livreId, { i: i || 0, t: Math.floor(t || 0) });
  }

  function ilYA(ts) {
    if (!ts) return '';
    const j = Math.floor((Date.now() / 1000 - ts) / 86400);
    if (j <= 0) return 'Ajouté aujourd\u2019hui';
    if (j === 1) return 'Ajouté hier';
    if (j < 31) return 'Ajouté il y a ' + j + ' jours';
    if (j < 365) return 'Ajouté il y a ' + Math.floor(j / 30) + ' mois';
    const a = Math.floor(j / 365);
    return 'Ajouté il y a ' + a + (a > 1 ? ' ans' : ' an');
  }
  function livresDeLaVue() {
    if (etat.vue.indexOf('col:') === 0) {
      const c = collectionParCle(etat.vue.slice(4));
      return c ? c.ids.map(function (id) { return livreParId(id); }).filter(Boolean) : [];
    }
    return etat.livres.filter(function (l) {
      if (etat.vue === 'non-classes' && l.categorie) return false;
      if (etat.vue.indexOf('cat:') === 0 && l.categorie !== etat.vue.slice(4)) return false;
      return true;
    });
  }
  function nomVue() {
    if (etat.vue.indexOf('col:') === 0) { const c = collectionParCle(etat.vue.slice(4)); return c ? c.nom : 'Collection'; }
    if (etat.vue === 'non-classes') return 'Non classés';
    if (etat.vue.indexOf('cat:') === 0) return etat.vue.slice(4);
    return 'Tous les livres';
  }
  function choisirVue(v) { etat.vue = v; ecrireLocal('livres-vue', v); rendreGrille(); }

  function rendreLaterale() {
    const lat = $('lv-laterale');
    const nbNon = etat.livres.filter(function (l) { return !l.categorie; }).length;
    const item = function (v, nom, nb, cat) {
      return '<div class="lv-lat-item' + (etat.vue === v ? ' actif' : '') + '" role="button" tabindex="0" data-vue="' + esc(v) + '"'
        + ' data-depot="' + esc(cat == null ? '' : cat) + '"' + (cat == null && v !== 'non-classes' ? ' data-sans-depot="1"' : '') + '>'
        + '<span class="lv-lat-ic">' + (cat ? ICONES.dossier : (v === 'non-classes' ? ICONES.boite : ICONES.livre)) + '</span>'
        + '<span class="lv-lat-nom">' + esc(nom) + '</span><span class="lv-lat-nb">' + nb + '</span>'
        + (cat ? '<button type="button" class="lv-lat-renommer" title="Renommer le dossier" data-renommer="' + esc(cat) + '">✎</button>' : '')
        + '</div>';
    };
    lat.innerHTML = '<div class="lv-lat-titre">BIBLIOTHÈQUE</div>'
      + item('tous', 'Tous les livres', etat.livres.length, null)
      + item('non-classes', 'Non classés', nbNon, null)
      + '<div class="lv-lat-titre">DOSSIERS</div>'
      + (etat.categories.length ? etat.categories.map(function (c) { return item('cat:' + c.nom, c.nom, c.nb, c.nom); }).join('')
        : '<p class="lv-doux lv-lat-vide">Crée un dossier (Politique, SF…) puis glisse-y des livres.</p>')
      + '<button type="button" class="lv-pilule lv-lat-nouveau" id="lv-nouveau-dossier">+ Nouveau dossier</button>'
      + htmlLateraleCollections();
    lat.querySelectorAll('.lv-lat-item').forEach(function (el) {
      el.addEventListener('click', function (e) { if (e.target.closest('.lv-lat-renommer')) return; choisirVue(el.dataset.vue); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') choisirVue(el.dataset.vue); });
      if (el.dataset.sansDepot) return;
      el.addEventListener('dragover', function (e) { if (!glisse) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; el.classList.add('cible'); });
      el.addEventListener('dragleave', function () { el.classList.remove('cible'); });
      el.addEventListener('drop', function (e) {
        e.preventDefault(); el.classList.remove('cible');
        const l = glisse; glisse = null;
        if (l) deplacerLivre(l, el.dataset.depot || '');
      });
    });
    lat.querySelectorAll('.lv-lat-renommer').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); renommerDossier(b.dataset.renommer); });
    });
    $('lv-nouveau-dossier').addEventListener('click', nouveauDossier);
    brancherLateraleCollections(lat);
  }

  let glisse = null;
  function rendreGrille() {
    document.body.classList.remove('lv-mode-livre');
    $('lv-dock').hidden = true;
    $('lv-menu-voix').hidden = true;
    $('lv-titre').textContent = 'LIVRES';
    $('lv-sous-titre').textContent = nomVue();
    if ($('lv-auteur-barre')) { $('lv-auteur-barre').hidden = true; $('lv-auteur-barre').textContent = ''; }
    $('lv-recherche').hidden = false;
    $('lv-haut-maison').hidden = true;
    $('lv-traduire-barre').hidden = true;
    $('lv-retour').disabled = true;
    progression(0);
    rendreLaterale();
    const vueCol = etat.vue.indexOf('col:') === 0 ? collectionParCle(etat.vue.slice(4)) : null;
    $('lv-recherche').placeholder = vueCol ? 'Rechercher dans ' + vueCol.nom + '…' : 'Rechercher un livre, un auteur…';
    let items = livresDeLaVue().filter(function (l) {
      if (etat.filtre !== 'tous' && l.type !== etat.filtre && !(etat.filtre === 'audio' && l.a_audio)) return false;
      if (etat.recherche && (titreLivre(l) + ' ' + l.nom + ' ' + (l.auteur || '') + ' ' + l.dossier + ' ' + (l.collection || '')).toLowerCase().indexOf(etat.recherche) < 0) return false;
      return true;
    });
    if (vueCol) return rendreVueCollection(vueCol, items);
    items = regrouperEnPiles(items);
    const cmp = {
      ajout: function (a, b) { return (b.ajout || 0) - (a.ajout || 0); },
      titre: function (a, b) { return titreLivre(a).localeCompare(titreLivre(b), 'fr', { sensitivity: 'base' }); },
      auteur: function (a, b) { return (a.auteur || '\uffff').localeCompare(b.auteur || '\uffff', 'fr', { sensitivity: 'base' }) || titreLivre(a).localeCompare(titreLivre(b), 'fr'); }
    }[etat.tri] || function () { return 0; };
    items.sort(cmp);
    const zone = $('lv-contenu');
    const barre = '<div class="lv-barre-outils">'
      + '<span class="lv-pilule-vue">' + esc(nomVue()) + '</span>'
      + '<span class="lv-compteur">' + items.length + '</span>'
      + '<label class="lv-tri">Trier <select id="lv-tri">'
      + '<option value="ajout"' + (etat.tri === 'ajout' ? ' selected' : '') + '>Par date d\u2019ajout</option>'
      + '<option value="titre"' + (etat.tri === 'titre' ? ' selected' : '') + '>Par titre</option>'
      + '<option value="auteur"' + (etat.tri === 'auteur' ? ' selected' : '') + '>Par auteur</option></select></label>'
      + '<label class="lv-taille" title="Taille des vignettes"><span>▫</span><input type="range" id="lv-taille" min="110" max="280" step="10" value="' + etat.vignette + '"><span>◻</span></label>'
      + '<button type="button" class="lv-pilule lv-col-creer" id="lv-col-creer">+ Créer une collection</button>'
      + '</div>' + htmlSuggestions();
    if (!items.length) {
      zone.innerHTML = barre + '<p class="lv-doux lv-centre">' + (etat.livres.length ? 'Aucun livre ici.' + (etat.vue.indexOf('cat:') === 0 ? ' Glisse un livre sur ce dossier dans la barre de gauche.' : '') : 'Bibliothèque vide.') + '</p>';
    } else {
      zone.innerHTML = barre + '<div class="lv-grille" style="--lv-vignette:' + etat.vignette + 'px">' + items.map(function (l) {
        if (l.pile) return htmlPile(l.pile);
        const lu = estLu(l);
        return '<div class="lv-carte" role="button" tabindex="0" draggable="true" data-id="' + esc(l.id) + '">' + couvHtml(l)
          + (lu ? '<span class="lv-coche-lu" title="Lu">✓</span>' : '')
          + '<button type="button" class="lv-carte-menu" title="Déplacer vers…" data-menu="' + esc(l.id) + '">⋯</button>'
          + '<div class="lv-carte-titre" title="' + esc(titreLivre(l)) + '">' + esc(titreLivre(l)) + '</div>'
          + '<div class="lv-carte-meta">' + (l.auteur ? esc(l.auteur) + ' · ' : '') + esc(l.type === 'audio' ? (estLivreAudioMultiple(l) ? 'Audio · ' + nbPistesLivre(l) + ' fichiers' : 'Audio') : l.ext.toUpperCase()) + '</div>'
          + '<div class="lv-carte-meta lv-carte-date">' + esc(ilYA(l.ajout)) + (l.categorie && etat.vue === 'tous' ? ' · ' + esc(l.categorie) : '') + '</div></div>';
      }).join('') + '</div>';
    }
    $('lv-tri').addEventListener('change', function () { etat.tri = this.value; ecrireLocal('livres-tri', etat.tri); rendreGrille(); });
    $('lv-taille').addEventListener('input', function () {
      etat.vignette = Number(this.value) || 170; ecrireLocal('livres-vignette', etat.vignette);
      const g = zone.querySelector('.lv-grille'); if (g) g.style.setProperty('--lv-vignette', etat.vignette + 'px');
    });
    zone.querySelectorAll('.lv-carte:not(.lv-pile)').forEach(function (b) {
      const l = etat.livres.find(function (x) { return x.id === b.dataset.id; });
      b.addEventListener('click', function (e) { if (e.target.closest('.lv-carte-menu') || e.target.closest('.lv-couv-televerser')) return; location.hash = 'livre=' + encodeURIComponent(b.dataset.id); });
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === b) location.hash = 'livre=' + encodeURIComponent(b.dataset.id); });
      b.addEventListener('dragstart', function (e) { glisse = l; b.classList.add('glisse'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', l.id); } catch (_) {} document.body.classList.add('lv-glisse-en-cours'); });
      b.addEventListener('dragend', function () { b.classList.remove('glisse'); document.body.classList.remove('lv-glisse-en-cours'); setTimeout(function () { glisse = null; }, 50); });
    });
    zone.querySelectorAll('.lv-carte-menu').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); ouvrirMenuDeplacer(etat.livres.find(function (x) { return x.id === b.dataset.menu; }), b); });
    });
    brancherPilesEtSuggestions(zone);
    brancherCouvertures(zone);
  }

  /* ---------------------------------------------------------------- Collections (séries) */
  function livreParId(id) { return etat.livres.find(function (x) { return x.id === id; }); }
  function collectionParCle(cle) { return (etat.collections || []).find(function (c) { return c.cle === cle; }); }
  function aDeLaProgression(id) { return lireLocal('livres-tts:' + id, null) != null || lireLocal('livres-pos:' + id, null) != null; }
  function tomeEnCours(c) {
    // Dernier tome ouvert, sinon le plus avancé avec une position, sinon le premier
    let best = null, bestTs = 0;
    c.ids.forEach(function (id) { const ts = Number(lireLocal('livres-ouvert:' + id, 0)) || 0; if (ts > bestTs) { bestTs = ts; best = id; } });
    if (!best) { const avec = c.ids.filter(aDeLaProgression); if (avec.length) best = avec[avec.length - 1]; }
    return livreParId(best || c.ids[0]) || livreParId(c.ids[0]);
  }
  function sousCourt(l) { return l && l.sous_serie ? String(l.sous_serie).replace(/\s*\(.*\)\s*$/, '') : ''; }
  function ordreSous(c, l) {
    const ss = (c && c.sous_series) || [];
    const i = ss.findIndex(function (s) { return s.cle === ((l && l.sous_serie_cle) || ''); });
    return i < 0 ? 0 : i;
  }
  function numTome(l) { return l && l.tome != null ? (Number.isInteger(l.tome) ? String(l.tome) : String(l.tome).replace('.', ',')) : ''; }
  function regrouperEnPiles(items) {
    const vus = {};
    const out = [];
    items.forEach(function (l) {
      const c = l.collection_cle ? collectionParCle(l.collection_cle) : null;
      if (!c) { out.push(l); return; }
      if (vus[c.cle]) return;
      vus[c.cle] = true;
      const couv = tomeEnCours(c);
      out.push({ pile: c, id: 'col:' + c.cle, ajout: Math.max.apply(null, c.ids.map(function (id) { const x = livreParId(id); return (x && x.ajout) || 0; })), titre: c.nom, nom: c.nom, auteur: (couv && couv.auteur) || '', couv: couv });
    });
    return out;
  }
  function htmlPile(c) {
    const l = tomeEnCours(c);
    const encours = c.ids.some(aDeLaProgression);
    const audio = c.audio > 0;
    return '<div class="lv-carte lv-pile" role="button" tabindex="0" data-col="' + esc(c.cle) + '" title="Ouvrir la collection ' + esc(c.nom) + '">'
      + '<div class="lv-pile-dos" aria-hidden="true"></div><div class="lv-pile-dos lv-pile-dos2" aria-hidden="true"></div>'
      + couvHtml(l)
      + '<span class="lv-pile-nb" title="' + c.nb + ' tomes">' + c.nb + '</span>'
      + (audio ? '<span class="lv-pile-audio">AUDIO</span>' : '')
      + '<div class="lv-carte-titre" title="' + esc(c.nom) + '">' + esc(c.nom) + '</div>'
      + '<div class="lv-carte-meta">Collection · ' + c.nb + ' tomes</div>'
      + (encours && l ? '<button type="button" class="lv-pilule claire lv-pile-reprendre" data-reprendre="' + esc(l.id) + '">Reprendre ' + esc(c.nom) + (numTome(l) ? ' n°' + esc(numTome(l)) : '') + (sousCourt(l) ? ' (' + esc(sousCourt(l)) + ')' : '') + '</button>' : '')
      + '</div>';
  }
  function htmlSuggestions() {
    if (etat.vue !== 'tous' && etat.vue !== 'non-classes' && etat.vue.indexOf('cat:') !== 0) return '';
    const s = (etat.suggestions || []).slice(0, 4);
    if (!s.length) return '';
    return '<div class="lv-col-suggestions">' + s.map(function (x) {
      return '<div class="lv-col-sugg" data-cle="' + esc(x.cle) + '"><span class="lv-col-sugg-txt">Créer la collection <b>' + esc(x.nom) + '</b> (' + x.nb + ' livres) ?'
        + '<small class="lv-doux">' + esc((x.exemples || []).slice(0, 3).join(' · ')) + '</small></span>'
        + '<button type="button" class="lv-pilule claire" data-sugg="accepter">Accepter</button>'
        + '<button type="button" class="lv-pilule" data-sugg="gemini">Vérifier avec Gemini</button>'
        + '<button type="button" class="lv-pilule" data-sugg="ignorer">Ignorer</button></div>';
    }).join('') + '</div>';
  }
  async function actionSuggestion(cle, action) {
    const s = (etat.suggestions || []).find(function (x) { return x.cle === cle; });
    if (!s) return;
    if (action === 'gemini') { verifierAvecGemini(s.nom, s.ids, s.cle, true); return; }
    const rep = await api('POST', '/livres/collections/suggestion', { cle: cle, nom: s.nom, action: action });
    if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Refusé'), 5000); return; }
    toast(action === 'accepter' ? '✓ Collection « ' + s.nom + ' » créée (' + s.nb + ' livres)' : 'Suggestion ignorée');
    if (await chargerBibliotheque()) rendreGrille();
  }
  function brancherPilesEtSuggestions(zone) {
    zone.querySelectorAll('.lv-pile').forEach(function (b) {
      b.addEventListener('click', function (e) {
        const r = e.target.closest('[data-reprendre]');
        if (r) { e.stopPropagation(); location.hash = 'livre=' + encodeURIComponent(r.dataset.reprendre); return; }
        choisirVue('col:' + b.dataset.col);
      });
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === b) choisirVue('col:' + b.dataset.col); });
    });
    zone.querySelectorAll('[data-sugg]').forEach(function (b) {
      b.addEventListener('click', function () { actionSuggestion(b.closest('.lv-col-sugg').dataset.cle, b.dataset.sugg); });
    });
    const cr = $('lv-col-creer');
    if (cr) cr.addEventListener('click', function () { ouvrirCreationCollection([]); });
  }
  function rendreVueCollection(c, items) {
    const tri = lireLocal('livres-tri-col', 'tome');
    const cmp = {
      tome: function (a, b) { return (ordreSous(c, a) - ordreSous(c, b)) || ((a.tome == null ? 1e9 : a.tome) - (b.tome == null ? 1e9 : b.tome)) || titreLivre(a).localeCompare(titreLivre(b), 'fr', { numeric: true }); },
      titre: function (a, b) { return titreLivre(a).localeCompare(titreLivre(b), 'fr', { sensitivity: 'base', numeric: true }); },
      ajout: function (a, b) { return (b.ajout || 0) - (a.ajout || 0); }
    }[tri] || function () { return 0; };
    items.sort(cmp);
    const sections = (tri === 'tome' && (c.sous_series || []).length > 1) ? c.sous_series.map(function (s) {
      return { nom: s.nom, items: items.filter(function (l) { return (l.sous_serie_cle || '') === s.cle; }) };
    }).filter(function (s) { return s.items.length; }) : [{ nom: '', items: items }];
    const zone = $('lv-contenu');
    const enCours = tomeEnCours(c);
    zone.innerHTML = '<div class="lv-barre-outils">'
      + '<button type="button" class="lv-pilule" id="lv-col-retour">← Bibliothèque</button>'
      + '<span class="lv-pilule-vue">' + esc(c.nom) + '</span><span class="lv-compteur">' + items.length + (items.length !== c.nb ? ' / ' + c.nb : '') + '</span>'
      + '<label class="lv-tri">Trier <select id="lv-tri-col">'
      + '<option value="tome"' + (tri === 'tome' ? ' selected' : '') + '>Par numéro de tome</option>'
      + '<option value="titre"' + (tri === 'titre' ? ' selected' : '') + '>Par titre</option>'
      + '<option value="ajout"' + (tri === 'ajout' ? ' selected' : '') + '>Par date d\u2019ajout</option></select></label>'
      + (enCours && c.ids.some(aDeLaProgression) ? '<button type="button" class="lv-pilule claire" id="lv-col-reprendre">Reprendre n°' + esc(numTome(enCours) || '?') + (sousCourt(enCours) ? ' · ' + esc(sousCourt(enCours)) : '') + '</button>' : '')
      + '<button type="button" class="lv-pilule" id="lv-col-gemini">Vérifier avec Gemini</button>'
      + '<button type="button" class="lv-pilule" id="lv-col-defaire" title="Défaire la collection (les livres restent en place)">Défaire</button>'
      + '</div>'
      + (items.length ? sections.map(function (sec) { return (sec.nom ? '<h3 class="lv-col-section">' + esc(sec.nom) + ' <span class="lv-doux">(' + sec.items.length + ')</span></h3>' : '')
        + '<div class="lv-grille" style="--lv-vignette:' + etat.vignette + 'px">' + sec.items.map(function (l) {
        return '<div class="lv-carte" role="button" tabindex="0" data-id="' + esc(l.id) + '">' + couvHtml(l)
          + (estLu(l) ? '<span class="lv-coche-lu" title="Lu">✓</span>' : '')
          + (l.tome != null ? '<span class="lv-tome-nb">n°' + esc(numTome(l)) + '</span>' : '')
          + '<button type="button" class="lv-carte-menu" title="Collection, dossier…" data-menu="' + esc(l.id) + '">⋯</button>'
          + '<div class="lv-carte-titre" title="' + esc(titreLivre(l)) + '">' + esc(titreLivre(l)) + '</div>'
          + '<div class="lv-carte-meta">' + (l.auteur ? esc(l.auteur) + ' · ' : '') + (sousCourt(l) && tri !== 'tome' ? esc(sousCourt(l)) + ' · ' : '') + esc(l.type === 'audio' ? 'Audio' : String(l.ext || '').toUpperCase()) + '</div></div>';
      }).join('') + '</div>'; }).join('') : '<p class="lv-doux lv-centre">Aucun tome ne correspond.</p>');
    $('lv-col-retour').addEventListener('click', function () { choisirVue('tous'); });
    $('lv-tri-col').addEventListener('change', function () { ecrireLocal('livres-tri-col', this.value); rendreGrille(); });
    if ($('lv-col-reprendre')) $('lv-col-reprendre').addEventListener('click', function () { location.hash = 'livre=' + encodeURIComponent(enCours.id); });
    $('lv-col-gemini').addEventListener('click', function () { verifierAvecGemini(c.nom, c.ids, c.cle, false); });
    $('lv-col-defaire').addEventListener('click', async function () {
      if (!window.confirm('Défaire la collection « ' + c.nom + ' » ? Les livres restent à leur place ; elle sera de nouveau proposée.')) return;
      const rep = await api('POST', '/livres/collections/suggestion', { cle: c.cle, action: 'defaire' });
      if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Refusé'), 5000); return; }
      etat.vue = 'tous'; ecrireLocal('livres-vue', 'tous');
      if (await chargerBibliotheque()) rendreGrille();
    });
    zone.querySelectorAll('.lv-carte').forEach(function (b) {
      b.addEventListener('click', function (e) { if (e.target.closest('.lv-carte-menu') || e.target.closest('.lv-couv-televerser')) return; location.hash = 'livre=' + encodeURIComponent(b.dataset.id); });
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === b) location.hash = 'livre=' + encodeURIComponent(b.dataset.id); });
    });
    zone.querySelectorAll('.lv-carte-menu').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); ouvrirMenuDeplacer(livreParId(b.dataset.menu), b); });
    });
    brancherCouvertures(zone);
  }
  function htmlLateraleCollections() {
    const cols = etat.collections || [];
    if (!cols.length) return '';
    const ouvertes = lireLocal('livres-col-ouvertes', []) || [];
    return '<div class="lv-lat-titre">COLLECTIONS</div>' + cols.map(function (c) {
      const ouvert = ouvertes.indexOf(c.cle) >= 0;
      return '<div class="lv-lat-col' + (ouvert ? ' ouvert' : '') + '" data-cle="' + esc(c.cle) + '">'
        + '<div class="lv-lat-item' + (etat.vue === 'col:' + c.cle ? ' actif' : '') + '" role="button" tabindex="0" data-vue="col:' + esc(c.cle) + '" data-sans-depot="1">'
        + '<button type="button" class="lv-lat-chevron" data-deplier="' + esc(c.cle) + '" aria-expanded="' + ouvert + '" title="Déplier / replier">›</button>'
        + '<span class="lv-lat-nom">' + esc(c.nom) + ' (' + c.nb + ')</span></div>'
        + (ouvert ? '<div class="lv-lat-tomes">' + (function () {
          let sousPrec = null;
          return c.ids.map(function (id) {
            const l = livreParId(id);
            if (!l) return '';
            let entete = '';
            if ((c.sous_series || []).length > 1 && (l.sous_serie_cle || '') !== sousPrec) {
              sousPrec = l.sous_serie_cle || '';
              entete = '<div class="lv-lat-sous">' + esc(l.sous_serie || '') + '</div>';
            }
            return entete + '<div class="lv-lat-tome" role="button" tabindex="0" data-ouvrir="' + esc(id) + '"><span class="lv-doux">' + esc(numTome(l) || '·') + '</span> ' + esc(titreLivre(l)) + '</div>';
          }).join('');
        })() + '</div>' : '')
        + '</div>';
    }).join('');
  }
  function brancherLateraleCollections(lat) {
    lat.querySelectorAll('[data-deplier]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        const o = lireLocal('livres-col-ouvertes', []) || [];
        const i = o.indexOf(b.dataset.deplier);
        if (i >= 0) o.splice(i, 1); else o.push(b.dataset.deplier);
        ecrireLocal('livres-col-ouvertes', o);
        rendreLaterale();
      });
    });
    lat.querySelectorAll('[data-ouvrir]').forEach(function (d) {
      d.addEventListener('click', function () { location.hash = 'livre=' + encodeURIComponent(d.dataset.ouvrir); });
      d.addEventListener('keydown', function (e) { if (e.key === 'Enter') d.click(); });
    });
  }
  async function actionCollectionLivre(l, action) {
    let corps = { id: l.id, action: action };
    if (action === 'deplacer') {
      const noms = (etat.collections || []).map(function (c) { return c.nom; });
      const nom = window.prompt('Collection pour « ' + titreLivre(l) + ' »' + (noms.length ? '\nExistantes : ' + noms.join(', ') : '') + '\n\nNom de la collection :', l.collection || '');
      if (!nom || !nom.trim()) return;
      const exist = (etat.collections || []).find(function (c) { return c.nom.toLowerCase() === nom.trim().toLowerCase(); });
      const tome = window.prompt('Numéro de tome (laisser vide si inconnu) :', numTome(l));
      corps.collection = exist ? exist.nom : nom.trim();
      if (exist) corps.cle = exist.cle;
      corps.tome = tome && !isNaN(parseFloat(tome.replace(',', '.'))) ? parseFloat(tome.replace(',', '.')) : null;
    }
    const rep = await api('POST', '/livres/collection', corps);
    if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Refusé'), 5000); return; }
    toast(action === 'deplacer' ? '✓ Ajouté à « ' + corps.collection + ' »' : (action === 'sortir' ? '✓ Sorti de la collection' : '✓ Détection automatique rétablie'));
    if (await chargerBibliotheque()) rendreGrille();
  }

  /* Fenêtre : création manuelle et aperçu Gemini (rien n'est appliqué sans clic) */
  function ouvrirFenetre(html) {
    let f = $('lv-fenetre');
    if (!f) {
      f = document.createElement('div');
      f.id = 'lv-fenetre';
      f.className = 'lv-fenetre';
      document.body.appendChild(f);
      f.addEventListener('click', function (e) { if (e.target === f) f.hidden = true; });
    }
    f.innerHTML = '<div class="lv-fenetre-boite" role="dialog" aria-modal="true"><button type="button" class="lv-fenetre-fermer" title="Fermer">✕</button>' + html + '</div>';
    f.hidden = false;
    f.querySelector('.lv-fenetre-fermer').addEventListener('click', function () { f.hidden = true; });
    return f;
  }
  function ouvrirCreationCollection(idsPreselection) {
    const livres = etat.livres.slice().sort(function (a, b) { return titreLivre(a).localeCompare(titreLivre(b), 'fr', { numeric: true }); });
    const f = ouvrirFenetre('<h3>Créer une collection</h3>'
      + '<input type="text" id="lv-colc-nom" class="lv-recherche" placeholder="Nom de la collection (ex. OSS 117)">'
      + '<input type="search" id="lv-colc-filtre" class="lv-recherche" placeholder="Filtrer les livres…">'
      + '<div class="lv-fenetre-liste" id="lv-colc-liste">' + livres.map(function (l) {
        return '<label class="lv-fenetre-ligne"><input type="checkbox" value="' + esc(l.id) + '"' + (idsPreselection.indexOf(l.id) >= 0 ? ' checked' : '') + '><span>' + esc(titreLivre(l)) + '</span><small class="lv-doux">' + esc(l.collection ? '(' + l.collection + ') ' : '') + esc(l.id) + '</small></label>';
      }).join('') + '</div>'
      + '<div class="lv-fenetre-actions"><span class="lv-doux" id="lv-colc-compte"></span><button type="button" class="lv-pilule claire" id="lv-colc-ok">Créer</button></div>');
    const compte = function () { $('lv-colc-compte').textContent = f.querySelectorAll('#lv-colc-liste input:checked').length + ' livre(s) choisi(s)'; };
    compte();
    f.querySelector('#lv-colc-liste').addEventListener('change', compte);
    $('lv-colc-filtre').addEventListener('input', function () {
      const q = this.value.trim().toLowerCase();
      f.querySelectorAll('.lv-fenetre-ligne').forEach(function (r) { r.hidden = q && r.textContent.toLowerCase().indexOf(q) < 0; });
    });
    $('lv-colc-ok').addEventListener('click', async function () {
      const nom = $('lv-colc-nom').value.trim();
      const ids = Array.prototype.map.call(f.querySelectorAll('#lv-colc-liste input:checked'), function (c) { return c.value; });
      if (!nom || !ids.length) { toast('Donne un nom et coche au moins un livre.'); return; }
      const rep = await api('POST', '/livres/collections/creer', { nom: nom, ids: ids });
      if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Refusé'), 5000); return; }
      f.hidden = true;
      toast('✓ Collection « ' + nom + ' » créée (' + ids.length + ' livres)');
      if (await chargerBibliotheque()) rendreGrille();
    });
  }
  async function verifierAvecGemini(nom, ids, cle, estSuggestion) {
    const f = ouvrirFenetre('<h3>Vérification Gemini : ' + esc(nom) + '</h3><p class="lv-doux">Gemini relit ' + ids.length + ' titres et noms de fichiers en arrière-plan… (jusqu\u2019à 2-3 minutes pour une grosse collection)</p>');
    let rep;
    try { rep = await api('POST', '/livres/collections/gemini', { nom: nom, ids: ids }); }
    catch (e) { rep = { ok: false, erreur: e.message || String(e) }; }
    if (f.hidden) return;
    if (!rep.ok) { ouvrirFenetre('<h3>Vérification Gemini</h3><p>✗ ' + esc(rep.erreur || 'échec') + '</p>'); return; }
    const fmt = function (v) { return v == null ? '–' : String(v).replace('.', ','); };
    const lignes = rep.livres.map(function (x, k) {
      const chT = x.titre && x.titre !== x.avant_titre;
      const chN = (x.tome == null ? null : x.tome) !== (x.avant_tome == null ? null : x.avant_tome);
      const change = chT || chN || !x.appartient;
      return '<tr class="' + (change ? 'change' : '') + (!x.appartient ? ' intrus' : '') + '"><td><input type="checkbox" data-k="' + k + '"' + (change ? ' checked' : '') + (change ? '' : ' disabled') + '></td>'
        + '<td>' + esc(x.avant_titre) + '<small class="lv-doux"> n°' + fmt(x.avant_tome) + '</small></td>'
        + '<td>' + (!x.appartient ? '<b>Sortir de la collection</b>' : esc(x.titre || x.avant_titre) + '<small class="lv-doux"> n°' + fmt(x.tome) + '</small>') + (x.remarque ? '<br><small class="lv-doux">' + esc(x.remarque) + '</small>' : '') + '</td></tr>';
    }).join('');
    const incoh = (rep.incoherences || []).map(function (x) { return '<li><b>' + esc(x.type) + '</b> : ' + esc(x.detail) + '</li>'; }).join('');
    const nomChange = rep.collection && rep.collection !== nom;
    const f2 = ouvrirFenetre('<h3>Aperçu avant / après : ' + esc(nom) + '</h3>'
      + '<p class="lv-doux">Rien n\u2019est appliqué sans ton clic. Seuls les noms affichés changent (config\\collections.json) : jamais les fichiers, jamais Readarr.</p>'
      + (nomChange ? '<label class="lv-fenetre-ligne"><input type="checkbox" id="lv-gem-nom" checked><span>Nom de la collection : <s>' + esc(nom) + '</s> → <b>' + esc(rep.collection) + '</b></span></label>' : '')
      + (incoh ? '<div class="lv-gem-incoh"><b>Incohérences signalées</b><ul>' + incoh + '</ul></div>' : '<p class="lv-doux">Aucune incohérence signalée.</p>')
      + '<div class="lv-fenetre-liste"><table class="lv-gem-table"><thead><tr><th></th><th>Avant</th><th>Après</th></tr></thead><tbody>' + lignes + '</tbody></table></div>'
      + '<div class="lv-fenetre-actions"><button type="button" class="lv-pilule" id="lv-gem-annuler">Annuler</button><button type="button" class="lv-pilule claire" id="lv-gem-ok">' + (estSuggestion ? 'Créer la collection avec ces corrections' : 'Appliquer la sélection') + '</button></div>');
    $('lv-gem-annuler').addEventListener('click', function () { f2.hidden = true; });
    $('lv-gem-ok').addEventListener('click', async function () {
      const choisies = [];
      f2.querySelectorAll('input[data-k]:checked').forEach(function (c) {
        const x = rep.livres[Number(c.dataset.k)];
        if (!x.appartient) choisies.push({ id: x.id, retirer: true });
        else {
          const ln = { id: x.id };
          if (x.titre && x.titre !== x.avant_titre) ln.titre = x.titre;
          ln.tome = x.tome;
          choisies.push(ln);
        }
      });
      const nomFinal = (nomChange && $('lv-gem-nom') && $('lv-gem-nom').checked) ? rep.collection : nom;
      if (estSuggestion) {
        const a = await api('POST', '/livres/collections/suggestion', { cle: cle, nom: nomFinal, action: 'accepter' });
        if (!a.ok) { toast('✗ ' + (a.erreur || 'Refusé'), 5000); return; }
      }
      const r2 = await api('POST', '/livres/collections/appliquer', { cle: cle, nom: nomFinal, lignes: choisies });
      if (!r2.ok) { toast('✗ ' + (r2.erreur || 'Refusé'), 5000); return; }
      f2.hidden = true;
      toast('✓ ' + (estSuggestion ? 'Collection « ' + nomFinal + ' » créée, ' : '') + r2.modifications + ' correction(s) appliquée(s)');
      if (await chargerBibliotheque()) rendreGrille();
    });
  }

  function ouvrirMenuDeplacer(l, ancre) {
    if (!l) return;
    const m = $('lv-menu-dep');
    const options = [{ v: '', nom: 'Racine (non classé)' }].concat(etat.categories.map(function (c) { return { v: c.nom, nom: c.nom }; }));
    m.innerHTML = '<div class="lv-menu-titre">Déplacer vers…</div>' + options.map(function (o) {
      const ici = o.v ? o.v === l.categorie : !l.dossier;
      return '<button type="button" data-vers="' + esc(o.v) + '"' + (ici ? ' disabled' : '') + '>' + (o.v ? ICONES.dossier : ICONES.boite) + '<span>' + esc(o.nom) + '</span></button>';
    }).join('') + '<button type="button" data-nouveau="1">' + ICONES.dossier + '<span>+ Nouveau dossier…</span></button>'
      + (l.readarr ? '<p class="lv-menu-note">Géré par Readarr : sa surveillance sera coupée pour ce livre</p>' : '')
      + '<div class="lv-menu-titre">Collection</div>'
      + '<button type="button" data-col-action="deplacer">' + ICONES.livre + '<span>Déplacer vers la collection…</span></button>'
      + (l.collection ? '<button type="button" data-col-action="sortir">' + ICONES.boite + '<span>Sortir de « ' + esc(l.collection) + ' »</span></button>' : '')
      + (l.collection_source === 'sortie' || l.collection_source === 'manuel' ? '<button type="button" data-col-action="auto">' + ICONES.boite + '<span>Détection automatique</span></button>' : '');
    const r = ancre.getBoundingClientRect();
    m.style.left = Math.min(window.innerWidth - 250, r.left) + 'px';
    m.style.top = Math.max(8, Math.min(window.innerHeight - 40 - 38 * (options.length + 5), r.bottom + 6)) + 'px';
    m.hidden = false;
    m.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', async function () {
        m.hidden = true;
        if (b.dataset.colAction) { actionCollectionLivre(l, b.dataset.colAction); return; }
        if (b.dataset.nouveau) { const nom = await nouveauDossier(); if (nom) deplacerLivre(etat.livres.find(function (x) { return x.id === l.id; }) || l, nom); return; }
        deplacerLivre(l, b.dataset.vers || '');
      });
    });
  }
  document.addEventListener('click', function (e) { const m = $('lv-menu-dep'); if (!m.hidden && !e.target.closest('#lv-menu-dep') && !e.target.closest('.lv-carte-menu')) m.hidden = true; });

  function migrerCles(ancien, nouveau) {
    ['livres-pos:', 'livres-tts:', 'livres-lu:', 'livres-voix:'].forEach(function (p) {
      try {
        const v = localStorage.getItem(p + ancien);
        if (v != null && localStorage.getItem(p + nouveau) == null) { localStorage.setItem(p + nouveau, v); localStorage.removeItem(p + ancien); }
      } catch (_) {}
    });
  }
  async function deplacerLivre(l, vers) {
    if (!l) return;
    // Livre géré par Readarr : le service coupe d'abord la surveillance Readarr de ce livre (pas de l'auteur), puis déplace.
    try {
      const rep = await api('POST', '/livres/deplacer', { id: l.id, vers: vers });
      if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Déplacement refusé'), 6000); return; }
      Object.keys(rep.correspondances || {}).forEach(function (a) { migrerCles(a, rep.correspondances[a]); });
      toast('✓ ' + (rep.dossier_entier ? 'Dossier « ' + rep.element + ' »' : '« ' + titreLivre(l) + ' »') + ' déplacé vers ' + (vers || 'la racine') + ((rep.annexes || []).length ? ' (+ ' + rep.annexes.length + ' fichier(s) associé(s))' : '') + (rep.readarr_info ? ' · ' + rep.readarr_info : ''), 6000);
      if (await chargerBibliotheque()) rendreGrille();
    } catch (e) { toast('✗ ' + (e.message || e), 6000); }
  }
  async function nouveauDossier() {
    const nom = window.prompt('Nom du nouveau dossier (ex. Politique, SF, Polars) :', '');
    if (!nom || !nom.trim()) return '';
    try {
      const rep = await api('POST', '/livres/dossier', { nom: nom });
      if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Création refusée'), 5000); return ''; }
      toast(rep.existait ? 'Dossier « ' + rep.nom + ' » déjà présent : ajouté à la liste' : '✓ Dossier « ' + rep.nom + ' » créé');
      if (await chargerBibliotheque()) rendreGrille();
      return rep.nom;
    } catch (e) { toast('✗ ' + (e.message || e), 5000); return ''; }
  }
  async function renommerDossier(ancien) {
    const nouveau = window.prompt('Nouveau nom du dossier « ' + ancien + ' » :', ancien);
    if (!nouveau || !nouveau.trim() || nouveau.trim() === ancien) return;
    try {
      const rep = await api('POST', '/livres/dossier/renommer', { ancien: ancien, nouveau: nouveau });
      if (!rep.ok) { toast('✗ ' + (rep.erreur || 'Renommage refusé'), 5000); return; }
      etat.livres.forEach(function (l) { if (l.id.indexOf(ancien + '/') === 0) migrerCles(l.id, rep.nouveau + l.id.slice(ancien.length)); });
      if (etat.vue === 'cat:' + ancien) { etat.vue = 'cat:' + rep.nouveau; ecrireLocal('livres-vue', etat.vue); }
      toast('✓ Dossier renommé en « ' + rep.nouveau + ' »');
      if (await chargerBibliotheque()) rendreGrille();
    } catch (e) { toast('✗ ' + (e.message || e), 5000); }
  }

  async function chargerCfg() {
    try {
      const rep = await api('GET', '/livres/config');
      $('lv-cfg-input').value = rep.dossier_reglage || '';
      $('lv-cfg-msg').textContent = rep.trouve ? 'Dossier utilisé : ' + rep.dossier : 'Aucun dossier trouvé.';
    } catch (_) {}
  }

  /* ---------------------------------------------------------------- Page livre */
  function ouvrirLivre(livre) {
    arreterTout();
    etat.livre = livre;
    ecrireLocal('livres-ouvert:' + livre.id, Date.now());
    etat.texte = null;
    etat.chapitresAudio = [];
    document.body.classList.add('lv-mode-livre');
    $('lv-titre').textContent = titreLivre(livre);
    $('lv-sous-titre').textContent = (livre.type === 'audio' ? 'Livre audio' : livre.ext.toUpperCase());
    if ($('lv-auteur-barre')) { const am = String(livre.auteur || '').trim() || ligneMetaLivre(livre); $('lv-auteur-barre').textContent = am; $('lv-auteur-barre').hidden = !am; }
    $('lv-recherche').hidden = true;
    $('lv-haut-maison').hidden = false;
    $('lv-traduire-barre').hidden = (livre.type === 'audio');
    $('lv-traduire').classList.toggle('actif', !!lireLocal('livres-traduire:' + livre.id, false));
    $('lv-retour').disabled = false;
    $('lv-dock').hidden = false;
    const estAudio = livre.type === 'audio';
    $('dk-recul').hidden = !estAudio;
    $('dk-avance').hidden = !estAudio;
    $('dk-voix').hidden = estAudio;
    window.scrollTo(0, 0);

    const zone = $('lv-contenu');
    zone.innerHTML = `
      <div class="lv-livre">
        <aside class="lv-fiche">
          ${couvHtml(livre)}
          <span class="lv-puce lv-badge-format">${esc(estAudio ? 'Livre audio' : livre.ext)}</span>
          <div class="lv-versions-bloc" id="lv-versions-bloc" hidden></div>
          <h1 hidden>${esc(titreLivre(livre))}</h1>
          <div class="lv-doux" hidden>${esc(ligneMetaLivre(livre))}</div>
          ${estAudio ? '' : '<div class="lv-voix-livre" id="lv-voix-livre"><label for="lv-voix-livre-select" class="lv-puce">Voix de ce livre</label><select id="lv-voix-livre-select" aria-label="Voix de lecture de ce livre"></select>'
            + '<div class="lv-voix2-ligne" id="lv-voix2-ligne" hidden><label for="lv-voix2-select" class="lv-puce">2e voix (dialogues)</label><select id="lv-voix2-select" aria-label="Deuxième voix pour les dialogues"></select><button type="button" class="lv-mini" id="lv-voix2-retirer" title="Retirer la 2e voix">✕</button></div>'
            + '<button type="button" class="lv-mini" id="lv-voix2-ajouter">+ Ajouter une voix</button>'
            + '<label class="lv-gemini-opt"><input type="checkbox" id="lv-gemini-actif"> Préparer le texte avec Gemini</label>'
            + '<div class="lv-gemini-resume" id="lv-gemini-resume"></div>'
            + '<select id="lv-gemini-prompt" aria-label="Prompt Gemini" hidden></select>'
            + '<div class="lv-doux lv-gemini-etat" id="lv-gemini-etat"></div>'
            + '<div class="lv-persos" id="lv-persos" hidden></div></div>'}
          <div class="lv-fiche-couv lv-seg lv-seg-actions" role="group" aria-label="Lecture et jaquette">
            ${estAudio
              ? '<button type="button" id="lv-ecouter" class="lv-seg-lire" title="Écouter">▶ ÉCOUTER</button><button type="button" id="lv-ecouter-debut" title="Reprendre au début">DÉBUT</button>'
              : '<button type="button" id="lv-lire-tout" class="lv-seg-lire" title="Lire tout le livre">▶ TOUT</button><button type="button" id="lv-lire-chap" title="Lire depuis ce chapitre">DEPUIS CHAP.</button><button type="button" id="lv-enreg-audio" title="Enregistrer le livre en totalité en version AUDIO dans son dossier">● AUDIO</button>'}
            ${estLivreAudioMultiple(livre) ? '<button type="button" id="lv-fusionner" title="Fusionner les fichiers d\u2019un livre audio">FUSIONNER</button>' : ''}
            <button type="button" id="lv-couv-televerser" title="Changer la jaquette (téléverser)">TÉLÉVERSER</button>
            <button type="button" id="lv-couv-url" title="Jaquette depuis une URL">URL</button>
            <button type="button" id="lv-couv-plex" title="Enregistrer la couverture pour Plex" hidden>POUR PLEX</button>
          </div>
        </aside>
        <article class="lv-texte" id="lv-article"><p class="lv-doux">Chargement…</p></article>
        <aside class="lv-chap-panneau" id="lv-chap-panneau" aria-label="Chapitres">
          <div class="lv-chap-entete">
            <button type="button" class="lv-chap-replier" id="lv-chap-replier" title="Replier la liste" aria-expanded="true">›</button>
            <span class="lv-puce" id="lv-chap-titre">${estAudio ? 'Chapitres' : (livre.type === 'pdf' ? 'Pages' : 'Chapitres')}</span>
            <span class="lv-doux lv-chap-compte" id="lv-chap-compte"></span>
          </div>
          <div class="lv-chap-vue" id="lv-chap-vue" hidden><button type="button" data-vue="signets">Signets</button><button type="button" data-vue="pages">Pages</button></div>
          <div class="lv-chapitres" id="lv-chapitres"><p class="lv-doux">Chargement…</p></div>
        </aside>
      </div>`;
    brancherPanneauChapitres();
    brancherCouvertures(zone);
    majBoutonsCouv();
    $('lv-couv-televerser').addEventListener('click', function () { choisirFichierCouv(livre); });
    $('lv-couv-url').addEventListener('click', couvDepuisUrl);
    $('lv-couv-plex').addEventListener('click', function () { enregistrerCouv('extraite', ''); });
    if ($('lv-fusionner')) $('lv-fusionner').addEventListener('click', function () { basculerPanneauFusion(livre); });
    if ($('lv-enreg-audio')) $('lv-enreg-audio').addEventListener('click', function () { basculerPanneauEnregAudio(livre); });
    chargerVersionsLivre(livre);
    if ($('lv-voix-livre-select')) {
      $('lv-voix-livre-select').addEventListener('change', function () { appliquerVoix(this.value); });
      peindreVoixLivre();
      brancherGeminiLivre(livre);
    }
    if (estAudio) rendreAudio(livre); else preparerTexte(livre);
    majDock();
  }

  function majBoutonsCouv() {
    const b = $('lv-couv-plex');
    if (!b || !etat.livre) return;
    b.hidden = !!etat.livre.jpeg || !!etat.livre.sansCouv;
  }

  /* ---------------------------------------------------------------- Couverture */
  let livreCibleCouv = null;
  function choisirFichierCouv(l) {
    livreCibleCouv = l;
    $('lv-fichier-couv').value = '';
    $('lv-fichier-couv').click();
  }
  async function enregistrerCouv(source, donnees, livreCible) {
    const l = livreCible || etat.livre;
    if (!l) return;
    if (l.jpeg && source !== 'extraite' && !confirm('Une couverture .jpeg existe déjà : elle sera gardée en .bak et remplacée. Continuer ?')) return;
    toast('Enregistrement de la couverture…');
    try {
      const rep = await api('POST', '/livres/couverture', { id: l.id, source: source, donnees: donnees });
      if (!rep.ok) { toast('Couverture : ' + (rep.erreur || 'échec'), 5000); return; }
      l.jpeg = true;
      l.sansCouv = false;
      boitesCouv(l).forEach(function (b) { const t = b.querySelector('.lv-couv-televerser'); if (t) t.hidden = true; });
      majEtatCouv(l, '');
      rafraichirCouv(l);
      toast('Couverture enregistrée : ' + rep.fichier + (rep.ancienne ? ' (ancienne gardée : ' + rep.ancienne + ')' : ''), 5000);
      majBoutonsCouv();
    } catch (e) { toast('Couverture : ' + (e.message || e), 5000); }
  }
  function couvDepuisUrl() {
    const url = prompt('Colle l\u2019adresse de l\u2019image de couverture (http ou https) :');
    if (url && url.trim()) enregistrerCouv('url', url.trim());
  }
  $('lv-fichier-couv').addEventListener('change', function () {
    const f = this.files && this.files[0];
    if (!f) return;
    const lecteur = new FileReader();
    const cible = livreCibleCouv;
    lecteur.onload = function () { enregistrerCouv('b64', String(lecteur.result || ''), cible); };
    lecteur.readAsDataURL(f);
  });

  /* ---------------------------------------------------------------- Livre audio */
  async function rendreAudio(livre) {
    etat.audioMulti = estLivreAudioMultiple(livre);
    etat.pisteIndex = 0;
    etat.pisteIdCourant = '';
    etat.chapitresAudio = etat.audioMulti ? chapitresDepuisPistes(livre.pistes || [livre.id]) : [];
    const pos0 = lirePosAudio(livre.id);
    if (etat.audioMulti && etat.chapitresAudio.length) {
      etat.pisteIndex = Math.max(0, Math.min(etat.chapitresAudio.length - 1, pos0.i));
    }
    const chap0 = etat.audioMulti ? etat.chapitresAudio[etat.pisteIndex] : null;
    const src0 = (chap0 && chap0.id) ? urlFichierId(chap0.id) : urlFichier(livre);
    etat.pisteIdCourant = (chap0 && chap0.id) ? chap0.id : livre.id;
    etat.audioAttente = { pos: pos0.t || 0, jouer: false };

    const art = $('lv-article');
    const vit = lireLocal('livres-vitesse', 1);
    art.innerHTML = `
      <div class="lv-audio">
        <div class="lv-texte-entete"><span class="lv-puce">Livre audio</span><span class="lv-doux" id="lv-audio-info"></span></div>
        <h2>${esc(titreLivre(livre))}</h2>
        <audio id="lv-audio" preload="metadata" src="${esc(src0)}"></audio>
        <input type="range" id="lv-audio-pos" min="0" max="1000" value="0" aria-label="Position">
        <div class="lv-audio-temps"><span id="lv-audio-cur">0:00</span><span id="lv-audio-chap"></span><span id="lv-audio-dur">--:--</span></div>
        <div class="lv-pied">
          <button class="lv-rond" type="button" id="lv-audio-recul" title="−30 s">${ICONES.gauche}</button>
          <button class="lv-pilule claire" type="button" id="lv-audio-lecture">▶ Lecture</button>
          <button class="lv-rond" type="button" id="lv-audio-avance" title="+30 s">${ICONES.droite}</button>
        </div>
      </div>`;
    const a = $('lv-audio');
    a.playbackRate = vit;
    $('dk-vitesse-txt').textContent = String(vit).replace('.', ',') + '×';
    a.addEventListener('loadedmetadata', function () {
      const att = etat.audioAttente || {};
      const pos = Number(att.pos) || 0;
      if (pos > 2 && (!a.duration || pos < a.duration - 2)) {
        a.currentTime = pos;
        if ($('lv-audio-info')) $('lv-audio-info').textContent = 'Reprise à ' + formaterTemps(pos);
      }
      if ($('lv-audio-dur')) $('lv-audio-dur').textContent = formaterTemps(a.duration);
      a.playbackRate = lireLocal('livres-vitesse', 1);
      if (att.jouer) a.play().catch(function () {});
      etat.audioAttente = null;
      majChapitreAudio();
    });
    let dernier = 0;
    a.addEventListener('timeupdate', function () {
      if (!a.duration) return;
      $('lv-audio-cur').textContent = formaterTemps(a.currentTime);
      if (document.activeElement !== $('lv-audio-pos')) $('lv-audio-pos').value = Math.round(a.currentTime / a.duration * 1000);
      progressionAudio(a);
      if (Math.abs(a.currentTime - dernier) >= 5) {
        dernier = a.currentTime;
        ecrirePosAudio(livre.id, etat.audioMulti ? etat.pisteIndex : 0, a.currentTime);
      }
      majChapitreAudio();
    });
    a.addEventListener('play', majDock);
    a.addEventListener('pause', function () {
      ecrirePosAudio(livre.id, etat.audioMulti ? etat.pisteIndex : 0, a.currentTime);
      majDock();
    });
    a.addEventListener('ended', function () {
      if (etat.audioMulti && etat.pisteIndex < etat.chapitresAudio.length - 1) {
        chargerPisteAudio(etat.pisteIndex + 1, { jouer: true, pos: 0 });
        return;
      }
      ecrirePosAudio(livre.id, 0, 0);
      marquerLu(livre, true);
      majDock();
    });
    a.addEventListener('error', function () { toast('Lecture impossible (fichier ou format non pris en charge).', 5000); });
    $('lv-audio-pos').addEventListener('change', function () {
      const dur = (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url' && mini.etat.duree > 0)
        ? Number(mini.etat.duree)
        : (a.duration || 0);
      if (!dur) return;
      const cible = this.value / 1000 * dur;
      if (a.duration) a.currentTime = Math.min(a.duration, cible);
      if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') {
        miniCommande('aller', cible);
      }
    });
    $('lv-audio-lecture').addEventListener('click', basculerLecture);
    $('lv-audio-recul').addEventListener('click', function () {
      if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') { miniCommande('precedent'); return; }
      a.currentTime = Math.max(0, a.currentTime - 30);
    });
    $('lv-audio-avance').addEventListener('click', function () {
      if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') { miniCommande('suivant'); return; }
      a.currentTime = Math.min(a.duration || 1e9, a.currentTime + 30);
    });
    $('lv-ecouter').addEventListener('click', function () { a.play().catch(function () {}); });
    $('lv-ecouter-debut').addEventListener('click', function () {
      if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') {
        if (etat.audioMulti) {
          etat.pisteIndex = 0;
          if (etat.chapitresAudio[0] && etat.chapitresAudio[0].id) etat.pisteIdCourant = etat.chapitresAudio[0].id;
          majChapitreAudio();
          miniCommande('piste', 0);
        } else {
          miniCommande('aller', 0);
        }
        return;
      }
      if (etat.audioMulti) chargerPisteAudio(0, { jouer: true, pos: 0 });
      else { a.currentTime = 0; a.play().catch(function () {}); }
    });

    peindreListeChapitresAudio();
    try {
      const rep = await api('GET', '/livres/chapitres-audio?id=' + encodeURIComponent(livre.id));
      const chaps = (rep && rep.chapitres) || [];
      if (chaps.length && etat.livre && etat.livre.id === livre.id) {
        const idAvant = etat.pisteIdCourant;
        etat.chapitresAudio = chaps;
        etat.audioMulti = !!(chaps.length > 1 && chaps[0].id);
        if (etat.audioMulti) {
          let ni = chaps.findIndex(function (c) { return c.id === idAvant; });
          if (ni < 0) ni = Math.max(0, Math.min(chaps.length - 1, pos0.i));
          etat.pisteIndex = ni;
          const voulu = chaps[ni];
          if (voulu && voulu.id && voulu.id !== idAvant) {
            const enLecture = a && !a.paused;
            chargerPisteAudio(ni, { jouer: enLecture, pos: pos0.t || 0 });
          }
        }
      }
    } catch (_) {}
    peindreListeChapitresAudio();
    majDock();
  }
  function progressionAudio(a) {
    if (etat.audioMulti && etat.chapitresAudio.length) {
      let avant = 0, total = 0;
      etat.chapitresAudio.forEach(function (c, i) {
        const d = Number(c.duree) || 0;
        total += d;
        if (i < etat.pisteIndex) avant += d;
      });
      if (total > 0) { progression((avant + (a.currentTime || 0)) / total); return; }
    }
    if (a.duration) progression(a.currentTime / a.duration);
  }
  function chargerPisteAudio(i, opts) {
    opts = opts || {};
    const chaps = etat.chapitresAudio || [];
    const a = $('lv-audio');
    if (!a || !chaps.length) return;
    i = Math.max(0, Math.min(chaps.length - 1, i));
    const c = chaps[i];
    const jouer = !!opts.jouer;
    const pos = opts.pos != null ? opts.pos : 0;
    etat.pisteIndex = i;
    if (!c.id) {
      etat.audioAttente = { pos: (c.debut || 0) + (pos || 0), jouer: jouer };
      if (a.readyState >= 1) {
        a.currentTime = (c.debut || 0) + (pos || 0);
        etat.audioAttente = null;
        if (jouer) a.play().catch(function () {});
      }
      majChapitreAudio();
      return;
    }
    if (etat.pisteIdCourant === c.id && a.readyState >= 1) {
      a.currentTime = pos || 0;
      if (jouer) a.play().catch(function () {});
      majChapitreAudio();
      return;
    }
    etat.pisteIdCourant = c.id;
    etat.audioAttente = { pos: pos || 0, jouer: jouer };
    a.src = urlFichierId(c.id);
    a.load();
    majChapitreAudio();
  }
  function peindreListeChapitresAudio() {
    const liste = $('lv-chapitres');
    if (!liste) return;
    if (!etat.chapitresAudio.length) {
      liste.innerHTML = '<p class="lv-doux">Pas de chapitres dans ce fichier : utilise ±30 s.</p>';
      return;
    }
    liste.innerHTML = etat.chapitresAudio.map(function (c, i) {
      const temps = c.duree ? formaterTemps(c.duree) : formaterTemps(c.debut);
      return '<button type="button" class="lv-chap" data-i="' + i + '"><span class="lv-chap-num">' + (i + 1) + '</span><span class="lv-chap-titre">'
        + esc(c.titre) + '</span><span class="lv-doux">' + temps + '</span></button>';
    }).join('');
    liste.querySelectorAll('.lv-chap').forEach(function (b) {
      b.addEventListener('click', function () {
        const i = Number(b.dataset.i);
        const c = etat.chapitresAudio[i];
        if (!c) return;
        if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') {
          if (c.id) {
            etat.pisteIndex = i;
            etat.pisteIdCourant = c.id;
            majChapitreAudio();
            miniCommande('piste', i);
          } else {
            miniCommande('aller', (c.debut || 0) + 0.1);
          }
          return;
        }
        if (c.id) chargerPisteAudio(i, { jouer: true, pos: 0 });
        else {
          const a = $('lv-audio');
          if (a) { a.currentTime = (c.debut || 0) + 0.1; a.play().catch(function () {}); }
        }
      });
    });
    majChapitreAudio();
  }
  function indexChapitreAudio() {
    if (etat.audioMulti) return (etat.chapitresAudio && etat.chapitresAudio.length) ? etat.pisteIndex : -1;
    const a = $('lv-audio');
    if (!a || !etat.chapitresAudio.length) return -1;
    let idx = 0;
    etat.chapitresAudio.forEach(function (c, i) { if (a.currentTime >= c.debut) idx = i; });
    return idx;
  }
  function majChapitreAudio() {
    const i = indexChapitreAudio();
    if (i < 0) return;
    $('lv-audio-chap').textContent = etat.chapitresAudio[i].titre;
    document.querySelectorAll('#lv-chapitres .lv-chap').forEach(function (b) { b.classList.toggle('actif', Number(b.dataset.i) === i); });
    $('dk-lecture-tag').textContent = (i + 1) + '/' + etat.chapitresAudio.length;
    if ($('lv-chap-compte')) $('lv-chap-compte').textContent = (i + 1) + '/' + etat.chapitresAudio.length;
    const a = document.querySelector('#lv-chapitres .lv-chap.actif');
    const liste = $('lv-chapitres');
    if (a && liste) liste.scrollTop = Math.max(0, a.offsetTop - liste.offsetTop - liste.clientHeight / 2 + 20);
  }

  /* ---------------------------------------------------------------- EPUB / PDF */
  async function preparerTexte(livre) {
    const rep = lireLocal('livres-tts:' + livre.id, { chapitre: 0, para: 0 });
    $('lv-lire-tout').addEventListener('click', function () { arreterTts(); chargerChapitre(0, 0, true); });
    $('lv-lire-chap').addEventListener('click', function () { arreterTts(); demarrerTts(0); });
    await chargerChapitre(rep.chapitre || 0, rep.para || 0, false);
  }

  function brancherPanneauChapitres() {
    const maj = function () {
      const rep = !!lireLocal('livres-chap-replie', false);
      const l = document.querySelector('.lv-livre');
      if (l) l.classList.toggle('chap-replie', rep);
      const b = $('lv-chap-replier');
      if (b) { b.title = rep ? 'Déplier la liste des chapitres' : 'Replier la liste'; b.setAttribute('aria-expanded', rep ? 'false' : 'true'); }
      if (!rep) { const a = document.querySelector('#lv-chapitres .lv-chap.actif'); if (a) a.scrollIntoView({ block: 'center' }); }
    };
    const b = $('lv-chap-replier');
    if (b) b.addEventListener('click', function (e) { e.stopPropagation(); ecrireLocal('livres-chap-replie', !lireLocal('livres-chap-replie', false)); maj(); });
    const pan = $('lv-chap-panneau');
    if (pan) pan.addEventListener('click', function () {
      const l = document.querySelector('.lv-livre');
      if (l && l.classList.contains('chap-replie')) { ecrireLocal('livres-chap-replie', false); maj(); }
    });
    const vue = $('lv-chap-vue');
    if (vue) vue.addEventListener('click', function (e) {
      const x = e.target.closest('[data-vue]');
      if (!x) return;
      ecrireLocal('livres-pdf-vue', x.dataset.vue);
      rendreListeChapitres();
    });
    maj();
    majReserveDock();
  }
  function majReserveDock() {
    const d = $('lv-dock');
    let l = 0;
    if (d && !d.hidden) { const r = d.getBoundingClientRect(); if (r.width) l = Math.max(0, window.innerWidth - r.left); }
    document.documentElement.style.setProperty('--lv-dock-l', Math.round(l) + 'px');
  }
  window.addEventListener('resize', majReserveDock);
  function rendreListeChapitres() {
    const tx = etat.texte, liste = $('lv-chapitres');
    if (!tx || !liste) return;
    const estPdf = etat.livre.type === 'pdf';
    const signets = (estPdf && Array.isArray(tx.signets)) ? tx.signets.filter(function (s) { return s && s.titre && s.page >= 0; }) : [];
    if (signets.length && signets[0].page > 0) signets.unshift({ titre: 'Début', page: 0, niveau: 0 });
    const vueEl = $('lv-chap-vue');
    const vue = signets.length ? (lireLocal('livres-pdf-vue', 'signets') === 'pages' ? 'pages' : 'signets') : 'pages';
    if (vueEl) {
      vueEl.hidden = !signets.length;
      vueEl.querySelectorAll('[data-vue]').forEach(function (b) { b.classList.toggle('actif', b.dataset.vue === vue); });
    }
    if ($('lv-chap-titre')) $('lv-chap-titre').textContent = estPdf ? (vue === 'signets' ? 'Signets' : 'Pages') : 'Chapitres';
    if (estPdf && vue === 'signets') {
      let actifS = -1;
      signets.forEach(function (s, k) { if (s.page <= tx.chapitre) actifS = k; });
      liste.innerHTML = signets.map(function (s, k) {
        return '<div class="lv-chap' + (k === actifS ? ' actif' : '') + '" data-i="' + s.page + '" role="button" tabindex="0" style="padding-left:' + (6 + 12 * Math.min(3, s.niveau || 0)) + 'px"><span class="lv-chap-titre">'
          + esc(/^\s*(\d{1,3}|[IVXLCM]{1,8})\s*$/i.test(s.titre) ? 'Chapitre ' + s.titre.trim() : s.titre) + '</span><span class="lv-doux lv-chap-page">p. ' + (s.page + 1) + '</span><button type="button" class="lv-chap-lire" data-lire="' + s.page + '" title="Lire depuis ici">▶</button></div>';
      }).join('');
      if ($('lv-chap-compte')) $('lv-chap-compte').textContent = signets.length + ' · page ' + (tx.chapitre + 1) + '/' + tx.nb;
      brancherClicsChapitres(liste);
      return;
    }
    if ($('lv-chap-compte')) $('lv-chap-compte').textContent = (tx.chapitre + 1) + '/' + tx.nb;
    let html = '';
    for (let i = 0; i < tx.nb; i++) {
      const titre = estPdf ? 'Page ' + (i + 1) : (tx.chapitres[i] || 'Partie ' + (i + 1));
      html += '<div class="lv-chap' + (i === tx.chapitre ? ' actif' : '') + '" data-i="' + i + '" role="button" tabindex="0"><span class="lv-chap-num">' + (i + 1)
        + '</span><span class="lv-chap-titre">' + esc(titre) + '</span><button type="button" class="lv-chap-lire" data-lire="' + i + '" title="Lire depuis ici">▶</button></div>';
    }
    liste.innerHTML = html;
    brancherClicsChapitres(liste);
    if ($('lv-enreg-audio-panneau') && !$('lv-enreg-audio-panneau').hidden && etat.livre) {
      majInfosPanneauEnregAudio(etat.livre, false);
    }
  }
  function brancherClicsChapitres(liste) {
    liste.querySelectorAll('.lv-chap').forEach(function (d) {
      d.addEventListener('click', function (e) {
        const n = Number(d.dataset.i);
        if (e.target.closest('[data-lire]')) { arreterTts(); chargerChapitre(n, 0, true); }
        else chargerChapitre(n, 0, false);
      });
      d.addEventListener('keydown', function (e) { if (e.key === 'Enter') d.click(); });
    });
    const actif = liste.querySelector('.lv-chap.actif');
    if (actif) liste.scrollTop = Math.max(0, actif.offsetTop - liste.offsetTop - liste.clientHeight / 2 + 20);
  }


  function estTitreGenerique(texte) {
    const t = String(texte || '').trim();
    if (!t || t.length > 80) return false;
    if (/^(\d{1,3}|[IVXLCM]{1,8})([.)]\s*)?$/i.test(t)) return true;
    return /^(chapitre|chapter|partie|part|libro|capitulo|capitolo|book|tome|section|sec\.?)\s+([0-9]{1,3}|[IVXLCM]{1,8}|one|two|three|four|five|six|seven|eight|nine|ten|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|first|second|third|fourth|fifth)\.?$/i.test(t);
  }
  function premierParaLisible(paras, depuis) {
    let i = Math.max(0, depuis || 0);
    const liste = paras || [];
    while (i < liste.length && estTitreGenerique(liste[i])) i++;
    return i;
  }
  function traductionActive() {
    return !!(etat.livre && lireLocal('livres-traduire:' + etat.livre.id, false));
  }
  function relierParas() {
    document.querySelectorAll('#lv-paras .lv-para').forEach(function (p) {
      p.addEventListener('click', function () { arreterTts(); demarrerTts(Number(p.dataset.para) || 0); });
    });
  }
  function peindreParagraphes() {
    const tx = etat.texte;
    const boite = $('lv-paras');
    const h2 = document.querySelector('#lv-article h2');
    if (!tx || !boite) return;
    if (h2) h2.textContent = (etat.livre && etat.livre.type === 'pdf' ? titreLivre(etat.livre) : (tx.titre || titreLivre(etat.livre))) || '';
    boite.innerHTML = tx.paragraphes.length
      ? tx.paragraphes.map(function (p, i) { return '<p class="lv-para" data-para="' + i + '" title="Clic : lire à partir d\u2019ici">' + esc(p) + '</p>'; }).join('')
      : '<p class="lv-doux">Pas de texte dans cette partie.</p>';
    relierParas();
  }
  async function traduirePack(pack, opts) {
    opts = opts || {};
    const livre = etat.livre;
    if (!pack || !livre || livre.type === 'audio' || pack.traduit) return pack;
    const originaux = pack.paragraphesOrigine || pack.paragraphes;
    const titreOrig = pack.titreOrigine != null ? pack.titreOrigine : pack.titre;
    if (!opts.silencieux) toast('Traduction en français…');
    let rep = null, err = '';
    const selMoteurTrad = document.getElementById('lv-moteur-trad');
    const moteurTrad = (selMoteurTrad && selMoteurTrad.value) || localStorage.getItem('lv_moteur_trad') || 'google';
    try {
      rep = await api('POST', '/livres/traduire', { id: livre.id, chapitre: pack.chapitre, titre: titreOrig || '', textes: originaux, langue_cible: 'fr', moteur: moteurTrad });
    } catch (e) { err = e.message || String(e); }
    if (!rep || !rep.ok) {
      try {
        const loc = await traduireViaChrome(originaux, titreOrig || '');
        rep = { ok: true, deja_fr: false, titre: loc.titre || titreOrig, textes: loc.textes, cache: false, langue_source: '' };
        err = '';
      } catch (e2) {
        if (!opts.silencieux) toast('Traduction indisponible' + (err ? ' (' + err + ')' : '') + ' : le texte original est conservé.', 6000);
        return pack;
      }
    }
    if (rep.deja_fr) {
      pack.dejaFr = true;
      if (!opts.silencieux) toast('Ce chapitre est déjà en français');
      return pack;
    }
    pack.paragraphes = rep.textes || originaux;
    if (rep.titre) pack.titre = rep.titre;
    pack.traduit = true;
    pack.tradInfo = { cache: !!rep.cache, langue_source: rep.langue_source || '' };
    if (!opts.silencieux) {
      toast((rep.cache ? 'Traduction déjà en cache' : 'Chapitre traduit en français') + (rep.langue_source ? ' (depuis ' + rep.langue_source + ')' : ''));
    }
    return pack;
  }
  async function traduireViaChrome(textes, titre) {
    const creer = (self.Translator && Translator.create)
      || (self.translation && translation.createTranslator);
    if (!creer) throw new Error('API de traduction du navigateur indisponible');
    const tr = await creer.call(self.Translator || self.translation, { sourceLanguage: 'en', targetLanguage: 'fr' });
    const titreFr = titre ? await tr.translate(titre) : '';
    const out = [];
    for (let i = 0; i < textes.length; i++) out.push(textes[i] ? await tr.translate(textes[i]) : '');
    return { titre: titreFr, textes: out };
  }
  async function traduireChapitreAffiche() {
    const tx = etat.texte, livre = etat.livre;
    if (!tx || !livre || livre.type === 'audio') return;
    await traduirePack(tx, { silencieux: false });
    peindreParagraphes();
  }
  async function basculerTraduction() {
    const livre = etat.livre;
    if (!livre || livre.type === 'audio') return;
    const on = !traductionActive();
    if (etat.tts.chapSuivant) etat.tts.chapSuivant = null;
    ecrireLocal('livres-traduire:' + livre.id, on);
    $('lv-traduire').classList.toggle('actif', on);
    if (!etat.texte) return;
    if (on) await traduireChapitreAffiche();
    else {
      etat.texte.paragraphes = (etat.texte.paragraphesOrigine || etat.texte.paragraphes).slice();
      etat.texte.titre = etat.texte.titreOrigine;
      etat.texte.traduit = false;
      peindreParagraphes();
      toast('Texte original');
    }
  }
  function allerDebutLivre() {
    if (!etat.livre) return;
    if (etat.livre.type === 'audio') {
      if (etat.audioMulti) chargerPisteAudio(0, { jouer: false, pos: 0 });
      else {
        const a = $('lv-audio');
        if (a) { a.currentTime = 0; a.pause(); }
      }
      window.scrollTo(0, 0);
      return;
    }
    arreterTts();
    chargerChapitre(0, 0, false);
    window.scrollTo(0, 0);
  }

  function packDepuisReponse(rep) {
    const paragraphes = String(rep.texte || '')
      .replace(/Machine\s+Translated\s+by\s+Google/gi, '')
      .replace(/Traduit\s+automatiquement\s+par\s+Google/gi, '')
      .split(/\n\s*\n/)
      .map(function (x) { return x.trim(); })
      .filter(Boolean);
    return {
      chapitre: rep.chapitre, nb: rep.nb, chapitres: rep.chapitres || [], signets: rep.signets || [],
      titre: rep.titre, titreOrigine: rep.titre,
      paragraphes: paragraphes, paragraphesOrigine: paragraphes.slice(),
      traduit: false, dejaFr: false, ok: true
    };
  }
  async function chargerPackReseau(n) {
    const livre = etat.livre;
    if (!livre) return { ok: false, erreur: 'Aucun livre' };
    let rep;
    try { rep = await api('GET', '/livres/texte?id=' + encodeURIComponent(livre.id) + '&chapitre=' + n); }
    catch (e) { return { ok: false, erreur: e.message || String(e) }; }
    if (!rep || !rep.ok) return { ok: false, erreur: (rep && rep.erreur) || 'Texte indisponible.' };
    const pack = packDepuisReponse(rep);
    if (traductionActive()) await traduirePack(pack, { silencieux: true });
    return pack;
  }
  async function obtenirPack(n) {
    const livre = etat.livre;
    if (!livre) return { ok: false, erreur: 'Aucun livre' };
    const pre = etat.tts.chapSuivant;
    if (pre && pre.livreId === livre.id && pre.n === n) {
      if (pre.pack && pre.pack.ok) {
        if (traductionActive() && !pre.pack.traduit && !pre.pack.dejaFr) await traduirePack(pre.pack, { silencieux: true });
        return pre.pack;
      }
      if (pre.promesse) return pre.promesse;
    }
    return chargerPackReseau(n);
  }
  function appliquerPack(pack, para, opts) {
    opts = opts || {};
    const livre = etat.livre;
    if (!livre || !pack || !pack.ok) return -1;
    const art = $('lv-article');
    const estPdf = livre.type === 'pdf';
    etat.texte = pack;
    const pdfVisible = estPdf && lireLocal('livres-pdf-visible', false);
    const titreAff = (estPdf ? titreLivre(livre) : (pack.titre || titreLivre(livre))) || '';
    art.innerHTML = `
      <div class="lv-texte-entete">
        <span class="lv-puce">${estPdf ? 'Page ' + (pack.chapitre + 1) + ' / ' + pack.nb : 'Chapitre ' + (pack.chapitre + 1) + ' / ' + pack.nb}</span>
        ${estPdf ? '<button class="lv-pilule" type="button" id="lv-voir-pdf">' + (pdfVisible ? 'Masquer la page PDF' : 'Voir la page PDF') + '</button>' : ''}
      </div>
      ${estPdf && pdfVisible ? '<iframe class="lv-pdf" id="lv-pdf" src="' + esc(urlFichier(livre)) + '#page=' + (pack.chapitre + 1) + '" title="PDF"></iframe>' : ''}
      <h2>${esc(titreAff)}</h2>
      <div id="lv-paras">${pack.paragraphes.length
        ? pack.paragraphes.map(function (p, i) { return '<p class="lv-para" data-para="' + i + '" title="Clic : lire à partir d\u2019ici">' + esc(p) + '</p>'; }).join('')
        : '<p class="lv-doux">Pas de texte ' + (estPdf ? 'sur cette page (scan sans texte ?).' : 'dans cette partie.') + '</p>'}</div>
      <div class="lv-pied">
        <button class="lv-rond" type="button" id="lv-chap-prec" title="Précédent" ${pack.chapitre <= 0 ? 'disabled' : ''}>${ICONES.gauche}</button>
        <span class="lv-doux">${pack.chapitre + 1} / ${pack.nb}</span>
        <button class="lv-rond" type="button" id="lv-chap-suiv" title="Suivant" ${pack.chapitre >= pack.nb - 1 ? 'disabled' : ''}>${ICONES.droite}</button>
      </div>`;
    relierParas();
    $('lv-chap-prec').addEventListener('click', function () { allerChapitre(-1); });
    $('lv-chap-suiv').addEventListener('click', function () { allerChapitre(1); });
    if (estPdf && $('lv-voir-pdf')) $('lv-voir-pdf').addEventListener('click', function () {
      ecrireLocal('livres-pdf-visible', !lireLocal('livres-pdf-visible', false));
      chargerChapitre(etat.texte.chapitre, etat.tts.para, etat.tts.mode !== 'stop');
    });
    rendreListeChapitres();
    const paras = pack.paragraphes;
    let debut = Math.max(0, Math.min(para || 0, Math.max(0, paras.length - 1)));
    if (opts.continuer || !para) debut = premierParaLisible(paras, debut);
    if (debut >= paras.length) debut = 0;
    etat.tts.para = debut;
    surligner(debut, !opts.continuer && debut === 0);
    ecrireLocal('livres-tts:' + livre.id, { chapitre: pack.chapitre, para: debut });
    majProgressionTexte();
    majDock();
    return debut;
  }
  function voixTtsCourante() {
    const v = voixChoisie();
    if (v.startsWith('win:')) return { type: 'win', nom: v.slice(4) };
    return { type: 'xai', nom: v === 'auto' ? 'auto' : v.slice(4) };
  }
  function preparerAudioPack(pack, voixNom) {
    if (!pack || !pack.paragraphes || !pack.paragraphes.length) return null;
    const debut = premierParaLisible(pack.paragraphes, 0);
    if (debut >= pack.paragraphes.length) return null;
    const morceaux = decouper(pack.paragraphes[debut]);
    if (!morceaux[0]) return null;
    return { para: debut, promesse: generer(morceaux[0], voixNom), voix: voixNom };
  }
  function prechargerChapitreSuivant(voixNom) {
    const livre = etat.livre, tx = etat.texte;
    if (!livre || !tx || tx.chapitre >= tx.nb - 1) return;
    const n = tx.chapitre + 1;
    const exist = etat.tts.chapSuivant;
    if (exist && exist.livreId === livre.id && exist.n === n) {
      if (voixNom) exist.voix = voixNom;
      if (exist.pack && exist.pack.ok && !exist.audio && exist.voix) {
        exist.audio = preparerAudioPack(exist.pack, exist.voix);
      }
      return;
    }
    const jetonLivre = livre.id;
    const cur = { livreId: jetonLivre, n: n, enCours: true, pack: null, audio: null, voix: voixNom || null, promesse: null };
    cur.promesse = chargerPackReseau(n).then(function (pack) {
      if (etat.livre !== livre || livre.id !== jetonLivre) return pack;
      if (etat.tts.chapSuivant !== cur) return pack;
      cur.pack = pack;
      cur.enCours = false;
      if (pack && pack.ok && cur.voix && !cur.audio) cur.audio = preparerAudioPack(pack, cur.voix);
      return pack;
    }).catch(function (e) {
      if (etat.tts.chapSuivant === cur) cur.enCours = false;
      return { ok: false, erreur: (e && e.message) || String(e) };
    });
    etat.tts.chapSuivant = cur;
  }
  function noterDelaiTransition(depuisPrefetch) {
    if (!etat.tts.chronoFin) return;
    const ms = Math.round(performance.now() - etat.tts.chronoFin);
    etat.tts.dernierDelaiMs = ms;
    etat.tts.chronoFin = 0;
    try { console.info('[livres] transition chapitre : ' + ms + ' ms' + (depuisPrefetch ? ' (préchargé)' : ' (sans préchargement)')); } catch (_) {}
  }

  async function chargerChapitre(n, para, continuer) {
    const livre = etat.livre;
    if (!livre) return;
    if (!continuer) {
      arreterTts();
      etat.tts.chapSuivant = null;
    }
    const art = $('lv-article');
    const pack = await obtenirPack(n);
    if (etat.livre !== livre) return;
    const estPdf = livre.type === 'pdf';
    if (!pack.ok) {
      art.innerHTML = '<p class="lv-doux">' + esc(pack.erreur || 'Texte indisponible.') + '</p>'
        + (estPdf ? '<iframe class="lv-pdf" src="' + esc(urlFichier(livre)) + '" title="PDF"></iframe>' : '');
      $('lv-chapitres').innerHTML = '';
      return;
    }
    if (etat.tts.chapSuivant && etat.tts.chapSuivant.n === pack.chapitre) etat.tts.chapSuivant = null;
    const debut = appliquerPack(pack, para, { continuer: !!continuer });
    if (continuer) {
      if (pack.paragraphes.length) demarrerTts(debut);
      else finChapitre(etat.tts.jeton);
    }
  }

  function allerChapitre(delta) {
    if (etat.livre && etat.livre.type === 'audio') {
      if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') {
        if (etat.audioMulti) {
          const i = etat.pisteIndex + delta;
          if (i < 0 || i >= etat.chapitresAudio.length) return;
          etat.pisteIndex = i;
          if (etat.chapitresAudio[i] && etat.chapitresAudio[i].id) etat.pisteIdCourant = etat.chapitresAudio[i].id;
          majChapitreAudio();
          miniCommande('piste', i);
          return;
        }
        const i = indexChapitreAudio();
        if (i < 0) { miniCommande(delta > 0 ? 'suivant' : 'precedent'); return; }
        const cible = etat.chapitresAudio[Math.max(0, Math.min(etat.chapitresAudio.length - 1, i + delta))];
        if (cible) miniCommande('aller', (cible.debut || 0) + 0.1);
        return;
      }
      const a = $('lv-audio');
      if (!a) return;
      if (etat.audioMulti) {
        const i = etat.pisteIndex + delta;
        if (i < 0 || i >= etat.chapitresAudio.length) return;
        chargerPisteAudio(i, { jouer: !a.paused, pos: 0 });
        return;
      }
      const i = indexChapitreAudio();
      if (i < 0) { a.currentTime = Math.max(0, Math.min(a.duration || 1e9, a.currentTime + delta * 30)); return; }
      const cible = etat.chapitresAudio[Math.max(0, Math.min(etat.chapitresAudio.length - 1, i + delta))];
      if (cible) a.currentTime = cible.debut + 0.1;
      return;
    }
    const tx = etat.texte;
    if (!tx) return;
    const n = tx.chapitre + delta;
    if (n < 0 || n >= tx.nb) return;
    const enLecture = etat.tts.mode === 'lecture';
    arreterTts();
    chargerChapitre(n, 0, enLecture);
  }

  function surligner(i, sansDefiler) {
    document.querySelectorAll('.lv-para.lu').forEach(function (p) { p.classList.remove('lu'); });
    const p = document.querySelector('.lv-para[data-para="' + i + '"]');
    if (p) { p.classList.add('lu'); if (!sansDefiler) p.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
  function majProgressionTexte() {
    const tx = etat.texte;
    if (!tx || !tx.nb) return;
    const dansChap = tx.paragraphes.length ? etat.tts.para / tx.paragraphes.length : 0;
    progression((tx.chapitre + dansChap) / tx.nb);
  }

  /* ---------------------------------------------------------------- Voix (même liste que la barre des voix) */
  async function chargerVoix() {
    try {
      const rep = await api('GET', '/voix/xai/config');
      etat.voixListe = ((rep && rep.config && rep.config.voix_liste) || []).filter(function (v) { return v && v.nom; });
    } catch (_) { etat.voixListe = []; }
    majDock();
    peindreVoixLivre();
    try { peindreGeminiLivre(); } catch (_) {}
  }
  function aliasesVoix(v) {
    const n = [v && v.nom];
    if (v && Array.isArray(v.noms_precedents)) n.push.apply(n, v.noms_precedents);
    return n.filter(Boolean);
  }
  function nomsVoixCorrespondent(a, b) {
    const n = function (s) { return String(s || '').replace(/[\s.…]+$/g, '').trim().toLowerCase(); };
    a = n(a); b = n(b);
    if (!a || !b) return false;
    if (a === b) return true;
    const pref = function (x, y) { return x.startsWith(y) && (x.length === y.length || ' (-–—,'.indexOf(x.charAt(y.length)) >= 0); };
    return pref(a, b) || pref(b, a);
  }
  function voixParNom(nom) {
    nom = String(nom || '').replace(/^(xai|win):/, '');
    if (!etat.voixListe) return null;
    return etat.voixListe.find(function (v) {
      return aliasesVoix(v).some(function (a) { return nomsVoixCorrespondent(a, nom); });
    }) || null;
  }
  function voixToujoursDispo(val) {
    if (!val || val === 'auto') return true;
    if (val.startsWith('win:')) return true;
    if (!etat.voixListe || !etat.voixListe.length) return true;
    return !!voixParNom(val);
  }
  function valeurVoixOption(prefixe, v, choix) {
    const val = prefixe + v.nom;
    const nomChoix = String(choix || '').replace(/^(xai|win):/, '');
    const actif = (val === choix) || aliasesVoix(v).some(function (a) { return nomsVoixCorrespondent(a, nomChoix); });
    return { val: val, actif: actif };
  }
  // Voix mémorisée par livre (livres non audio) ; à défaut, la voix générale (clé livres-voix, conservée)
  // Si la voix enregistrée a disparu de la liste, on masque et on revient à Auto sans effacer le choix.
  function voixChoisie() {
    const l = etat.livre;
    let v = null;
    if (l && l.type !== 'audio') v = lireLocal('livres-voix:' + l.id, null);
    if (!v) v = lireLocal('livres-voix', 'auto');
    if (v && !voixToujoursDispo(v)) return 'auto';
    return v || 'auto';
  }
  function appliquerVoix(val) {
    const l = etat.livre;
    if (l && l.type !== 'audio') ecrireLocal('livres-voix:' + l.id, val);
    else ecrireLocal('livres-voix', val);
    const m = $('lv-menu-voix');
    if (m) m.hidden = true;
    if ($('dk-voix')) $('dk-voix').classList.remove('ouvert');
    majDock();
    peindreVoixLivre();
    toast('Voix : ' + infoVoix(val).nom);
    if (etat.tts.mode !== 'stop') { const p = etat.tts.para; arreterTts(); demarrerTts(p); }
  }
  function peindreVoixLivre() {
    const sel = $('lv-voix-livre-select');
    if (!sel) return;
    const choix = voixChoisie();
    const opt = function (val, nom, lang, actif) {
      return '<option value="' + esc(val) + '"' + (actif ? ' selected' : '') + '>' + esc(nom) + (lang ? ' (' + esc(lang) + ')' : '') + '</option>';
    };
    const xai = etat.voixListe.filter(function (v) { return v.moteur !== 'google'; });
    const google = etat.voixListe.filter(function (v) { return v.moteur === 'google'; });
    const win = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    let html = opt('auto', 'Auto (FR / EN)', '', choix === 'auto');
    if (xai.length) html += '<optgroup label="xAI Studio">' + xai.map(function (v) { const o = valeurVoixOption('xai:', v, choix); return opt(o.val, v.nom, v.langue || '', o.actif); }).join('') + '</optgroup>';
    if (google.length) html += '<optgroup label="Google (gratuit)">' + google.map(function (v) { const o = valeurVoixOption('xai:', v, choix); return opt(o.val, v.nom, v.langue || '', o.actif); }).join('') + '</optgroup>';
    if (win.length) html += '<optgroup label="Windows (hors ligne)">' + win.slice().sort(function (a, b) {
      return (/^fr/i.test(a.lang) ? 0 : 1) - (/^fr/i.test(b.lang) ? 0 : 1) || a.name.localeCompare(b.name);
    }).map(function (v) { return opt('win:' + v.name, v.name, v.lang); }).join('') + '</optgroup>';
    sel.innerHTML = html;
    const hit = voixParNom(choix);
    const valeurCible = hit ? ('xai:' + hit.nom) : choix;
    if (choix !== 'auto' && !Array.prototype.some.call(sel.options, function (o) { return o.value === valeurCible || o.value === choix; })) {
      const o = document.createElement('option');
      o.value = choix; o.textContent = infoVoix(choix).nom; o.selected = true;
      sel.insertBefore(o, sel.firstChild);
    }
    if (Array.prototype.some.call(sel.options, function (o) { return o.value === valeurCible; })) sel.value = valeurCible;
    else sel.value = choix;
  }
  function infoVoix(val) {
    if (!val || val === 'auto') return { initiales: '✨', tag: 'AUTO', nom: 'Auto (FR / EN)' };
    const nom = val.replace(/^(xai|win):/, '');
    const v = voixParNom(nom);
    const initiales = nom.replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(function (m) { return m[0].toUpperCase(); }).join('') || '?';
    let tag = 'FR';
    if (val.startsWith('win:')) tag = 'WIN';
    else if (v && /english/i.test(v.langue || '')) tag = 'EN';
    else if (v && v.moteur === 'google') tag = 'G';
    return { initiales: initiales, tag: tag, nom: nom };
  }
  function rendreMenuVoix() {
    const m = $('lv-menu-voix');
    const choix = voixChoisie();
    const item = function (val, nom, lang, actif) {
      return '<button type="button" class="lv-voix-item' + (actif ? ' actif' : '') + '" data-voix="' + esc(val) + '"><span>' + esc(nom) + '</span>'
        + (lang ? '<span class="lv-voix-lang">' + esc(lang) + '</span>' : '') + '</button>';
    };
    let html = item('auto', '✨ Auto (FR / EN)', '', choix === 'auto');
    const xai = etat.voixListe.filter(function (v) { return v.moteur !== 'google'; });
    const google = etat.voixListe.filter(function (v) { return v.moteur === 'google'; });
    if (xai.length) html += '<div class="lv-voix-section">xAI Studio</div>' + xai.map(function (v) { const o = valeurVoixOption('xai:', v, choix); return item(o.val, v.nom, v.langue || '', o.actif); }).join('');
    if (google.length) html += '<div class="lv-voix-section">Google (Gratuit)</div>' + google.map(function (v) { const o = valeurVoixOption('xai:', v, choix); return item(o.val, v.nom, v.langue || '', o.actif); }).join('');
    const win = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    if (win.length) html += '<div class="lv-voix-section">Windows (hors ligne)</div>' + win.slice().sort(function (a, b) {
      return (/^fr/i.test(a.lang) ? 0 : 1) - (/^fr/i.test(b.lang) ? 0 : 1) || a.name.localeCompare(b.name);
    }).map(function (v) { return item('win:' + v.name, v.name, v.lang); }).join('');
    m.innerHTML = html;
    m.querySelectorAll('[data-voix]').forEach(function (b) {
      b.addEventListener('click', function () { appliquerVoix(b.dataset.voix); });
    });
  }
  if (window.speechSynthesis) { try { speechSynthesis.addEventListener('voiceschanged', function () { if (!$('lv-menu-voix').hidden) rendreMenuVoix(); peindreVoixLivre(); }); } catch (_) {} }

  /* ---------------------------------------------------------------- Barre verticale */
  function vitesse() { return Number(lireLocal(etat.livre && etat.livre.type === 'audio' ? 'livres-vitesse' : 'livres-tts-vitesse', 1)) || 1; }
  function majDock() {
    const l = etat.livre;
    if (!l) return;
    const estAudio = l.type === 'audio';
    if ($('dk-mini')) $('dk-mini').hidden = false;
    const a = $('lv-audio');
    const enLecture = estAudio ? (a && !a.paused) : etat.tts.mode === 'lecture';
    const enPause = !estAudio && etat.tts.mode === 'pause';
    const btn = $('dk-lecture');
    btn.classList.toggle('lecture', !!enLecture);
    btn.classList.toggle('actif', !!enPause);
    $('dk-lecture-ic').innerHTML = enLecture ? ICONES.pause : (estAudio ? ICONES.lecture : ICONES.hp);
    btn.title = enLecture ? 'Pause' : (enPause ? 'Reprendre' : (estAudio ? 'Lecture' : 'Lire à voix haute (enchaîne les chapitres)'));
    if (!estAudio) {
      const tx = etat.texte;
      $('dk-lecture-tag').textContent = tx ? (tx.chapitre + 1) + '/' + tx.nb : 'LIRE';
      const iv = infoVoix(voixChoisie());
      $('dk-voix-txt').textContent = iv.initiales;
      $('dk-voix-tag').textContent = iv.tag;
      $('dk-voix').title = 'Voix : ' + iv.nom;
    } else if (!etat.chapitresAudio.length) {
      $('dk-lecture-tag').textContent = enLecture ? 'ON' : 'OFF';
    }
    const ap = $('lv-audio-lecture');
    if (ap) ap.textContent = enLecture ? '⏸ Pause' : '▶ Lecture';
    $('dk-vitesse-txt').textContent = String(vitesse()).replace('.', ',') + '×';
  }
  function basculerLecture() {
    const l = etat.livre;
    if (!l) return;
    if (l.type === 'audio') {
      if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') {
        miniCommande(mini.etat.mode === 'pause' ? 'reprendre' : 'pause');
        return;
      }
      const a = $('lv-audio');
      if (a) { if (a.paused) a.play().catch(function () {}); else a.pause(); }
      return;
    }
    basculerTts();
  }
  function arreterTout() {
    arreterTts();
    const a = $('lv-audio');
    if (a) { try { a.pause(); } catch (_) {} }
  }

  $('dk-lecture-ic').innerHTML = ICONES.hp;
  $('dk-stop-ic').innerHTML = ICONES.stop;
  $('dk-prec-ic').innerHTML = ICONES.haut;
  $('dk-suiv-ic').innerHTML = ICONES.bas;
  $('dk-fermer-ic').innerHTML = ICONES.fermer;
  $('dk-accueil-ic').innerHTML = ICONES.accueil;
  $('dk-replier-ic').innerHTML = ICONES.replier;
  function urlAccueil() {
    try { if (chrome.runtime && chrome.runtime.getURL) return chrome.runtime.getURL('accueil.html'); } catch (_) {}
    return 'accueil.html';
  }
  $('dk-accueil').addEventListener('click', function () { arreterTout(); location.href = urlAccueil(); });
  function majDockReplie() {
    const rep = !!lireLocal('livres-dock-replie', false);
    $('lv-dock').classList.toggle('replie', rep);
    $('dk-replier').title = rep ? 'Déplier la barre' : 'Replier la barre';
    $('dk-replier').setAttribute('aria-label', rep ? 'Déplier la barre' : 'Replier la barre');
    $('dk-replier').setAttribute('aria-expanded', rep ? 'false' : 'true');
    if (rep) { $('lv-menu-voix').hidden = true; $('dk-voix').classList.remove('ouvert'); }
    requestAnimationFrame(majReserveDock);
  }
  $('dk-replier').addEventListener('click', function () { ecrireLocal('livres-dock-replie', !lireLocal('livres-dock-replie', false)); majDockReplie(); });
  majDockReplie();
  $('dk-lecture').addEventListener('click', basculerLecture);
  $('dk-stop').addEventListener('click', function () {
    if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') { miniCommande('arreter'); return; }
    if (etat.livre && etat.livre.type === 'audio') { const a = $('lv-audio'); if (a) { a.pause(); } }
    else arreterTts();
  });
  $('dk-prec').addEventListener('click', function () { allerChapitre(-1); });
  $('dk-suiv').addEventListener('click', function () { allerChapitre(1); });
  $('dk-recul').addEventListener('click', function () {
    if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') { miniCommande('precedent'); return; }
    const a = $('lv-audio'); if (a) a.currentTime = Math.max(0, a.currentTime - 30);
  });
  $('dk-avance').addEventListener('click', function () {
    if (miniActifCeLivre() && mini.etat && mini.etat.source === 'audio_url') { miniCommande('suivant'); return; }
    const a = $('lv-audio'); if (a) a.currentTime = Math.min(a.duration || 1e9, a.currentTime + 30);
  });
  $('dk-voix').addEventListener('click', function () {
    const m = $('lv-menu-voix');
    m.hidden = !m.hidden;
    this.classList.toggle('ouvert', !m.hidden);
    if (!m.hidden) rendreMenuVoix();
  });
  $('dk-vitesse').addEventListener('click', function () {
    const cle = etat.livre && etat.livre.type === 'audio' ? 'livres-vitesse' : 'livres-tts-vitesse';
    const i = VITESSES.indexOf(vitesse());
    const v = VITESSES[(i + 1) % VITESSES.length];
    ecrireLocal(cle, v);
    const a = $('lv-audio');
    if (a && cle === 'livres-vitesse') a.playbackRate = v;
    if (etat.tts.audio) etat.tts.audio.playbackRate = v;
    majDock();
    toast('Vitesse ' + String(v).replace('.', ',') + '×' + (cle === 'livres-tts-vitesse' && voixChoisie().startsWith('win:') ? ' (à partir de la phrase suivante)' : ''));
  });
  $('dk-fermer').addEventListener('click', function () { location.hash = ''; });

  /* ---------------------------------------------------------------- Synthèse vocale continue */
  function basculerTts() {
    const t = etat.tts;
    if (t.mode === 'lecture') {
      t.mode = 'pause';
      if (t.audio) t.audio.pause(); else if (window.speechSynthesis) speechSynthesis.pause();
    } else if (t.mode === 'pause') {
      t.mode = 'lecture';
      if (t.audio) t.audio.play().catch(function () {}); else if (window.speechSynthesis) speechSynthesis.resume();
    } else {
      demarrerTts(t.para || 0);
      return;
    }
    majDock();
  }
  function arreterTts() {
    const t = etat.tts;
    t.jeton++;
    t.mode = 'stop';
    if (t.audio) { try { t.audio.pause(); } catch (_) {} t.audio = null; }
    t.prefetch = null;
    t.chapSuivant = null;
    t.chronoFin = 0;
    if (window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (_) {} }
    majDock();
  }
  function demarrerTts(para) {
    if (!etat.texte || !etat.texte.paragraphes.length) return;
    para = premierParaLisible(etat.texte.paragraphes, para);
    if (para >= etat.texte.paragraphes.length) { finChapitre(etat.tts.jeton); return; }
    const t = etat.tts;
    t.jeton++;
    if (t.audio) { try { t.audio.pause(); } catch (_) {} t.audio = null; }
    if (window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (_) {} }
    t.mode = 'lecture';
    t.para = para;
    majDock();
    const v = voixChoisie();
    if (v.startsWith('win:')) lireParaWindows(t.jeton, para, v.slice(4));
    else if (pipelineActif()) lirePipeline(t.jeton, para, v === 'auto' ? 'auto' : v.slice(4), true);
    else lireParaXai(t.jeton, para, v === 'auto' ? 'auto' : v.slice(4));
  }
  // Fin d'un chapitre : enchaîne le suivant sans s'arrêter jusqu'à la fin du livre
  async function finChapitre(jeton) {
    if (jeton !== etat.tts.jeton) return;
    const tx = etat.texte;
    const livre = etat.livre;
    if (tx && tx.chapitre < tx.nb - 1) {
      etat.tts.chronoFin = performance.now();
      const n = tx.chapitre + 1;
      const pre = etat.tts.chapSuivant;
      const voix = voixTtsCourante();
      let pack = (pre && pre.livreId === (livre && livre.id) && pre.n === n && pre.pack && pre.pack.ok) ? pre.pack : null;
      let audioPref = (pre && pack && pre.audio && pre.audio.voix === voix.nom) ? pre.audio : null;
      if (!pack) {
        pack = await obtenirPack(n);
        if (jeton !== etat.tts.jeton || etat.livre !== livre) return;
      }
      if (!pack || !pack.ok) {
        chargerChapitre(n, 0, true);
        return;
      }
      if (audioPref && audioPref.promesse) {
        etat.tts.prefetch = { para: audioPref.para, promesse: audioPref.promesse };
      }
      etat.tts.chapSuivant = null;
      const debut = appliquerPack(pack, 0, { continuer: true });
      if (pack.paragraphes.length) {
        // Même jeton, sans couper un audio déjà terminé : l'audio du 1er segment est déjà prêt.
        etat.tts.mode = 'lecture';
        etat.tts.para = debut;
        majDock();
        if (voix.type === 'win') lireParaWindows(jeton, debut, voix.nom);
        else if (pipelineActif()) lirePipeline(jeton, debut, voix.nom, true);
        else lireParaXai(jeton, debut, voix.nom);
      } else {
        finChapitre(jeton);
      }
    } else {
      etat.tts.mode = 'stop';
      marquerLu(etat.livre, true);
      majDock();
      toast('Fin du livre');
    }
  }
  function noterPosition(para) {
    etat.tts.para = para;
    surligner(para);
    majProgressionTexte();
    if (etat.livre && etat.texte) ecrireLocal('livres-tts:' + etat.livre.id, { chapitre: etat.texte.chapitre, para: para });
  }
  function lireParaWindows(jeton, para, nomVoix) {
    if (jeton !== etat.tts.jeton) return;
    const paras = etat.texte.paragraphes;
    if (para >= paras.length) return finChapitre(jeton);
    if (estTitreGenerique(paras[para])) return lireParaWindows(jeton, para + 1, nomVoix);
    if (!window.speechSynthesis) { toast('Synthèse Windows indisponible'); return; }
    noterPosition(para);
    if (para <= premierParaLisible(paras, 0) + 1 || para >= paras.length - 2) prechargerChapitreSuivant(null);
    const morceaux = (paras[para].match(/[^.!?…]+[.!?…»"]*\s*/g) || [paras[para]]).reduce(function (acc, ph) {
      if (acc.length && (acc[acc.length - 1] + ph).length < 220) acc[acc.length - 1] += ph; else acc.push(ph);
      return acc;
    }, []);
    const voix = speechSynthesis.getVoices().find(function (v) { return v.name === nomVoix; });
    let i = 0;
    const suivant = function () {
      if (jeton !== etat.tts.jeton) return;
      if (i >= morceaux.length) return lireParaWindows(jeton, para + 1, nomVoix);
      const u = new SpeechSynthesisUtterance(morceaux[i++]);
      if (voix) { u.voice = voix; u.lang = voix.lang; } else { u.lang = 'fr-FR'; }
      u.rate = vitesse();
      u.onstart = function () { if (i === 1) noterDelaiTransition(true); };
      u.onend = suivant;
      u.onerror = function (e) { if (jeton === etat.tts.jeton && e.error !== 'interrupted' && e.error !== 'canceled') suivant(); };
      speechSynthesis.speak(u);
    };
    suivant();
  }
  function decouper(texte) {
    const max = 2400;
    if (texte.length <= max) return [texte];
    const res = [];
    let reste = texte;
    while (reste.length > max) {
      let coupe = reste.lastIndexOf('. ', max);
      if (coupe < max / 2) coupe = reste.lastIndexOf(' ', max);
      if (coupe < 1) coupe = max;
      res.push(reste.slice(0, coupe + 1));
      reste = reste.slice(coupe + 1);
    }
    if (reste.trim()) res.push(reste);
    return res;
  }
  function generer(texte, voix) {
    return api('POST', '/voix/xai/lire', { texte: texte, voix: voix }).catch(function (e) { return { ok: false, erreur: e.message || String(e) }; });
  }
  async function lireParaXai(jeton, para, voix) {
    if (jeton !== etat.tts.jeton) return;
    const paras = etat.texte.paragraphes;
    if (para >= paras.length) return finChapitre(jeton);
    if (estTitreGenerique(paras[para])) return lireParaXai(jeton, para + 1, voix);
    noterPosition(para);
    if (para <= premierParaLisible(paras, 0) + 1) prechargerChapitreSuivant(null);
    if (para >= paras.length - 2) prechargerChapitreSuivant(voix);
    const morceaux = decouper(paras[para]);
    for (let k = 0; k < morceaux.length; k++) {
      if (jeton !== etat.tts.jeton) return;
      const pf = etat.tts.prefetch;
      if (!(pf && pf.para === para && k === 0)) toast('Préparation de la voix…', 2500);
      const rep = (pf && pf.para === para && k === 0) ? await pf.promesse : await generer(morceaux[k], voix);
      if (jeton !== etat.tts.jeton) return;
      if (!rep || !rep.ok || !rep.audio_b64) {
        etat.tts.mode = 'stop';
        majDock();
        toast('Voix : ' + ((rep && rep.erreur) || 'échec') + ' (essaie une voix Google ou Windows)', 6000);
        return;
      }
      if (k === morceaux.length - 1 && para + 1 < paras.length && paras[para + 1].length <= 2400) {
        etat.tts.prefetch = { para: para + 1, promesse: generer(paras[para + 1], voix) };
      }
      await new Promise(function (resoudre) {
        const a = new Audio('data:' + (rep.mime || 'audio/mpeg') + ';base64,' + rep.audio_b64);
        a.playbackRate = vitesse();
        etat.tts.audio = a;
        a.onended = resoudre;
        a.onerror = resoudre;
        if (etat.tts.mode === 'lecture') {
          noterDelaiTransition(!!(pf && pf.para === para && k === 0));
          a.play().catch(resoudre);
        }
      });
      if (jeton !== etat.tts.jeton) return;
      etat.tts.audio = null;
    }
    lireParaXai(jeton, para + 1, voix);
  }


  /* ---------------------------------------------------------------- Lire sur Google Mini (Chromecast audio, lecture côté pilote)
     La lecture tourne dans le pilote, indépendamment de cet écran : on peut lire un autre livre ici en même temps.
     Voix gratuite du lecteur, aucun appel Gemini. Les appareils viennent de config\cast-appareils.json (par UUID). */
  const mini = { uuid: '', nom: 'Enceinte Cast', appareils: [], etat: null, charge: false, minuteur: 0 };
  const ICONE_MINI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16.5a7.5 7.5 0 0 1 15 0z"/><path d="M9 11.5c.8-1.2 1.8-1.8 3-1.8s2.2.6 3 1.8"/></svg>';
  function miniActif() { return !!(mini.etat && mini.etat.actif); }
  function miniActifCeLivre() { return miniActif() && !!etat.livre && mini.etat.livre_id === etat.livre.id; }
  function peindreAppareilsMini() {
    const wrap = $('lv-mini-select-wrap');
    const sel = $('lv-mini-appareil');
    if (!wrap || !sel) return;
    const liste = Array.isArray(mini.appareils) ? mini.appareils : [];
    if (!liste.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    sel.innerHTML = liste.map(function (a) {
      const etatTxt = a.detecte ? ' · En ligne' : '';
      return '<option value="' + esc(a.uuid) + '">' + esc((a.nom_affiche || 'Enceinte Google') + etatTxt) + '</option>';
    }).join('');
    if (mini.uuid && liste.some(function (a) { return a.uuid === mini.uuid; })) {
      sel.value = mini.uuid;
    } else if (liste[0]) {
      mini.uuid = liste[0].uuid;
      mini.nom = liste[0].nom_affiche || mini.nom;
      sel.value = mini.uuid;
    }
    const selObj = liste.find(function (a) { return a.uuid === mini.uuid; });
    if (selObj) mini.nom = selObj.nom_affiche || mini.nom;
    if ($('lv-mini-nom')) $('lv-mini-nom').textContent = mini.nom;
    const blocVol = $('lv-mini-reglage-vol');
    if (blocVol && selObj) blocVol.hidden = (selObj.a_volume === false);
  }
  function peindreMini() {
    const bouton = $('dk-mini');
    if (!bouton) return;
    const e = mini.etat || {};
    const actif = miniActif();
    bouton.classList.toggle('actif', actif);
    $('dk-mini-tag').textContent = actif ? (e.mode === 'pause' ? 'PAUSE' : 'ON') : 'MINI';
    bouton.title = actif ? (mini.nom + ' : ' + (e.titre || 'lecture en cours')) : 'Lire sur enceinte Google';
    $('lv-mini-nom').textContent = mini.nom;
    const textes = { demarrage: 'Connexion à l\u2019enceinte…', preparation: 'Préparation…', lecture: 'Lecture en cours', pause: 'En pause',
      fin: 'Fin du livre', arret: 'Arrêté' };
    let info = e.mode === 'erreur' ? ('Erreur : ' + (e.erreur || 'lecture impossible')) : (textes[e.mode] || 'Prêt');
    if (!e.mode || e.mode === 'arret') info = 'Prêt à lire sur ' + mini.nom;
    $('lv-mini-info').textContent = info;
    const estAudioDirect = e.source === 'audio_url';
    const infoChap = (e.nb && e.nb > 1)
      ? (' · ' + (estAudioDirect ? 'piste ' : 'chapitre ') + ((Number(e.chapitre) || 0) + 1) + '/' + e.nb)
      : (!estAudioDirect && e.nb ? (' · chapitre ' + ((Number(e.chapitre) || 0) + 1) + '/' + e.nb) : '');
    $('lv-mini-livre').textContent = actif ? ((e.titre || 'Livre') + infoChap) : '';
    $('lv-mini-livre').hidden = !actif;
    const ceLivre = miniActifCeLivre();
    const peutLire = !!etat.livre;
    $('lv-mini-lecture').hidden = ceLivre || !peutLire;
    $('lv-mini-lecture').textContent = actif ? '▶ Lire ce livre ici' : '▶ Lire sur l\u2019enceinte';
    $('lv-mini-pause').hidden = !actif;
    $('lv-mini-pause').textContent = e.mode === 'pause' ? '▶ Reprendre' : '⏸ Pause';
    if ($('lv-mini-sauts')) $('lv-mini-sauts').hidden = !actif;
    if ($('lv-mini-precedent')) {
      $('lv-mini-precedent').hidden = !actif || !estAudioDirect;
      $('lv-mini-precedent').textContent = '−30 s';
    }
    $('lv-mini-suivant').hidden = !actif;
    $('lv-mini-suivant').textContent = estAudioDirect ? '+30 s' : '⏭ Chapitre suivant';
    $('lv-mini-suivant').title = estAudioDirect ? 'Avancer de 30 secondes' : 'Chapitre suivant';
    $('lv-mini-stop').hidden = !actif;
    if ($('lv-mini-reglage')) $('lv-mini-reglage').hidden = estAudioDirect || (!!etat.livre && etat.livre.type === 'audio' && !actif);
    // Curseur de position en mode livre audio sur le Mini (popup + barre principale du lecteur)
    const posWrap = $('lv-mini-reglage-pos');
    const posInp = $('lv-mini-pos');
    const posOut = $('lv-mini-pos-val');
    if (posWrap) posWrap.hidden = !(actif && estAudioDirect);
    if (actif && estAudioDirect) {
      const posS = Math.max(0, Number(e.position) || 0);
      const durS = Math.max(0, Number(e.duree) || 0);
      if (posOut && document.activeElement !== posInp) {
        posOut.textContent = formaterTemps(posS) + ' / ' + (durS > 0 ? formaterTemps(durS) : '--:--');
      }
      if (posInp && durS > 0 && document.activeElement !== posInp) {
        posInp.value = String(Math.max(0, Math.min(1000, Math.round(posS / durS * 1000))));
      }
      if (ceLivre) {
        if (etat.audioMulti && typeof e.chapitre === 'number' && etat.chapitresAudio.length) {
          const idxCast = Math.max(0, Math.min(etat.chapitresAudio.length - 1, Number(e.chapitre) || 0));
          if (idxCast !== etat.pisteIndex) {
            etat.pisteIndex = idxCast;
            if (etat.chapitresAudio[idxCast] && etat.chapitresAudio[idxCast].id) {
              etat.pisteIdCourant = etat.chapitresAudio[idxCast].id;
            }
            majChapitreAudio();
          }
        }
        const barreP = $('lv-audio-pos');
        const curP = $('lv-audio-cur');
        const durP = $('lv-audio-dur');
        if (curP && document.activeElement !== barreP) curP.textContent = formaterTemps(posS);
        if (durP && durS > 0) durP.textContent = formaterTemps(durS);
        if (barreP && durS > 0 && document.activeElement !== barreP) {
          barreP.value = String(Math.max(0, Math.min(1000, Math.round(posS / durS * 1000))));
        }
        if (etat.audioMulti && etat.chapitresAudio.length) {
          let avant = 0, total = 0;
          etat.chapitresAudio.forEach(function (c, i) {
            const d = Number(c.duree) || 0;
            total += d;
            if (i < etat.pisteIndex) avant += d;
          });
          if (total > 0) progression((avant + posS) / total);
        } else if (durS > 0) {
          progression(posS / durS);
        }
        const ap = $('lv-audio-lecture');
        if (ap) ap.textContent = (e.mode === 'pause') ? '▶ Lecture' : '⏸ Pause';
        if (etat.livre && (e.mode === 'lecture' || e.mode === 'pause')) {
          ecrirePosAudio(etat.livre.id, etat.audioMulti ? (Number(e.chapitre) || 0) : 0, posS);
        }
      }
    }
    const diag = $('lv-mini-diag');
    if (diag) {
      diag.hidden = !actif || estAudioDirect;
      if (actif && !estAudioDirect) diag.textContent = (e.pret_s != null ? e.pret_s + ' s d\u2019avance' : '') + (e.precharge_effectif ? ' · visé ' + e.precharge_effectif + ' s' : '') + ' · ' + (e.trous || 0) + ' trou' + ((e.trous || 0) > 1 ? 's' : '');
    }
    const curseur = $('lv-mini-precharge');
    if (curseur && e.precharge_s && document.activeElement !== curseur && String(curseur.value) !== String(e.precharge_s)) {
      curseur.value = e.precharge_s;
      $('lv-mini-precharge-val').textContent = e.precharge_s + ' s';
    }
  }
  async function miniRafraichir() {
    clearTimeout(mini.minuteur);
    try {
      const rep = await api('GET', '/livres/cast/etat');
      mini.etat = rep;
    } catch (_) { /* pilote indisponible : on garde le dernier état */ }
    peindreMini();
    if (!$('lv-mini').hidden || miniActif()) mini.minuteur = setTimeout(miniRafraichir, 1500);
  }
  async function miniCharger(silencieux, forcerReseau, rafraichirListe) {
    if (mini.charge && !forcerReseau && !rafraichirListe) return;
    const btnScan = $('lv-mini-chercher');
    if (forcerReseau && btnScan) btnScan.classList.add('en-cours');
    if (forcerReseau && $('lv-mini-info')) $('lv-mini-info').textContent = 'Recherche des enceintes Google sur le réseau…';
    try {
      const rep = await api('GET', '/livres/cast/appareils' + (forcerReseau ? '?forcer=1' : ''));
      const liste = Array.isArray(rep.appareils) ? rep.appareils : [];
      mini.appareils = liste;
      const sauv = lireLocal('livres-mini-uuid', '');
      const choisi = liste.find(function (x) { return x.uuid === mini.uuid; })
        || liste.find(function (x) { return x.uuid === sauv; })
        || liste[0];
      if (choisi) {
        mini.uuid = choisi.uuid;
        mini.nom = choisi.nom_affiche || mini.nom;
      }
      mini.etat = rep.etat || null;
      mini.charge = true;
      peindreAppareilsMini();
      if (forcerReseau) {
        const nbDet = liste.filter(function (x) { return x.detecte; }).length;
        toast(liste.length ? (liste.length + ' enceinte(s) Chromecast disponible(s)' + (nbDet ? ' (' + nbDet + ' en ligne)' : '')) : 'Aucune enceinte Google détectée sur le réseau', 4500);
      }
    } catch (e) {
      if (!silencieux) toast('Google Mini : ' + (e.message || 'service indisponible'), 5000);
    } finally {
      if (btnScan) btnScan.classList.remove('en-cours');
      peindreMini();
    }
  }
  async function miniChargerPrefs() {
    try {
      const rep = await api('GET', '/livres/cast/prefs');
      if (rep && rep.precharge_s) { $('lv-mini-precharge').value = rep.precharge_s; $('lv-mini-precharge-val').textContent = rep.precharge_s + ' s'; }
    } catch (_) { /* valeur par défaut */ }
  }
  let miniPrechargeMinuteur = 0;
  $('lv-mini-precharge').addEventListener('input', function () {
    const v = Number($('lv-mini-precharge').value) || 6;
    $('lv-mini-precharge-val').textContent = v + ' s';
    clearTimeout(miniPrechargeMinuteur);
    miniPrechargeMinuteur = setTimeout(function () {
      api('POST', '/livres/cast/prefs', { precharge_s: v }).catch(function () { toast('Réglage non enregistré', 3000); });
    }, 350);
  });
  if ($('lv-mini-pos')) {
    $('lv-mini-pos').addEventListener('input', function () {
      const dur = (mini.etat && mini.etat.duree > 0) ? Number(mini.etat.duree) : 0;
      if (dur > 0 && $('lv-mini-pos-val')) {
        const s = (Number(this.value) || 0) / 1000 * dur;
        $('lv-mini-pos-val').textContent = formaterTemps(s) + ' / ' + formaterTemps(dur);
      }
    });
    $('lv-mini-pos').addEventListener('change', function () {
      const dur = (mini.etat && mini.etat.duree > 0) ? Number(mini.etat.duree) : 0;
      if (dur <= 0) return;
      const cible = (Number(this.value) || 0) / 1000 * dur;
      miniCommande('aller', cible);
    });
  }
  if ($('lv-mini-appareil')) {
    $('lv-mini-appareil').addEventListener('change', function () {
      const u = String(this.value || '');
      const obj = (mini.appareils || []).find(function (x) { return x.uuid === u; });
      if (!obj) return;
      mini.uuid = obj.uuid;
      mini.nom = obj.nom_affiche || 'Enceinte Google';
      ecrireLocal('livres-mini-uuid', mini.uuid);
      peindreAppareilsMini();
      peindreMini();
      miniChargerVolume();
    });
  }
  if ($('lv-mini-chercher')) {
    $('lv-mini-chercher').addEventListener('click', function () {
      miniCharger(false, true).then(miniChargerVolume);
    });
  }
  miniChargerPrefs();
  async function miniChargerVolume() {
    const curseur = $('lv-mini-vol');
    const out = $('lv-mini-vol-val');
    if (!curseur || !out) return;
    try {
      const q = mini.uuid ? ('?uuid=' + encodeURIComponent(mini.uuid)) : '';
      const rep = await api('GET', '/livres/cast/volume' + q);
      if (rep && rep.ok && typeof rep.volume === 'number') {
        if (document.activeElement !== curseur) curseur.value = String(rep.volume);
        out.textContent = rep.muet ? 'Muet' : (rep.volume + ' %');
      } else {
        out.textContent = '—';
      }
    } catch (_) { out.textContent = '—'; }
  }
  let miniVolMinuteur = 0;
  if ($('lv-mini-vol')) {
    $('lv-mini-vol').addEventListener('input', function () {
      const v = Math.max(0, Math.min(100, Number($('lv-mini-vol').value) || 0));
      if ($('lv-mini-vol-val')) $('lv-mini-vol-val').textContent = v + ' %';
      clearTimeout(miniVolMinuteur);
      miniVolMinuteur = setTimeout(function () {
        api('POST', '/livres/cast/volume', { uuid: mini.uuid || '', volume: v })
          .then(function (rep) {
            if (rep && !rep.ok) toast('Volume Mini : ' + (rep.erreur || 'échec'), 3000);
          })
          .catch(function () { toast('Volume Mini non réglé', 3000); });
      }, 200);
    });
  }
  async function miniCommande(action, position) {
    try {
      const corps = { action: action };
      if (typeof position === 'number' && isFinite(position)) {
        if (action === 'piste' || action === 'chapitre') corps.chapitre = Math.round(position);
        else corps.position = position;
      }
      const rep = await api('POST', '/livres/cast/commande', corps);
      if (rep && rep.ok === false) toast(rep.erreur || 'Commande impossible', 4000);
    } catch (e) { toast('Google Mini : ' + (e.message || 'échec'), 5000); }
    miniRafraichir();
  }
  async function miniLire() {
    const l = etat.livre;
    if (!l) return;
    await miniCharger();
    if (!mini.uuid) { toast('Aucun Google Mini configuré', 5000); return; }
    if (l.type === 'audio') {
      const a = $('lv-audio');
      let pos = 0;
      if (a) {
        pos = Number(a.currentTime) || 0;
        if (!a.paused) { try { a.pause(); } catch (_) {} }
      }
      const chapIdx = etat.audioMulti ? (Number(etat.pisteIndex) || 0) : 0;
      toast('Lecture du livre audio sur ' + mini.nom + '…');
      try {
        const rep = await api('POST', '/livres/cast/lire', {
          uuid: mini.uuid,
          id: l.id,
          chapitre: chapIdx,
          position: pos,
          titre: titreLivre(l),
        });
        if (rep && rep.ok === false) toast(rep.erreur || 'Lecture impossible sur le Mini', 5000);
      } catch (e) { toast('Google Mini : ' + (e.message || 'échec'), 5000); }
      miniRafraichir();
      return;
    }
    const sauv = lireLocal('livres-tts:' + l.id, { chapitre: 0, para: 0 }) || { chapitre: 0, para: 0 };
    const chap = etat.texte ? etat.texte.chapitre : (Number(sauv.chapitre) || 0);
    const para = etat.texte ? (Number(sauv.chapitre) === etat.texte.chapitre ? (Number(sauv.para) || 0) : 0) : (Number(sauv.para) || 0);
    const v = voixChoisie();
    const voix = (v === 'auto' || v.startsWith('win:')) ? 'auto' : v.slice(4);
    toast('Lecture sur ' + mini.nom + '…');
    try {
      const rep = await api('POST', '/livres/cast/lire', { uuid: mini.uuid, id: l.id, chapitre: chap, para: para, voix: voix, titre: titreLivre(l) });
      if (rep && rep.ok === false) toast(rep.erreur || 'Lecture impossible sur le Mini', 5000);
    } catch (e) { toast('Google Mini : ' + (e.message || 'échec'), 5000); }
    miniRafraichir();
  }
  function basculerPanneauMini() {
    const p = $('lv-mini');
    const ouvrir = p.hidden;
    p.hidden = !ouvrir;
    $('dk-mini').classList.toggle('ouvert', ouvrir);
    if (ouvrir) {
      const m = $('lv-menu-voix'); if (m) m.hidden = true;
      if ($('dk-voix')) $('dk-voix').classList.remove('ouvert');
      miniCharger(true, false, true).then(function () {
        miniRafraichir();
        miniChargerVolume();
      });
    }
  }
  $('dk-mini-ic').innerHTML = ICONE_MINI;
  $('dk-mini').addEventListener('click', basculerPanneauMini);
  $('lv-mini-fermer').addEventListener('click', function () { $('lv-mini').hidden = true; $('dk-mini').classList.remove('ouvert'); });
  $('lv-mini-lecture').addEventListener('click', miniLire);
  $('lv-mini-pause').addEventListener('click', function () { miniCommande(mini.etat && mini.etat.mode === 'pause' ? 'reprendre' : 'pause'); });
  if ($('lv-mini-precedent')) $('lv-mini-precedent').addEventListener('click', function () { miniCommande('precedent'); });
  $('lv-mini-suivant').addEventListener('click', function () { miniCommande('suivant'); });
  $('lv-mini-stop').addEventListener('click', function () { miniCommande('arreter'); });
  miniCharger(true).then(miniRafraichir);

  /* ---------------------------------------------------------------- Gemini + 2e voix + préchargement en pipeline */
  const geminiCfg = { charge: false, cfg: null };
  async function chargerGeminiCfg() {
    if (geminiCfg.charge) return geminiCfg.cfg;
    try {
      const rep = await api('GET', '/voix/gemini/config');
      geminiCfg.cfg = (rep && rep.config) || null;
    } catch (_) { geminiCfg.cfg = null; }
    geminiCfg.charge = true;
    return geminiCfg.cfg;
  }
  function geminiLivre() {
    const l = etat.livre;
    const cfg = geminiCfg.cfg || {};
    const def = { actif: !!cfg.livres_actif_defaut, prompt: cfg.prompt_defaut || 'prompt-spacexai-voice' };
    if (!l || l.type === 'audio') return def;
    const v = lireLocal('livres-gemini:' + l.id, null);
    return v && typeof v === 'object' ? { actif: !!v.actif, prompt: v.prompt || def.prompt } : def;
  }
  function voix2Livre() {
    const l = etat.livre;
    if (!l || l.type === 'audio') return '';
    const v = lireLocal('livres-voix2:' + l.id, '');
    if (!v || v === 'aucune') return '';
    return voixToujoursDispo(v) ? v : '';
  }
  function modePersonnages() {
    const g = geminiLivre();
    if (!g.actif) return false;
    const p = ((geminiCfg.cfg && geminiCfg.cfg.prompts) || {})[g.prompt] || {};
    return p.mode === 'personnages' || /personnage/.test(g.prompt || '');
  }
  function persosLivre() {
    const l = etat.livre;
    if (!l || l.type === 'audio') return {};
    const v = lireLocal('livres-persos:' + l.id, null);
    return v && typeof v === 'object' ? v : {};
  }
  function ajouterPersos(noms) {
    const l = etat.livre;
    if (!l || !Array.isArray(noms) || !noms.length) return;
    const m = persosLivre();
    let nouveau = false;
    noms.forEach(function (n) { n = String(n || '').trim(); if (n && !(n in m)) { m[n] = ''; nouveau = true; } });
    if (nouveau) { ecrireLocal('livres-persos:' + l.id, m); peindrePersos(); majResumeGemini(); }
  }
  function majResumeGemini() {
    const e = $('lv-gemini-resume');
    if (!e) return;
    const g = geminiLivre();
    if (!g.actif) { e.textContent = 'Gemini désactivé'; e.classList.remove('actif'); return; }
    const court = String(g.prompt || '').replace(/^prompt-spacexai-/, '');
    let txt = 'Gemini actif · prompt ' + court;
    if (modePersonnages()) { const n = Object.keys(persosLivre()).length; txt += ' · ' + n + ' personnage' + (n > 1 ? 's' : '') + ' détecté' + (n > 1 ? 's' : ''); }
    else if (voix2Livre()) txt += ' · 2 voix';
    e.textContent = txt;
    e.classList.add('actif');
  }
  function optionsVoixHtml() {
    const xai = etat.voixListe.filter(function (v) { return v.moteur !== 'google'; });
    const google = etat.voixListe.filter(function (v) { return v.moteur === 'google'; });
    let html = '';
    if (xai.length) html += '<optgroup label="xAI Studio">' + xai.map(function (v) { return '<option value="xai:' + esc(v.nom) + '">' + esc(v.nom) + '</option>'; }).join('') + '</optgroup>';
    if (google.length) html += '<optgroup label="Google (gratuit)">' + google.map(function (v) { return '<option value="xai:' + esc(v.nom) + '">' + esc(v.nom) + '</option>'; }).join('') + '</optgroup>';
    return html;
  }
  function peindrePersos() {
    const zone = $('lv-persos');
    if (!zone) return;
    const actif = modePersonnages();
    zone.hidden = !actif;
    if (!actif) return;
    const m = persosLivre();
    const noms = Object.keys(m);
    const v2 = voix2Livre();
    const defaut = v2 ? ('Voix 2 par défaut (' + v2.replace(/^xai:/, '') + ')') : 'Voix 2 par défaut (sinon voix 1)';
    const opts = optionsVoixHtml();
    zone.innerHTML = '<div class="lv-puce">Personnages (' + noms.length + ')</div>' + (noms.length
      ? noms.map(function (n, i) { return '<label class="lv-perso"><span>' + esc(n) + '</span><select data-perso="' + i + '"><option value="">' + esc(defaut) + '</option>' + opts + '</select></label>'; }).join('')
      : '<div class="lv-doux">Les personnages apparaîtront ici au fil de la lecture.</div>');
    zone.querySelectorAll('select[data-perso]').forEach(function (s) {
      const nom = noms[Number(s.dataset.perso)];
      const val = m[nom] || '';
      const hit = val ? voixParNom(val) : null;
      s.value = hit ? ('xai:' + hit.nom) : val;
      s.addEventListener('change', function () {
        const mm = persosLivre();
        mm[nom] = this.value;
        ecrireLocal('livres-persos:' + etat.livre.id, mm);
        majResumeGemini();
      });
    });
  }
  function pipelineActif() {
    const v = voixChoisie();
    if (v.startsWith('win:')) return false;
    return geminiLivre().actif || !!voix2Livre();
  }
  function peindreGeminiLivre() {
    const chk = $('lv-gemini-actif');
    if (!chk) return;
    const g = geminiLivre();
    chk.checked = g.actif;
    const selP = $('lv-gemini-prompt');
    const prompts = (geminiCfg.cfg && geminiCfg.cfg.prompts) || {};
    selP.innerHTML = Object.keys(prompts).map(function (id) { return '<option value="' + esc(id) + '">' + esc(prompts[id].nom || id) + '</option>'; }).join('');
    if (prompts[g.prompt]) selP.value = g.prompt;
    selP.hidden = !g.actif;
    const v2 = lireLocal('livres-voix2:' + (etat.livre && etat.livre.id), '');
    const ligne = $('lv-voix2-ligne');
    const aV2 = !!(v2 && v2 !== 'aucune');
    ligne.hidden = !aV2;
    $('lv-voix2-ajouter').hidden = aV2;
    const sel2 = $('lv-voix2-select');
    const xai = etat.voixListe.filter(function (v) { return v.moteur !== 'google'; });
    const google = etat.voixListe.filter(function (v) { return v.moteur === 'google'; });
    let html = '';
    if (xai.length) html += '<optgroup label="xAI Studio">' + xai.map(function (v) { return '<option value="xai:' + esc(v.nom) + '">' + esc(v.nom) + '</option>'; }).join('') + '</optgroup>';
    if (google.length) html += '<optgroup label="Google (gratuit)">' + google.map(function (v) { return '<option value="xai:' + esc(v.nom) + '">' + esc(v.nom) + '</option>'; }).join('') + '</optgroup>';
    sel2.innerHTML = html;
    if (aV2) {
      const hit = voixParNom(v2);
      sel2.value = hit ? ('xai:' + hit.nom) : v2;
    }
    peindrePersos();
    majResumeGemini();
    const etatEl = $('lv-gemini-etat');
    if (etatEl && !etatEl.dataset.fixe) etatEl.textContent = g.actif ? ('Gemini prépare ' + ((geminiCfg.cfg && geminiCfg.cfg.avance) || 3) + ' passages d\u2019avance.') : '';
  }
  function memoriserGemini(changement) {
    const l = etat.livre;
    if (!l) return;
    const g = Object.assign(geminiLivre(), changement || {});
    ecrireLocal('livres-gemini:' + l.id, g);
    peindreGeminiLivre();
    redemarrerSiLecture();
  }
  function redemarrerSiLecture() {
    if (etat.tts.mode !== 'stop') { const p = etat.tts.para; arreterTts(); demarrerTts(p); }
  }
  async function brancherGeminiLivre(livre) {
    await chargerGeminiCfg();
    if (etat.livre !== livre || !$('lv-gemini-actif')) return;
    peindreGeminiLivre();
    $('lv-gemini-actif').addEventListener('change', function () { memoriserGemini({ actif: this.checked }); });
    $('lv-gemini-prompt').addEventListener('change', function () { memoriserGemini({ prompt: this.value }); });
    $('lv-voix2-ajouter').addEventListener('click', function () {
      const sel2 = $('lv-voix2-select');
      const premier = sel2.options.length ? sel2.options[0].value : '';
      const g = geminiLivre();
      ecrireLocal('livres-voix2:' + livre.id, premier);
      if (!g.actif || (g.prompt !== 'prompt-spacexai-dialogue-bat' && !modePersonnages())) {
        ecrireLocal('livres-gemini:' + livre.id, { actif: true, prompt: 'prompt-spacexai-dialogue-bat' });
        toast('2e voix ajoutée : Gemini découpera narrateur / dialogues');
      }
      peindreGeminiLivre();
      redemarrerSiLecture();
    });
    $('lv-voix2-select').addEventListener('change', function () { ecrireLocal('livres-voix2:' + livre.id, this.value); redemarrerSiLecture(); });
    $('lv-voix2-retirer').addEventListener('click', function () { ecrireLocal('livres-voix2:' + livre.id, 'aucune'); peindreGeminiLivre(); redemarrerSiLecture(); });
  }

  // File de préparation : para -> promesse { ok, audios: [{ url, duree }] }
  function cleCachePipe() {
    const l = etat.livre, tx = etat.texte, g = geminiLivre();
    return [l && l.id, tx && tx.chapitre, voixChoisie(), voix2Livre(), g.actif ? g.prompt : 'brut', modePersonnages() ? JSON.stringify(persosLivre()) : ''].join('|');
  }
  function pipe() {
    const cle = cleCachePipe();
    if (!etat.tts.pipe || etat.tts.pipe.cle !== cle) etat.tts.pipe = { cle: cle, items: new Map(), dernierLance: 0 };
    return etat.tts.pipe;
  }
  function cfgPipe() {
    const c = geminiCfg.cfg || {};
    return { seuil: Number(c.seuil_s) || 5, avance: Number(c.avance) || 3, delai: Number(c.delai_gemini_s) || 35 };
  }
  function demanderPassage(texte, voix) {
    const g = geminiLivre();
    const v2 = voix2Livre();
    const l = etat.livre;
    return api('POST', '/voix/passage/lire', {
      texte: texte,
      voix: voix,
      voix2: v2 ? v2.replace(/^xai:/, '') : '',
      gemini: !!g.actif,
      prompt_id: g.prompt,
      livre: l ? String(l.id) : 'divers',
      delai_gemini_s: cfgPipe().delai,
      voix_personnages: modePersonnages() ? (function () { const m = persosLivre(), o = {}; Object.keys(m).forEach(function (k) { if (m[k]) o[k] = String(m[k]).replace(/^xai:/, ''); }); return o; })() : null,
      personnages_connus: modePersonnages() ? Object.keys(persosLivre()) : null
    }).then(function (rep) {
      if (rep && Array.isArray(rep.personnages) && rep.personnages.length) ajouterPersos(rep.personnages);
      return rep;
    }).catch(function (e) { return { ok: false, erreur: e.message || String(e) }; });
  }
  function versAudio(rep) {
    return { url: 'data:' + (rep.mime || 'audio/mpeg') + ';base64,' + rep.audio_b64, duree: Number(rep.duree_s) || 0, prep: rep.preparation || rep.preparation_finale || '' };
  }
  function preparerPara(para, voix) {
    const p = pipe();
    if (p.items.has(para)) return p.items.get(para);
    const paras = etat.texte.paragraphes;
    const morceaux = decouper(paras[para] || '');
    const prom = (async function () {
      const audios = [];
      for (const m of morceaux) {
        let rep = await demanderPassage(m, voix);
        if (!rep || !rep.ok || !rep.audio_b64) rep = await generer(m, voix);
        if (!rep || !rep.ok || !rep.audio_b64) return { ok: false, erreur: (rep && rep.erreur) || 'échec' };
        audios.push(versAudio(rep));
      }
      return { ok: true, audios: audios };
    })();
    p.items.set(para, prom);
    prom.then(function (r) { r.pret = true; });
    return prom;
  }
  function paraLisibleSuivant(para) {
    const paras = etat.texte.paragraphes;
    let i = para;
    while (i < paras.length && estTitreGenerique(paras[i])) i++;
    return i;
  }
  function assurerAvance(para, voix) {
    if (!etat.texte) return;
    const paras = etat.texte.paragraphes;
    const n = cfgPipe().avance;
    let i = para, k = 0, delai = 0;
    while (k <= n) {
      i = paraLisibleSuivant(i);
      if (i >= paras.length) break;
      const idx = i;
      if (!pipe().items.has(idx)) {
        if (delai === 0) preparerPara(idx, voix);
        else setTimeout(function () { if (etat.texte && etat.texte.paragraphes === paras) preparerPara(idx, voix); }, delai);
        delai += 700;
      }
      i++; k++;
    }
    for (const cle of Array.from(pipe().items.keys())) { if (cle < para - 2) pipe().items.delete(cle); }
  }
  function attendre(prom, ms) {
    return Promise.race([prom, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]);
  }
  function majEtatGemini(texte) {
    const e = $('lv-gemini-etat');
    if (e) e.textContent = texte;
  }
  async function lirePipeline(jeton, para, voix, demarrage) {
    if (jeton !== etat.tts.jeton) return;
    await chargerGeminiCfg();
    const paras = etat.texte.paragraphes;
    para = paraLisibleSuivant(para);
    if (para >= paras.length) return finChapitre(jeton);
    noterPosition(para);
    if (para <= premierParaLisible(paras, 0) + 1) prechargerChapitreSuivant(null);
    assurerAvance(para, voix);
    const c = cfgPipe();
    if (demarrage) {
      // Démarrer seulement quand c.seuil secondes d'audio sont prêtes (ou que le chapitre n'en contient pas plus)
      toast('Préparation (' + c.seuil + ' s d\u2019avance)…', 3000);
      majEtatGemini('Préparation : ' + c.seuil + ' s d\u2019audio avant de démarrer…');
      const t0 = performance.now();
      let total = 0, i = para;
      while (total < c.seuil && i < paras.length && performance.now() - t0 < 60000) {
        const r = await attendre(preparerPara(i, voix), Math.max(1000, 60000 - (performance.now() - t0)));
        if (jeton !== etat.tts.jeton) return;
        if (!r || !r.ok) break;
        total += r.audios.reduce(function (s, a) { return s + (a.duree || 0); }, 0);
        i = paraLisibleSuivant(i + 1);
        if (total < c.seuil && i < paras.length) assurerAvance(i, voix);
      }
    }
    let r = await attendre(preparerPara(para, voix), (c.delai + 25) * 1000);
    if (jeton !== etat.tts.jeton) return;
    if (!r) {
      // Gemini trop lent : texte brut tout de suite, sans bloquer
      majEtatGemini('Gemini lent : passage lu sans préparation.');
      const rb = await generer(decouper(paras[para])[0], voix);
      if (jeton !== etat.tts.jeton) return;
      r = (rb && rb.ok && rb.audio_b64) ? { ok: true, audios: [versAudio(rb)] } : { ok: false, erreur: rb && rb.erreur };
    }
    if (!r || !r.ok) {
      etat.tts.mode = 'stop';
      majDock();
      toast('Voix : ' + ((r && r.erreur) || 'échec') + ' (essaie une voix Google ou Windows)', 6000);
      return;
    }
    const prepTxt = r.audios.map(function (a) { return a.prep; }).filter(Boolean)[0] || '';
    majEtatGemini(prepTxt === 'gemini' ? 'Passage préparé par Gemini.' : (prepTxt === 'cache' ? 'Passage en cache (déjà préparé).' : (geminiLivre().actif ? 'Passage lu sans préparation (Gemini indisponible).' : '')));
    for (let k = 0; k < r.audios.length; k++) {
      if (jeton !== etat.tts.jeton) return;
      await new Promise(function (resoudre) {
        const a = new Audio(r.audios[k].url);
        a.playbackRate = vitesse();
        etat.tts.audio = a;
        a.onended = resoudre;
        a.onerror = resoudre;
        if (etat.tts.mode === 'lecture') {
          noterDelaiTransition(true);
          a.play().catch(resoudre);
          assurerAvance(para + 1, voix);
        }
      });
      if (jeton !== etat.tts.jeton) return;
      etat.tts.audio = null;
    }
    lirePipeline(jeton, para + 1, voix, false);
  }


  /* ---------------------------------------------------------------- Versions EPUB / AUDIO + Enregistrement livre complet */
  let enregAudioMinuteur = null;
  let enregAudioJobCourant = '';

  function nomVoixSelectionnee() {
    const sel = $('lv-voix-livre-select');
    if (sel && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
      return String(sel.options[sel.selectedIndex].textContent || sel.value || 'Auto').trim();
    }
    return String(etat.voix || 'Auto');
  }

  function idVoixSelectionnee() {
    const sel = $('lv-voix-livre-select');
    return (sel && sel.value) ? String(sel.value) : String(etat.voix || 'auto');
  }

  function voix2Selectionnee() {
    const ligne = $('lv-voix2-ligne');
    const sel2 = $('lv-voix2-select');
    if (!ligne || ligne.hidden || !sel2 || !sel2.value) return '';
    return String(sel2.value).trim();
  }

  async function chargerVersionsLivre(livre) {
    const bloc = $('lv-versions-bloc');
    if (!bloc || !livre) return;
    try {
      const rep = await api('GET', '/livres/versions?id=' + encodeURIComponent(livre.id));
      if (!rep || !rep.ok) { bloc.hidden = true; return; }
      const tx = rep.texte || null;
      const audios = Array.isArray(rep.audios) ? rep.audios : [];
      // Afficher le sélecteur uniquement quand il y a un livre texte (EPUB/PDF) + audio(s) dans le dossier
      // (évite d'afficher les 139 pistes d'un livre audio multi-fichiers sans EPUB)
      if (!tx || !audios.length) {
        bloc.hidden = true;
        return;
      }
      const itemsHtml = [];
      if (tx) {
        const actifTx = (livre.id === tx.id);
        itemsHtml.push(
          '<button type="button" class="lv-ver-btn' + (actifTx ? ' actif' : '') + '" data-ver-id="' + esc(tx.id) + '" data-ver-type="' + esc(tx.type) + '" data-ver-ext="' + esc(tx.ext) + '" title="Ouvrir la version ' + esc(tx.ext.toUpperCase()) + '">'
          + '<span class="lv-ver-badge">' + esc(tx.ext.toUpperCase()) + '</span>'
          + '<span class="lv-ver-meta">Version texte' + (tx.taille ? ' · ' + esc(tx.taille) : '') + '</span>'
          + '</button>'
        );
      }
      audios.forEach(function (a) {
        const actifA = (livre.id === a.id);
        const badgeTrad = a.genere
          ? (a.traduit ? '<span class="lv-ver-tag">Traduit</span>' : '<span class="lv-ver-tag">Original</span>')
          : '';
        const infoVoix = a.voix
          ? esc(a.voix) + (a.voix2 ? ' + ' + esc(a.voix2) : '')
          : esc(a.nom || 'Livre audio');
        const dureeTxt = a.duree_s > 0 ? formaterTemps(a.duree_s) : (a.taille || '');
        const iconeCorbeille = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
        itemsHtml.push(
          '<div class="lv-ver-ligne">'
          + '<button type="button" class="lv-ver-btn' + (actifA ? ' actif' : '') + '" data-ver-id="' + esc(a.id) + '" data-ver-type="audio" data-ver-ext="' + esc(a.ext || 'mp3') + '" title="Écouter cette version AUDIO (' + esc(a.voix || a.nom) + ')">'
          + '<span class="lv-ver-badge lv-ver-badge-audio">AUDIO</span>'
          + '<span class="lv-ver-meta">' + infoVoix + (dureeTxt ? ' · ' + esc(dureeTxt) : '') + '</span>'
          + badgeTrad
          + '</button>'
          + '<button type="button" class="lv-ver-suppr" data-suppr-id="' + esc(a.id) + '" data-suppr-nom="' + esc(a.voix || a.nom || 'Audio') + '" title="Supprimer cette version AUDIO" aria-label="Supprimer cette version AUDIO">' + iconeCorbeille + '</button>'
          + '</div>'
        );
      });
      bloc.innerHTML = '<div class="lv-puce">Versions de ce livre</div><div class="lv-versions-liste">' + itemsHtml.join('') + '</div>';
      bloc.hidden = false;
      bloc.querySelectorAll('.lv-ver-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const vid = btn.dataset.verId;
          if (!vid || (etat.livre && etat.livre.id === vid)) return;
          let cible = etat.livres.find(function (x) { return x.id === vid; });
          if (!cible) {
            cible = {
              id: vid,
              nom: titreLivre(livre),
              titre: livre.titre || titreLivre(livre),
              auteur: livre.auteur || '',
              dossier: livre.dossier || '',
              categorie: livre.categorie || '',
              ext: btn.dataset.verExt || 'mp3',
              type: btn.dataset.verType || 'audio',
              jpeg: livre.jpeg
            };
          }
          ouvrirLivre(cible);
        });
      });
      bloc.querySelectorAll('.lv-ver-suppr').forEach(function (btn) {
        btn.addEventListener('click', async function (e) {
          e.stopPropagation();
          const vid = btn.dataset.supprId;
          const nomA = btn.dataset.supprNom || 'cette version AUDIO';
          if (!vid) return;
          if (!window.confirm('Supprimer définitivement cette version AUDIO ?\n\n' + nomA + '\n\n(Le livre EPUB/PDF original est conservé.)')) return;
          btn.disabled = true;
          try {
            const repS = await api('POST', '/livres/audio/supprimer', { id: vid });
            if (!repS || !repS.ok) {
              toast((repS && repS.erreur) || 'Suppression impossible', 5000);
              btn.disabled = false;
              return;
            }
            toast('✓ Version AUDIO supprimée', 4000);
            const etaitCourant = !!(etat.livre && etat.livre.id === vid);
            if (etaitCourant) {
              const aEl = $('lv-audio');
              if (aEl) { try { aEl.pause(); aEl.src = ''; } catch (_) {} }
            }
            await chargerBibliotheque().catch(function () {});
            if (etaitCourant && tx) {
              const cibleTx = etat.livres.find(function (x) { return x.id === tx.id; }) || {
                id: tx.id, nom: titreLivre(livre), titre: livre.titre || titreLivre(livre),
                auteur: livre.auteur || '', dossier: livre.dossier || '', categorie: livre.categorie || '',
                ext: tx.ext || 'epub', type: tx.type || 'epub', jpeg: livre.jpeg
              };
              ouvrirLivre(cibleTx);
            } else if (etat.livre) {
              chargerVersionsLivre(etat.livre);
            }
          } catch (err) {
            toast('Suppression : ' + (err.message || err), 5000);
            btn.disabled = false;
          }
        });
      });
    } catch (_) {
      bloc.hidden = true;
    }
  }

  function parserPlagesChapitres(texte, nbMax) {
    const res = new Set();
    const s = String(texte || '').trim();
    if (!s) return [];
    s.split(/[,;\s]+/).forEach(function (morceau) {
      const m = morceau.trim();
      if (!m) return;
      const plage = m.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (plage) {
        let a = Number(plage[1]), b = Number(plage[2]);
        if (a > b) { const tmp = a; a = b; b = tmp; }
        for (let k = a; k <= b; k++) {
          if (k >= 1 && (!nbMax || k <= nbMax)) res.add(k - 1);
        }
      } else if (/^\d+$/.test(m)) {
        const k = Number(m);
        if (k >= 1 && (!nbMax || k <= nbMax)) res.add(k - 1);
      }
    });
    return Array.from(res).sort(function (a, b) { return a - b; });
  }

  function ajouterNumeroPlage(inputEl, num1) {
    if (!inputEl || !num1) return;
    const existants = parserPlagesChapitres(inputEl.value, 0).map(function (x) { return x + 1; });
    if (existants.indexOf(num1) === -1) existants.push(num1);
    existants.sort(function (a, b) { return a - b; });
    inputEl.value = existants.join(', ');
  }

  function basculerPanneauEnregAudio(livre) {
    let p = $('lv-enreg-audio-panneau');
    if (p) {
      p.hidden = !p.hidden;
      if (!p.hidden) majInfosPanneauEnregAudio(livre, true);
      return;
    }
    const fiche = document.querySelector('.lv-fiche');
    if (!fiche) return;
    p = document.createElement('div');
    p.id = 'lv-enreg-audio-panneau';
    p.className = 'lv-fusion lv-enreg-panneau';
    p.innerHTML = '<div class="lv-puce">Enregistrer le livre en AUDIO</div>'
      + '<p class="lv-doux" id="lv-enreg-resume"></p>'
      + '<div class="lv-enreg-champ">'
      + '<label for="lv-enreg-chap-debut" class="lv-doux">Commencer à partir de</label>'
      + '<select id="lv-enreg-chap-debut" aria-label="Chapitre de départ pour l\u2019enregistrement"></select>'
      + '</div>'
      + '<label class="lv-fusion-opt"><input type="checkbox" id="lv-enreg-alt-actif"> Autre voix pour certains chapitres / pages (ex. Préambule)</label>'
      + '<div class="lv-enreg-alt-bloc" id="lv-enreg-alt-bloc" hidden>'
      + '<div class="lv-enreg-champ">'
      + '<label for="lv-enreg-alt-voix" class="lv-doux">Voix alternative</label>'
      + '<select id="lv-enreg-alt-voix" aria-label="Voix alternative pour les chapitres choisis"></select>'
      + '</div>'
      + '<div class="lv-enreg-champ">'
      + '<label for="lv-enreg-alt-chaps" class="lv-doux">Chapitres / pages (ex. 6 ou 1-3, 6)</label>'
      + '<input type="text" id="lv-enreg-alt-chaps" placeholder="Ex. 6 ou 1-3, 6" autocomplete="off">'
      + '<div class="lv-enreg-raccourcis">'
      + '<button type="button" class="lv-mini" id="lv-enreg-alt-preambule" hidden>+ Préambule</button>'
      + '<button type="button" class="lv-mini" id="lv-enreg-alt-courant">+ Chap. actuel</button>'
      + '</div>'
      + '</div>'
      + '</div>'
      + '<label class="lv-fusion-opt"><input type="checkbox" id="lv-enreg-traduire"> Traduire en français (Translate) avant enregistrement</label>'
      + '<div class="lv-enreg-actions">'
      + '<button type="button" class="lv-pilule claire lv-fusion-lancer" id="lv-enreg-lancer">● Enregistrer tout le livre</button>'
      + '<button type="button" class="lv-pilule" id="lv-enreg-annuler" hidden>Annuler</button>'
      + '</div>'
      + '<div class="lv-enreg-prog" id="lv-enreg-prog" hidden><div class="lv-enreg-prog-barre" id="lv-enreg-prog-barre"></div></div>'
      + '<p class="lv-doux" id="lv-enreg-etat"></p>';
    fiche.appendChild(p);
    $('lv-enreg-chap-debut').addEventListener('change', function () {
      this.dataset.manuel = '1';
      majLibelleBoutonEnregAudio(livre);
    });
    $('lv-enreg-alt-actif').addEventListener('change', function () {
      const blocAlt = $('lv-enreg-alt-bloc');
      if (blocAlt) blocAlt.hidden = !this.checked;
      if (this.checked) majInfosPanneauEnregAudio(livre, false);
    });
    $('lv-enreg-alt-preambule').addEventListener('click', function () {
      const n = Number(this.dataset.num || 0);
      if (n > 0) ajouterNumeroPlage($('lv-enreg-alt-chaps'), n);
    });
    $('lv-enreg-alt-courant').addEventListener('click', function () {
      const tx = etat.texte;
      const cur = (tx && tx.nb) ? (Number(tx.chapitre || 0) + 1) : 1;
      ajouterNumeroPlage($('lv-enreg-alt-chaps'), cur);
    });
    $('lv-enreg-lancer').addEventListener('click', function () { lancerEnregAudioLivre(livre); });
    $('lv-enreg-annuler').addEventListener('click', annulerEnregAudioLivre);
    majInfosPanneauEnregAudio(livre, true);
  }

  function majLibelleBoutonEnregAudio(livre) {
    const btnL = $('lv-enreg-lancer');
    const sel = $('lv-enreg-chap-debut');
    if (!btnL || !sel) return;
    const idx = Math.max(0, Number(sel.value) || 0);
    const estPdf = !!(livre && livre.type === 'pdf');
    btnL.textContent = idx === 0
      ? '● Enregistrer tout le livre'
      : ('● Enregistrer depuis ' + (estPdf ? 'page ' : 'chap. ') + (idx + 1));
  }

  function majInfosPanneauEnregAudio(livre, forcerCourant) {
    const vNom = nomVoixSelectionnee();
    const v2 = voix2Selectionnee();
    const resEl = $('lv-enreg-resume');
    if (resEl) {
      resEl.textContent = 'Voix : ' + vNom + (v2 ? ' (+ 2e voix : ' + v2 + ')' : '')
        + '. Le fichier MP3 sera enregistré dans le dossier du livre et proposé en version AUDIO sur cette même page.';
    }
    const sel = $('lv-enreg-chap-debut');
    const tx = etat.texte;
    if (sel && tx && tx.nb && !enregAudioJobCourant) {
      const estPdf = livre.type === 'pdf';
      const courant = Math.max(0, Math.min(tx.nb - 1, Number(tx.chapitre) || 0));
      const precVal = sel.options.length ? Number(sel.value) : courant;
      const garderChoix = !forcerCourant && sel.dataset.manuel === '1' && sel.options.length === tx.nb;
      if (forcerCourant) sel.dataset.manuel = '';
      let opts = '';
      for (let i = 0; i < tx.nb; i++) {
        const t = estPdf ? ('Page ' + (i + 1)) : (tx.chapitres && tx.chapitres[i] ? tx.chapitres[i] : ('Partie ' + (i + 1)));
        const etiquette = (estPdf ? t : ((i + 1) + '. ' + t)) + (i === courant ? ' (actuel)' : '');
        opts += '<option value="' + i + '">' + esc(etiquette) + '</option>';
      }
      sel.innerHTML = opts;
      sel.value = String(garderChoix ? Math.max(0, Math.min(tx.nb - 1, precVal)) : courant);
      majLibelleBoutonEnregAudio(livre);
      // Boutons raccourcis voix alternative (détection Préambule/Prologue/Préface + chapitre actuel)
      const btnPre = $('lv-enreg-alt-preambule');
      const btnCur = $('lv-enreg-alt-courant');
      if (btnCur) btnCur.textContent = '+ ' + (estPdf ? 'Page ' : 'Chap. ') + (courant + 1);
      if (btnPre) {
        let idxPre = -1;
        if (!estPdf && Array.isArray(tx.chapitres)) {
          idxPre = tx.chapitres.findIndex(function (t) {
            return /pr[ée]ambule|prologue|pr[ée]face|avant[\s-]propos|introduction/i.test(String(t || ''));
          });
        }
        if (idxPre >= 0) {
          btnPre.hidden = false;
          btnPre.dataset.num = String(idxPre + 1);
          btnPre.textContent = '+ ' + String(tx.chapitres[idxPre]).trim().slice(0, 18) + ' (' + (idxPre + 1) + ')';
        } else {
          btnPre.hidden = true;
        }
      }
    }
    // Remplissage du sélecteur de voix alternative
    const selAlt = $('lv-enreg-alt-voix');
    if (selAlt && Array.isArray(etat.voixListe) && etat.voixListe.length) {
      const precAlt = selAlt.value;
      const xai = etat.voixListe.filter(function (v) { return v.moteur !== 'google'; });
      const google = etat.voixListe.filter(function (v) { return v.moteur === 'google'; });
      let htmlV = '';
      if (xai.length) htmlV += '<optgroup label="xAI Studio">' + xai.map(function (v) { return '<option value="xai:' + esc(v.nom) + '">' + esc(v.nom) + '</option>'; }).join('') + '</optgroup>';
      if (google.length) htmlV += '<optgroup label="Google (gratuit)">' + google.map(function (v) { return '<option value="xai:' + esc(v.nom) + '">' + esc(v.nom) + '</option>'; }).join('') + '</optgroup>';
      selAlt.innerHTML = htmlV;
      if (precAlt && Array.from(selAlt.options).some(function (o) { return o.value === precAlt; })) {
        selAlt.value = precAlt;
      } else {
        const princ = idVoixSelectionnee();
        const autre = Array.from(selAlt.options).find(function (o) { return o.value !== princ; });
        if (autre) selAlt.value = autre.value;
      }
    }
    const chkTr = $('lv-enreg-traduire');
    if (chkTr && !enregAudioJobCourant) {
      chkTr.checked = !!lireLocal('livres-traduire:' + livre.id, false);
    }
  }

  async function lancerEnregAudioLivre(livre) {
    const btnL = $('lv-enreg-lancer');
    const btnA = $('lv-enreg-annuler');
    const etatEl = $('lv-enreg-etat');
    const progWrap = $('lv-enreg-prog');
    const progBarre = $('lv-enreg-prog-barre');
    if (!btnL || btnL.disabled) return;

    const voixId = idVoixSelectionnee();
    const voixNom = nomVoixSelectionnee();
    const voix2 = voix2Selectionnee();
    const geminiOn = !!($('lv-gemini-actif') && $('lv-gemini-actif').checked);
    const traduireOn = !!($('lv-enreg-traduire') && $('lv-enreg-traduire').checked);
    const chapDebut = Math.max(0, Number($('lv-enreg-chap-debut') && $('lv-enreg-chap-debut').value) || 0);
    const altActif = !!($('lv-enreg-alt-actif') && $('lv-enreg-alt-actif').checked);
    const voixAlt = altActif ? String(($('lv-enreg-alt-voix') && $('lv-enreg-alt-voix').value) || '').trim() : '';
    const nbMax = (etat.texte && etat.texte.nb) ? etat.texte.nb : 0;
    const voixAltChaps = altActif ? parserPlagesChapitres($('lv-enreg-alt-chaps') && $('lv-enreg-alt-chaps').value, nbMax) : [];

    btnL.disabled = true;
    if (btnA) btnA.hidden = false;
    if (progWrap) progWrap.hidden = false;
    if (progBarre) progBarre.style.width = '2%';
    if (etatEl) etatEl.textContent = chapDebut > 0
      ? ('Démarrage de la synthèse depuis ' + (livre.type === 'pdf' ? 'la page ' : 'le chapitre ') + (chapDebut + 1) + '…')
      : 'Démarrage de la synthèse complète…';
    progression(0.02);

    try {
      const rep = await api('POST', '/livres/enregistrer-audio', {
        id: livre.id,
        voix: voixId,
        voix_nom: voixNom,
        voix2: voix2,
        voix_alt: voixAlt,
        voix_alt_chapitres: voixAltChaps,
        gemini: geminiOn,
        traduire: traduireOn,
        chapitre_debut: chapDebut,
        titre: titreLivre(livre),
        auteur: livre.auteur || ''
      });
      if (!rep || !rep.ok || !rep.job) {
        const err = (rep && rep.erreur) || 'Refusé';
        if (etatEl) etatEl.textContent = err;
        toast('Enregistrement AUDIO : ' + err, 5000);
        btnL.disabled = false;
        if (btnA) btnA.hidden = true;
        progression(0);
        return;
      }
      enregAudioJobCourant = rep.job;
      suivreEnregAudioLivre(rep.job, livre);
    } catch (e) {
      if (etatEl) etatEl.textContent = String(e.message || e);
      btnL.disabled = false;
      if (btnA) btnA.hidden = true;
      progression(0);
    }
  }

  async function annulerEnregAudioLivre() {
    if (!enregAudioJobCourant) return;
    try {
      await api('POST', '/livres/enregistrer-audio/annuler', { job: enregAudioJobCourant });
      const etatEl = $('lv-enreg-etat');
      if (etatEl) etatEl.textContent = 'Annulation en cours…';
    } catch (_) {}
  }

  function suivreEnregAudioLivre(job, livre) {
    if (enregAudioMinuteur) clearInterval(enregAudioMinuteur);
    enregAudioMinuteur = setInterval(async function () {
      try {
        const e = await api('GET', '/livres/enregistrer-audio/etat?job=' + encodeURIComponent(job));
        const etatEl = $('lv-enreg-etat');
        const progBarre = $('lv-enreg-prog-barre');
        const btnL = $('lv-enreg-lancer');
        const btnA = $('lv-enreg-annuler');
        if (!e || !e.ok) return;
        const pct = Math.max(0, Math.min(100, Math.round((Number(e.progression) || 0) * 100)));
        if (progBarre) progBarre.style.width = pct + '%';
        progression(Number(e.progression) || 0);
        if (etatEl) etatEl.textContent = (e.message || '') + ' (' + pct + ' %)';

        if (e.etat === 'fini' || e.etat === 'erreur' || e.etat === 'annule') {
          clearInterval(enregAudioMinuteur);
          enregAudioMinuteur = null;
          enregAudioJobCourant = '';
          if (btnL) btnL.disabled = false;
          if (btnA) btnA.hidden = true;
          progression(0);
          if (e.etat === 'fini') {
            toast('✓ Version AUDIO créée dans le dossier du livre !', 6000);
            livre.a_audio = true;
            await chargerBibliotheque().catch(function () {});
            if (etat.livre && etat.livre.id === livre.id) {
              chargerVersionsLivre(etat.livre);
            }
          } else if (e.etat === 'annule') {
            toast('Enregistrement AUDIO annulé', 3500);
          } else {
            toast('Enregistrement AUDIO : ' + (e.message || 'erreur'), 6000);
          }
        }
      } catch (_) {}
    }, 1500);
  }

  /* ---------------------------------------------------------------- Fusion livre audio */
  let fusionMinuteur = null;
  function basculerPanneauFusion(livre) {
    let p = $('lv-fusion-panneau');
    if (p) { p.hidden = !p.hidden; if (!p.hidden) preparerPanneauFusion(livre); return; }
    const fiche = document.querySelector('.lv-fiche');
    if (!fiche) return;
    p = document.createElement('div');
    p.id = 'lv-fusion-panneau';
    p.className = 'lv-fusion';
    p.innerHTML = '<div class="lv-puce">Fusionner les fichiers d\u2019un livre audio</div>'
      + '<p class="lv-doux" id="lv-fusion-intro"></p>'
      + '<div class="lv-seg lv-seg-actions" role="group" aria-label="Format de fusion">'
      + '<button type="button" id="lv-fusion-m4b" class="lv-seg-lire" data-fmt="m4b" title="M4B avec un chapitre par fichier">M4B + CHAPITRES</button>'
      + '<button type="button" id="lv-fusion-mp3" data-fmt="mp3" title="MP3 unique, copie sans réencodage">MP3 UNIQUE</button>'
      + '</div>'
      + '<button type="button" class="lv-pilule claire lv-fusion-lancer" id="lv-fusion-lancer">Lancer la fusion</button>'
      + '<p class="lv-doux" id="lv-fusion-etat"></p>'
      + '<p class="lv-doux" id="lv-fusion-sortie"></p>'
      + '<label class="lv-fusion-opt"><input type="checkbox" id="lv-fusion-suppr"> Supprimer les sources après vérification. Décoché par défaut.</label>'
      + '<p class="lv-doux" id="lv-fusion-readarr" hidden>Livre suivi par Readarr : si tu supprimes les mp3, un rescan Readarr sera nécessaire. La sortie reste hors de la bibliothèque.</p>'
      + '<p class="lv-doux" id="lv-fusion-outils"></p>';
    const sep = fiche.querySelector('.lv-separateur');
    fiche.insertBefore(p, sep || null);
    $('lv-fusion-m4b').addEventListener('click', function () { choisirFormatFusion('m4b'); });
    $('lv-fusion-mp3').addEventListener('click', function () { choisirFormatFusion('mp3'); });
    $('lv-fusion-lancer').addEventListener('click', function () { lancerFusion(livre); });
    preparerPanneauFusion(livre);
  }
  function choisirFormatFusion(fmt) {
    const m4 = $('lv-fusion-m4b'), m3 = $('lv-fusion-mp3');
    if (!m4 || !m3) return;
    m4.classList.toggle('lv-seg-lire', fmt === 'm4b');
    m3.classList.toggle('lv-seg-lire', fmt === 'mp3');
    m4.dataset.sel = fmt === 'm4b' ? '1' : '';
    m3.dataset.sel = fmt === 'mp3' ? '1' : '';
  }
  async function preparerPanneauFusion(livre) {
    const n = nbPistesLivre(livre);
    $('lv-fusion-intro').textContent = n + ' fichier' + (n > 1 ? 's' : '') + ' — un chapitre par fichier (M4B recommandé). Lance la fusion ci-dessous.';
    choisirFormatFusion('m4b');
    $('lv-fusion-suppr').checked = false;
    $('lv-fusion-readarr').hidden = !livre.readarr;
    $('lv-fusion-etat').textContent = '';
    $('lv-fusion-sortie').textContent = 'Sortie par défaut : hors de la bibliothèque (Readarr ne verra pas ce fichier).';
    try {
      const o = await api('GET', '/livres/fusionner/outils');
      if (!o.disponible) {
        $('lv-fusion-outils').textContent = 'FFmpeg ou ffprobe est introuvable. Installe-les (C:\\ffmpeg\\bin ou PATH), ou passe par l\u2019assistant de premier démarrage le 3 décembre.';
        $('lv-fusion-lancer').disabled = true;
      } else {
        $('lv-fusion-outils').textContent = 'FFmpeg prêt. Dossier de sortie : ' + (o.dossier_sortie || '');
        $('lv-fusion-sortie').textContent = 'Le fichier ira dans : ' + (o.dossier_sortie || '') + ' (hors plex\\Livres).';
        $('lv-fusion-lancer').disabled = false;
      }
    } catch (e) {
      $('lv-fusion-outils').textContent = 'Service injoignable : ' + (e.message || e);
      $('lv-fusion-lancer').disabled = true;
    }
  }
  async function lancerFusion(livre) {
    if ($('lv-fusion-lancer') && $('lv-fusion-lancer').disabled) return;
    const fmt = ($('lv-fusion-mp3') && $('lv-fusion-mp3').classList.contains('lv-seg-lire')) ? 'mp3' : 'm4b';
    const suppr = !!($('lv-fusion-suppr') && $('lv-fusion-suppr').checked);
    if (suppr && !confirm('Supprimer les ' + nbPistesLivre(livre) + ' fichiers sources seulement si la fusion est vérifiée (durée, chapitres, fichier lisible) ? Cette action est définitive.')) {
      return;
    }
    $('lv-fusion-lancer').disabled = true;
    $('lv-fusion-etat').textContent = 'Démarrage de la fusion…';
    progression(0.02);
    try {
      const rep = await api('POST', '/livres/fusionner', {
        id: livre.id, format: fmt, supprimerSources: suppr, titre: titreLivre(livre), auteur: livre.auteur || ''
      });
      if (!rep.ok) { toast('Fusion : ' + (rep.erreur || 'refusée'), 6000); $('lv-fusion-etat').textContent = rep.erreur || 'Refusée'; $('lv-fusion-lancer').disabled = false; progression(0); return; }
      suivreFusion(rep.job, livre);
    } catch (e) {
      toast('Fusion : ' + (e.message || e), 6000);
      $('lv-fusion-etat').textContent = String(e.message || e);
      $('lv-fusion-lancer').disabled = false;
      progression(0);
    }
  }
  function suivreFusion(job, livre) {
    if (fusionMinuteur) clearInterval(fusionMinuteur);
    fusionMinuteur = setInterval(async function () {
      try {
        const e = await api('GET', '/livres/fusionner/etat?job=' + encodeURIComponent(job));
        const frac = Number(e.progression) || 0;
        progression(frac);
        $('lv-fusion-etat').textContent = (e.message || 'Fusion…') + (frac ? ' (' + Math.round(frac * 100) + ' %)' : '');
        if (e.etat === 'ok' || e.etat === 'erreur') {
          clearInterval(fusionMinuteur);
          fusionMinuteur = null;
          $('lv-fusion-lancer').disabled = false;
          progression(e.etat === 'ok' ? 1 : 0);
          const v = e.verification || {};
          if (e.etat === 'ok') {
            let msg = 'Fusion terminée : ' + (e.sortie || '');
            if (v.sources_supprimees) msg += ' — ' + v.sources_supprimees + ' source(s) supprimée(s).';
            if (v.rescan_readarr) msg += ' Rescan Readarr à prévoir.';
            toast(msg, 8000);
            $('lv-fusion-etat').textContent = msg;
          } else {
            toast('Fusion : ' + (e.message || 'échec'), 7000);
            $('lv-fusion-etat').textContent = e.message || 'Échec ; les sources sont conservées.';
          }
        }
      } catch (err) {
        clearInterval(fusionMinuteur);
        fusionMinuteur = null;
        $('lv-fusion-lancer').disabled = false;
        toast('Fusion : ' + (err.message || err), 6000);
      }
    }, 700);
  }

  /* ---------------------------------------------------------------- Navigation */
  async function router() {
    const m = /^#livre=(.+)$/.exec(location.hash || '');
    if (m) {
      const id = decodeURIComponent(m[1]);
      const l = etat.livres.find(function (x) { return x.id === id || (x.pistes && x.pistes.indexOf(id) >= 0); });
      if (l) { if (!etat.livre || etat.livre.id !== l.id || !document.body.classList.contains('lv-mode-livre')) ouvrirLivre(l); return; }
    }
    arreterTout();
    etat.livre = null;
    rendreGrille();
  }

  $('lv-retour').addEventListener('click', function () { location.hash = ''; });
  $('lv-haut-maison').addEventListener('click', allerDebutLivre);
  $('lv-traduire').addEventListener('click', function () { basculerTraduction(); });
  if ($('lv-moteur-trad')) {
    try { $('lv-moteur-trad').value = localStorage.getItem('lv_moteur_trad') || 'google'; } catch (_) {}
    $('lv-moteur-trad').addEventListener('change', function () {
      try { localStorage.setItem('lv_moteur_trad', this.value || 'google'); } catch (_) {}
      if ($('lv-traduire') && $('lv-traduire').classList.contains('actif') && etat.texte) {
        traduireChapitreAffiche();
      }
    });
  }
  $('lv-recherche').addEventListener('input', function () { etat.recherche = this.value.trim().toLowerCase(); rendreGrille(); });
  $('lv-btn-actualiser').addEventListener('click', async function () { etat.couvVersion = Date.now(); if (await chargerBibliotheque()) router(); });
  $('lv-btn-cfg').addEventListener('click', function () { $('lv-cfg').hidden = !$('lv-cfg').hidden; if (!$('lv-cfg').hidden) chargerCfg(); });
  $('lv-cfg-sauver').addEventListener('click', async function () {
    try {
      const rep = await api('POST', '/livres/config', { dossier: $('lv-cfg-input').value.trim() });
      $('lv-cfg-msg').textContent = rep.ok ? (rep.trouve ? '✓ Dossier utilisé : ' + rep.dossier : 'Enregistré, aucun dossier trouvé.') : '✗ ' + (rep.erreur || 'Erreur');
      if (rep.ok && await chargerBibliotheque()) router();
    } catch (e) { $('lv-cfg-msg').textContent = '✗ ' + (e.message || e); }
  });
  document.querySelectorAll('.lv-onglet').forEach(function (b) {
    b.addEventListener('click', function () {
      etat.filtre = b.dataset.filtre;
      document.querySelectorAll('.lv-onglet').forEach(function (x) { x.classList.toggle('actif', x === b); });
      rendreGrille();
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    if (!etat.livre) return;
    if (e.code === 'Space') { e.preventDefault(); basculerLecture(); }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); allerChapitre(e.key === 'ArrowLeft' ? -1 : 1); }
    else if (e.key === 'Escape') { if (!$('lv-menu-voix').hidden) { $('lv-menu-voix').hidden = true; $('dk-voix').classList.remove('ouvert'); } else location.hash = ''; }
  });
  window.addEventListener('hashchange', router);
  window.addEventListener('beforeunload', arreterTout);

  document.addEventListener('visibilitychange', function () { if (!document.hidden) chargerVoix(); });
  (async function demarrer() {
    chargerVoix();
    if (await chargerBibliotheque()) router();
  })();
})();
