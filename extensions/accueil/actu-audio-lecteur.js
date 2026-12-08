// ==============================================================================
// Lecteur audio intégral d'articles d'actualité (sans ouvrir la page)
// Style Monochrome N&B · Extraction /actu/article/texte · Voix xAI / Google FR
// ==============================================================================
(function () {
  'use strict';

  const API_BASE = 'http://127.0.0.1:9223';
  const CACHE_NAME = 'nm-actu-audio-v1';
  const NM_PERSO = (window.NM_PERSO && typeof window.NM_PERSO === 'object') ? window.NM_PERSO : {};
  const VOIX_REPLI_GOOGLE = 'Google Femme — Français';
  const VOIX_DEFAUT = (typeof NM_PERSO.xai_voix_fr === 'string' && NM_PERSO.xai_voix_fr.trim())
    ? NM_PERSO.xai_voix_fr.trim()
    : VOIX_REPLI_GOOGLE;

  const SVG_PREC = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="4" y="5" width="2" height="14"/><polygon points="19 6 9 12 19 18 19 6"/></svg>';
  const SVG_SUIV = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><polygon points="5 6 15 12 5 18 5 6"/><rect x="18" y="5" width="2" height="14"/></svg>';
  const SVG_PLAY = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
  const SVG_PAUSE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>';
  const SVG_STOP = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>';
  const SVG_DOC = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>';
  const SVG_HP = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

  let seqSession = 0;
  let lectureActive = false;
  let enPause = false;
  let urlCourante = '';
  let titreCourant = '';
  let texteComplet = '';
  let segments = [];
  let indexSegment = 0;
  let vitesse = 1.0;
  let voixConfig = VOIX_DEFAUT;
  let audioEl = null;

  const cacheSegmentsMem = new Map();
  const promessesPrecharg = new Map();

  function nomCourtVoix(v) {
    const s = String(v || VOIX_DEFAUT);
    const iTiret = s.indexOf(' - ');
    if (iTiret > 0) return s.slice(0, iTiret).trim();
    return s;
  }

  function assurerInterface() {
    let barre = document.getElementById('barre-audio-actu');
    if (barre) return barre;

    const panneau = document.createElement('div');
    panneau.id = 'barre-audio-actu-texte-panneau';
    panneau.className = 'barre-audio-actu-texte-panneau';
    panneau.hidden = true;
    panneau.innerHTML =
      '<div class="ba-texte-entete">' +
      '  <strong id="ba-texte-titre">Texte de l’article</strong>' +
      '  <button type="button" id="btn-actu-audio-texte-fermer" class="ba-btn-mini" title="Fermer">✕</button>' +
      '</div>' +
      '<div id="ba-texte-corps" class="ba-texte-corps"></div>';
    document.body.appendChild(panneau);

    barre = document.createElement('div');
    barre.id = 'barre-audio-actu';
    barre.className = 'barre-audio-actu';
    barre.hidden = true;
    barre.innerHTML =
      '<span class="ba-ic">' + SVG_HP + '</span>' +
      '<div class="ba-info">' +
      '  <div id="ba-titre" class="ba-titre">Lecture de l’article…</div>' +
      '  <div id="ba-sous-titre" class="ba-sous-titre">Préparation…</div>' +
      '</div>' +
      '<div class="ba-controles">' +
      '  <button type="button" id="btn-actu-audio-prec" class="ba-btn-mini" title="Paragraphe précédent" aria-label="Précédent">' + SVG_PREC + '</button>' +
      '  <button type="button" id="btn-actu-audio-pp" class="ba-btn-mini ba-btn-pp" title="Pause / Reprendre" aria-label="Pause ou Reprendre">' + SVG_PAUSE + '</button>' +
      '  <button type="button" id="btn-actu-audio-suiv" class="ba-btn-mini" title="Paragraphe suivant" aria-label="Suivant">' + SVG_SUIV + '</button>' +
      '  <button type="button" id="btn-actu-audio-vitesse" class="ba-btn-mini ba-btn-vit" title="Changer la vitesse">1×</button>' +
      '  <button type="button" id="btn-actu-audio-texte" class="ba-btn-mini" title="Afficher le texte complet">' + SVG_DOC + '</button>' +
      '  <button type="button" id="btn-actu-audio-stop" class="ba-btn-stop" title="Arrêter">' + SVG_STOP + '<span>Arrêter</span></button>' +
      '</div>';
    document.body.appendChild(barre);

    document.getElementById('btn-actu-audio-stop').addEventListener('click', arreterLectureArticleActu);
    document.getElementById('btn-actu-audio-pp').addEventListener('click', basculerPause);
    document.getElementById('btn-actu-audio-prec').addEventListener('click', () => allerSegment(indexSegment - 1));
    document.getElementById('btn-actu-audio-suiv').addEventListener('click', () => allerSegment(indexSegment + 1));
    document.getElementById('btn-actu-audio-vitesse').addEventListener('click', cyclerVitesse);
    document.getElementById('btn-actu-audio-texte').addEventListener('click', () => {
      const p = document.getElementById('barre-audio-actu-texte-panneau');
      if (p) p.hidden = !p.hidden;
    });
    document.getElementById('btn-actu-audio-texte-fermer').addEventListener('click', () => {
      const p = document.getElementById('barre-audio-actu-texte-panneau');
      if (p) p.hidden = true;
    });

    return barre;
  }

  function majBoutonsCartes(urlActive) {
    document.querySelectorAll('.btn-actu-ecouter').forEach((btn) => {
      const actif = Boolean(urlActive && btn.dataset.actuLien === urlActive);
      btn.classList.toggle('en-lecture', actif);
      btn.setAttribute('aria-pressed', actif ? 'true' : 'false');
    });
  }

  function majUiBarre(sousTitre) {
    const barre = assurerInterface();
    const titreEl = document.getElementById('ba-titre');
    const stEl = document.getElementById('ba-sous-titre');
    const ppEl = document.getElementById('btn-actu-audio-pp');
    const vitEl = document.getElementById('btn-actu-audio-vitesse');
    const txtTitre = document.getElementById('ba-texte-titre');
    const txtCorps = document.getElementById('ba-texte-corps');

    barre.hidden = !lectureActive;
    if (titreEl) titreEl.textContent = titreCourant || 'Article en cours';
    if (stEl && sousTitre !== undefined) stEl.textContent = sousTitre;
    if (ppEl) {
      ppEl.innerHTML = enPause ? SVG_PLAY : SVG_PAUSE;
      ppEl.classList.toggle('actif', enPause);
    }
    if (vitEl) vitEl.textContent = vitesse === 1 ? '1×' : `${vitesse}×`;
    if (txtTitre) txtTitre.textContent = titreCourant || 'Texte de l’article';
    if (txtCorps) txtCorps.textContent = texteComplet || '';
  }

  function nettoyerAudioElement() {
    if (audioEl) {
      try {
        audioEl.onended = null;
        audioEl.onerror = null;
        audioEl.pause();
        audioEl.src = '';
      } catch (_) {}
      audioEl = null;
    }
    if (typeof window.speechSynthesis !== 'undefined') {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function arreterLectureArticleActu() {
    seqSession++;
    nettoyerAudioElement();
    lectureActive = false;
    enPause = false;
    urlCourante = '';
    majBoutonsCartes('');
    const barre = document.getElementById('barre-audio-actu');
    const panneau = document.getElementById('barre-audio-actu-texte-panneau');
    if (barre) barre.hidden = true;
    if (panneau) panneau.hidden = true;
  }

  async function entetesService() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
        const s = await chrome.storage.session.get('jetonService');
        if (s && s.jetonService) headers['X-Jeton-Page'] = s.jetonService;
      }
    } catch (_) {}
    return headers;
  }

  async function obtenirVoixPreferee() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1800);
      const rep = await fetch(API_BASE + '/voix/xai/config', { signal: ctrl.signal });
      clearTimeout(t);
      if (rep.ok) {
        const d = await rep.json();
        const cfg = (d && d.config) || {};
        const candidate = String(cfg.voix_fr || '').trim();
        if (candidate) {
          const liste = Array.isArray(cfg.voix_liste) ? cfg.voix_liste : [];
          const meta = liste.find((v) => String(v && v.nom || '').trim().toLowerCase() === candidate.toLowerCase());
          const estAnglaise = meta && /english/i.test(String(meta.langue || ''));
          voixConfig = estAnglaise ? VOIX_DEFAUT : candidate;
          return voixConfig;
        }
      }
    } catch (_) {}
    return voixConfig || VOIX_DEFAUT;
  }

  async function syntheseSegment(texteSeg, voixPref) {
    const cleMem = voixPref + '::' + texteSeg.length + '::' + texteSeg.slice(0, 60);
    if (cacheSegmentsMem.has(cleMem)) {
      return cacheSegmentsMem.get(cleMem);
    }
    if (promessesPrecharg.has(cleMem)) {
      return promessesPrecharg.get(cleMem);
    }

    const prom = (async () => {
      const cacheKeyUrl = 'https://local.navigateur/actu-audio?k=' + encodeURIComponent(cleMem);
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(CACHE_NAME);
          const hit = await cache.match(cacheKeyUrl);
          if (hit) {
            const dataUrl = await hit.text();
            if (dataUrl && dataUrl.startsWith('data:audio')) {
              const res = { dataUrl: dataUrl, voixReelle: voixPref };
              cacheSegmentsMem.set(cleMem, res);
              return res;
            }
          }
        } catch (_) {}
      }

      const appelerVoix = async (v, timeoutMs) => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const headers = await entetesService();
          const r = await fetch(API_BASE + '/voix/xai/lire', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({ texte: texteSeg, voix: v }),
            signal: ctrl.signal
          });
          if (!r.ok) return null;
          const d = await r.json();
          if (d && d.ok && d.audio_b64) {
            const mime = d.mime || 'audio/mpeg';
            return {
              dataUrl: 'data:' + mime + ';base64,' + d.audio_b64,
              voixReelle: d.voix || v
            };
          }
        } catch (_) {
        } finally {
          clearTimeout(t);
        }
        return null;
      };

      let rep = await appelerVoix(voixPref, 24000);
      if (!rep && voixPref !== VOIX_REPLI_GOOGLE) {
        rep = await appelerVoix(VOIX_REPLI_GOOGLE, 14000);
      }
      if (rep && rep.dataUrl) {
        cacheSegmentsMem.set(cleMem, rep);
        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(cacheKeyUrl, new Response(rep.dataUrl, {
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            }));
          } catch (_) {}
        }
        return rep;
      }
      return null;
    })();

    promessesPrecharg.set(cleMem, prom);
    try {
      return await prom;
    } finally {
      promessesPrecharg.delete(cleMem);
    }
  }

  function lireSegmentRepliNavigateur(texteSeg, sessionId, idx) {
    if (sessionId !== seqSession || !lectureActive) return;
    if (typeof window.speechSynthesis === 'undefined') {
      arreterLectureArticleActu();
      return;
    }
    const u = new SpeechSynthesisUtterance(texteSeg);
    u.lang = 'fr-FR';
    u.rate = vitesse;
    const voix = window.speechSynthesis.getVoices();
    const vFr = voix.find((x) => x.lang === 'fr-FR' || x.lang.startsWith('fr'));
    if (vFr) u.voice = vFr;
    majUiBarre(`Partie ${idx + 1}/${segments.length} · Voix locale`);
    u.onend = () => {
      if (sessionId === seqSession && lectureActive && !enPause) {
        jouerSegment(idx + 1, sessionId);
      }
    };
    u.onerror = () => {
      if (sessionId === seqSession) arreterLectureArticleActu();
    };
    window.speechSynthesis.speak(u);
  }

  async function jouerSegment(idx, sessionId) {
    if (sessionId !== seqSession || !lectureActive) return;
    if (idx >= segments.length) {
      arreterLectureArticleActu();
      return;
    }
    if (idx < 0) idx = 0;
    indexSegment = idx;
    enPause = false;
    nettoyerAudioElement();

    const seg = segments[idx];
    const voixPref = await obtenirVoixPreferee();
    if (sessionId !== seqSession || !lectureActive) return;

    majUiBarre(`Synthèse partie ${idx + 1}/${segments.length} (${nomCourtVoix(voixPref)})…`);

    const rep = await syntheseSegment(seg, voixPref);
    if (sessionId !== seqSession || !lectureActive) return;

    // Précharger immédiatement la partie suivante en arrière-plan
    if (idx + 1 < segments.length) {
      syntheseSegment(segments[idx + 1], voixPref).catch(() => {});
    }

    if (!rep || !rep.dataUrl) {
      lireSegmentRepliNavigateur(seg, sessionId, idx);
      return;
    }

    const audio = new Audio(rep.dataUrl);
    audio.playbackRate = vitesse;
    audioEl = audio;
    majUiBarre(`Partie ${idx + 1}/${segments.length} · ${nomCourtVoix(rep.voixReelle)}`);

    audio.onended = () => {
      if (sessionId === seqSession && lectureActive && audioEl === audio) {
        jouerSegment(idx + 1, sessionId);
      }
    };
    audio.onerror = () => {
      if (sessionId === seqSession && audioEl === audio) {
        jouerSegment(idx + 1, sessionId);
      }
    };
    audio.play().catch(() => {
      if (sessionId === seqSession && audioEl === audio) {
        lireSegmentRepliNavigateur(seg, sessionId, idx);
      }
    });
  }

  function basculerPause() {
    if (!lectureActive) return;
    enPause = !enPause;
    if (audioEl) {
      try {
        if (enPause) audioEl.pause();
        else audioEl.play().catch(() => {});
      } catch (_) {}
    } else if (typeof window.speechSynthesis !== 'undefined') {
      try {
        if (enPause) window.speechSynthesis.pause();
        else window.speechSynthesis.resume();
      } catch (_) {}
    }
    majUiBarre(enPause ? `En pause · Partie ${indexSegment + 1}/${segments.length}` : `Partie ${indexSegment + 1}/${segments.length} · ${nomCourtVoix(voixConfig)}`);
  }

  function allerSegment(idx) {
    if (!lectureActive || !segments.length) return;
    const cible = Math.max(0, Math.min(segments.length - 1, idx));
    jouerSegment(cible, seqSession);
  }

  function cyclerVitesse() {
    const paliers = [1.0, 1.25, 1.5];
    const i = paliers.indexOf(vitesse);
    vitesse = paliers[(i + 1) % paliers.length];
    if (audioEl) audioEl.playbackRate = vitesse;
    majUiBarre();
  }

  async function lireArticleActuAudio(article) {
    const art = article || {};
    const url = String(art.lien || art.url || '').trim();
    const titre = String(art.titre || 'Article d’actualité').trim();
    if (!url) return;

    // Recliquer sur le même article déjà en lecture arrête la lecture
    if (lectureActive && urlCourante === url) {
      arreterLectureArticleActu();
      return;
    }

    if (typeof window.arreterTutorielAudio === 'function') {
      try { window.arreterTutorielAudio(); } catch (_) {}
    }

    arreterLectureArticleActu();
    const sessionId = ++seqSession;
    lectureActive = true;
    enPause = false;
    urlCourante = url;
    titreCourant = titre;
    texteComplet = '';
    segments = [];
    indexSegment = 0;

    majBoutonsCartes(url);
    majUiBarre('Extraction de l’article complet (sans ouvrir la page)…');

    try {
      const headers = await entetesService();
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 16000);
      const rep = await fetch(API_BASE + '/actu/article/texte', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          url: url,
          titre: titre,
          description: String(art.description || ''),
          source: String(art.source || '')
        }),
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (sessionId !== seqSession || !lectureActive) return;

      const data = await rep.json();
      if (data && data.ok && Array.isArray(data.segments) && data.segments.length > 0) {
        texteComplet = String(data.texte || '');
        segments = data.segments;
      }
    } catch (_) {}

    if (sessionId !== seqSession || !lectureActive) return;

    if (!segments.length) {
      const fallbackTxt = [art.source, art.titre, art.description].filter(Boolean).join('. ').trim();
      texteComplet = fallbackTxt;
      segments = fallbackTxt ? [fallbackTxt] : [];
    }
    if (!segments.length) {
      arreterLectureArticleActu();
      return;
    }

    jouerSegment(0, sessionId);
  }

  window.lireArticleActuAudio = lireArticleActuAudio;
  window.arreterLectureArticleActu = arreterLectureArticleActu;
  window.actuAudioEtat = function () {
    return {
      lectureActive: lectureActive,
      enPause: enPause,
      url: urlCourante,
      titre: titreCourant,
      segment: indexSegment,
      totalSegments: segments.length,
      nbCaracteres: texteComplet.length
    };
  };
})();
