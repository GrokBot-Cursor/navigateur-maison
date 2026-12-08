// ==UserScript==
// @name         YouTube Actions & Résumé IA
// @namespace    NavigateurMaison
// @version      1.0.1
// @description  Boutons Résumé IA et Préparation de commentaire pour YouTube (publié uniquement sur votre clic).
// @author       Navigateur Maison
// @match        https://www.youtube.com/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
  'use strict';

  const SERVICE_URL = 'http://127.0.0.1:9223';
  let panneauActif = null;
  let positionPanneau = { top: '80px', left: null, right: '24px' };

  // Création des styles CSS pour l'interface sur YouTube
  const style = document.createElement('style');
  style.textContent = `
    .btn-action-ia {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #16181c;
      border: 1px solid #2f3336;
      color: #e7e9ea;
      padding: 6px 12px;
      border-radius: 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      margin-left: 8px;
      transition: all 0.2s ease;
      vertical-align: middle;
      font-family: Roboto, Arial, sans-serif;
    }
    .btn-action-ia:hover {
      background: #2f3336;
      border-color: #1d9bf0;
      color: #fff;
    }
    .btn-action-ia-icone {
      font-size: 15px;
    }
    #panneau-ia-flottant {
      position: fixed;
      top: 80px;
      right: 24px;
      width: 420px;
      max-height: 80vh;
      background: #0f1419;
      border: 1px solid #2f3336;
      border-radius: 12px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.7);
      z-index: 9999999;
      display: flex;
      flex-direction: column;
      color: #e7e9ea;
      font-family: Roboto, Arial, sans-serif;
      animation: apparaitrePanneau 0.2s ease;
    }
    @keyframes apparaitrePanneau {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .panneau-ia-entete {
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
    .panneau-ia-entete:active {
      cursor: grabbing;
    }
    .panneau-ia-titre {
      font-size: 14px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
      color: #fff;
      pointer-events: none;
    }
    .panneau-ia-fermer {
      background: none;
      border: none;
      color: #71767b;
      font-size: 20px;
      cursor: pointer;
      line-height: 1;
    }
    .panneau-ia-fermer:hover {
      color: #fff;
    }
    .panneau-ia-corps {
      padding: 16px;
      overflow-y: auto;
      font-size: 13px;
      line-height: 1.5;
      flex: 1;
    }
    .panneau-ia-corps p {
      margin: 0 0 10px 0;
    }
    .panneau-ia-pied {
      padding: 10px 16px;
      border-top: 1px solid #2f3336;
      background: #16181c;
      border-radius: 0 0 12px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .btn-ia-action {
      background: #1d9bf0;
      color: #fff;
      border: none;
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-ia-action:hover {
      background: #1a8cd8;
    }
    .btn-ia-secondaire {
      background: #2f3336;
      color: #e7e9ea;
      border: none;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      cursor: pointer;
    }
    .btn-ia-secondaire:hover {
      background: #3e444a;
    }
  `;
  document.head.appendChild(style);

  // Extraction des données de la vidéo active
  function extraireDonneesVideo() {
    const titreEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.title yt-formatted-string, #title h1');
    const titre = titreEl ? titreEl.textContent.trim() : document.title.replace(' - YouTube', '').trim();

    const chaineEl = document.querySelector('#owner #channel-name a, ytd-channel-name a');
    const chaine = chaineEl ? chaineEl.textContent.trim() : '';

    const descEl = document.querySelector('#description-inline-expander, #description yt-formatted-string');
    const description = descEl ? descEl.textContent.trim() : '';

    // Extraction éventuelle des sous-titres affichés dans le lecteur
    let transcript = '';
    const transcriptSegments = document.querySelectorAll('ytd-transcript-segment-renderer .segment-text');
    if (transcriptSegments.length > 0) {
      transcript = Array.from(transcriptSegments).map(function (s) { return s.textContent.trim(); }).join(' ');
    }

    return {
      titre: titre,
      chaine: chaine,
      description: description,
      transcript: transcript,
      url: location.href
    };
  }

  // Appel sécurisé au service local via GM_xmlhttpRequest (contourne CORS/Private Network sur YouTube HTTPS)
  function appelServiceLocal(chemin, donnees) {
    return new Promise(function (resolve, reject) {
      const urlCible = SERVICE_URL + chemin;
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'POST',
          url: urlCible,
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify(donnees),
          timeout: 35000,
          onload: function (res) {
            try {
              const json = JSON.parse(res.responseText || '{}');
              if (res.status >= 200 && res.status < 300) resolve(json);
              else reject(new Error(json.erreur || ('HTTP ' + res.status)));
            } catch (err) {
              reject(new Error('Réponse invalide du service local (HTTP ' + res.status + ')'));
            }
          },
          onerror: function (err) {
            reject(new Error((err && (err.error || err.statusText)) || 'Service local injoignable'));
          },
          ontimeout: function () {
            reject(new Error('Délai dépassé'));
          }
        });
      } else {
        fetch(urlCible, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(donnees)
        }).then(function (r) { return r.json(); }).then(resolve).catch(reject);
      }
    });
  }

  // Permet de déplacer la fenêtre en maintenant le clic sur la barre d'en-tête
  function activerDeplacementPanneau(panneau, entete) {
    let enDeplacement = false;
    let decalageX = 0;
    let decalageY = 0;

    entete.addEventListener('mousedown', function (e) {
      if (e.target.closest('button')) return;
      enDeplacement = true;
      const rect = panneau.getBoundingClientRect();
      decalageX = e.clientX - rect.left;
      decalageY = e.clientY - rect.top;
      panneau.style.right = 'auto';
      panneau.style.left = rect.left + 'px';
      panneau.style.top = rect.top + 'px';
      e.preventDefault();
    });

    function onMouseMove(e) {
      if (!enDeplacement) return;
      const maxX = Math.max(0, window.innerWidth - panneau.offsetWidth);
      const maxY = Math.max(0, window.innerHeight - 40);
      const x = Math.min(Math.max(0, e.clientX - decalageX), maxX);
      const y = Math.min(Math.max(0, e.clientY - decalageY), maxY);
      panneau.style.left = x + 'px';
      panneau.style.top = y + 'px';
      positionPanneau = { top: y + 'px', left: x + 'px', right: 'auto' };
    }

    function onMouseUp() {
      enDeplacement = false;
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  // Affiche un panneau flottant
  function ouvrirPanneau(titre, htmlContenu, htmlPied) {
    if (panneauActif) panneauActif.remove();
    const p = document.createElement('div');
    p.id = 'panneau-ia-flottant';
    p.style.top = positionPanneau.top;
    if (positionPanneau.left) {
      p.style.left = positionPanneau.left;
      p.style.right = 'auto';
    } else {
      p.style.right = positionPanneau.right;
    }
    p.innerHTML = `
      <div class="panneau-ia-entete" id="panneau-ia-entete">
        <div class="panneau-ia-titre">${titre}</div>
        <button class="panneau-ia-fermer" id="btn-fermer-ia-panneau">×</button>
      </div>
      <div class="panneau-ia-corps" id="ia-panneau-corps">${htmlContenu}</div>
      <div class="panneau-ia-pied">${htmlPied || ''}</div>
    `;
    document.body.appendChild(p);
    panneauActif = p;
    activerDeplacementPanneau(p, document.getElementById('panneau-ia-entete'));
    document.getElementById('btn-fermer-ia-panneau').addEventListener('click', function () {
      p.remove();
      panneauActif = null;
    });
  }

  // Formate la réponse Google Mode IA avec points clés propres et horodatages cliquables sur la vidéo YouTube
  function formaterResumeGoogleIa(texte) {
    const lignes = String(texte || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    const htmlLignes = lignes.map(function (l, idx) {
      let esc = l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      esc = esc.replace(/\*\*([^*]+)\*\*/g, '<b style="color:#fff;">$1</b>');
      // Mettre en gras l'intitulé avant ":" sur les points clés
      if (idx > 0 && !esc.includes('<b') && /^[^:]{4,70}\s*:/.test(esc)) {
        esc = esc.replace(/^([^:]{4,70})\s*:/, '<b style="color:#fff;">$1</b> :');
      }
      // Horodatages cliquables (ex: 0:42, 08:12, 1:02:15) -> saute directement au bon moment dans la vidéo YouTube !
      esc = esc.replace(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/g, '<a href="#" class="yt-ia-ts" data-ts="$1" style="color:#8ab4f8; text-decoration:underline; font-weight:600; cursor:pointer;">$1</a>');
      if (idx === 0 && /points?\s+cl[ée]s|voici/i.test(l)) {
        return `<p style="margin:0 0 10px 0; color:#e7e9ea; font-weight:600;">${esc}</p>`;
      }
      return `<li style="margin:0 0 9px 0; line-height:1.5; color:#d7dbdf;">${esc.replace(/^[•\-*]\s*/, '')}</li>`;
    });
    const premierEstTitre = htmlLignes.length > 0 && htmlLignes[0].startsWith('<p ');
    if (premierEstTitre) {
      return htmlLignes[0] + '<ul style="margin:0 0 4px 18px; padding:0;">' + htmlLignes.slice(1).join('') + '</ul>';
    }
    return '<ul style="margin:0 0 4px 18px; padding:0;">' + htmlLignes.join('') + '</ul>';
  }

  function sauterHorodatageYouTube(tsStr) {
    const parts = String(tsStr || '').split(':').map(Number);
    if (parts.some(isNaN)) return;
    let sec = 0;
    if (parts.length === 2) sec = parts[0] * 60 + parts[1];
    else if (parts.length === 3) sec = parts[0] * 3600 + parts[1] * 60 + parts[2];
    const video = document.querySelector('video');
    if (video) {
      video.currentTime = sec;
      video.play().catch(function () {});
    }
  }

  // Action : Résumer la vidéo directement avec l'analyse Google Mode IA (avec horodatages cliquables)
  async function actionResumer() {
    const donnees = extraireDonneesVideo();
    const urlGoogleIa = 'https://www.google.com/search?udm=50&q=' + encodeURIComponent('Résume en français en 5 points clés avec les horodatages cette vidéo YouTube : ' + location.href);

    ouvrirPanneau(
      '✨ Résumé Google IA',
      '<div style="text-align:center; padding:24px 12px; color:#8ab4f8;"><span style="font-size:18px;">✨</span><div style="margin-top:8px; font-weight:600;">Analyse Google Mode IA en cours…</div><div style="margin-top:4px; font-size:11.5px; color:#71767b;">Extraction des 5 points clés et horodatages (5–10 s)</div></div>',
      '<span style="font-size:11px; color:#71767b;">Google Mode IA</span>'
    );

    if (panneauActif) {
      panneauActif.style.width = '470px';
      panneauActif.style.maxHeight = '84vh';
    }

    try {
      const resultat = await appelServiceLocal('/youtube/resumer', donnees);
      if (resultat && resultat.ok) {
        const corps = document.getElementById('ia-panneau-corps');
        if (corps) {
          corps.innerHTML = `
            <div style="font-size:12px; color:#8ab4f8; margin-bottom:10px; font-weight:700;">${(resultat.titre || donnees.titre || '').replace(/</g, '&lt;')}</div>
            <div>${formaterResumeGoogleIa(resultat.resume)}</div>
          `;
          corps.querySelectorAll('.yt-ia-ts').forEach(function (a) {
            a.addEventListener('click', function (ev) {
              ev.preventDefault();
              sauterHorodatageYouTube(this.dataset.ts);
            });
          });
        }
        const pied = document.querySelector('.panneau-ia-pied');
        if (pied) {
          pied.innerHTML = `
            <span style="font-size:11px; color:#8ab4f8;">✨ ${resultat.source || 'Google Mode IA'}</span>
            <div style="display:flex; gap:6px; align-items:center;">
              <button class="btn-ia-secondaire" id="btn-lire-resume" type="button" title="Écouter le résumé avec xAI Studio" style="display:inline-flex; align-items:center; gap:5px; color:#fff;">🔊 Écouter</button>
              <button class="btn-ia-secondaire" id="btn-copier-resume" type="button" style="color:#fff;">Copier</button>
            </div>
          `;
          document.getElementById('btn-lire-resume').addEventListener('click', function () {
            window.dispatchEvent(new CustomEvent('nm-xai-voice-lire', { detail: { texte: resultat.resume, voix: 'auto' } }));
          });
          document.getElementById('btn-copier-resume').addEventListener('click', function () {
            navigator.clipboard.writeText(resultat.resume);
            this.textContent = 'Copié ✔';
            setTimeout(() => { this.textContent = 'Copier'; }, 2000);
          });
        }
      } else {
        const corps = document.getElementById('ia-panneau-corps');
        if (corps) corps.innerHTML = '<p style="color:#f4212e;">Erreur : ' + ((resultat && resultat.erreur) || 'réponse vide') + '</p>';
      }
    } catch (e) {
      const corps = document.getElementById('ia-panneau-corps');
      if (corps) corps.innerHTML = '<p style="color:#f4212e;">Impossible de joindre le service local : ' + e.message + '</p>';
    }
  }

  // Action : Préparer un commentaire (ton, traduction multi-langues, idées par saisie ou dictée vocale locale)
  let dicteeYtEtat = null;
  function arreterDicteeYt(transcrire) {
    if (!dicteeYtEtat) return;
    const st = dicteeYtEtat;
    dicteeYtEtat = null;
    if (st.timerMax) clearTimeout(st.timerMax);
    try { if (st.proc) st.proc.disconnect(); } catch (_) {}
    try { if (st.src) st.src.disconnect(); } catch (_) {}
    try { if (st.stream) st.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
    try { if (st.ctx && st.ctx.state !== 'closed') st.ctx.close(); } catch (_) {}
    if (transcrire && typeof st.onStop === 'function') {
      st.onStop(st.chunks, st.sampleRate);
    }
  }

  function encoderWav16kBase64(chunks, sampleRateOrig) {
    let total = 0;
    for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
    if (!total) return '';
    const mono = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < chunks.length; i++) {
      mono.set(chunks[i], off);
      off += chunks[i].length;
    }
    // Rééchantillonnage simple vers 16 kHz (attendu par Faster-Whisper)
    const cibleHz = 16000;
    const ratio = (sampleRateOrig || 48000) / cibleHz;
    const nbEch = Math.max(1, Math.round(mono.length / ratio));
    const pcm = new Int16Array(nbEch);
    for (let i = 0; i < nbEch; i++) {
      const idx = Math.min(mono.length - 1, Math.floor(i * ratio));
      const s = Math.max(-1, Math.min(1, mono[idx]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const buf = new ArrayBuffer(44 + pcm.length * 2);
    const view = new DataView(buf);
    const ecrireStr = function (pos, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
    };
    ecrireStr(0, 'RIFF');
    view.setUint32(4, 36 + pcm.length * 2, true);
    ecrireStr(8, 'WAVE');
    ecrireStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, cibleHz, true);
    view.setUint32(28, cibleHz * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ecrireStr(36, 'data');
    view.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, pcm[i], true);

    const octets = new Uint8Array(buf);
    let bin = '';
    const pas = 0x8000;
    for (let i = 0; i < octets.length; i += pas) {
      bin += String.fromCharCode.apply(null, octets.subarray(i, i + pas));
    }
    return btoa(bin);
  }

  async function actionCommentaire(tonChoisi, langueChoisie, ideesInitiales) {
    arreterDicteeYt();
    const donnees = extraireDonneesVideo();
    donnees.ton = tonChoisi || 'constructif';
    donnees.langue = langueChoisie || 'fr';
    donnees.idees = String(ideesInitiales || '').trim();

    ouvrirPanneau(
      '💬 Préparation de commentaire',
      '<div style="text-align:center; padding:20px; color:#71767b;"><span style="color:#ffffff;">●</span> Rédaction d\'une proposition de commentaire adaptée…</div>',
      '<span style="font-size:11px; color:#71767b;">Navigateur maison</span>'
    );
    if (panneauActif) {
      panneauActif.style.width = '460px';
      const btnF = document.getElementById('btn-fermer-ia-panneau');
      if (btnF) btnF.addEventListener('click', arreterDicteeYt);
    }

    try {
      const resultat = await appelServiceLocal('/youtube/commentaire', donnees);
      if (resultat && resultat.ok) {
        const corps = document.getElementById('ia-panneau-corps');
        const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        if (corps) {
          corps.innerHTML = `
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
              <div>
                <label for="select-ton-comm" style="font-size:11.5px; font-weight:700; color:#9ca3af; display:block; margin-bottom:4px;">Ton :</label>
                <select id="select-ton-comm" style="background:#16181c; color:#e7e9ea; border:1px solid #2f3336; border-radius:6px; padding:5px 8px; font-size:12px; width:100%;">
                  <option value="constructif" ${donnees.ton === 'constructif' ? 'selected' : ''}>Constructif et pertinent</option>
                  <option value="chaleureux" ${donnees.ton === 'chaleureux' ? 'selected' : ''}>Chaleureux et enthousiaste</option>
                  <option value="question" ${donnees.ton === 'question' ? 'selected' : ''}>Question curieuse &amp; ouverte</option>
                </select>
              </div>
              <div>
                <label for="select-langue-comm" style="font-size:11.5px; font-weight:700; color:#9ca3af; display:block; margin-bottom:4px;">Langue / Traduction :</label>
                <div style="display:flex; gap:4px;">
                  <select id="select-langue-comm" style="background:#16181c; color:#e7e9ea; border:1px solid #2f3336; border-radius:6px; padding:5px 6px; font-size:12px; flex:1; min-width:0;">
                    <option value="fr" ${donnees.langue === 'fr' ? 'selected' : ''}>Français (FR)</option>
                    <option value="en" ${donnees.langue === 'en' ? 'selected' : ''}>Anglais (US)</option>
                    <option value="de" ${donnees.langue === 'de' ? 'selected' : ''}>Allemand (DE)</option>
                    <option value="es" ${donnees.langue === 'es' ? 'selected' : ''}>Espagnol (ES)</option>
                    <option value="zh" ${donnees.langue === 'zh' ? 'selected' : ''}>Chinois (ZH)</option>
                    <option value="ja" ${donnees.langue === 'ja' ? 'selected' : ''}>Japonais (JA)</option>
                  </select>
                  <select id="select-moteur-trad-comm" title="Moteur de traduction (Google rapide ou Gemini naturel, 100 % gratuit avec repli)" style="background:#16181c; color:#e7e9ea; border:1px solid #2f3336; border-radius:6px; padding:5px 4px; font-size:11px; flex:0 0 auto;">
                    <option value="google" ${(localStorage.getItem('yt_moteur_trad') || 'google') === 'google' ? 'selected' : ''}>Google</option>
                    <option value="gemini" ${localStorage.getItem('yt_moteur_trad') === 'gemini' ? 'selected' : ''}>Gemini</option>
                  </select>
                  <button class="btn-ia-secondaire" id="btn-traduire-comm" type="button" title="Traduire instantanément le commentaire dans la langue choisie" style="padding:4px 8px; font-size:11.5px; color:#fff; white-space:nowrap;">Traduire</button>
                </div>
              </div>
            </div>

            <div style="margin-bottom:10px; padding:8px; background:#14171c; border:1px solid #2f3336; border-radius:8px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px;">
                <label for="zone-idees-comm" style="font-size:11.5px; font-weight:700; color:#d1d5db;">Mes idées (pour Gemini) :</label>
                <div style="display:flex; gap:5px; align-items:center;">
                  <button class="btn-ia-secondaire" id="btn-yt-dictee" type="button" title="Dicter mes idées à la voix (reconnaissance vocale)" style="padding:3px 9px; font-size:11.5px; color:#fff; border:1px solid #3f444a;">🎙 Dicter</button>
                  <button class="btn-ia-secondaire" id="btn-generer-idees" type="button" title="Demander à Gemini une proposition basée sur mes idées" style="padding:3px 9px; font-size:11.5px; background:#ffffff; color:#0f1419; font-weight:700;">✨ Proposer</button>
                </div>
              </div>
              <textarea id="zone-idees-comm" rows="2" placeholder="Dicte ou écris tes idées (avis, point marquant, question)…" style="width:100%; box-sizing:border-box; background:#000; border:1px solid #2f3336; border-radius:6px; color:#fff; padding:6px 8px; font-size:12.5px; resize:vertical; font-family:inherit;">${escHtml(donnees.idees)}</textarea>
              <div id="statut-dictee-yt" style="font-size:11px; color:#9ca3af; margin-top:3px; min-height:14px;"></div>
            </div>

            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <label for="zone-texte-comm" style="font-size:11.5px; font-weight:700; color:#9ca3af;">Proposition générée (modifiable) :</label>
                <div style="display:flex; gap:5px; align-items:center;">
                  <button class="btn-ia-secondaire" id="btn-raccourcir-comm" type="button" title="Raccourcir ce commentaire en 1 à 2 phrases percutantes" style="padding:3px 8px; font-size:11.5px; color:#fff;">✂️ Raccourcir</button>
                  <button class="btn-ia-secondaire" id="btn-lire-comm" type="button" title="Écouter le commentaire avec xAI Studio" style="padding:3px 8px; font-size:12px; color:#fff;">🔊</button>
                </div>
              </div>
              <textarea id="zone-texte-comm" style="width:100%; box-sizing:border-box; height:120px; background:#000; border:1px solid #2f3336; border-radius:6px; color:#fff; padding:8px; font-size:13px; resize:vertical; font-family:inherit;">${escHtml(resultat.commentaire)}</textarea>
            </div>
          `;

          const selTon = document.getElementById('select-ton-comm');
          const selLang = document.getElementById('select-langue-comm');
          const btnTrad = document.getElementById('btn-traduire-comm');
          const zoneIdees = document.getElementById('zone-idees-comm');
          const btnDictee = document.getElementById('btn-yt-dictee');
          const btnGenIdees = document.getElementById('btn-generer-idees');
          const statutDictee = document.getElementById('statut-dictee-yt');
          const zoneComm = document.getElementById('zone-texte-comm');

          async function traduireCommentaireActuel() {
            const txt = (zoneComm && zoneComm.value || '').trim();
            if (!txt || !selLang) return;
            const lang = selLang.value;
            const selMoteur = document.getElementById('select-moteur-trad-comm');
            const moteur = (selMoteur && selMoteur.value) || 'google';
            try { localStorage.setItem('yt_moteur_trad', moteur); } catch (_) {}
            const orig = btnTrad ? btnTrad.textContent : 'Traduire';
            if (btnTrad) { btnTrad.disabled = true; btnTrad.textContent = '…'; }
            try {
              const rep = await appelServiceLocal('/youtube/traduire', { texte: txt, langue: lang, moteur: moteur });
              if (rep && rep.ok && rep.texte && zoneComm) {
                zoneComm.value = rep.texte;
                const badgeM = rep.moteur_utilise === 'gemini' ? ' (Gemini)' : ' (Google)';
                if (statutDictee) statutDictee.textContent = '✓ Traduit en ' + selLang.options[selLang.selectedIndex].text + badgeM;
              } else if (statutDictee) {
                statutDictee.textContent = '⚠ ' + ((rep && rep.erreur) || 'Traduction impossible');
              }
            } catch (err) {
              if (statutDictee) statutDictee.textContent = '⚠ ' + (err.message || 'Erreur traduction');
            } finally {
              if (btnTrad) { btnTrad.disabled = false; btnTrad.textContent = orig; }
            }
          }

          document.getElementById('btn-lire-comm').addEventListener('click', function () {
            const txt = (zoneComm && zoneComm.value) || '';
            if (txt.trim()) window.dispatchEvent(new CustomEvent('nm-xai-voice-lire', { detail: { texte: txt, voix: 'auto' } }));
          });

          const btnRacc = document.getElementById('btn-raccourcir-comm');
          if (btnRacc) {
            btnRacc.addEventListener('click', async function () {
              const txt = (zoneComm && zoneComm.value || '').trim();
              if (!txt) return;
              const orig = btnRacc.textContent;
              btnRacc.disabled = true;
              btnRacc.textContent = '…';
              if (statutDictee) statutDictee.textContent = 'Raccourcissement en cours…';
              try {
                const rep = await appelServiceLocal('/youtube/commentaire', {
                  ton: selTon ? selTon.value : 'constructif',
                  langue: selLang ? selLang.value : 'fr',
                  raccourcir: true,
                  texte_actuel: txt
                });
                if (rep && rep.ok && rep.commentaire && zoneComm) {
                  zoneComm.value = rep.commentaire;
                  if (statutDictee) statutDictee.textContent = '✓ Commentaire raccourci.';
                } else if (statutDictee) {
                  statutDictee.textContent = '⚠ ' + ((rep && rep.erreur) || 'Impossible de raccourcir');
                }
              } catch (err) {
                if (statutDictee) statutDictee.textContent = '⚠ ' + (err.message || 'Erreur');
              } finally {
                btnRacc.disabled = false;
                btnRacc.textContent = orig;
              }
            });
          }

          selTon.addEventListener('change', function () {
            actionCommentaire(this.value, selLang ? selLang.value : 'fr', zoneIdees ? zoneIdees.value : '');
          });

          selLang.addEventListener('change', traduireCommentaireActuel);
          btnTrad.addEventListener('click', traduireCommentaireActuel);

          btnGenIdees.addEventListener('click', function () {
            arreterDicteeYt();
            actionCommentaire(selTon ? selTon.value : 'constructif', selLang ? selLang.value : 'fr', zoneIdees ? zoneIdees.value : '');
          });

          // Dictée vocale locale via Faster-Whisper (/voix/transcrire-b64, 100% hors-ligne, sans erreur network)
          btnDictee.addEventListener('click', async function () {
            if (dicteeYtEtat) {
              arreterDicteeYt(true);
              return;
            }
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
              if (statutDictee) statutDictee.textContent = '⚠ Accès micro indisponible sur cette page.';
              return;
            }
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              const AC = window.AudioContext || window.webkitAudioContext;
              const ctx = new AC();
              const src = ctx.createMediaStreamSource(stream);
              const proc = ctx.createScriptProcessor(4096, 1, 1);
              const chunks = [];
              proc.onaudioprocess = function (ev) {
                const ch = ev.inputBuffer.getChannelData(0);
                chunks.push(new Float32Array(ch));
              };
              src.connect(proc);
              proc.connect(ctx.destination);

              btnDictee.textContent = '⏹ Arrêter';
              btnDictee.style.background = '#dc2626';
              if (statutDictee) statutDictee.textContent = '● Écoute en cours… parle puis clique sur « ⏹ Arrêter ».';

              dicteeYtEtat = {
                stream: stream,
                ctx: ctx,
                src: src,
                proc: proc,
                chunks: chunks,
                sampleRate: ctx.sampleRate || 48000,
                timerMax: setTimeout(function () { arreterDicteeYt(true); }, 45000),
                onStop: async function (blocs, sr) {
                  btnDictee.textContent = '…';
                  btnDictee.disabled = true;
                  btnDictee.style.background = '#2f3336';
                  if (statutDictee) statutDictee.textContent = 'Transcription locale en cours…';
                  try {
                    const b64 = encoderWav16kBase64(blocs, sr);
                    if (!b64) {
                      if (statutDictee) statutDictee.textContent = 'Aucun son capté.';
                      return;
                    }
                    const rep = await appelServiceLocal('/voix/transcrire-b64', { audio_b64: b64, langue: 'fr-FR' });
                    if (rep && rep.ok && rep.texte && rep.texte.trim()) {
                      const prev = (zoneIdees.value || '').trim();
                      zoneIdees.value = (prev ? prev + ' ' : '') + rep.texte.trim();
                      if (statutDictee) statutDictee.textContent = '✓ Idées transcrites. Clique sur « ✨ Proposer » pour générer avec Gemini.';
                    } else {
                      if (statutDictee) statutDictee.textContent = '⚠ ' + ((rep && rep.erreur) || 'Aucune parole reconnue.');
                    }
                  } catch (err) {
                    if (statutDictee) statutDictee.textContent = '⚠ Transcription : ' + (err.message || 'erreur');
                  } finally {
                    btnDictee.disabled = false;
                    btnDictee.textContent = '🎙 Dicter';
                  }
                }
              };
            } catch (err) {
              arreterDicteeYt(false);
              btnDictee.textContent = '🎙 Dicter';
              btnDictee.style.background = '#2f3336';
              if (statutDictee) statutDictee.textContent = '⚠ Micro refusé ou indisponible : ' + (err.message || 'erreur');
            }
          });
        }
        const pied = document.querySelector('.panneau-ia-pied');
        if (pied) {
          pied.innerHTML = `
            <button class="btn-ia-secondaire" id="btn-copier-comm" type="button" style="color:#fff;">Copier</button>
            <button class="btn-ia-secondaire" id="btn-inserer-comm" type="button" style="color:#fff; font-weight:600;">✍️ Insérer dans YouTube</button>
          `;
          document.getElementById('btn-copier-comm').addEventListener('click', function () {
            const txt = document.getElementById('zone-texte-comm').value;
            navigator.clipboard.writeText(txt);
            this.textContent = 'Copié ✔';
            setTimeout(() => { this.textContent = 'Copier'; }, 2000);
          });
          document.getElementById('btn-inserer-comm').addEventListener('click', function () {
            arreterDicteeYt();
            const txt = document.getElementById('zone-texte-comm').value;
            // Insertion dans le champ commentaire officiel de YouTube
            const boiteComm = document.querySelector('#placeholder-area, #contenteditable-root, ytd-commentbox');
            if (boiteComm) {
              boiteComm.scrollIntoView({ behavior: 'smooth', block: 'center' });
              boiteComm.click();
              const saisie = document.querySelector('#contenteditable-root');
              if (saisie) {
                saisie.focus();
                saisie.textContent = txt;
                saisie.dispatchEvent(new Event('input', { bubbles: true }));
              }
            } else {
              navigator.clipboard.writeText(txt);
              alert('Commentaire copié dans le presse-papier ! Faites Ctrl+V dans la section commentaires.');
            }
            if (panneauActif) panneauActif.remove();
          });
        }
      }
    } catch (e) {
      const corps = document.getElementById('ia-panneau-corps');
      if (corps) corps.innerHTML = '<p style="color:#f4212e;">Impossible de joindre le service : ' + e.message + '</p>';
    }
  }

  // Action : Téléchargement vidéo (MP4 + résolution + sous-titres) ou Audio MP3 + MAJ Gemini
  async function actionTelecharger() {
    const data = extraireDonneesVideo();
    const svgDl = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17"/></svg>';
    const svgVideo = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="14" height="14" rx="2"/><polygon points="21.5 7 16.5 10.5 16.5 13.5 21.5 17 21.5 7"/></svg>';
    const svgAudio = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
    const svgDossier = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
    const svgMaj = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>';
    const svgEtoile = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg>';

    ouvrirPanneau(svgDl + ' <span>Télécharger (Vidéo / MP3)</span>', '<p style="color:#8b98a5;">Chargement…</p>', '');

    const corps = document.getElementById('ia-panneau-corps');
    const pied = document.querySelector('.panneau-ia-pied');
    if (!corps) return;

    const echap = function (s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    corps.innerHTML = `
      <div style="font-weight:600; color:#fff; margin-bottom:10px; line-height:1.35;">${echap(data.titre)}</div>
      <div style="display:flex; gap:6px; margin-bottom:12px;">
        <button type="button" id="ytdl-tab-video" class="btn-ia-action" style="flex:1; display:inline-flex; align-items:center; justify-content:center; gap:6px; background:#e7e9ea; color:#0f1419;">${svgVideo}<span>Vidéo (MP4)</span></button>
        <button type="button" id="ytdl-tab-mp3" class="btn-ia-secondaire" style="flex:1; display:inline-flex; align-items:center; justify-content:center; gap:6px;">${svgAudio}<span>Audio (MP3)</span></button>
      </div>

      <div id="ytdl-zone-video">
        <div style="margin-bottom:10px;">
          <label for="ytdl-resolution" style="display:block; font-size:12px; color:#8b98a5; margin-bottom:4px;">Résolution vidéo :</label>
          <select id="ytdl-resolution" style="width:100%; background:#16181c; color:#fff; border:1px solid #2f3336; border-radius:6px; padding:7px 8px; font-size:13px;">
            <option value="best">Analyse des résolutions disponibles…</option>
            <option value="2160">2160p (4K UHD)</option>
            <option value="1440">1440p (2K QHD)</option>
            <option value="1080" selected>1080p (Full HD)</option>
            <option value="720">720p (HD)</option>
            <option value="480">480p</option>
            <option value="360">360p</option>
          </select>
        </div>

        <div style="display:flex; gap:8px; margin-bottom:10px;">
          <div style="flex:1.4;">
            <label for="ytdl-st" style="display:block; font-size:12px; color:#8b98a5; margin-bottom:4px;">Sous-titres :</label>
            <select id="ytdl-st" style="width:100%; background:#16181c; color:#fff; border:1px solid #2f3336; border-radius:6px; padding:7px 8px; font-size:12px;">
              <option value="aucun" selected>Sans sous-titres</option>
              <option value="integres">Avec sous-titres intégrés (MP4)</option>
              <option value="srt">Fichier sous-titres séparé (.srt)</option>
            </select>
          </div>
          <div style="flex:0.8;" id="ytdl-bloc-langue" hidden>
            <label for="ytdl-langue-st" style="display:block; font-size:12px; color:#8b98a5; margin-bottom:4px;">Langue :</label>
            <select id="ytdl-langue-st" style="width:100%; background:#16181c; color:#fff; border:1px solid #2f3336; border-radius:6px; padding:7px 8px; font-size:12px;">
              <option value="fr" selected>Français</option>
              <option value="en">Anglais</option>
              <option value="es">Espagnol</option>
              <option value="de">Allemand</option>
            </select>
          </div>
        </div>
      </div>

      <div id="ytdl-zone-mp3" hidden>
        <div style="margin-bottom:10px;">
          <label for="ytdl-bitrate" style="display:block; font-size:12px; color:#8b98a5; margin-bottom:4px;">Qualité Audio MP3 :</label>
          <select id="ytdl-bitrate" style="width:100%; background:#16181c; color:#fff; border:1px solid #2f3336; border-radius:6px; padding:7px 8px; font-size:13px;">
            <option value="320" selected>320 kbps (Haute qualité)</option>
            <option value="192">192 kbps (Standard)</option>
            <option value="128">128 kbps (Léger)</option>
          </select>
        </div>
      </div>

      <div id="ytdl-prog-bloc" hidden style="margin-top:12px;">
        <div style="background:#1c2128; border-radius:6px; height:8px; overflow:hidden; margin-bottom:6px;">
          <div id="ytdl-prog-barre" style="background:#e7e9ea; height:100%; width:0%; transition:width 0.25s;"></div>
        </div>
        <div id="ytdl-statut" style="font-size:12px; color:#8b98a5;"></div>
      </div>

      <div id="ytdl-gemini-bloc" hidden style="margin-top:12px; padding:10px; background:#141920; border:1px solid #2f3336; border-radius:8px;">
        <div style="font-weight:700; font-size:12px; color:#e7e9ea; margin-bottom:6px; display:flex; align-items:center; gap:6px;">${svgEtoile}<span>Mise à jour &amp; Diagnostic Gemini</span></div>
        <div id="ytdl-gemini-txt" style="font-size:12px; color:#d7dfe6; white-space:pre-wrap; max-height:160px; overflow-y:auto;"></div>
        <div id="ytdl-gemini-actions" hidden style="margin-top:8px; display:flex; gap:8px; align-items:center;">
          <button type="button" id="ytdl-btn-appliquer-fix" class="btn-ia-action" style="background:#e7e9ea; color:#0f1419;">Appliquer le correctif (.bak auto)</button>
        </div>
      </div>
    `;

    if (pied) {
      pied.innerHTML = `
        <div style="display:flex; gap:6px;">
          <button class="btn-ia-secondaire" id="ytdl-btn-dossier" type="button" style="color:#e7e9ea; display:inline-flex; align-items:center; gap:6px;" title="Ouvrir Téléchargements\\YouTube">${svgDossier}<span>Dossier</span></button>
          <button class="btn-ia-secondaire" id="ytdl-btn-maj-gemini" type="button" style="color:#e7e9ea; display:inline-flex; align-items:center; gap:6px;" title="Mettre à jour yt-dlp et demander à Gemini un correctif si besoin">${svgMaj}<span>MAJ / Gemini</span></button>
        </div>
        <button class="btn-ia-action" id="ytdl-btn-lancer" type="button" style="background:#e7e9ea; color:#0f1419; display:inline-flex; align-items:center; gap:6px;">${svgDl}<span>Télécharger</span></button>
      `;
    }

    let modeActif = 'video';
    const tabVideo = document.getElementById('ytdl-tab-video');
    const tabMp3 = document.getElementById('ytdl-tab-mp3');
    const zoneVideo = document.getElementById('ytdl-zone-video');
    const zoneMp3 = document.getElementById('ytdl-zone-mp3');
    const selRes = document.getElementById('ytdl-resolution');
    const selSt = document.getElementById('ytdl-st');
    const blocLangue = document.getElementById('ytdl-bloc-langue');
    const selLangSt = document.getElementById('ytdl-langue-st');
    const selBitrate = document.getElementById('ytdl-bitrate');
    const progBloc = document.getElementById('ytdl-prog-bloc');
    const progBarre = document.getElementById('ytdl-prog-barre');
    const statutEl = document.getElementById('ytdl-statut');
    const btnLancer = document.getElementById('ytdl-btn-lancer');
    const btnDossier = document.getElementById('ytdl-btn-dossier');
    const btnMajGemini = document.getElementById('ytdl-btn-maj-gemini');
    const geminiBloc = document.getElementById('ytdl-gemini-bloc');
    const geminiTxt = document.getElementById('ytdl-gemini-txt');
    const geminiActions = document.getElementById('ytdl-gemini-actions');
    const btnAppliquerFix = document.getElementById('ytdl-btn-appliquer-fix');
    let derniereErreurDl = '';
    let correctifEnAttente = null;

    function majOnglets(m) {
      modeActif = m;
      if (m === 'mp3') {
        tabMp3.style.background = '#e7e9ea';
        tabMp3.style.color = '#0f1419';
        tabVideo.style.background = '#2f3336';
        tabVideo.style.color = '#e7e9ea';
        zoneVideo.hidden = true;
        zoneMp3.hidden = false;
      } else {
        tabVideo.style.background = '#e7e9ea';
        tabVideo.style.color = '#0f1419';
        tabMp3.style.background = '#2f3336';
        tabMp3.style.color = '#e7e9ea';
        zoneVideo.hidden = false;
        zoneMp3.hidden = true;
      }
    }

    tabVideo.addEventListener('click', function () { majOnglets('video'); });
    tabMp3.addEventListener('click', function () { majOnglets('mp3'); });
    selSt.addEventListener('change', function () {
      if (blocLangue) blocLangue.hidden = (selSt.value === 'aucun');
    });

    if (btnDossier) {
      btnDossier.addEventListener('click', function () {
        appelServiceLocal('/youtube/telecharger/ouvrir-dossier', {}).catch(function () {});
      });
    }

    if (btnMajGemini) {
      btnMajGemini.addEventListener('click', async function () {
        btnMajGemini.disabled = true;
        btnMajGemini.innerHTML = svgMaj + '<span>MAJ…</span>';
        geminiBloc.hidden = false;
        geminiActions.hidden = true;
        correctifEnAttente = null;
        geminiTxt.textContent = '1/2 Mise à jour de yt-dlp…\n2/2 Interrogation de Gemini pour vérifier le script…';
        try {
          const rep = await appelServiceLocal('/youtube/telecharger/reparer-gemini', {
            erreur: derniereErreurDl,
            cible: 'youtube_dl.py',
            url: data.url
          });
          const maj = (rep && rep.maj_ytdlp) || {};
          const enteteMaj = maj.ok
            ? ('✓ yt-dlp : ' + (maj.version_avant || '?') + ' → ' + (maj.version_apres || '?') + '\n\n')
            : ('⚠ MAJ yt-dlp : ' + (maj.erreur || 'erreur') + '\n\n');
          geminiTxt.textContent = enteteMaj + ((rep && rep.diagnostic) || 'Aucune remarque.');
          if (rep && rep.code_propose) {
            correctifEnAttente = { cible: rep.cible_proposee, code: rep.code_propose };
            geminiActions.hidden = false;
            btnAppliquerFix.disabled = false;
            btnAppliquerFix.textContent = '✓ Appliquer sur ' + rep.cible_proposee + ' (.bak auto)';
          }
        } catch (err) {
          geminiTxt.textContent = '⚠ Erreur : ' + (err.message || err);
        } finally {
          btnMajGemini.disabled = false;
          btnMajGemini.innerHTML = svgMaj + '<span>MAJ / Gemini</span>';
        }
      });
    }

    if (btnAppliquerFix) {
      btnAppliquerFix.addEventListener('click', async function () {
        if (!correctifEnAttente) return;
        btnAppliquerFix.disabled = true;
        btnAppliquerFix.textContent = 'Application…';
        try {
          const rep = await appelServiceLocal('/youtube/telecharger/appliquer-correctif', correctifEnAttente);
          if (rep && rep.ok) {
            geminiTxt.textContent += '\n\n✓ Correctif appliqué sur ' + rep.cible + ' (sauvegarde : ' + rep.sauvegarde + '). Redémarrez pilote.py / rechargez la page.';
            geminiActions.hidden = true;
            correctifEnAttente = null;
          } else {
            geminiTxt.textContent += '\n\n⚠ Refusé : ' + ((rep && rep.erreur) || 'erreur');
            btnAppliquerFix.disabled = false;
            btnAppliquerFix.textContent = '✓ Réessayer';
          }
        } catch (err) {
          geminiTxt.textContent += '\n\n⚠ Erreur : ' + (err.message || err);
          btnAppliquerFix.disabled = false;
          btnAppliquerFix.textContent = '✓ Réessayer';
        }
      });
    }

    // Analyse dynamique des résolutions réelles de la vidéo en arrière-plan
    appelServiceLocal('/youtube/formats', { url: data.url }).then(function (rep) {
      if (!rep || !rep.ok || !selRes) return;
      const labels = {
        2160: '2160p (4K UHD)',
        1440: '1440p (2K QHD)',
        1080: '1080p (Full HD)',
        720: '720p (HD)',
        480: '480p',
        360: '360p',
        240: '240p'
      };
      selRes.innerHTML = '<option value="best">Meilleure résolution disponible</option>';
      (rep.resolutions || []).forEach(function (h, idx) {
        const opt = document.createElement('option');
        opt.value = String(h);
        opt.textContent = labels[h] || (h + 'p');
        if (h === 1080 || (idx === 0 && !(rep.resolutions || []).includes(1080))) {
          opt.selected = true;
        }
        selRes.appendChild(opt);
      });
    }).catch(function () {
      if (selRes && selRes.options[0]) {
        selRes.options[0].textContent = 'Meilleure résolution disponible';
      }
    });

    if (btnLancer) {
      btnLancer.addEventListener('click', async function () {
        btnLancer.disabled = true;
        btnLancer.innerHTML = svgDl + '<span>En cours…</span>';
        progBloc.hidden = false;
        progBarre.style.background = '#e7e9ea';
        progBarre.style.width = '5%';
        statutEl.style.color = '#8b98a5';
        statutEl.textContent = 'Démarrage du téléchargement…';

        try {
          const rep = await appelServiceLocal('/youtube/telecharger', {
            url: data.url,
            mode: modeActif,
            resolution: selRes ? selRes.value : '1080',
            sous_titres: selSt ? selSt.value : 'aucun',
            langue_st: selLangSt ? selLangSt.value : 'fr',
            bitrate_mp3: selBitrate ? selBitrate.value : '320'
          });
          if (!rep || !rep.ok || !rep.job_id) {
            throw new Error((rep && rep.erreur) || 'Échec du démarrage');
          }

          const jobId = rep.job_id;
          const timer = setInterval(async function () {
            if (!document.getElementById('ytdl-statut')) {
              clearInterval(timer);
              return;
            }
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
                btnLancer.innerHTML = svgDl + '<span>Télécharger</span>';
              } else if (st.statut === 'erreur' || st.ok === false) {
                clearInterval(timer);
                derniereErreurDl = st.erreur || st.message || 'Erreur';
                progBarre.style.background = '#f4212e';
                statutEl.style.color = '#f4212e';
                statutEl.textContent = 'Erreur : ' + derniereErreurDl;
                btnLancer.disabled = false;
                btnLancer.innerHTML = svgDl + '<span>Réessayer</span>';
              }
            } catch (_) {}
          }, 900);
        } catch (err) {
          derniereErreurDl = err.message || String(err);
          progBarre.style.background = '#f4212e';
          statutEl.style.color = '#f4212e';
          statutEl.textContent = 'Erreur : ' + derniereErreurDl;
          btnLancer.disabled = false;
          btnLancer.innerHTML = svgDl + '<span>Réessayer</span>';
        }
      });
    }
  }

  // Injection des boutons dans l'interface de YouTube
  function injecterBoutons() {
    if (document.getElementById('btn-yt-resumer-ia')) return;
    const conteneurCible = document.querySelector('#top-row #actions, #actions-inner #menu, #owner');
    if (!conteneurCible) return;

    const btnResume = document.createElement('button');
    btnResume.id = 'btn-yt-resumer-ia';
    btnResume.className = 'btn-action-ia';
    btnResume.type = 'button';
    btnResume.innerHTML = '<span class="btn-action-ia-icone" style="display:inline-flex;align-items:center;"><svg viewBox="0 0 24 24" width="15" height="15" fill="#ffffff" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg></span><span>Résumer</span>';
    btnResume.addEventListener('click', actionResumer);

    const btnComm = document.createElement('button');
    btnComm.id = 'btn-yt-comment-ia';
    btnComm.className = 'btn-action-ia';
    btnComm.type = 'button';
    btnComm.innerHTML = '<span class="btn-action-ia-icone">💬</span><span>Commentaire</span>';
    btnComm.addEventListener('click', function () { actionCommentaire('constructif'); });

    const btnDl = document.createElement('button');
    btnDl.id = 'btn-yt-telecharger-ia';
    btnDl.className = 'btn-action-ia';
    btnDl.type = 'button';
    btnDl.title = 'Télécharger la vidéo (choix résolution, sous-titres) ou l\'audio MP3';
    btnDl.innerHTML = '<span class="btn-action-ia-icone" style="display:inline-flex;align-items:center;"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17"/></svg></span><span>Télécharger</span>';
    btnDl.addEventListener('click', actionTelecharger);

    conteneurCible.appendChild(btnResume);
    conteneurCible.appendChild(btnComm);
    conteneurCible.appendChild(btnDl);
  }

  // Surveillance de la navigation interne YouTube (SPA)
  setInterval(function () {
    if (window.location.pathname === '/watch') {
      injecterBoutons();
    }
  }, 1500);

})();
