// Module Messagerie Abos (Spliiit & Sharesub) dans le panneau latéral droit de l'Accueil
// Lit les conversations via le service local (http://127.0.0.1:9223/messagerie/abos)

(function () {
  'use strict';

  const BASE = 'http://127.0.0.1:9223';
  const listeEl = document.getElementById('mab-liste');
  const statutEl = document.getElementById('mab-statut-texte');
  const badgeEl = document.getElementById('mab-badge-nonlu');
  const btnRefresh = document.getElementById('btn-actualiser-mab');
  const ongletsWrap = document.getElementById('mab-onglets');
  if (!listeEl) return;

  let filtreActif = 'tous';
  let donnees = null;
  let enChargement = false;

  function echapper(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formaterMaj(ts) {
    if (!ts) return 'Jamais synchronisé';
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts));
    if (diff < 60) return "À l'instant";
    if (diff < 3600) return 'Il y a ' + Math.floor(diff / 60) + ' min';
    const d = new Date(Number(ts) * 1000);
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  function obtenirItemsFiltres() {
    if (!donnees) return [];
    const sp = (donnees.spliiit && Array.isArray(donnees.spliiit.items)) ? donnees.spliiit.items : [];
    const sh = (donnees.sharesub && Array.isArray(donnees.sharesub.items)) ? donnees.sharesub.items : [];
    if (filtreActif === 'spliiit') return sp;
    if (filtreActif === 'sharesub') return sh;
    // Vue « Tous » : non-lus en priorité, puis entrelacement propre Spliiit & Sharesub
    const nonLus = [];
    const resteSp = [];
    const resteSh = [];
    sp.forEach((it) => (it.non_lu ? nonLus : resteSp).push(it));
    sh.forEach((it) => (it.non_lu ? nonLus : resteSh).push(it));
    const mix = [...nonLus];
    const maxLen = Math.max(resteSp.length, resteSh.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < resteSp.length) mix.push(resteSp[i]);
      if (i < resteSh.length) mix.push(resteSh[i]);
    }
    return mix;
  }

  function rendre() {
    if (!donnees) return;
    const spItems = (donnees.spliiit && donnees.spliiit.items) || [];
    const shItems = (donnees.sharesub && donnees.sharesub.items) || [];
    const nonLus = Number(donnees.non_lus || 0);

    if (badgeEl) {
      badgeEl.hidden = nonLus <= 0;
      badgeEl.textContent = nonLus > 99 ? '99+' : String(nonLus);
    }

    const majMax = Math.max(
      Number((donnees.spliiit && donnees.spliiit.maj) || 0),
      Number((donnees.sharesub && donnees.sharesub.maj) || 0)
    );
    if (statutEl) {
      statutEl.textContent = `${spItems.length} Spliiit · ${shItems.length} Sharesub · ${formaterMaj(majMax)}`;
    }

    // Mettre à jour les libellés d'onglets avec compteurs
    if (ongletsWrap) {
      ongletsWrap.querySelectorAll('.mab-onglet').forEach((b) => {
        const t = b.dataset.mabTab;
        b.classList.toggle('actif', t === filtreActif);
        if (t === 'tous') b.textContent = `Tous (${spItems.length + shItems.length})`;
        else if (t === 'spliiit') b.textContent = `Spliiit (${spItems.length})`;
        else if (t === 'sharesub') b.textContent = `Sharesub (${shItems.length})`;
      });
    }

    const items = obtenirItemsFiltres().slice(0, 24);
    if (!items.length) {
      listeEl.innerHTML = '<div class="mab-vide">Aucun message synchronisé.<br>Clique sur <b>↻</b> pour lire vos sessions Spliiit et Sharesub.</div>';
      return;
    }

    const html = items.map((it) => {
      const estSp = it.plateforme === 'spliiit';
      const badgePlat = estSp
        ? '<span class="mab-plat mab-plat-sp" title="Spliiit">S</span>'
        : '<span class="mab-plat mab-plat-sh" title="Sharesub"></span>';
      const avatarHtml = it.avatar
        ? `<img class="mab-avatar" src="${echapper(it.avatar)}" alt="" referrerpolicy="no-referrer">`
        : `<span class="mab-avatar-ini ${estSp ? 'sp' : 'sh'}">${echapper((it.auteur || '?').slice(0, 2).toUpperCase())}</span>`;
      const srvTag = it.service
        ? `<span class="mab-service">${echapper(it.service)}</span>`
        : '';
      const pointNonLu = it.non_lu
        ? '<span class="mab-dot-nonlu" title="Message non lu"></span>'
        : (it.en_ligne ? '<span class="mab-dot-online" title="En ligne"></span>' : '');
      const lien = echapper(it.url || (estSp ? 'https://app.spliiit.com/messaging' : 'https://www.sharesub.com/fr/my-chat/subscriptions'));
      return `
        <a class="mab-item${it.non_lu ? ' non-lu' : ''}" href="${lien}" target="_blank" rel="noopener">
          <div class="mab-item-gauche">
            ${avatarHtml}
            ${badgePlat}
          </div>
          <div class="mab-item-corps">
            <div class="mab-item-top">
              <span class="mab-auteur">${echapper(it.auteur || 'Contact')}</span>
              ${srvTag}
              <span class="mab-date">${echapper(it.date || '')}</span>
              ${pointNonLu}
            </div>
            <div class="mab-msg">${echapper(it.message || '')}</div>
          </div>
        </a>
      `;
    }).join('');
    listeEl.innerHTML = html;
  }

  async function appelApi(chemin, methode = 'GET') {
    const r = await fetch(BASE + chemin, { method: methode });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  }

  async function actualiserEnDirect() {
    if (enChargement) return;
    enChargement = true;
    if (btnRefresh) btnRefresh.classList.add('mab-spin');
    if (statutEl) statutEl.textContent = 'Actualisation Spliiit & Sharesub…';
    try {
      const rep = await appelApi('/messagerie/abos/actualiser', 'POST');
      if (rep && rep.ok) {
        donnees = rep;
        rendre();
      }
    } catch (e) {
      if (statutEl) statutEl.textContent = 'Service local indisponible';
    } finally {
      enChargement = false;
      if (btnRefresh) btnRefresh.classList.remove('mab-spin');
    }
  }

  async function chargerInitial() {
    try {
      const rep = await appelApi('/messagerie/abos', 'GET');
      if (rep && rep.ok) {
        donnees = rep;
        rendre();
        const total = ((rep.spliiit && rep.spliiit.items) || []).length + ((rep.sharesub && rep.sharesub.items) || []).length;
        const majMax = Math.max(Number((rep.spliiit && rep.spliiit.maj) || 0), Number((rep.sharesub && rep.sharesub.maj) || 0));
        // Si jamais encore synchronisé ou cache > 10 min, rafraîchir automatiquement
        if (total === 0 || (Math.floor(Date.now() / 1000) - majMax) > 600) {
          actualiserEnDirect();
        }
      }
    } catch (_) {
      if (statutEl) statutEl.textContent = 'En attente du service local…';
      listeEl.innerHTML = '<div class="mab-vide">Clique sur <b>↻</b> pour charger Spliiit &amp; Sharesub.</div>';
    }
  }

  if (btnRefresh) {
    btnRefresh.addEventListener('click', (e) => {
      e.preventDefault();
      actualiserEnDirect();
    });
  }

  if (ongletsWrap) {
    ongletsWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.mab-onglet');
      if (!btn) return;
      filtreActif = btn.dataset.mabTab || 'tous';
      rendre();
    });
  }

  chargerInitial();
  // Rafraîchissement léger du cache toutes les 2 minutes (sans rouvrir d'onglet)
  setInterval(() => {
    appelApi('/messagerie/abos', 'GET').then((rep) => {
      if (rep && rep.ok) {
        donnees = rep;
        rendre();
      }
    }).catch(() => {});
  }, 120000);
})();
