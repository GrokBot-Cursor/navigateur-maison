/* Tuile « Livres » dans « Mes Abonnements Streaming » (juste après Cafeyn / PRESSE).
 * Clic sur la tuile (ou sur le filtre « Livres ») : affiche en dessous la grille des livres de la bibliothèque,
 * façon Cafeyn (couverture, titre, auteur, bouton Lire, petit logo casque « Audio » sur les livres audio).
 * Double-clic sur la tuile, ou bouton « Ouvrir le lecteur » : ouvre le lecteur livres maison (livres.html) dans un nouvel onglet. */
(function () {
  'use strict';

  const SERVICE = 'http://127.0.0.1:9223';
  const PAS = 48;
  const SVG_LIVRE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/><path d="M8 6.5h8M8 9.5h6"/></svg>';
  const SVG_CASQUE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.6" fill="currentColor"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6" fill="currentColor"/></svg>';

  const etat = { actif: false, livres: [], collections: [], col: '', ticket: '', filtre: 'tous', recherche: '', affiches: PAS, charge: false, enCours: false, erreur: '' };

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function urlLecteur(id) {
    const base = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL('livres.html') : 'livres.html';
    return id ? base + '#livre=' + encodeURIComponent(id) : base;
  }
  function ouvrirUrl(url) {
    try {
      if (chrome.tabs && chrome.tabs.create) { chrome.tabs.create({ url: url }); return; }
    } catch (_) {}
    window.open(url, '_blank');
  }
  function ouvrirLecteurLivres(id) { ouvrirUrl(urlLecteur(id)); }
  window.ouvrirLecteurLivres = ouvrirLecteurLivres;

  /* ---- Données (même service que le lecteur) ---- */
  async function jeton() {
    for (let i = 0; i < 40; i++) {
      try {
        const r = await chrome.storage.session.get('jetonService');
        if (r.jetonService) return r.jetonService;
      } catch (_) {}
      await new Promise(function (res) { setTimeout(res, 100); });
    }
    return '';
  }
  async function chargerLivres(forcer) {
    if (etat.enCours) return;
    if (etat.charge && !forcer) return;
    etat.enCours = true; etat.erreur = '';
    peindre();
    try {
      const j = await jeton();
      if (!j) throw new Error('service local pas encore connecté');
      const r = await fetch(SERVICE + '/livres/liste', { headers: { 'X-Jeton-Page': j }, cache: 'no-store' });
      const d = await r.json().catch(function () { return {}; });
      if (!r.ok || !d.ok) throw new Error(d.erreur || d.detail || ('erreur ' + r.status));
      etat.livres = d.livres || [];
      etat.collections = d.collections || [];
      if (etat.col && !etat.collections.some(function (c) { return c.cle === etat.col; })) etat.col = '';
      etat.ticket = d.ticket || '';
      etat.charge = true;
    } catch (e) {
      etat.erreur = String((e && e.message) || e);
      etat.livres = [];
    }
    etat.enCours = false;
    peindre();
  }

  /* ---- Titre propre (même logique que le lecteur ; aucun fichier renommé) ---- */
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
  function titreLivre(l) {
    if (l && l.titre_affiche) return String(l.titre_affiche);
    var meta = l && l.titre && String(l.titre).trim();
    var brut = (meta && !/[._]/.test(meta)) ? meta : (meta || (l && l.nom) || '');
    return titrePropre(brut, l && l.auteur) || brut || (l && l.nom) || '';
  }
  function dateAjout(ts) {
    if (!ts) return '';
    try { return new Date(ts * 1000).toLocaleDateString('fr-FR'); } catch (_) { return ''; }
  }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  /* ---- Collections : une seule tuile « pile » par collection, sur le tome en cours ---- */
  function lireLs(cle, def) { try { const v = localStorage.getItem(cle); return v == null ? def : JSON.parse(v); } catch (_) { return def; } }
  function livreParId(id) { return etat.livres.find(function (x) { return x.id === id; }); }
  function collectionParCle(cle) { return etat.collections.find(function (c) { return c.cle === cle; }); }
  function aProgression(id) { return lireLs('livres-tts:' + id, null) != null || lireLs('livres-pos:' + id, null) != null; }
  function tomeEnCours(c) {
    let best = null, ts = 0;
    c.ids.forEach(function (id) { const t = Number(lireLs('livres-ouvert:' + id, 0)) || 0; if (t > ts) { ts = t; best = id; } });
    if (!best) { const a = c.ids.filter(aProgression); if (a.length) best = a[a.length - 1]; }
    return livreParId(best || c.ids[0]) || livreParId(c.ids[0]);
  }
  function numTome(l) { return l && l.tome != null ? String(l.tome).replace('.', ',') : ''; }

  /* ---- Grille ---- */
  function elementsVisibles() {
    const q = norm(etat.recherche);
    const col = etat.col ? collectionParCle(etat.col) : null;
    const source = col ? col.ids.map(livreParId).filter(Boolean) : etat.livres;
    const liste = source.filter(function (l) {
      if (etat.filtre !== 'tous' && l.type !== etat.filtre) return false;
      if (q && norm(titreLivre(l) + ' ' + (l.nom || '') + ' ' + (l.auteur || '') + ' ' + (l.dossier || '') + ' ' + (l.collection || '')).indexOf(q) < 0) return false;
      return true;
    });
    if (col) {
      const ordre = function (l) { const i = (col.sous_series || []).findIndex(function (s) { return s.cle === (l.sous_serie_cle || ''); }); return i < 0 ? 0 : i; };
      return liste.sort(function (a, b) { return (ordre(a) - ordre(b)) || ((a.tome == null ? 1e9 : a.tome) - (b.tome == null ? 1e9 : b.tome)) || titreLivre(a).localeCompare(titreLivre(b), 'fr', { numeric: true }); });
    }
    const vus = {};
    const out = [];
    liste.forEach(function (l) {
      const c = l.collection_cle ? collectionParCle(l.collection_cle) : null;
      if (!c) { out.push(l); return; }
      if (vus[c.cle]) return;
      vus[c.cle] = true;
      out.push({ pile: c, ajout: Math.max.apply(null, c.ids.map(function (id) { const x = livreParId(id); return (x && x.ajout) || 0; })) });
    });
    return out.sort(function (a, b) { return (b.ajout || 0) - (a.ajout || 0); });
  }
  function pileHtml(c) {
    const l = tomeEnCours(c);
    const enCours = c.ids.some(aProgression);
    const couv = SERVICE + '/livres/couverture?id=' + encodeURIComponent(l.id) + '&ticket=' + encodeURIComponent(etat.ticket) + '&v=' + (l.couvV || '');
    const audio = c.audio > 0;
    return '<div class="carte-prog-tv carte-livre-acc lvacc-pile" data-col="' + esc(c.cle) + '">'
      + '<div class="tv-carte-visuel lvacc-visuel" data-lvcol="' + esc(c.cle) + '" title="Ouvrir la collection">'
      + '<span class="lvacc-pile-dos" aria-hidden="true"></span>'
      + '<img class="lvacc-img" alt="" loading="lazy" src="' + esc(couv) + '">'
      + '<div class="lvacc-placeholder">' + SVG_LIVRE + '<small>' + esc(c.nom.slice(0, 40)) + '</small></div>'
      + '<span class="lvacc-pile-nb" title="' + c.nb + ' tomes">' + c.nb + '</span>'
      + (audio ? '<span class="lvacc-audio" title="Livres audio">' + SVG_CASQUE + '<span>AUDIO</span></span>' : '')
      + '</div>'
      + '<div class="tv-carte-corps">'
      + '<div class="tv-prog-titre" title="' + esc(c.nom) + '">' + esc(c.nom) + '</div>'
      + '<div class="tv-prog-sous-titre">' + (enCours ? 'En cours : n°' + esc(numTome(l) || '?') + ' · ' : '') + esc(titreLivre(l)) + '</div>'
      + '<div class="tv-prog-badges"><span class="tv-badge">Collection</span><span class="tv-badge">' + c.nb + ' tomes</span></div>'
      + '</div>'
      + '<div class="tv-carte-pied">'
      + (enCours ? '<button type="button" class="pilule claire" data-lvlire="' + esc(l.id) + '">Reprendre ' + esc(c.nom) + (numTome(l) ? ' n°' + esc(numTome(l)) : '') + (l.sous_serie ? ' (' + esc(String(l.sous_serie).replace(/\s*\(.*\)\s*$/, '')) + ')' : '') + '</button>'
        : '<button type="button" class="pilule claire" data-lvcol="' + esc(c.cle) + '">Voir la collection</button>')
      + '</div></div>';
  }
  function creerSection() {
    let sec = document.getElementById('livres-accueil');
    if (sec) return sec;
    const grille = document.getElementById('guidetv-grille');
    if (!grille || !grille.parentNode) return null;
    sec = document.createElement('div');
    sec.id = 'livres-accueil';
    sec.className = 'livres-accueil';
    sec.hidden = true;
    grille.parentNode.insertBefore(sec, grille);
    sec.addEventListener('click', function (e) {
      const pill = e.target.closest('[data-lvfiltre]');
      if (pill) { etat.filtre = pill.dataset.lvfiltre; etat.affiches = PAS; peindre(); return; }
      if (e.target.closest('#lvacc-plus')) { etat.affiches += PAS; peindre(); return; }
      if (e.target.closest('#lvacc-actualiser')) { chargerLivres(true); return; }
      if (e.target.closest('#lvacc-ouvrir')) { ouvrirLecteurLivres(''); return; }
      if (e.target.closest('#lvacc-fermer')) { basculer(false); return; }
      const lire = e.target.closest('[data-lvlire]');
      if (lire) { ouvrirLecteurLivres(lire.dataset.lvlire); return; }
      const col = e.target.closest('[data-lvcol]');
      if (col) { etat.col = col.dataset.lvcol; etat.recherche = ''; etat.affiches = PAS; peindre(); try { sec.scrollIntoView({ block: 'nearest' }); } catch (_) {} return; }
      if (e.target.closest('#lvacc-col-retour')) { etat.col = ''; etat.recherche = ''; etat.affiches = PAS; peindre(); return; }
    });
    sec.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'lvacc-recherche') {
        etat.recherche = e.target.value; etat.affiches = PAS;
        const pos = e.target.selectionStart;
        peindre();
        const n = document.getElementById('lvacc-recherche');
        if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} }
      }
    });
    sec.addEventListener('error', function (e) {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.classList.contains('lvacc-img')) { img.hidden = true; const v = img.parentNode; if (v) v.classList.add('sans-couv'); }
    }, true);
    return sec;
  }
  function carteHtml(l) {
    const audio = l.type === 'audio';
    const titre = titreLivre(l);
    const auteur = String(l.auteur || '').trim();
    const nb = Number(l.nbPistes) || (l.pistes && l.pistes.length) || 0;
    const couv = SERVICE + '/livres/couverture?id=' + encodeURIComponent(l.id) + '&ticket=' + encodeURIComponent(etat.ticket) + '&v=' + (l.couvV || '');
    const date = dateAjout(l.ajout);
    return '<div class="carte-prog-tv carte-livre-acc" data-id="' + esc(l.id) + '">'
      + '<div class="tv-carte-visuel lvacc-visuel">'
      + '<img class="lvacc-img" alt="" loading="lazy" src="' + esc(couv) + '">'
      + '<div class="lvacc-placeholder">' + SVG_LIVRE + '<small>' + esc(titre.slice(0, 40)) + '</small></div>'
      + (audio ? '<span class="lvacc-audio" title="Livre audio">' + SVG_CASQUE + '<span>AUDIO</span></span>' : '')
      + (date ? '<div class="tv-visuel-overlay"><span class="tv-heure-badge">' + esc(date) + '</span></div>' : '')
      + '</div>'
      + '<div class="tv-carte-corps">'
      + '<div class="tv-prog-titre" title="' + esc(titre) + '">' + esc(titre) + '</div>'
      + (auteur ? '<div class="tv-prog-sous-titre">' + esc(auteur) + '</div>' : '')
      + '<div class="tv-prog-badges"><span class="tv-badge">' + (audio ? 'Livre audio' : esc(String(l.ext || 'livre').toUpperCase())) + '</span>'
      + (nb > 1 ? '<span class="tv-badge">' + nb + ' fichiers</span>' : '') + '</div>'
      + '</div>'
      + '<div class="tv-carte-pied"><button type="button" class="pilule claire" data-lvlire="' + esc(l.id) + '">' + (audio ? 'Écouter' : 'Lire') + '</button></div>'
      + '</div>';
  }
  function peindre() {
    majTuile();
    const sec = document.getElementById('livres-accueil');
    if (!sec || sec.hidden) return;
    const tous = etat.livres;
    const nbAudio = tous.filter(function (l) { return l.type === 'audio'; }).length;
    const nbEpub = tous.filter(function (l) { return l.type === 'epub'; }).length;
    const nbPdf = tous.filter(function (l) { return l.type === 'pdf'; }).length;
    const compt = document.getElementById('livres-compteur-pill');
    if (compt) compt.textContent = etat.charge ? String(tous.length) : '';
    const pill = function (cle, nom, n) {
      return '<button class="filtre-pill' + (etat.filtre === cle ? ' actif' : '') + '" type="button" data-lvfiltre="' + cle + '">' + nom + '<span class="filtre-compteur">' + n + '</span></button>';
    };
    const items = elementsVisibles();
    const visibles = items.slice(0, etat.affiches);
    let corps;
    if (etat.enCours && !etat.charge) corps = '<p class="doux lvacc-vide">Chargement de la bibliothèque…</p>';
    else if (etat.erreur) corps = '<p class="doux lvacc-vide">Bibliothèque indisponible : ' + esc(etat.erreur) + '</p>';
    else if (!items.length) corps = '<p class="doux lvacc-vide">Aucun livre trouvé.</p>';
    else {
      const colS = etat.col ? collectionParCle(etat.col) : null;
      const avecSections = colS && (colS.sous_series || []).length > 1;
      let prec = null;
      corps = visibles.map(function (x) {
        let entete = '';
        if (avecSections && !x.pile && (x.sous_serie_cle || '') !== prec) {
          prec = x.sous_serie_cle || '';
          const s = colS.sous_series.find(function (y) { return y.cle === prec; });
          entete = '<h3 class="lvacc-col-section">' + esc(x.sous_serie || '') + (s ? ' <span class="doux">(' + s.nb + ')</span>' : '') + '</h3>';
        }
        return entete + (x.pile ? pileHtml(x.pile) : carteHtml(x));
      }).join('');
    }
    const plus = items.length > visibles.length
      ? '<div class="lvacc-plus"><button type="button" class="pilule" id="lvacc-plus">Afficher plus (' + (items.length - visibles.length) + ' restants)</button></div>' : '';
    const recherche = document.getElementById('lvacc-recherche');
    const valeur = recherche ? recherche.value : etat.recherche;
    const colAct = etat.col ? collectionParCle(etat.col) : null;
    sec.innerHTML = ''
      + (colAct ? '<div class="lvacc-col-entete"><button type="button" class="pilule" id="lvacc-col-retour">← Tous les livres</button><b>' + esc(colAct.nom) + '</b><span class="doux petit">' + colAct.nb + ' tomes · triés par numéro</span></div>' : '')
      + '<div class="guidetv-filtres lvacc-filtres">'
      + pill('tous', 'Tous', tous.length) + pill('audio', 'Livres audio', nbAudio) + pill('epub', 'EPUB', nbEpub) + pill('pdf', 'PDF', nbPdf)
      + '</div>'
      + '<div class="lvacc-bandeau">'
      + '<span class="doux petit">Bibliothèque Livres : <b>' + nbAudio + '</b> livres audio · <b>' + (nbEpub + nbPdf) + '</b> EPUB / PDF (<b>' + tous.length + '</b> au total)</span>'
      + '<div class="lvacc-actions">'
      + '<input type="search" id="lvacc-recherche" class="gtv-input-moderne lvacc-recherche" placeholder="' + (colAct ? 'Rechercher dans ' + esc(colAct.nom) + '…' : 'Rechercher un livre ou un auteur…') + '" autocomplete="off" value="' + esc(valeur) + '">'
      + '<button type="button" class="pilule" id="lvacc-actualiser">Actualiser</button>'
      + '<button type="button" class="pilule claire" id="lvacc-ouvrir">Ouvrir le lecteur</button>'
      + '<button type="button" class="pilule" id="lvacc-fermer" title="Revenir au guide">✕</button>'
      + '</div></div>'
      + '<div class="guidetv-grille lvacc-grille">' + corps + '</div>' + plus;
  }

  /* ---- Mode Livres (affichage de la grille sous les filtres) ---- */
  function basculer(on) {
    etat.actif = (typeof on === 'boolean') ? on : !etat.actif;
    const sec = creerSection();
    if (sec) sec.hidden = !etat.actif;
    document.body.classList.toggle('livres-acc-actif', etat.actif);
    if (etat.actif) {
      if (!etat.charge) chargerLivres(false); else peindre();
      if (sec) { try { sec.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {} }
    }
    majTuile();
  }
  function majTuile() {
    document.querySelectorAll('.abo-tuile-livres').forEach(function (b) { b.classList.toggle('actif', etat.actif); });
    const p = document.getElementById('guidetv-pill-livres');
    if (p) p.classList.toggle('actif', etat.actif);
  }
  window.livresAccueilBasculer = basculer;

  (function styleCollections() {
    if (document.getElementById('lvacc-style-col')) return;
    const s = document.createElement('style');
    s.id = 'lvacc-style-col';
    s.textContent = '.lvacc-pile .lvacc-visuel{position:relative;overflow:visible;cursor:pointer}'
      + '.lvacc-pile-dos{position:absolute;inset:0;transform:translate(6px,-6px);border-radius:inherit;background:#161618;border:1px solid rgba(255,255,255,.25);z-index:0}'
      + '.lvacc-pile .lvacc-img,.lvacc-pile .lvacc-placeholder{position:relative;z-index:1}'
      + '.lvacc-pile-nb{position:absolute;top:8px;right:8px;z-index:3;min-width:30px;height:26px;padding:0 9px;border-radius:999px;background:#fff;color:#111;font-weight:800;font-size:13px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.55)}'
      + '.lvacc-pile .lvacc-audio{z-index:3}'
      + '.lvacc-col-entete{display:flex;align-items:center;gap:10px;margin:0 0 10px}'
      + '.lvacc-col-section{grid-column:1/-1;flex-basis:100%;width:100%;margin:18px 0 4px;font-size:15px;font-weight:700;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,.22)}';
    document.head.appendChild(s);
  })();

  // Toute autre action du Guide TV (autre tuile, filtre, mode, recherche) referme la grille Livres
  document.addEventListener('click', function (e) {
    if (!etat.actif) return;
    const t = e.target && e.target.closest ? e.target.closest('button, a, .pilule, .filtre-pill, .abo-logo-btn') : null;
    if (!t) return;
    if (t.closest('#livres-accueil') || t.closest('.abo-tuile-livres') || t.id === 'guidetv-pill-livres') return;
    if (t.closest('#vue-guidetv')) basculer(false);
  }, true);

  function insererPillFiltre() {
    const conteneur = document.getElementById('guidetv-filtres');
    if (!conteneur || document.getElementById('guidetv-pill-livres')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filtre-pill';
    b.id = 'guidetv-pill-livres';
    b.title = 'Afficher en dessous les livres de la bibliothèque (livres audio, EPUB, PDF)';
    b.innerHTML = 'Livres<span class="filtre-compteur" id="livres-compteur-pill"></span>';
    b.addEventListener('click', function (e) { e.preventDefault(); basculer(!etat.actif); });
    conteneur.appendChild(b);
  }

  window.insererTuileLivres = function (barre) {
    insererPillFiltre();
    if (!barre || barre.querySelector('.abo-tuile-livres')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'abo-logo-btn abo-tuile-livres' + (etat.actif ? ' actif' : '');
    btn.draggable = false;
    btn.title = 'Livres : clic = afficher la bibliothèque en dessous · double-clic = ouvrir le lecteur dans un nouvel onglet';
    btn.setAttribute('aria-label', 'Lecteur livres');
    // Même forme que la tuile Cafeyn : carré blanc cassé, grand « L » serif noir (icône locale)
    btn.innerHTML = '<img src="icones/logo-livres-l.svg" alt="Livres" class="abo-logo-img" draggable="false" style="width:38px; height:38px; border-radius:9px; object-fit:cover; display:block;"><span class="abo-badge-tag abo-badge-livres" aria-hidden="true">LIVRES</span>';
    let minuteur = null;
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      clearTimeout(minuteur);
      minuteur = setTimeout(function () { basculer(!etat.actif); }, 210);
    });
    btn.addEventListener('dblclick', function (e) {
      e.preventDefault(); e.stopPropagation();
      clearTimeout(minuteur);
      ouvrirLecteurLivres('');
    });
    const presse = barre.querySelector('.abo-badge-presse');
    const ref = presse ? presse.closest('.abo-logo-btn') : null;
    if (ref && ref.parentNode === barre) ref.after(btn); else barre.appendChild(btn);
  };

  // Le filtre « Livres » existe dès le chargement de la page (la barre des tuiles est reconstruite plus tard)
  try { insererPillFiltre(); } catch (_) {}
})();
