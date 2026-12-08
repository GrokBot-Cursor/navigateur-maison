// Navigateur maison — Téléchargement direct des ROMs Retrostic pour la Borne Arcade & Rétro
// (/perso/emulateur-retro/, relais pont-retro.js). Chargé par background.js via importScripts.
// Principe : on fait exactement ce que fait le bouton « Télécharger ... ROM » de la fiche Retrostic
// (envoi du formulaire #dl), on lit le lien final de la page de téléchargement, puis
// chrome.downloads.download sans « Enregistrer sous ». Le fichier arrive dans Téléchargements,
// où la fin du script existant (/retro/telechargement/verifier) le prend et le range dans roms\<systeme>\.
// Aucun onglet n'est ouvert. Aucun cookie n'est lu ni copié. Si Retrostic montre un défi
// Cloudflare, on renvoie cloudflare:true et la page ouvre la fiche normalement.
(function () {
  'use strict';

  const ORIGINES_RETRO = [
    'http://127.0.0.1:9223/perso/emulateur-retro/',
    'http://localhost:9223/perso/emulateur-retro/'
  ];
  const IDS_LANCES = new Set();

  function emetteurAutorise(sender) {
    const u = String((sender && sender.url) || '');
    return ORIGINES_RETRO.some(function (o) { return u.startsWith(o); });
  }

  function hoteRetrostic(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && (u.hostname === 'retrostic.com' || u.hostname.endsWith('.retrostic.com'));
    } catch (_) {
      return false;
    }
  }

  function decoderEntites(s) {
    return String(s || '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }

  function attribut(tag, nom) {
    const re = new RegExp('\\b' + nom + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i');
    const m = tag.match(re);
    if (!m) return null;
    return decoderEntites(m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]));
  }

  function estDefiCloudflare(statut, html) {
    if (statut === 403 || statut === 503 || statut === 429) {
      if (/cf-chl|challenge-platform|cf_chl_|Just a moment|Attention Required|cf-turnstile/i.test(html)) return true;
    }
    return /<title>\s*Just a moment/i.test(html) || /challenge-platform\/h\//i.test(html);
  }

  function lireFormulaire(html, urlPage) {
    // Formulaire du bouton bleu « Télécharger ... ROM » (id="dl"), sinon un formulaire POST vers .../download
    const formes = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/gi) || [];
    let choisie = null;
    for (const f of formes) {
      const tag = f.match(/<form\b[^>]*>/i)[0];
      if (attribut(tag, 'id') === 'dl') { choisie = f; break; }
    }
    if (!choisie) {
      for (const f of formes) {
        const tag = f.match(/<form\b[^>]*>/i)[0];
        const act = attribut(tag, 'action') || '';
        if (/\/download\/?$/.test(act) && /post/i.test(attribut(tag, 'method') || '')) { choisie = f; break; }
      }
    }
    if (!choisie) return null;
    const tagForm = choisie.match(/<form\b[^>]*>/i)[0];
    const action = new URL(attribut(tagForm, 'action') || urlPage, urlPage).href;
    const champs = new URLSearchParams();
    (choisie.match(/<input\b[^>]*>/gi) || []).forEach(function (inp) {
      const nom = attribut(inp, 'name');
      if (nom) champs.append(nom, attribut(inp, 'value') || '');
    });
    return { action: action, methode: (attribut(tagForm, 'method') || 'post').toUpperCase(), champs: champs };
  }

  function lireLienFinal(html) {
    const m = html.match(/window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/i);
    if (m && hoteRetrostic(decoderEntites(m[1]))) return decoderEntites(m[1]);
    const m2 = html.match(/https:\/\/downloads\.retrostic\.com\/[^"'<>\s]+/i);
    if (m2) return decoderEntites(m2[0]);
    return null;
  }

  function nomDepuisUrl(url) {
    try {
      const p = new URL(url).pathname.split('/').pop() || '';
      return decodeURIComponent(p);
    } catch (_) {
      return '';
    }
  }

  async function telechargerRom(urlFiche) {
    if (!hoteRetrostic(urlFiche)) {
      return { ok: false, etape: 'lien', erreur: 'Adresse non Retrostic.' };
    }
    // 1. Fiche du jeu (comme l'ouverture de l'onglet, mais sans onglet)
    const r1 = await fetch(urlFiche, { credentials: 'include', cache: 'no-store', redirect: 'follow' });
    const html1 = await r1.text();
    if (estDefiCloudflare(r1.status, html1)) return { ok: false, cloudflare: true, etape: 'fiche', erreur: 'Défi Cloudflare sur la fiche.' };
    if (!r1.ok) return { ok: false, etape: 'fiche', erreur: 'Fiche Retrostic : HTTP ' + r1.status };
    const form = lireFormulaire(html1, r1.url || urlFiche);
    if (!form || !hoteRetrostic(form.action)) {
      return { ok: false, etape: 'fiche', erreur: 'Bouton « Télécharger » introuvable sur cette fiche.' };
    }

    // 2. Clic simulé sur « Télécharger ... ROM » = envoi du formulaire #dl
    const opts = { credentials: 'include', cache: 'no-store', redirect: 'follow', method: form.methode };
    let urlAction = form.action;
    if (form.methode === 'GET') {
      urlAction += (urlAction.includes('?') ? '&' : '?') + form.champs.toString();
    } else {
      opts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
      opts.body = form.champs.toString();
    }
    const r2 = await fetch(urlAction, opts);
    const type2 = (r2.headers.get('content-type') || '').toLowerCase();
    let lien = null;
    if (r2.ok && !type2.includes('text/html') && hoteRetrostic(r2.url)) {
      lien = r2.url; // le serveur a redirigé directement vers le fichier
      try { await r2.body.cancel(); } catch (_) {}
    } else {
      const html2 = await r2.text();
      if (estDefiCloudflare(r2.status, html2)) return { ok: false, cloudflare: true, etape: 'lien', erreur: 'Défi Cloudflare sur la page de téléchargement.' };
      if (!r2.ok) return { ok: false, etape: 'lien', erreur: 'Page de téléchargement : HTTP ' + r2.status };
      lien = lireLienFinal(html2);
    }
    if (!lien || !hoteRetrostic(lien)) {
      return { ok: false, etape: 'lien', erreur: 'Lien du fichier ROM introuvable.' };
    }

    // 3. Téléchargement direct dans le dossier Téléchargements, sans « Enregistrer sous »
    const id = await chrome.downloads.download({ url: lien, saveAs: false, conflictAction: 'uniquify' });
    if (typeof id !== 'number') {
      return { ok: false, etape: 'telechargement', erreur: 'Chromium a refusé le téléchargement.' };
    }
    IDS_LANCES.add(id);
    return { ok: true, downloadId: id, fichier: nomDepuisUrl(lien), lien: lien };
  }

  async function etatTelechargement(id) {
    const liste = await chrome.downloads.search({ id: id });
    const it = liste && liste[0];
    if (!it || (!IDS_LANCES.has(id) && !hoteRetrostic(it.finalUrl || it.url || ''))) {
      return { ok: false, erreur: 'Téléchargement inconnu.' };
    }
    return {
      ok: true,
      etat: it.state,                 // in_progress | complete | interrupted
      erreur: it.error || '',
      recu: it.bytesReceived || 0,
      total: it.totalBytes || 0,
      fichier: String(it.filename || '').split(/[\\/]/).pop()
    };
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || (msg.type !== 'nm-retro-telecharger' && msg.type !== 'nm-retro-etat-dl')) return false;
    if (!emetteurAutorise(sender)) {
      sendResponse({ ok: false, erreur: 'Origine non autorisée pour le relais Rétro.' });
      return false;
    }
    const tache = msg.type === 'nm-retro-telecharger'
      ? telechargerRom(String(msg.url || ''))
      : etatTelechargement(Number(msg.downloadId));
    tache
      .then(function (rep) { sendResponse(rep); })
      .catch(function (e) {
        sendResponse({ ok: false, etape: 'reseau', erreur: 'Erreur : ' + String((e && e.message) || e).slice(0, 200) });
      });
    return true;
  });
})();
