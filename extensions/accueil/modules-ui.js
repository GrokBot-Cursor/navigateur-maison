// Gestion moderne :
// 1. Roues crantées gauche & droite (activer / désactiver les modules visibles)
// 2. Option Cafeyn ON/OFF dans le Guide TV
// 3. Favoris Films / Séries / Documentaires (étoile ☆ / ★)
// 4. Filtre Enregistrement Free TV (●) & Magnéto Numérique Free TV (320h Ultra/Delta · 100h Pop)

(function () {
  'use strict';

  const BASE = 'http://127.0.0.1:9223';
  const CLE_VIS_GAUCHE = 'nm_visibilite_modules_gauche_v1';
  const CLE_VIS_DROITE = 'nm_visibilite_modules_droite_v1';
  const CLE_FAV_GTV = 'nm_guidetv_favoris_v1';
  const CLE_CAFEYN_ACTIF = 'nm_guidetv_cafeyn_actif_v1';
  const CLE_AUTO_JOURNAL_JOUR = 'nm_guidetv_auto_journal_jour_v1';
  const CLE_DERNIERE_SYNC_JOUR = 'nm_guidetv_cafeyn_sync_jour_v1';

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
      const b = localStorage.getItem(cle);
      return b ? JSON.parse(b) : defaut;
    } catch (_) {
      return defaut;
    }
  }

  function sauverJsonLocal(cle, val) {
    try { localStorage.setItem(cle, JSON.stringify(val)); } catch (_) {}
  }

  async function obtenirJetonSession() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
        let r = await chrome.storage.session.get('jetonService');
        if (r && r.jetonService) return r.jetonService;
        for (let i = 0; i < 60; i++) {
          await new Promise((res) => setTimeout(res, 150));
          r = await chrome.storage.session.get('jetonService');
          if (r && r.jetonService) return r.jetonService;
        }
      }
    } catch (_) {}
    return '';
  }

  async function fetchLocalAvecJeton(chemin, opts) {
    const o = Object.assign({}, opts || {});
    const jeton = await obtenirJetonSession();
    const hdrs = Object.assign({}, o.headers || {});
    if (jeton) hdrs['X-Jeton-Page'] = jeton;
    o.headers = hdrs;
    return fetch(BASE + chemin, o);
  }

  // =========================================================================
  // 1. ROUES CRANTÉES PANNEAUX LATÉRAUX GAUCHE & DROITE
  // =========================================================================
  function initialiserRouePanneauGauche() {
    const btn = $('btn-cfg-modules-gauche');
    const tiroir = $('tiroir-cfg-gauche');
    const liste = $('menu-gauche-liste');
    if (!btn || !tiroir || !liste) return;

    const masques = new Set(lireJsonLocal(CLE_VIS_GAUCHE, []));
    const items = Array.from(liste.querySelectorAll(':scope > .item[data-menu-id]'));

    function appliquer() {
      items.forEach((el) => {
        const id = el.dataset.menuId;
        if (id === 'accueil' || id === 'reglages') return; // toujours accessibles
        const cache = masques.has(id);
        el.hidden = cache;
        el.style.display = cache ? 'none' : '';
      });
    }

    function rendreTiroir() {
      tiroir.innerHTML = '<div class="panneau-cfg-tiroir-head"><span>Modules affichés</span><button type="button" class="panneau-cfg-reset" id="btn-reset-vis-gauche">Tout afficher</button></div>';
      const cont = document.createElement('div');
      cont.className = 'panneau-cfg-liste';
      if (window.nmCartesIA && typeof window.nmCartesIA.lignesRoue === 'function') window.nmCartesIA.lignesRoue(cont); // Google IA + Grok Bot en tête

      items.forEach((el) => {
        const id = el.dataset.menuId;
        if (id === 'accueil' || id === 'reglages') return;
        const nom = el.dataset.nom || (el.querySelector('.lib') && el.querySelector('.lib').textContent.trim()) || id;
        const lab = document.createElement('label');
        lab.className = 'panneau-cfg-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !masques.has(id);
        cb.addEventListener('change', () => {
          if (cb.checked) masques.delete(id);
          else masques.add(id);
          sauverJsonLocal(CLE_VIS_GAUCHE, Array.from(masques));
          appliquer();
        });
        const sp = document.createElement('span');
        sp.textContent = nom;
        lab.appendChild(cb);
        lab.appendChild(sp);
        cont.appendChild(lab);
      });
      tiroir.appendChild(cont);

      const btnRes = tiroir.querySelector('#btn-reset-vis-gauche');
      if (btnRes) {
        btnRes.addEventListener('click', () => {
          masques.clear();
          sauverJsonLocal(CLE_VIS_GAUCHE, []);
          if (window.nmCartesIA && typeof window.nmCartesIA.toutAfficher === 'function') window.nmCartesIA.toutAfficher();
          appliquer();
          rendreTiroir();
        });
      }
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const ouvrir = tiroir.hidden;
      tiroir.hidden = !ouvrir;
      btn.classList.toggle('actif', ouvrir);
      if (ouvrir) rendreTiroir();
    });

    appliquer();
  }

  function initialiserRouePanneauDroite() {
    const btn = $('btn-cfg-modules-droite');
    const tiroir = $('tiroir-cfg-droite');
    const droite = $('droite');
    if (!btn || !tiroir || !droite) return;

    const masques = new Set(lireJsonLocal(CLE_VIS_DROITE, []));
    const catalogueDroite = [
      { id: 'boite-lecteur-tv', nom: 'Direct TV & Vidéo (Free TV / Canal+ / YouTube)' },
      { id: 'boite-droite-x', nom: 'Actualités 𝕏' },
      { id: 'boite-messagerie-abos', nom: 'Messagerie Abos (Spliiit & Sharesub)' },
      { id: 'boite-ligue1', nom: 'Sport (Ligue 1, Top 14, F1…)' },
      { id: 'boite-actu', nom: 'Tendances & Actu' },
      { id: 'boite-medias', nom: 'CMS & NAS' }
    ];

    function appliquer() {
      catalogueDroite.forEach((m) => {
        const el = $(m.id);
        if (!el) return;
        const cache = masques.has(m.id);
        el.hidden = cache;
        el.style.display = cache ? 'none' : '';
      });
    }

    function rendreTiroir() {
      tiroir.innerHTML = '<div class="panneau-cfg-tiroir-head"><span>Modules colonne droite</span><button type="button" class="panneau-cfg-reset" id="btn-reset-vis-droite">Tout afficher</button></div>';
      const cont = document.createElement('div');
      cont.className = 'panneau-cfg-liste';

      catalogueDroite.forEach((m) => {
        if (!$(m.id)) return;
        const lab = document.createElement('label');
        lab.className = 'panneau-cfg-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !masques.has(m.id);
        cb.addEventListener('change', () => {
          if (cb.checked) masques.delete(m.id);
          else masques.add(m.id);
          sauverJsonLocal(CLE_VIS_DROITE, Array.from(masques));
          appliquer();
        });
        const sp = document.createElement('span');
        sp.textContent = m.nom;
        lab.appendChild(cb);
        lab.appendChild(sp);
        cont.appendChild(lab);
      });
      tiroir.appendChild(cont);

      const btnRes = tiroir.querySelector('#btn-reset-vis-droite');
      if (btnRes) {
        btnRes.addEventListener('click', () => {
          masques.clear();
          sauverJsonLocal(CLE_VIS_DROITE, []);
          appliquer();
          rendreTiroir();
        });
      }
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const ouvrir = tiroir.hidden;
      tiroir.hidden = !ouvrir;
      btn.classList.toggle('actif', ouvrir);
      if (ouvrir) rendreTiroir();
    });

    appliquer();
  }

  // =========================================================================
  // 2. OPTION CAFEYN ON / OFF DANS LE GUIDE TV
  // =========================================================================
  function appliquerVisibiliteCafeyn(actif) {
    const on = actif !== false;
    sauverJsonLocal(CLE_CAFEYN_ACTIF, on);
    const bloc = $('bloc-recherche-cafeyn');
    if (bloc) bloc.style.display = on ? 'flex' : 'none';
    // Masquer aussi la pastille Cafeyn dans la barre d'abonnements si présente
    const abosBarre = $('guidetv-abos-barre');
    if (abosBarre) {
      abosBarre.querySelectorAll('[data-plat-id="9903"], [title*="Cafeyn"]').forEach((el) => {
        el.style.display = on ? '' : 'none';
      });
    }
  }
  window.appliquerVisibiliteCafeyn = appliquerVisibiliteCafeyn;

  async function chargerEtatCafeynInitial() {
    appliquerVisibiliteCafeyn(lireJsonLocal(CLE_CAFEYN_ACTIF, true));
    try {
      const r = await fetchLocalAvecJeton('/guidetv/config');
      if (r.ok) {
        const d = await r.json();
        if (d && d.ok && d.config && typeof d.config.cafeyn_actif === 'boolean') {
          appliquerVisibiliteCafeyn(d.config.cafeyn_actif);
        }
      }
    } catch (_) {}
  }

  // =========================================================================
  // 3. FAVORIS FILMS, SÉRIES, DOCS, JOURNAUX & MAGAZINES (+ JOURNAL DU JOUR AUTO)
  // =========================================================================
  let favorisListe = lireJsonLocal(CLE_FAV_GTV, []);
  if (!Array.isArray(favorisListe)) favorisListe = [];
  let favFiltreType = 'tous';
  let autoJournalDuJour = lireJsonLocal(CLE_AUTO_JOURNAL_JOUR, true) !== false;
  let syncJournauxEnCours = false;

  function dateDuJourFr() {
    return new Date().toLocaleDateString('fr-FR');
  }

  function extrairePidCafeyn(p) {
    if (!p) return 0;
    if (p.publication_id && Number(p.publication_id) > 0) return Number(p.publication_id);
    const brute = String(p.id || p.cle || '');
    const m = brute.match(/cafeyn_(\d+)/);
    return m ? Number(m[1]) : 0;
  }

  function cleFavori(p) {
    if (!p) return '';
    if (p.cle && String(p.cle).startsWith('cafeyn_')) return String(p.cle);
    const estCaf = Boolean(p.est_cafeyn || p.source === 'cafeyn' || p.publication_id || String(p.id || '').startsWith('cafeyn_'));
    if (estCaf) {
      const pid = extrairePidCafeyn(p);
      if (pid > 0) return 'cafeyn_' + pid;
    }
    if (p.tmdb_id) return 'tmdb_' + (p.media_type || 'm') + '_' + p.tmdb_id;
    if (p.id && String(p.id).length > 1) return 'id_' + String(p.id);
    return 't_' + String(p.titre || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48);
  }

  function detecterTypeFavori(p) {
    if (!p) return 'film';
    const cat = String(p.categorie || '').toLowerCase();
    const estCaf = Boolean(
      p.est_cafeyn
      || p.source === 'cafeyn'
      || p.type_presse
      || String(p.cle || '').startsWith('cafeyn_')
      || String(p.id || '').startsWith('cafeyn_')
    );
    if (estCaf) {
      if (p.type_presse === 'journal' || p.media_type === 'tv' || cat.includes('journal') || cat.includes('presse')) {
        return 'journal';
      }
      return 'magazine';
    }
    if (cat.includes('documentaire') || cat.includes('magazine')) return 'documentaire';
    if (p.media_type === 'tv' || cat.includes('série') || cat.includes('feuilleton')) return 'serie';
    return 'film';
  }

  function majCompteurFavoris() {
    const el = $('gtv-fav-compteur');
    if (el) el.textContent = String(favorisListe.length);
  }

  function sauverFavorisServeur() {
    sauverJsonLocal(CLE_FAV_GTV, favorisListe);
    majCompteurFavoris();
    fetchLocalAvecJeton('/guidetv/favoris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: favorisListe })
    }).catch(() => {});
  }

  window.gtvEstFavori = function (p) {
    const k = cleFavori(p);
    return Boolean(k && favorisListe.some((x) => x.cle === k));
  };

  window.gtvBasculerFavori = function (p) {
    const k = cleFavori(p);
    if (!k) return false;
    const idx = favorisListe.findIndex((x) => x.cle === k);
    if (idx >= 0) {
      favorisListe.splice(idx, 1);
      sauverFavorisServeur();
      if (!$('guidetv-zone-favoris').hidden) rendreZoneFavoris();
      return false;
    }
    const typeFav = detecterTypeFavori(p);
    const estCaf = Boolean(p.est_cafeyn || p.source === 'cafeyn' || typeFav === 'journal' || typeFav === 'magazine');
    const datePar = (p.date_parution || (estCaf ? p.annee : '') || '').trim();
    const aujFr = dateDuJourFr();
    favorisListe.unshift({
      cle: k,
      titre: p.titre || 'Sans titre',
      type: typeFav,
      categorie: p.categorie || (typeFav === 'journal' ? 'Presse & Régions' : (typeFav === 'magazine' ? 'Magazines' : (p.media_type === 'tv' ? 'Série' : 'Film'))),
      image: p.image_hd || p.image || p.chaine_logo || '',
      note: p.tmdb_note || p.note || '',
      synopsis: (p.synopsis || '').slice(0, 320),
      url: p.direct_url || p.cafeyn_url || p.url || '',
      chaine_nom: p.chaine_nom || (estCaf ? 'Cafeyn' : ''),
      est_cafeyn: estCaf,
      publication_id: estCaf ? extrairePidCafeyn(p) : 0,
      issue_id: estCaf ? Number(p.issue_id || 0) : 0,
      date_parution: datePar,
      est_du_jour: estCaf ? Boolean(p.est_du_jour || (datePar && datePar === aujFr)) : false,
      auto_journal_du_jour: typeFav === 'journal',
      ajoute_le: Date.now()
    });
    sauverFavorisServeur();
    if (!$('guidetv-zone-favoris').hidden) rendreZoneFavoris();
    return true;
  };

  async function synchroniserJournauxDuJour(forcerManuel) {
    if (syncJournauxEnCours) return;
    syncJournauxEnCours = true;
    if ($('guidetv-zone-favoris') && !$('guidetv-zone-favoris').hidden) {
      rendreZoneFavoris();
    }
    try {
      const r = await fetchLocalAvecJeton('/guidetv/cafeyn/journaux-du-jour/actualiser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      if (r.ok) {
        sauverJsonLocal(CLE_DERNIERE_SYNC_JOUR, dateDuJourFr());
        await chargerFavorisServeur(true);
      }
    } catch (_) {
      if (forcerManuel) {
        await chargerFavorisServeur(true);
      }
    } finally {
      syncJournauxEnCours = false;
      if ($('guidetv-zone-favoris') && !$('guidetv-zone-favoris').hidden) {
        rendreZoneFavoris();
      }
    }
  }

  function verifierSyncAutoJournauxDuJour() {
    if (!autoJournalDuJour || syncJournauxEnCours) return;
    const auj = dateDuJourFr();
    const aJrnObsolete = favorisListe.some((x) => x.type === 'journal' && x.auto_journal_du_jour !== false && x.date_parution !== auj);
    if (!aJrnObsolete) return;
    if (lireJsonLocal(CLE_DERNIERE_SYNC_JOUR, '') === auj) return;
    synchroniserJournauxDuJour(false);
  }

  function rendreZoneFavoris() {
    const zone = $('guidetv-zone-favoris');
    if (!zone) return;
    const aujFr = dateDuJourFr();
    const nbFilms = favorisListe.filter((x) => x.type === 'film').length;
    const nbSeries = favorisListe.filter((x) => x.type === 'serie').length;
    const nbDocs = favorisListe.filter((x) => x.type === 'documentaire').length;
    const journauxFav = favorisListe.filter((x) => x.type === 'journal');
    const nbJournaux = journauxFav.length;
    const nbMagazines = favorisListe.filter((x) => x.type === 'magazine').length;
    const journauxAuto = journauxFav.filter((x) => x.auto_journal_du_jour !== false && x.url);
    const nbJrnDuJour = journauxFav.filter((x) => Boolean(x.est_du_jour) || x.date_parution === aujFr).length;

    const filtres = favFiltreType === 'tous'
      ? favorisListe
      : favorisListe.filter((x) => x.type === favFiltreType);

    const afficherBandeauJrn = (favFiltreType === 'journal' || nbJournaux > 0 || nbMagazines > 0);
    const bandeauJournauxHtml = afficherBandeauJrn ? `
      <div class="gtv-journal-auto-barre">
        <div class="gtv-journal-auto-gauche">
          <div style="font-size:13px; font-weight:700; color:#f4f4f5;">🗞️ Mode automatique — Journal du jour (${echapper(aujFr)})</div>
          <div class="doux petit">
            ${nbJournaux > 0
              ? (autoJournalDuJour
                ? `${nbJrnDuJour}/${nbJournaux} journal(aux) favori(s) sur l'édition du jour (mise à jour auto vers le dernier numéro).`
                : `Mode automatique en pause (${nbJournaux} journal(aux) favori(s) figés).`)
              : 'Ajoute des journaux via ★ dans Presse Cafeyn pour recevoir automatiquement leur numéro du jour.'}
          </div>
        </div>
        <div class="gtv-journal-auto-actions">
          <button type="button" id="btn-fav-auto-journal-toggle" class="gtv-btn-auto-jour${autoJournalDuJour ? ' actif' : ''}" title="Activer ou désactiver la résolution automatique du journal du jour">${autoJournalDuJour ? 'Auto Journal du jour : ON' : 'Auto Journal du jour : OFF'}</button>
          <button type="button" id="btn-fav-sync-journaux-jour" class="pilule" style="font-size:11.5px; padding:6px 11px;" ${syncJournauxEnCours ? 'disabled' : ''}>${syncJournauxEnCours ? '⏳ Synchro…' : '↻ Actualiser éditions du jour'}</button>
          <button type="button" id="btn-fav-ouvrir-journaux-jour" class="pilule claire" style="font-size:11.5px; padding:6px 12px;" ${journauxAuto.length === 0 ? 'disabled title="Ajoute au moins un journal en favori"' : `title="Ouvrir mes ${journauxAuto.length} journal(aux) du jour dans de nouveaux onglets"`}>📰 Ouvrir mes journaux du jour (${journauxAuto.length})</button>
          <button type="button" id="btn-fav-parcourir-journaux-jour" class="pilule" style="font-size:11.5px; padding:6px 11px;" title="Voir tous les journaux du jour sur Cafeyn">🗞️ Catalogue du jour</button>
        </div>
      </div>
    ` : '';

    zone.innerHTML = `
      <div class="gtv-section-entete">
        <div>
          <h3 style="margin:0; font-size:16px; display:flex; align-items:center; gap:8px;">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="#ffffff" stroke="#ffffff" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>Ma Liste — Films, Séries, Docs &amp; Presse</span>
          </h3>
          <p class="doux petit" style="margin:3px 0 0 0;">Clique sur l'étoile ☆ de n'importe quel film, série, doc, journal ou magazine Cafeyn pour le garder ici.</p>
        </div>
        <div class="gtv-fav-filtres">
          <button type="button" class="filtre-pill${favFiltreType === 'tous' ? ' actif' : ''}" data-fav-t="tous">Tous (${favorisListe.length})</button>
          <button type="button" class="filtre-pill${favFiltreType === 'film' ? ' actif' : ''}" data-fav-t="film">Films (${nbFilms})</button>
          <button type="button" class="filtre-pill${favFiltreType === 'serie' ? ' actif' : ''}" data-fav-t="serie">Séries (${nbSeries})</button>
          <button type="button" class="filtre-pill${favFiltreType === 'documentaire' ? ' actif' : ''}" data-fav-t="documentaire">Documentaires (${nbDocs})</button>
          <button type="button" class="filtre-pill${favFiltreType === 'journal' ? ' actif' : ''}" data-fav-t="journal">🗞️ Journaux (${nbJournaux})</button>
          <button type="button" class="filtre-pill${favFiltreType === 'magazine' ? ' actif' : ''}" data-fav-t="magazine">📖 Magazines (${nbMagazines})</button>
        </div>
      </div>
      ${bandeauJournauxHtml}
      <div class="gtv-fav-grille">
        ${filtres.length === 0
          ? (favFiltreType === 'journal'
            ? `<div class="doux" style="grid-column:1/-1; text-align:center; padding:28px;">
                <p style="margin:0 0 12px 0;">Aucun journal en favori pour le moment.</p>
                <button type="button" id="btn-fav-parcourir-vide" class="pilule claire">🗞️ Parcourir les journaux du jour sur Cafeyn</button>
              </div>`
            : '<p class="doux" style="grid-column:1/-1; text-align:center; padding:28px;">Aucun favori dans cette catégorie pour le moment.</p>')
          : filtres.map((it) => {
              const estPresse = Boolean(it.est_cafeyn || it.type === 'journal' || it.type === 'magazine');
              const estJournal = it.type === 'journal';
              const estDuJour = estPresse && (Boolean(it.est_du_jour) || (it.date_parution && it.date_parution === aujFr));
              const autoIndActif = it.auto_journal_du_jour !== false;
              const libOuvrir = (estJournal && estDuJour) ? '📰 Lire le n° du jour' : (estPresse ? '📖 Lire sur Cafeyn' : 'Ouvrir ↗');
              return `
                <div class="gtv-fav-carte" data-fav-cle="${echapper(it.cle)}">
                  <div class="gtv-fav-img${estPresse ? ' est-presse' : ''}" style="${it.image ? `background-image:url('${echapper(it.image)}');` : 'background:#1d1f24;'}">
                    <button type="button" class="btn-tv-etoile-fav actif btn-fav-retirer" data-fav-cle="${echapper(it.cle)}" title="Retirer des favoris">
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    </button>
                    ${estPresse && it.date_parution ? `<span class="gtv-fav-date-badge">${echapper(it.date_parution)}</span>` : ''}
                    ${it.note ? `<span class="tv-note-badge">★ ${echapper(it.note)}</span>` : ''}
                  </div>
                  <div class="gtv-fav-corps">
                    <div class="gtv-fav-titre">${echapper(it.titre)}</div>
                    <div class="gtv-fav-meta">
                      <span class="tv-badge">${echapper(it.categorie || it.type)}</span>
                      ${estDuJour ? '<span class="gtv-badge-jour">Édition du jour</span>' : (estJournal && it.date_parution ? `<span class="gtv-badge-jour ancien">N° du ${echapper(it.date_parution)}</span>` : '')}
                      ${it.chaine_nom && !estPresse ? `<span class="doux petit">${echapper(it.chaine_nom)}</span>` : ''}
                    </div>
                    ${it.synopsis ? `<p class="gtv-fav-syn">${echapper(it.synopsis)}</p>` : ''}
                    <div class="gtv-fav-pied">
                      ${it.url ? `<a class="pilule claire" href="${echapper(it.url)}" target="_blank" rel="noopener" style="text-decoration:none; font-size:11.5px; padding:5px 12px; ${estPresse ? 'background:#0ea5e9; color:#fff; border-color:#0ea5e9;' : ''}">${libOuvrir}</a>` : ''}
                      ${estJournal ? `<button type="button" class="btn-fav-journal-auto${autoIndActif ? ' actif' : ''}" data-fav-cle="${echapper(it.cle)}" title="Mettre à jour automatiquement vers l'édition du jour">${autoIndActif ? 'Auto jour : ON' : 'Figé'}</button>` : ''}
                      <button type="button" class="pilule btn-fav-rech" data-titre="${echapper(it.titre)}" data-cafeyn="${estPresse ? '1' : '0'}" style="font-size:11.5px; padding:5px 11px;">Rechercher</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
      </div>
    `;

    zone.querySelectorAll('[data-fav-t]').forEach((b) => {
      b.addEventListener('click', () => {
        favFiltreType = b.dataset.favT || 'tous';
        rendreZoneFavoris();
      });
    });

    const btnAutoToggle = zone.querySelector('#btn-fav-auto-journal-toggle');
    if (btnAutoToggle) {
      btnAutoToggle.addEventListener('click', () => {
        autoJournalDuJour = !autoJournalDuJour;
        sauverJsonLocal(CLE_AUTO_JOURNAL_JOUR, autoJournalDuJour);
        fetchLocalAvecJeton('/guidetv/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ auto_journal_du_jour: autoJournalDuJour })
        }).catch(() => {});
        rendreZoneFavoris();
        if (autoJournalDuJour) chargerFavorisServeur(true);
      });
    }

    const btnSyncJrn = zone.querySelector('#btn-fav-sync-journaux-jour');
    if (btnSyncJrn) {
      btnSyncJrn.addEventListener('click', () => synchroniserJournauxDuJour(true));
    }

    const btnOuvrirJrnJour = zone.querySelector('#btn-fav-ouvrir-journaux-jour');
    if (btnOuvrirJrnJour) {
      btnOuvrirJrnJour.addEventListener('click', () => {
        if (!journauxAuto.length) return;
        if (journauxAuto.length > 5 && !window.confirm(`Ouvrir ${journauxAuto.length} journaux du jour dans de nouveaux onglets ?`)) {
          return;
        }
        journauxAuto.forEach((j) => {
          if (j.url) window.open(j.url, '_blank', 'noopener');
        });
      });
    }

    const ouvrirCatalogueJour = () => {
      if (typeof window.gtvOuvrirCafeynJournauxDuJour === 'function') {
        window.gtvOuvrirCafeynJournauxDuJour();
      }
    };
    const btnParcJrn = zone.querySelector('#btn-fav-parcourir-journaux-jour');
    if (btnParcJrn) btnParcJrn.addEventListener('click', ouvrirCatalogueJour);
    const btnParcVide = zone.querySelector('#btn-fav-parcourir-vide');
    if (btnParcVide) btnParcVide.addEventListener('click', ouvrirCatalogueJour);

    zone.querySelectorAll('.btn-fav-journal-auto').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.favCle;
        const item = favorisListe.find((x) => x.cle === k);
        if (!item) return;
        item.auto_journal_du_jour = !(item.auto_journal_du_jour !== false);
        sauverFavorisServeur();
        rendreZoneFavoris();
        if (item.auto_journal_du_jour) chargerFavorisServeur(true);
      });
    });

    zone.querySelectorAll('.btn-fav-retirer').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.favCle;
        favorisListe = favorisListe.filter((x) => x.cle !== k);
        sauverFavorisServeur();
        rendreZoneFavoris();
      });
    });

    zone.querySelectorAll('.btn-fav-rech').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.cafeyn === '1') {
          const inpC = $('guidetv-recherche-cafeyn-input');
          const btnC = $('btn-guidetv-recherche-cafeyn');
          if (inpC && btnC) {
            inpC.value = b.dataset.titre || '';
            btnC.click();
            return;
          }
        }
        const inp = $('guidetv-recherche-input');
        const btnR = $('btn-guidetv-recherche');
        if (inp && btnR) {
          inp.value = b.dataset.titre || '';
          btnR.click();
        }
      });
    });
  }

  async function chargerFavorisServeur(ignoreSyncAuto) {
    majCompteurFavoris();
    try {
      const r = await fetchLocalAvecJeton('/guidetv/favoris');
      if (r.ok) {
        const d = await r.json();
        if (d && d.ok) {
          if (typeof d.auto_journal_du_jour === 'boolean') {
            autoJournalDuJour = d.auto_journal_du_jour;
            sauverJsonLocal(CLE_AUTO_JOURNAL_JOUR, autoJournalDuJour);
          }
          if (Array.isArray(d.items) && d.items.length > 0) {
            favorisListe = d.items;
            sauverJsonLocal(CLE_FAV_GTV, favorisListe);
            majCompteurFavoris();
            if ($('guidetv-zone-favoris') && !$('guidetv-zone-favoris').hidden) {
              rendreZoneFavoris();
            }
          }
        }
      }
    } catch (_) {}
    if (!ignoreSyncAuto) {
      verifierSyncAutoJournauxDuJour();
    }
  }

  // =========================================================================
  // 4. MAGNÉTO NUMÉRIQUE FREE TV (320H ULTRA/DELTA · 100H POP) & FILTRE REC
  // =========================================================================
  let magnetoCache = null;
  let magnetoEnCours = false;
  window.gtvFiltreEnregistrablesActif = false;

  function libelleForfait(f) {
    const s = String(f || '').toLowerCase();
    if (s === 'ultra') return 'Freebox Ultra (320h)';
    if (s === 'delta') return 'Freebox Delta (320h)';
    if (s === 'pop') return 'Freebox Pop (100h)';
    if (s === 'revolution') return 'Freebox Révolution (100h)';
    return 'Freebox (100h)';
  }

  function majResumeMagnetoMini() {
    const el = $('gtv-magneto-mini-resume');
    const led = $('gtv-led-magneto');
    if (!el || !magnetoCache) return;
    el.textContent = `${magnetoCache.utilise_texte} / ${magnetoCache.quota_heures}h`;
    const btnMag = $('btn-mode-magneto');
    if (btnMag) {
      btnMag.title = `Magnéto Numérique Free TV : ${magnetoCache.utilise_texte} utilisées · ${magnetoCache.restant_texte} restantes sur ${magnetoCache.quota_heures}h (${magnetoCache.nb_enregistrements} enr.)`;
    }
    if (led) {
      led.classList.toggle('connecte', Boolean(magnetoCache.connecte || magnetoCache.nb_enregistrements > 0));
    }
  }

  // Chaînes enregistrables sur Free TV (exclusion explicite des chaînes Canal+, Pluto TV, Rakuten TV, Cafeyn)
  window.estChaineEnregistrableFreeTv = function (p) {
    if (!p || !p.chaine_nom) return false;
    if (p.est_pluto || p.source === 'pluto_tv' || p.est_rakuten || p.source === 'rakuten_tv' || p.est_cafeyn || p.source === 'cafeyn') {
      return false;
    }
    const nom = String(p.chaine_nom || '').toLowerCase();
    const num = Number(p.chaine_num || 0);
    // Les chaînes Canal+ (canal 4 et bouquet Canal+ / Canal+ Foot / Sport / Cinéma / Séries / Docs / Kids / Grand Écran / Box Office / Live) ne sont pas enregistrables sur Free TV
    if (num === 4 || /canal\s*\+|canalplus|\bc\+\b|bein\s*sports?/i.test(nom)) {
      return false;
    }
    return true;
  };

  // Ouverture intelligente de la vraie fiche d'enregistrement Free TV (/diffusion/<id>/detail) avec menu « Enregistrer ce programme » auto
  window.gtvOuvrirEnregistrementFreeTv = async function (p, btnEl, estDirect) {
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<span class="gtv-dot-rec"></span><span>Recherche…</span>';
    }
    try {
      const r = await fetchLocalAvecJeton('/guidetv/freetv/diffusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titre: p.titre || '',
          chaine: p.chaine_nom || '',
          chaine_num: Number(p.chaine_num || 0),
          est_direct: Boolean(estDirect),
          pour_enregistrement: true,
          debut_ts: p.debut_ts || p.start_ts || null
        })
      });
      const d = r.ok ? await r.json() : null;
      let urlCible = (d && (d.detail_url || d.url)) ? (d.detail_url || d.url) : 'https://tv.free.fr/guide-tv';
      if (/tv\.free\.fr\/(diffusion\/\d+\/detail|home\/channels\/\d+\/play)/i.test(urlCible) && !/nm_auto_rec=1/i.test(urlCible)) {
        urlCible = urlCible.split('#')[0] + '#nm_auto_rec=1';
      }
      window.open(urlCible, '_blank');
    } catch (_) {
      window.open('https://tv.free.fr/guide-tv', '_blank');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origHtml;
      }
    }
  };

  // Commande directe d'un film ou d'une série sur Overseerr (Image 10 & 11)
  window.gtvCommanderOverseerr = async function (p, btnEl) {
    if (!p || !btnEl) return;
    const estSerie = (p.media_type === 'tv')
      || /série|feuilleton/i.test(String(p.categorie || ''));
    const tmdbId = Number(p.tmdb_id || (p.source === 'tmdb' ? p.id : 0)) || null;
    const origHtml = btnEl.innerHTML;
    const aIconeSeule = !origHtml.includes('Télécharger') && !origHtml.includes('Commander');
    btnEl.disabled = true;
    btnEl.classList.remove('ok', 'err');
    btnEl.innerHTML = aIconeSeule ? '<span style="font-size:12px; line-height:1;">⏳</span>' : '<span>⏳ Envoi…</span>';

    try {
      const r = await fetchLocalAvecJeton('/medias/overseerr/demander', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titre: p.titre || '',
          tmdb_id: tmdbId,
          media_type: estSerie ? 'tv' : 'movie'
        })
      });
      const d = await r.json();
      if (d && d.ok) {
        btnEl.classList.add('ok');
        btnEl.innerHTML = aIconeSeule ? '<span style="font-size:12px; font-weight:bold; line-height:1;">✓</span>' : (d.deja_present ? '<span>✓ Déjà demandé</span>' : '<span>✓ Commandé !</span>');
        btnEl.title = d.message || (d.deja_present ? 'Déjà demandé sur Overseerr' : 'Demande envoyée sur Overseerr');
      } else {
        btnEl.classList.add('err');
        btnEl.innerHTML = aIconeSeule ? '<span style="font-size:12px; font-weight:bold; line-height:1;">✕</span>' : '<span>↗ Ouvrir Overseerr</span>';
        btnEl.title = (d && d.erreur) || 'Ouverture directe Overseerr';
        if (d && d.ouvrir_url) {
          window.open(d.ouvrir_url, '_blank', 'noopener');
        }
        setTimeout(() => {
          btnEl.disabled = false;
          btnEl.classList.remove('err');
          btnEl.innerHTML = origHtml;
        }, 3200);
      }
    } catch (_) {
      btnEl.disabled = false;
      btnEl.innerHTML = origHtml;
      const baseOv = (typeof window.nmUrlService === 'function')
        ? window.nmUrlService('overseerr', '')
        : ((window.NM_PERSO && window.NM_PERSO.services && window.NM_PERSO.services.overseerr) || '');
      if (baseOv) {
        window.open(baseOv.replace(/\/+$/, '') + '/search?query=' + encodeURIComponent(p.titre || ''), '_blank', 'noopener');
      }
    }
  };

  function rendreZoneMagneto() {
    const zone = $('guidetv-zone-magneto');
    if (!zone) return;
    const d = magnetoCache || {
      forfait_freebox: 'ultra', quota_heures: 320, utilise_texte: '0h00',
      restant_texte: '320h00', pourcentage: 0, nb_enregistrements: 0, items: []
    };

    zone.innerHTML = `
      <div class="gtv-section-entete">
        <div>
          <h3 style="margin:0; font-size:16px; display:flex; align-items:center; gap:8px;">
            <span class="gtv-dot-rec gtv-dot-rec-lg"></span>
            <span>Magnéto Numérique Free TV</span>
          </h3>
          <p class="doux petit" style="margin:3px 0 0 0;">${echapper(libelleForfait(d.forfait_freebox))} · ${d.nb_enregistrements} enregistrement(s) synchronisé(s) depuis tv.free.fr</p>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <button type="button" id="btn-magneto-refresh" class="pilule claire" ${magnetoEnCours ? 'disabled' : ''}>${magnetoEnCours ? 'Actualisation…' : '↻ Actualiser depuis Free TV'}</button>
          <a class="pilule" href="https://tv.free.fr/my_list/remove_records" target="_blank" rel="noopener" style="text-decoration:none;">Gérer / Supprimer sur Free TV ↗</a>
          <a class="pilule" href="https://tv.free.fr/my_list/records" target="_blank" rel="noopener" style="text-decoration:none;">Mes enregistrements ↗</a>
        </div>
      </div>

      <div class="gtv-magneto-jauge-box">
        <div class="gtv-magneto-stats">
          <div class="gtv-mstat">
            <span class="doux petit">Temps utilisé</span>
            <strong>${echapper(d.utilise_texte)}</strong>
          </div>
          <div class="gtv-mstat">
            <span class="doux petit">Temps restant</span>
            <strong style="color:#ffffff;">${echapper(d.restant_texte)}</strong>
          </div>
          <div class="gtv-mstat">
            <span class="doux petit">Quota forfait</span>
            <strong>${d.quota_heures}h00</strong>
          </div>
          <div class="gtv-mstat">
            <span class="doux petit">Occupation</span>
            <strong>${d.pourcentage}%</strong>
          </div>
        </div>
        <div class="gtv-magneto-barre">
          <div class="gtv-magneto-rempli" style="width:${Math.min(100, Number(d.pourcentage || 0))}%;"></div>
        </div>
      </div>

      <div class="gtv-magneto-grille">
        ${(d.items && d.items.length)
          ? d.items.map((it) => `
            <a class="gtv-rec-carte" href="${echapper(it.url || 'https://tv.free.fr/my_list/records')}" target="_blank" rel="noopener">
              <div class="gtv-rec-img">
                ${it.image ? `<img class="gtv-rec-poster" src="${echapper(it.image)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : '<div class="gtv-rec-placeholder">VHS</div>'}
                ${it.duree ? `<span class="tv-heure-badge">${echapper(it.duree)}</span>` : ''}
              </div>
              <div class="gtv-rec-corps">
                <div class="gtv-rec-titre">${echapper(it.titre)}</div>
                <div class="doux petit">${echapper(it.diffuse || 'Enregistrement Free TV')}</div>
                ${it.synopsis ? `<p class="gtv-fav-syn">${echapper(it.synopsis)}</p>` : ''}
              </div>
            </a>
          `).join('')
          : '<p class="doux" style="grid-column:1/-1; text-align:center; padding:26px;">Aucun enregistrement chargé. Clique sur <b>↻ Actualiser depuis Free TV</b> (assure-toi d\'être connecté sur tv.free.fr).</p>'}
      </div>
    `;

    const btnRef = zone.querySelector('#btn-magneto-refresh');
    if (btnRef) {
      btnRef.addEventListener('click', () => rafraichirResumeMagneto(true));
    }
  }

  async function rafraichirResumeMagneto(forcerLive) {
    if (magnetoEnCours && forcerLive) return;
    magnetoEnCours = Boolean(forcerLive);
    if (!$('guidetv-zone-magneto').hidden) rendreZoneMagneto();
    try {
      const r = await fetchLocalAvecJeton(forcerLive ? '/guidetv/magneto/actualiser' : '/guidetv/magneto', {
        method: forcerLive ? 'POST' : 'GET'
      });
      if (r.ok) {
        const d = await r.json();
        if (d && d.ok) {
          magnetoCache = d;
          majResumeMagnetoMini();
          if (!forcerLive && !d.maj) {
            magnetoEnCours = false;
            return rafraichirResumeMagneto(true);
          }
        }
      }
    } catch (_) {}
    finally {
      magnetoEnCours = false;
      if (!$('guidetv-zone-magneto').hidden) rendreZoneMagneto();
    }
  }
  window.rafraichirResumeMagneto = rafraichirResumeMagneto;

  function activerOngletSpecial(type) {
    ['btn-mode-soir', 'btn-mode-direct', 'btn-mode-epg', 'btn-mode-catalogue', 'btn-mode-favoris', 'btn-mode-magneto'].forEach((id) => {
      const b = $(id);
      if (b) b.classList.remove('actif');
    });
    if ($('guidetv-grille')) $('guidetv-grille').hidden = true;
    if ($('guidetv-zone-personnes')) $('guidetv-zone-personnes').hidden = true;
    if ($('guidetv-barre-epg')) $('guidetv-barre-epg').style.display = 'none';
    if ($('guidetv-barre-rec-top')) $('guidetv-barre-rec-top').style.display = 'none';
    if ($('guidetv-zone-favoris')) $('guidetv-zone-favoris').hidden = (type !== 'favoris');
    if ($('guidetv-zone-magneto')) $('guidetv-zone-magneto').hidden = (type !== 'magneto');

    if (type === 'favoris') {
      if ($('btn-mode-favoris')) $('btn-mode-favoris').classList.add('actif');
      rendreZoneFavoris();
      verifierSyncAutoJournauxDuJour();
    } else if (type === 'magneto') {
      if ($('btn-mode-magneto')) $('btn-mode-magneto').classList.add('actif');
      rendreZoneMagneto();
      if (!magnetoCache || !magnetoCache.items || !magnetoCache.items.length) {
        rafraichirResumeMagneto(true);
      }
    }
  }

  // Liaisons des nouveaux boutons
  const btnModeFav = $('btn-mode-favoris');
  if (btnModeFav) btnModeFav.addEventListener('click', () => activerOngletSpecial('favoris'));

  const btnModeMag = $('btn-mode-magneto');
  if (btnModeMag) btnModeMag.addEventListener('click', () => activerOngletSpecial('magneto'));

  const btnMagRapide = $('btn-gtv-ouvrir-magneto-rapide');
  if (btnMagRapide) btnMagRapide.addEventListener('click', () => activerOngletSpecial('magneto'));

  const btnFiltreRec = $('btn-gtv-filtre-enregistrables');
  if (btnFiltreRec) {
    btnFiltreRec.addEventListener('click', () => {
      window.gtvFiltreEnregistrablesActif = !window.gtvFiltreEnregistrablesActif;
      btnFiltreRec.classList.toggle('actif', window.gtvFiltreEnregistrablesActif);
      if (typeof window.rendreGrilleGuideTv === 'function') window.rendreGrilleGuideTv();
    });
  }

  // =========================================================================
  // 5. GESTION MÉDIATHÈQUE : ROUE CRANTÉE ACTIVATION DES APPS & GLISSER-DÉPOSER
  // =========================================================================
  const CLE_VIS_MEDIAS = 'nm_visibilite_medias_apps_v1';
  const CLE_ORDRE_MEDIAS = 'nm_medias_cartes_ordre_v1';

  const CATALOGUE_MEDIAS_APPS = [
    { id: 'c411', nom: 'Recherche directe C411' },
    { id: 'qbittorrent', nom: 'qBittorrent (Client torrent)' },
    { id: 'plex', nom: '▶ Plex Media Server' },
    { id: 'overseerr', nom: '👁 Overseerr (Demandes)' },
    { id: 'tautulli', nom: '📊 Tautulli (Statistiques)' },
    { id: 'radarr', nom: '🎬 Radarr (Films)' },
    { id: 'sonarr', nom: '📺 Sonarr (Séries)' },
    { id: 'lidarr', nom: '🎵 Lidarr (Musique)' },
    { id: 'readarr', nom: '📚 Readarr (Livres & Ebooks)' },
    { id: 'prowlarr', nom: '🔎 Prowlarr (Indexeurs)' },
    { id: 'libreseerr', nom: '📖 Libreseerr (Demandes de livres)', optionnel: true }  // affiché seulement si libreseerr.enabled
  ];

  function initialiserMediasModulesUI() {
    const btnCfg = $('btn-cfg-medias-apps');
    const tiroir = $('tiroir-cfg-medias-apps');
    const conteneur = $('medias-cartes-conteneur');
    if (!conteneur) return;

    // 1. Visibilité / Activation des applications
    const masques = new Set(lireJsonLocal(CLE_VIS_MEDIAS, []));

    function appliquerVisibilite() {
      CATALOGUE_MEDIAS_APPS.forEach((item) => {
        const carte = conteneur.querySelector(`.media-carte-item[data-media-id="${item.id}"]`);
        if (!carte) return;
        const cache = masques.has(item.id) || (item.optionnel && !window.c411LibreseerrActif);
        carte.hidden = cache;
        carte.style.display = cache ? 'none' : '';
      });
    }

    function rendreTiroir() {
      const liste = $('medias-apps-cfg-liste');
      if (!liste) return;
      liste.innerHTML = '';

      CATALOGUE_MEDIAS_APPS.forEach((item) => {
        const carte = conteneur.querySelector(`.media-carte-item[data-media-id="${item.id}"]`);
        if (!carte) return;
        if (item.optionnel && !window.c411LibreseerrActif) return;
        const lab = document.createElement('label');
        lab.className = 'panneau-cfg-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !masques.has(item.id);
        cb.addEventListener('change', () => {
          if (cb.checked) masques.delete(item.id);
          else masques.add(item.id);
          sauverJsonLocal(CLE_VIS_MEDIAS, Array.from(masques));
          appliquerVisibilite();
        });
        const sp = document.createElement('span');
        sp.textContent = item.nom;
        lab.appendChild(cb);
        lab.appendChild(sp);
        liste.appendChild(lab);
      });
    }

    if (btnCfg && tiroir) {
      btnCfg.addEventListener('click', (e) => {
        e.stopPropagation();
        const ouvrir = tiroir.hidden;
        tiroir.hidden = !ouvrir;
        btnCfg.classList.toggle('actif', ouvrir);
        if (ouvrir) rendreTiroir();
      });

      const btnResetVis = $('btn-reset-vis-medias');
      if (btnResetVis) {
        btnResetVis.addEventListener('click', () => {
          masques.clear();
          sauverJsonLocal(CLE_VIS_MEDIAS, []);
          appliquerVisibilite();
          rendreTiroir();
        });
      }

      const btnResetOrdre = $('btn-reset-ordre-medias');
      if (btnResetOrdre) {
        btnResetOrdre.addEventListener('click', () => {
          try { localStorage.removeItem(CLE_ORDRE_MEDIAS); } catch (_) {}
          CATALOGUE_MEDIAS_APPS.forEach((item) => {
            const el = conteneur.querySelector(`.media-carte-item[data-media-id="${item.id}"]`);
            if (el) conteneur.appendChild(el);
          });
        });
      }
    }

    // 2. Déplacement des modules (Drag & Drop)
    function restaurerOrdre() {
      const ordre = lireJsonLocal(CLE_ORDRE_MEDIAS, null);
      if (Array.isArray(ordre) && ordre.length) {
        ordre.forEach((id) => {
          const el = conteneur.querySelector(`.media-carte-item[data-media-id="${id}"]`);
          if (el) conteneur.appendChild(el);
        });
      }
    }

    function sauvegarderOrdre() {
      const ids = Array.from(conteneur.querySelectorAll('.media-carte-item')).map((el) => el.dataset.mediaId);
      sauverJsonLocal(CLE_ORDRE_MEDIAS, ids);
    }

    let carteEnCours = null;

    conteneur.querySelectorAll('.media-carte-item').forEach((carte) => {
      carte.addEventListener('dragstart', (e) => {
        if (e.target.closest('input, textarea, button, a, select, .arr-cfg-zone, #c411-cfg-zone, #c411-resultats-zone, #vue-qbit-liste')) {
          e.preventDefault();
          return;
        }
        carteEnCours = carte;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', carte.dataset.mediaId || carte.id);
        carte.classList.add('media-carte-en-glissement');
      });

      carte.addEventListener('dragend', () => {
        carte.classList.remove('media-carte-en-glissement');
        conteneur.querySelectorAll('.media-carte-survol').forEach((el) => el.classList.remove('media-carte-survol'));
        carteEnCours = null;
        sauvegarderOrdre();
      });

      carte.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (carteEnCours && carteEnCours !== carte) {
          carte.classList.add('media-carte-survol');
        }
      });

      carte.addEventListener('dragleave', (e) => {
        if (!carte.contains(e.relatedTarget)) {
          carte.classList.remove('media-carte-survol');
        }
      });

      carte.addEventListener('drop', (e) => {
        e.preventDefault();
        carte.classList.remove('media-carte-survol');
        if (carteEnCours && carteEnCours !== carte) {
          const rect = carte.getBoundingClientRect();
          const apres = (e.clientY > rect.top + rect.height / 2);
          if (apres) {
            conteneur.insertBefore(carteEnCours, carte.nextSibling);
          } else {
            conteneur.insertBefore(carteEnCours, carte);
          }
          sauvegarderOrdre();
        }
      });
    });

    restaurerOrdre();
    appliquerVisibilite();
  }

  // Fermer les tiroirs roues crantées si clic en dehors
  document.addEventListener('click', (e) => {
    const tg = $('tiroir-cfg-gauche');
    const bg = $('btn-cfg-modules-gauche');
    if (tg && !tg.hidden && !tg.contains(e.target) && bg && !bg.contains(e.target)) {
      tg.hidden = true;
      bg.classList.remove('actif');
    }
    const td = $('tiroir-cfg-droite');
    const bd = $('btn-cfg-modules-droite');
    if (td && !td.hidden && !td.contains(e.target) && bd && !bd.contains(e.target)) {
      td.hidden = true;
      bd.classList.remove('actif');
    }
    const tm = $('tiroir-cfg-medias-apps');
    const bm = $('btn-cfg-medias-apps');
    if (tm && !tm.hidden && !tm.contains(e.target) && bm && !bm.contains(e.target)) {
      tm.hidden = true;
      bm.classList.remove('actif');
    }
  });

  // Initialisation au démarrage
  initialiserRouePanneauGauche();
  initialiserRouePanneauDroite();
  initialiserMediasModulesUI();
  chargerEtatCafeynInitial();
  chargerFavorisServeur();
  rafraichirResumeMagneto(false);
})();
