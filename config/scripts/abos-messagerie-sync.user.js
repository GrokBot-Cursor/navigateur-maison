// ==UserScript==
// @name         Messagerie Abos Sync (Spliiit & Sharesub)
// @namespace    NavigateurMaison
// @version      1.0.0
// @description  Synchronise automatiquement vos conversations Spliiit et Sharesub avec le panneau latéral droit de la page Accueil du Navigateur Maison.
// @author       Navigateur Maison
// @match        https://app.spliiit.com/messaging*
// @match        https://www.sharesub.com/*/my-chat*
// @match        https://www.sharesub.com/my-chat*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-idle
// @all-frames   false
// ==/UserScript==

(function () {
  'use strict';

  if (window.self !== window.top) return;

  const SERVICE_SYNC = 'http://127.0.0.1:9223/messagerie/abos/sync';
  const estSpliiit = /(^|\.)spliiit\.com$/i.test(location.hostname);
  const estSharesub = /(^|\.)sharesub\.com$/i.test(location.hostname);
  if (!estSpliiit && !estSharesub) return;

  let derniereSignature = '';
  let timer = null;

  function pousser(payload) {
    const sig = JSON.stringify(payload);
    if (sig === derniereSignature) return;
    derniereSignature = sig;
    if (typeof GM_xmlhttpRequest === 'function') {
      GM_xmlhttpRequest({
        method: 'POST',
        url: SERVICE_SYNC,
        headers: { 'Content-Type': 'application/json' },
        data: sig,
        timeout: 8000,
        onload: function () {},
        onerror: function () {}
      });
    }
  }

  function synchroniserSpliiit() {
    const items = [];
    const lignes = document.querySelectorAll('li.conversation-details');
    for (let i = 0; i < lignes.length && items.length < 30; i++) {
      const li = lignes[i];
      const h4 = li.querySelector('.recipient-details h4');
      const offerEl = li.querySelector('.offer-title strong, .offer-title');
      const service = offerEl ? (offerEl.textContent || '').trim() : '';
      let auteur = '';
      if (h4) {
        const cl = h4.cloneNode(true);
        cl.querySelectorAll('.offer-title, .badge-container').forEach(function (n) { n.remove(); });
        auteur = (cl.textContent || '').trim();
      }
      const msgEl = li.querySelector('p.last-message, .last-message');
      const dateEl = li.querySelector('p.last-message-date, .last-message-date');
      const avImg = li.querySelector('.recipient-logo .logo img');
      const srvImg = li.querySelector('.logo-mini img');
      const cls = String(li.className || '');
      const styleMsg = msgEl ? getComputedStyle(msgEl) : null;
      const gras = styleMsg && (parseInt(styleMsg.fontWeight, 10) >= 600 || styleMsg.fontWeight === 'bold');
      const nonLu = /unread|nouveau|new/i.test(cls)
        || Boolean(li.querySelector('[class*="unread"], [class*="notif"], .dot-unread, .badge-unread'))
        || Boolean(gras);
      const message = msgEl ? (msgEl.textContent || '').trim() : '';
      const date = dateEl ? (dateEl.textContent || '').trim() : '';
      if (!auteur && !service && !message) continue;
      items.push({
        id: 'spliiit_' + i + '_' + (auteur + '_' + service).toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 32),
        plateforme: 'spliiit',
        auteur: auteur || 'Membre Spliiit',
        service: service,
        message: message,
        date: date,
        avatar: avImg ? (avImg.src || '') : '',
        logo_service: srvImg ? (srvImg.src || '') : '',
        non_lu: nonLu,
        url: 'https://app.spliiit.com/messaging'
      });
    }
    if (items.length > 0) {
      pousser({ plateforme: 'spliiit', connecte: true, items: items });
    }
  }

  async function synchroniserSharesub() {
    const items = [];
    const abos = [];
    document.querySelectorAll('.chat-column-items:not(.tight) .chat-column-item').forEach(function (el) {
      const a = el.querySelector('a.chat-column-item-content-name, a[href*="/my-chat/subscription/"]');
      const aut = el.querySelector('.chat-column-item-content-author');
      const nom = a ? (a.textContent || '').trim() : ((el.textContent || '').split('\n')[0] || '').trim();
      const href = a ? a.href : 'https://www.sharesub.com/fr/my-chat/subscriptions';
      const meta = aut ? (aut.textContent || '').trim() : '';
      const badgeEl = el.querySelector('[class*="unread"], [class*="badge"], [class*="notif"], [class*="count"]');
      const nonLu = Boolean(badgeEl && (badgeEl.textContent || '').trim()) || /unread/i.test(String(el.className || ''));
      if (nom) abos.push({ nom: nom, href: href, meta: meta, non_lu: nonLu });
    });

    // Lire le dernier message visible si un chat Sharesub déchiffré est ouvert à l'écran
    let apercuChat = null;
    if (/\/my-chat\/subscription\/[^/]+\/\d+\/messages/i.test(location.pathname)) {
      const bulles = document.querySelectorAll('sharesub-chat [class*="message-text"], sharesub-chat [class*="message-content"], sharesub-chat [class*="bubble"], sharesub-chat p');
      let dernierTxt = '';
      for (let k = bulles.length - 1; k >= 0; k--) {
        const t = (bulles[k].innerText || bulles[k].textContent || '').trim().replace(/\s+/g, ' ');
        if (t.length >= 2 && t.length <= 240 && !/Envoyer|Écrire un message|Signaler/i.test(t)) {
          dernierTxt = t;
          break;
        }
      }
      if (dernierTxt) {
        apercuChat = { url: location.href, message: dernierTxt, date: 'Vu à l’instant' };
      }
    }

    for (let i = 0; i < abos.length && i < 8; i++) {
      const ab = abos[i];
      const mNb = (ab.meta || '').match(/(\d+)/);
      const nbAbos = mNb ? parseInt(mNb[1], 10) : 0;
      let contactsTrouves = 0;
      if (nbAbos > 0 && ab.href && ab.href.includes('/my-chat/subscription/')) {
        try {
          const r = await fetch(ab.href, { credentials: 'include' });
          if (r.ok) {
            const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
            doc.querySelectorAll('.chat-column-items.tight .chat-column-item').forEach(function (subEl) {
              const aSub = subEl.querySelector('a.chat-column-item-content-name, a[href*="/messages"]');
              const nomSub = aSub ? (aSub.textContent || '').trim() : '';
              const hrefSub = aSub ? new URL(aSub.getAttribute('href'), location.origin).href : ab.href;
              const enLigne = Boolean(subEl.querySelector('.online'));
              const bSub = subEl.querySelector('[class*="unread"], [class*="badge"], [class*="notif"]');
              const nonLuSub = Boolean(bSub && (bSub.textContent || '').trim()) || /unread/i.test(String(subEl.className || ''));
              if (!nomSub) return;
              contactsTrouves++;
              items.push({
                id: 'sharesub_' + ab.nom.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + nomSub.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                plateforme: 'sharesub',
                auteur: nomSub,
                service: ab.nom,
                message: enLigne ? ('En ligne · Chat ' + ab.nom) : ('Conversation ' + ab.nom + ' (' + ab.meta + ')'),
                date: enLigne ? 'En ligne' : ab.meta,
                avatar: '',
                logo_service: '',
                non_lu: nonLuSub || ab.non_lu,
                en_ligne: enLigne,
                url: hrefSub
              });
            });
          }
        } catch (_) {}
      }
      if (contactsTrouves === 0) {
        items.push({
          id: 'sharesub_abo_' + i + '_' + ab.nom.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          plateforme: 'sharesub',
          auteur: ab.nom,
          service: 'Sharesub',
          message: ab.meta || 'Abonnement partagé',
          date: ab.meta || '',
          avatar: '',
          logo_service: '',
          non_lu: ab.non_lu,
          en_ligne: false,
          url: ab.href
        });
      }
    }

    if (items.length > 0 || apercuChat) {
      pousser({ plateforme: 'sharesub', connecte: true, items: items, apercu_chat: apercuChat });
    }
  }

  function planifier() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (estSpliiit) synchroniserSpliiit();
      else if (estSharesub) synchroniserSharesub();
    }, 1200);
  }

  const obs = new MutationObserver(planifier);
  obs.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(planifier, 1500);
  setInterval(planifier, 60000);
})();
