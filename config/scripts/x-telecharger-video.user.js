// ==UserScript==
// @name         X / Twitter Télécharger Vidéo & MP3
// @namespace    NavigateurMaison
// @version      1.0.0
// @description  Ajoute un bouton N&B de téléchargement (MP4 multi-résolutions et Audio MP3) sur les vidéos X / Twitter.
// @author       Navigateur Maison
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const SERVICE_URL = 'http://127.0.0.1:9223';
  let panneauActif = null;
  let posPanneau = { top: '80px', left: null, right: '24px' };

  const SVG_DL = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17"/></svg>';
  const SVG_VIDEO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="14" height="14" rx="2"/><polygon points="21.5 7 16.5 10.5 16.5 13.5 21.5 17 21.5 7"/></svg>';
  const SVG_AUDIO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
  const SVG_DOSSIER = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
  const SVG_MAJ = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>';
  const SVG_ETOILE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>';

  const style = document.createElement('style');
  style.textContent = `
    .nm-x-btn-dl {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 999px;
      border: 1px solid #2f3336;
      background: #16181c;
      color: #e7e9ea;
      cursor: pointer;
      margin-left: 6px;
      padding: 0;
      flex-shrink: 0;
      transition: background 0.15s, border-color 0.15s, color 0.15s;
    }
    .nm-x-btn-dl:hover {
      background: #2f3336;
      border-color: #e7e9ea;
      color: #ffffff;
    }
    #nm-x-dl-panneau {
      position: fixed;
      width: 410px;
      max-width: calc(100vw - 24px);
      background: #0f1419;
      border: 1px solid #2f3336;
      border-radius: 12px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.75);
      z-index: 9999999;
      display: flex;
      flex-direction: column;
      color: #e7e9ea;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .nm-x-dl-entete {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid #2f3336;
      background: #16181c;
      border-radius: 12px 12px 0 0;
      cursor: grab;
      user-select: none;
    }
    .nm-x-dl-entete:active { cursor: grabbing; }
    .nm-x-dl-titre {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      font-weight: 700;
      color: #fff;
    }
    .nm-x-dl-fermer {
      background: none;
      border: none;
      color: #8b98a5;
      font-size: 20px;
      cursor: pointer;
      line-height: 1;
    }
    .nm-x-dl-fermer:hover { color: #fff; }
    .nm-x-dl-corps { padding: 15px 16px; font-size: 13px; }
    .nm-x-dl-pied {
      padding: 10px 16px;
      border-top: 1px solid #2f3336;
      background: #16181c;
      border-radius: 0 0 12px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .nm-x-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      border: none;
    }
    .nm-x-btn-clair { background: #e7e9ea; color: #0f1419; }
    .nm-x-btn-clair:hover { background: #ffffff; }
    .nm-x-btn-sombre { background: #2f3336; color: #e7e9ea; }
    .nm-x-btn-sombre:hover { background: #3e444a; }
    .nm-x-btn:disabled { opacity: 0.6; cursor: wait; }
  `;
  document.head.appendChild(style);

  function echap(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function appelServiceLocal(chemin, donnees) {
    return new Promise(function (resolve, reject) {
      const urlCible = SERVICE_URL + chemin;
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'POST',
          url: urlCible,
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify(donnees || {}),
          timeout: 35000,
          onload: function (res) {
            try {
              const json = JSON.parse(res.responseText || '{}');
              if (res.status >= 200 && res.status < 300) resolve(json);
              else reject(new Error(json.erreur || ('HTTP ' + res.status)));
            } catch (_) {
              reject(new Error('Réponse invalide (HTTP ' + res.status + ')'));
            }
          },
          onerror: function () { reject(new Error('Service local injoignable')); },
          ontimeout: function () { reject(new Error('Délai dépassé')); }
        });
      } else {
        fetch(urlCible, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(donnees || {})
        }).then(function (r) { return r.json(); }).then(resolve).catch(reject);
      }
    });
  }

  function extraireUrlTweet(article) {
    const liens = article.querySelectorAll('a[href*="/status/"]');
    for (let i = 0; i < liens.length; i++) {
      const href = liens[i].getAttribute('href') || '';
      const m = href.match(/^\/([^/]+)\/status\/(\d+)/);
      if (m) return 'https://x.com/' + m[1] + '/status/' + m[2];
    }
    if (/\/status\/\d+/.test(location.pathname)) {
      return location.origin + location.pathname;
    }
    return '';
  }

  function extraireTitreTweet(article) {
    const txtEl = article.querySelector('[data-testid="tweetText"]');
    const auteurEl = article.querySelector('[data-testid="User-Name"]');
    const auteur = auteurEl ? auteurEl.textContent.split('@')[0].trim() : 'X';
    const texte = txtEl ? txtEl.textContent.trim().replace(/\s+/g, ' ') : 'Vidéo X / Twitter';
    return auteur + ' — ' + (texte.length > 90 ? texte.slice(0, 90) + '…' : texte);
  }

  function activerDrag(panneau, entete) {
    let actif = false, dx = 0, dy = 0;
    entete.addEventListener('mousedown', function (e) {
      if (e.target.closest('button')) return;
      actif = true;
      const r = panneau.getBoundingClientRect();
      dx = e.clientX - r.left;
      dy = e.clientY - r.top;
      panneau.style.right = 'auto';
      panneau.style.left = r.left + 'px';
      panneau.style.top = r.top + 'px';
      e.preventDefault();
    });
    document.addEventListener('mousemove', function (e) {
      if (!actif) return;
      const x = Math.min(Math.max(0, e.clientX - dx), Math.max(0, window.innerWidth - panneau.offsetWidth));
      const y = Math.min(Math.max(0, e.clientY - dy), Math.max(0, window.innerHeight - 40));
      panneau.style.left = x + 'px';
      panneau.style.top = y + 'px';
      posPanneau = { top: y + 'px', left: x + 'px', right: 'auto' };
    });
    document.addEventListener('mouseup', function () { actif = false; });
  }

  function ouvrirPanneauX(tweetUrl, titre) {
    if (panneauActif) panneauActif.remove();
    const p = document.createElement('div');
    p.id = 'nm-x-dl-panneau';
    p.style.top = posPanneau.top;
    if (posPanneau.left) { p.style.left = posPanneau.left; p.style.right = 'auto'; }
    else { p.style.right = posPanneau.right; }

    p.innerHTML = `
      <div class="nm-x-dl-entete" id="nm-x-dl-entete">
        <div class="nm-x-dl-titre">${SVG_DL}<span>Télécharger X (Vidéo / MP3)</span></div>
        <button type="button" class="nm-x-dl-fermer" id="nm-x-dl-fermer" aria-label="Fermer">×</button>
      </div>
      <div class="nm-x-dl-corps">
        <div style="font-weight:600; color:#fff; margin-bottom:10px; line-height:1.35;">${echap(titre)}</div>
        <div style="display:flex; gap:6px; margin-bottom:12px;">
          <button type="button" id="xdl-tab-video" class="nm-x-btn nm-x-btn-clair" style="flex:1;">${SVG_VIDEO}<span>Vidéo (MP4)</span></button>
          <button type="button" id="xdl-tab-mp3" class="nm-x-btn nm-x-btn-sombre" style="flex:1;">${SVG_AUDIO}<span>Audio (MP3)</span></button>
        </div>

        <div id="xdl-zone-video">
          <label for="xdl-res" style="display:block; font-size:12px; color:#8b98a5; margin-bottom:4px;">Résolution vidéo :</label>
          <select id="xdl-res" style="width:100%; background:#16181c; color:#fff; border:1px solid #2f3336; border-radius:6px; padding:7px 8px; font-size:13px;">
            <option value="best">Analyse des résolutions disponibles…</option>
            <option value="1080" selected>1080p (Full HD)</option>
            <option value="720">720p (HD)</option>
            <option value="480">480p</option>
            <option value="360">360p</option>
          </select>
        </div>

        <div id="xdl-zone-mp3" hidden>
          <label for="xdl-bitrate" style="display:block; font-size:12px; color:#8b98a5; margin-bottom:4px;">Qualité Audio MP3 :</label>
          <select id="xdl-bitrate" style="width:100%; background:#16181c; color:#fff; border:1px solid #2f3336; border-radius:6px; padding:7px 8px; font-size:13px;">
            <option value="320" selected>320 kbps (Haute qualité)</option>
            <option value="192">192 kbps (Standard)</option>
            <option value="128">128 kbps (Léger)</option>
          </select>
        </div>

        <div id="xdl-prog-bloc" hidden style="margin-top:12px;">
          <div style="background:#1c2128; border-radius:6px; height:8px; overflow:hidden; margin-bottom:6px;">
            <div id="xdl-prog-barre" style="background:#e7e9ea; height:100%; width:0%; transition:width 0.25s;"></div>
          </div>
          <div id="xdl-statut" style="font-size:12px; color:#8b98a5;"></div>
        </div>

        <div id="xdl-gemini-bloc" hidden style="margin-top:12px; padding:10px; background:#141920; border:1px solid #2f3336; border-radius:8px;">
          <div style="font-weight:700; font-size:12px; color:#e7e9ea; margin-bottom:6px; display:flex; align-items:center; gap:6px;">${SVG_ETOILE}<span>Mise à jour &amp; Diagnostic Gemini</span></div>
          <div id="xdl-gemini-txt" style="font-size:12px; color:#d7dfe6; white-space:pre-wrap; max-height:140px; overflow-y:auto;"></div>
        </div>
      </div>
      <div class="nm-x-dl-pied">
        <div style="display:flex; gap:6px;">
          <button type="button" id="xdl-btn-dossier" class="nm-x-btn nm-x-btn-sombre" title="Ouvrir Téléchargements\\Twitter-X">${SVG_DOSSIER}<span>Dossier</span></button>
          <button type="button" id="xdl-btn-maj" class="nm-x-btn nm-x-btn-sombre" title="Mettre à jour yt-dlp et diagnostiquer avec Gemini">${SVG_MAJ}<span>MAJ / Gemini</span></button>
        </div>
        <button type="button" id="xdl-btn-lancer" class="nm-x-btn nm-x-btn-clair">${SVG_DL}<span>Télécharger</span></button>
      </div>
    `;

    document.body.appendChild(p);
    panneauActif = p;
    activerDrag(p, document.getElementById('nm-x-dl-entete'));
    document.getElementById('nm-x-dl-fermer').addEventListener('click', function () {
      p.remove();
      panneauActif = null;
    });

    let mode = 'video';
    let derniereErr = '';
    const tabV = document.getElementById('xdl-tab-video');
    const tabM = document.getElementById('xdl-tab-mp3');
    const zV = document.getElementById('xdl-zone-video');
    const zM = document.getElementById('xdl-zone-mp3');
    const selRes = document.getElementById('xdl-res');
    const selBr = document.getElementById('xdl-bitrate');
    const progBloc = document.getElementById('xdl-prog-bloc');
    const progBarre = document.getElementById('xdl-prog-barre');
    const statutEl = document.getElementById('xdl-statut');
    const btnLancer = document.getElementById('xdl-btn-lancer');
    const btnDossier = document.getElementById('xdl-btn-dossier');
    const btnMaj = document.getElementById('xdl-btn-maj');
    const gemBloc = document.getElementById('xdl-gemini-bloc');
    const gemTxt = document.getElementById('xdl-gemini-txt');

    tabV.addEventListener('click', function () {
      mode = 'video';
      tabV.className = 'nm-x-btn nm-x-btn-clair';
      tabM.className = 'nm-x-btn nm-x-btn-sombre';
      zV.hidden = false; zM.hidden = true;
    });
    tabM.addEventListener('click', function () {
      mode = 'mp3';
      tabM.className = 'nm-x-btn nm-x-btn-clair';
      tabV.className = 'nm-x-btn nm-x-btn-sombre';
      zV.hidden = true; zM.hidden = false;
    });

    btnDossier.addEventListener('click', function () {
      appelServiceLocal('/youtube/telecharger/ouvrir-dossier', { source: 'twitter' }).catch(function () {});
    });

    btnMaj.addEventListener('click', async function () {
      btnMaj.disabled = true;
      btnMaj.innerHTML = SVG_MAJ + '<span>MAJ…</span>';
      gemBloc.hidden = false;
      gemTxt.textContent = '1/2 Mise à jour de yt-dlp…\n2/2 Vérification Gemini…';
      try {
        const rep = await appelServiceLocal('/youtube/telecharger/reparer-gemini', {
          erreur: derniereErr,
          cible: 'youtube_dl.py',
          url: tweetUrl
        });
        const maj = (rep && rep.maj_ytdlp) || {};
        const ent = maj.ok
          ? ('yt-dlp : ' + (maj.version_avant || '?') + ' → ' + (maj.version_apres || '?') + '\n\n')
          : ('MAJ yt-dlp : ' + (maj.erreur || 'erreur') + '\n\n');
        gemTxt.textContent = ent + ((rep && rep.diagnostic) || 'OK');
      } catch (e) {
        gemTxt.textContent = 'Erreur : ' + (e.message || e);
      } finally {
        btnMaj.disabled = false;
        btnMaj.innerHTML = SVG_MAJ + '<span>MAJ / Gemini</span>';
      }
    });

    appelServiceLocal('/youtube/formats', { url: tweetUrl }).then(function (rep) {
      if (!rep || !rep.ok || !selRes) return;
      selRes.innerHTML = '<option value="best">Meilleure résolution disponible</option>';
      (rep.resolutions || []).forEach(function (h, idx) {
        const opt = document.createElement('option');
        opt.value = String(h);
        opt.textContent = h + 'p';
        if (idx === 0) opt.selected = true;
        selRes.appendChild(opt);
      });
    }).catch(function () {
      if (selRes && selRes.options[0]) selRes.options[0].textContent = 'Meilleure résolution disponible';
    });

    btnLancer.addEventListener('click', async function () {
      btnLancer.disabled = true;
      btnLancer.innerHTML = SVG_DL + '<span>En cours…</span>';
      progBloc.hidden = false;
      progBarre.style.background = '#e7e9ea';
      progBarre.style.width = '5%';
      statutEl.style.color = '#8b98a5';
      statutEl.textContent = 'Démarrage du téléchargement…';
      try {
        const rep = await appelServiceLocal('/youtube/telecharger', {
          url: tweetUrl,
          mode: mode,
          resolution: selRes ? selRes.value : 'best',
          sous_titres: 'aucun',
          bitrate_mp3: selBr ? selBr.value : '320'
        });
        if (!rep || !rep.ok || !rep.job_id) throw new Error((rep && rep.erreur) || 'Échec du démarrage');
        const jobId = rep.job_id;
        const timer = setInterval(async function () {
          if (!document.getElementById('xdl-statut')) { clearInterval(timer); return; }
          try {
            const st = await appelServiceLocal('/youtube/telecharger/statut', { job_id: jobId });
            if (!st) return;
            progBarre.style.width = Math.max(5, Math.min(100, Number(st.pourcent) || 0)) + '%';
            statutEl.textContent = st.message || st.statut || '';
            if (st.statut === 'termine') {
              clearInterval(timer);
              progBarre.style.width = '100%';
              progBarre.style.background = '#00ba7c';
              statutEl.style.color = '#00ba7c';
              btnLancer.disabled = false;
              btnLancer.innerHTML = SVG_DL + '<span>Télécharger</span>';
            } else if (st.statut === 'erreur' || st.ok === false) {
              clearInterval(timer);
              derniereErr = st.erreur || st.message || 'Erreur';
              progBarre.style.background = '#f4212e';
              statutEl.style.color = '#f4212e';
              statutEl.textContent = 'Erreur : ' + derniereErr;
              btnLancer.disabled = false;
              btnLancer.innerHTML = SVG_DL + '<span>Réessayer</span>';
            }
          } catch (_) {}
        }, 900);
      } catch (e) {
        derniereErr = e.message || String(e);
        progBarre.style.background = '#f4212e';
        statutEl.style.color = '#f4212e';
        statutEl.textContent = 'Erreur : ' + derniereErr;
        btnLancer.disabled = false;
        btnLancer.innerHTML = SVG_DL + '<span>Réessayer</span>';
      }
    });
  }

  function injecterSurTweets() {
    const tweets = document.querySelectorAll('article[data-testid="tweet"]');
    tweets.forEach(function (art) {
      if (art.querySelector('.nm-x-btn-dl')) return;
      const aVideo = art.querySelector('video, [data-testid="videoPlayer"], [data-testid="videoComponent"]');
      if (!aVideo) return;
      const barre = art.querySelector('div[role="group"]');
      if (!barre) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nm-x-btn-dl';
      btn.title = 'Télécharger cette vidéo (MP4 / MP3)';
      btn.innerHTML = SVG_DL;
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        const url = extraireUrlTweet(art);
        if (!url) return;
        ouvrirPanneauX(url, extraireTitreTweet(art));
      });
      barre.appendChild(btn);
    });
  }

  setInterval(injecterSurTweets, 1500);
})();
