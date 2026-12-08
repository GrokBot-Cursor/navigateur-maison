// ==============================================================================
// Module « Direct TV & Vidéo » (Panneau droit — Design Monochrome N&B)
// - Diffusion directe encapsulée sans sur-impressions : Free TV, Canal+ & YouTube
// - Commandes audio (N&B) + touches magnétoscope (début, ◀◀, ▶/⏸, ■, ▶▶, LIVE)
// - Listes déroulantes filtrées selon l'abonnement (Free TV / Canal+) + gestion ★
// ==============================================================================

(function () {
  'use strict';

  const BASE = 'http://127.0.0.1:9223';
  const CLE_SOURCE = 'nm_lecteur_tv_source_v1';
  const CLE_DERNIERE_CHAINE = 'nm_lecteur_tv_derniere_chaine_v1';
  const CLE_VOLUME = 'nm_lecteur_tv_volume_v1';
  const CLE_MUET = 'nm_lecteur_tv_muet_v1';
  const CLE_CHAINES_PERSO = 'nm_lecteur_tv_chaines_perso_v1';
  const CLE_YT_FAVORIS = 'nm_lecteur_tv_yt_favoris_v1';

  const SVG_SON_FORT = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SVG_SON_FAIBLE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
  const SVG_SON_MUET = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';
  const SVG_PLAY = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
  const SVG_PAUSE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>';

  const $ = (id) => document.getElementById(id);

  async function appelApiTv(methode, chemin, corps) {
    if (typeof window.appelService === 'function') {
      return await window.appelService(methode, chemin, corps);
    }
    const opts = {
      method: methode || 'GET',
      headers: corps ? { 'Content-Type': 'application/json' } : undefined,
      body: corps ? JSON.stringify(corps) : undefined
    };
    const r = await fetch(BASE + chemin, opts);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  }

  // Fallback local vérifié si le service n'a pas encore répondu
  const CHAINES_DEFAUT = [
    { num: 1, nom: 'TF1', oqee_id: 536, canal_id: 312 },
    { num: 2, nom: 'France 2', oqee_id: 270, canal_id: 26 },
    { num: 3, nom: 'France 3', oqee_id: 271, canal_id: 543 },
    { num: 4, nom: 'Canal+', oqee_id: 403, canal_id: 301 },
    { num: 5, nom: 'France 5', oqee_id: 272, canal_id: 545 },
    { num: 6, nom: 'M6', oqee_id: 537, canal_id: 313 },
    { num: 7, nom: 'Arte', oqee_id: 273, canal_id: 154 },
    { num: 8, nom: 'LCP', oqee_id: 294, canal_id: 554 },
    { num: 9, nom: 'W9', oqee_id: 409, canal_id: 296 },
    { num: 10, nom: 'TMC', oqee_id: 517, canal_id: 584 },
    { num: 11, nom: 'TFX', oqee_id: 410, canal_id: 570 },
    { num: 12, nom: 'Gulli', oqee_id: 557, canal_id: 549 },
    { num: 13, nom: 'BFM TV', oqee_id: 429, canal_id: 633 },
    { num: 14, nom: 'France 4', oqee_id: 412, canal_id: 544 },
    { num: 15, nom: 'CNews', oqee_id: 559, canal_id: 480 },
    { num: 16, nom: 'CStar', oqee_id: 558, canal_id: 513 },
    { num: 17, nom: 'LCI', oqee_id: 107, canal_id: 553 },
    { num: 18, nom: 'Franceinfo', oqee_id: 124, canal_id: 0 },
    { num: 20, nom: 'TF1 Séries Films', oqee_id: 843, canal_id: 526 },
    { num: 21, nom: "L'Équipe", oqee_id: 844, canal_id: 451 },
    { num: 22, nom: '6ter', oqee_id: 845, canal_id: 521 },
    { num: 23, nom: 'RMC Story', oqee_id: 846, canal_id: 571 },
    { num: 24, nom: 'RMC Découverte', oqee_id: 847, canal_id: 595 },
    { num: 25, nom: 'RMC Life / Chérie 25', oqee_id: 848, canal_id: 440 },
    { num: 42, nom: 'Canal+ Sport 360', oqee_id: 1101, canal_id: 83 },
    { num: 43, nom: 'Canal+ Foot', oqee_id: 1100, canal_id: 19 },
    { num: 44, nom: 'Canal+ Sport', oqee_id: 614, canal_id: 177 },
    { num: 45, nom: 'Canal+ Box Office', oqee_id: 1164, canal_id: 1074 },
    { num: 46, nom: 'Canal+ Grand Écran', oqee_id: 1079, canal_id: 900 },
    { num: 47, nom: 'Canal+ Cinéma(s)', oqee_id: 613, canal_id: 198 },
    { num: 48, nom: 'Canal+ Docs', oqee_id: 1078, canal_id: 899 }
  ].map((c) => Object.assign({}, c, {
    freetv_url: c.oqee_id ? `https://tv.free.fr/home/channels/${c.oqee_id}/play` : 'https://tv.free.fr/home/channels',
    canal_url: c.canal_id ? `https://www.canalplus.com/live/?channel=${c.canal_id}` : 'https://www.canalplus.com/live/'
  }));

  const YOUTUBE_DEFAUT = [
    { id: 'yt_def_f24', nom: 'France 24', ref: 'channel:UCCCPCZNChQdGa9EkATeye4g' },
    { id: 'yt_def_euro', nom: 'Euronews', ref: 'channel:UCW2QcKZiU8aUGg4yxCIditg' },
    { id: 'yt_def_bfm', nom: 'BFM TV', ref: 'channel:UCXwDLMDV86ldKoFVc_g8P0g' }
  ];

  const PLUTO_DEFAUT = [
    { id_pluto: '62f3e4bc08f5ec000744f552', num: 1, nom: 'Alerte Cobra', pluto_url: 'https://pluto.tv/fr/live-tv/alerte-cobra-fr', url: 'https://pluto.tv/fr/live-tv/alerte-cobra-fr', plateforme: 'pluto' }
  ];

  const RAKUTEN_DEFAUT = [
    { id_rakuten: 'top-movies-rakuten-tv', num: 0, nom: 'Top Films - Rakuten TV', rakuten_url: 'https://www.rakuten.tv/fr/live_channels/top-movies-rakuten-tv', url: 'https://www.rakuten.tv/fr/live_channels/top-movies-rakuten-tv', plateforme: 'rakuten' }
  ];

  let catalogueFreeTv = CHAINES_DEFAUT.slice();
  let catalogueCanal = CHAINES_DEFAUT.slice();
  let cataloguePluto = PLUTO_DEFAUT.slice();
  let catalogueRakuten = RAKUTEN_DEFAUT.slice();
  // Ligue 1+ et Molotov : listes rafraîchissables (chargées par le service ; vides tant que non reçues)
  const LIGUE1_DEFAUT = [
    { id_ligue1: 'live', num: 0, nom: 'Ligue 1+ Live', ligue1_url: 'https://plus.ligue1.com/home#livenow', url: 'https://plus.ligue1.com/home#livenow', plateforme: 'ligue1' }
  ];
  const MOLOTOV_DEFAUT = [];
  const PLEX_DEFAUT = [];
  let catalogueLigue1 = LIGUE1_DEFAUT.slice();
  let catalogueMolotov = MOLOTOV_DEFAUT.slice();
  let cataloguePlex = PLEX_DEFAUT.slice();
  const PLATS_LISTE_SIMPLE = ['rakuten', 'ligue1', 'molotov', 'plex'];
  let chainesPerso = [];
  let ytFavoris = YOUTUBE_DEFAUT.slice();
  let derniersDroits = null;

  let sourceActive = 'freetv';
  let sourceTvPreferee = 'freetv';
  let chaineCourante = null;
  let urlCouranteBrute = '';
  let titreCourant = '';
  let lecteurActif = false;
  let enPause = false;

  let castEtat = { actif: false, sink_name: '', sink_id: '', url: '', titre: '', visible: false };
  let castAppareils = [];
  let castRechercheEnCours = false;

  let volumeCourant = 80;
  let dernierVolumeNonNul = 80;
  let estMuet = false;
  let timerAudioCdp = null;
  let timerBouclierClic = null;
  let seqCmdTransport = 0;
  const attentesAckCmd = new Map();
  let timersEncapCdp = [];
  let encapValideeUrl = '';
  let encapEnCours = false;

  window.addEventListener('message', (ev) => {
    const d = ev && ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'nm_ltv_cmd_ack' && d.reqId && attentesAckCmd.has(d.reqId)) {
      const resolver = attentesAckCmd.get(d.reqId);
      attentesAckCmd.delete(d.reqId);
      try { resolver(d); } catch (_) {}
    }
  });

  function lireLocal(cle, def) {
    try {
      const v = localStorage.getItem(cle);
      return v ? JSON.parse(v) : def;
    } catch (_) {
      return def;
    }
  }

  function sauverLocal(cle, val) {
    try { localStorage.setItem(cle, JSON.stringify(val)); } catch (_) {}
  }

  function chargerPreferencesLocales() {
    const sInit = lireLocal(CLE_SOURCE, 'freetv');
    if (['freetv', 'canalplus', 'pluto', 'rakuten', 'molotov', 'plex', 'youtube'].includes(sInit)) {
      sourceActive = sInit;
      if (sInit === 'canalplus' || sInit === 'freetv') sourceTvPreferee = sInit;
    }

    const cpInit = lireLocal(CLE_CHAINES_PERSO, []);
    if (Array.isArray(cpInit)) {
      chainesPerso = cpInit.filter((x) => x && x.nom && (x.freetv_url || x.canal_url || x.url_custom));
    }

    const ytInit = lireLocal(CLE_YT_FAVORIS, null);
    if (Array.isArray(ytInit) && ytInit.length > 0) {
      ytFavoris = ytInit.filter((x) => x && x.nom && x.ref).map((x) => ({ id: x.id, nom: x.nom, ref: x.ref }));
    } else {
      ytFavoris = YOUTUBE_DEFAUT.map((x) => Object.assign({}, x));
    }

    chaineCourante = lireLocal(CLE_DERNIERE_CHAINE, catalogueFreeTv[0]);

    const volInit = Number(lireLocal(CLE_VOLUME, 80));
    if (Number.isFinite(volInit)) {
      volumeCourant = Math.max(0, Math.min(100, Math.round(volInit)));
    }
    dernierVolumeNonNul = volumeCourant > 0 ? volumeCourant : 80;
    estMuet = Boolean(lireLocal(CLE_MUET, false)) || volumeCourant === 0;
  }

  chargerPreferencesLocales();

  function normNom(s) {
    return String(s || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();
  }

  function cleChaine(ch) {
    if (!ch) return '';
    if (ch.id_perso) return String(ch.id_perso);
    if (ch.id_pluto) return 'pluto:' + String(ch.id_pluto);
    if (ch.id_rakuten) return 'rakuten:' + String(ch.id_rakuten);
    if (ch.id_ligue1) return 'ligue1:' + String(ch.id_ligue1);
    if (ch.id_molotov) return 'molotov:' + String(ch.id_molotov);
    if (ch.id_plex) return 'plex:' + String(ch.id_plex);
    return String(ch.num || ch.oqee_id || ch.canal_id || ch.nom || '');
  }

  function catalogueSource(srcOpt) {
    const src = String(srcOpt || (sourceActive === 'youtube' ? sourceTvPreferee : sourceActive) || 'freetv').toLowerCase();
    if (src.includes('pluto')) return cataloguePluto;
    if (src.includes('rakuten')) return catalogueRakuten;
    if (src.includes('ligue1')) return catalogueLigue1;
    if (src.includes('molotov')) return catalogueMolotov;
    if (src.includes('plex')) return cataloguePlex;
    return src.includes('canal') ? catalogueCanal : catalogueFreeTv;
  }

  function toutesLesChaines(srcOpt) {
    const src = String(srcOpt || (sourceActive === 'youtube' ? sourceTvPreferee : sourceActive) || 'freetv').toLowerCase();
    const base = catalogueSource(src);
    return (src.includes('pluto') || src.includes('rakuten') || src.includes('ligue1') || src.includes('molotov') || src.includes('plex')) ? base : base.concat(chainesPerso);
  }

  function urlChainePourSource(ch, srcOpt) {
    if (!ch) return 'https://tv.free.fr/home/channels/536/play';
    const src = String(srcOpt || sourceActive || 'freetv').toLowerCase();
    if (src.includes('pluto')) return ch.pluto_url || ch.url || 'https://pluto.tv/fr/live-tv';
    if (src.includes('rakuten')) return ch.rakuten_url || ch.url || 'https://www.rakuten.tv/fr/live_channels/top-movies-rakuten-tv';
    if (src.includes('ligue1')) return ch.ligue1_url || ch.url || 'https://plus.ligue1.com/home#livenow';
    if (src.includes('molotov')) return ch.molotov_url || ch.url || 'https://app.molotov.tv/p/live-tv';
    if (src.includes('plex')) return ch.plex_url || ch.url || 'https://app.plex.tv/desktop#!/live-tv';
    if (src.includes('canal')) return ch.canal_url || ch.freetv_url || 'https://www.canalplus.com/live/';
    return ch.freetv_url || ch.canal_url || 'https://tv.free.fr/home/channels/536/play';
  }

  function trouverChaineParCle(cle, srcOpt) {
    const k = String(cle || '');
    return toutesLesChaines(srcOpt).find((x) => cleChaine(x) === k) || null;
  }

  function trouverChaineDansCatalogue(nom, num, srcOpt) {
    const liste = toutesLesChaines(srcOpt);
    const n = normNom(nom);
    if (n) {
      let c = liste.find((x) => normNom(x.nom) === n);
      if (c) return c;
      c = liste.find((x) => {
        const xn = normNom(x.nom);
        return xn && (xn.includes(n) || n.includes(xn));
      });
      if (c) return c;
    }
    if (num) {
      const c = liste.find((x) => Number(x.num) === Number(num));
      if (c) return c;
    }
    return null;
  }

  function ajouterParamEmbed(url) {
    if (!url || !/^https?:/i.test(url)) return url;
    if (url.includes('youtube.com/embed/') || url.includes('youtube-nocookie.com/embed/')) return url;
    if (/plus\.ligue1\.com|molotov\.tv|plex\.tv|:32400\//i.test(url) || url.includes('#!/')) return url;
    if (url.includes('nm_embed=1')) return url;
    const base = url.split('#')[0];
    return base + '#nm_embed=1';
  }

  function extraireIdYoutube(saisie) {
    const s = String(saisie || '').trim();
    if (!s) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const patterns = [
      /[?&]v=([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = s.match(patterns[i]);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function majStatut(texte) {
    const el = $('ltv-statut');
    if (el) el.textContent = texte || 'Prêt';
  }

  function majBoutonPlayPause() {
    const btn = $('btn-ltv-playpause');
    if (!btn) return;
    btn.innerHTML = enPause ? SVG_PLAY : SVG_PAUSE;
    btn.classList.toggle('actif', enPause);
    btn.setAttribute('aria-pressed', enPause ? 'true' : 'false');
    btn.title = enPause ? 'Reprendre la lecture' : 'Mettre en pause';
  }

  function majInterfaceAudio() {
    const btnMuet = $('btn-ltv-muet');
    const range = $('ltv-vol-range');
    const valEl = $('ltv-vol-valeur');
    const muetEffectif = Boolean(estMuet) || volumeCourant === 0;
    const pct = muetEffectif ? 0 : volumeCourant;

    if (btnMuet) {
      btnMuet.classList.toggle('est-muet', muetEffectif);
      btnMuet.setAttribute('aria-pressed', muetEffectif ? 'true' : 'false');
      btnMuet.innerHTML = muetEffectif ? SVG_SON_MUET : (volumeCourant < 45 ? SVG_SON_FAIBLE : SVG_SON_FORT);
      btnMuet.title = muetEffectif ? 'Rétablir le son' : 'Couper le son (Muet)';
    }
    if (range) {
      range.value = String(pct);
      range.style.setProperty('--ltv-vol-pct', pct + '%');
    }
    if (valEl) {
      valEl.textContent = muetEffectif ? 'Muet' : `${volumeCourant} %`;
      valEl.classList.toggle('est-muet', muetEffectif);
    }
  }

  function envoyerAudioBackend() {
    const muetEffectif = Boolean(estMuet) || volumeCourant === 0;
    const iframe = $('lecteur-tv-iframe');
    appelApiTv('POST', '/guidetv/lecteur/audio', {
      volume: volumeCourant,
      muted: muetEffectif,
      plateforme: sourceActive,
      url: (iframe && iframe.src) ? iframe.src : ''
    }).catch(() => {});
  }

  function envoyerAudioIframe(immediat) {
    const iframe = $('lecteur-tv-iframe');
    if (!iframe || !lecteurActif || iframe.hidden || !iframe.src || iframe.src === 'about:blank') {
      return;
    }
    const muetEffectif = Boolean(estMuet) || volumeCourant === 0;

    try {
      if (iframe.contentWindow) {
        if (sourceActive === 'youtube' || iframe.src.includes('youtube.com/embed')) {
          iframe.contentWindow.postMessage(JSON.stringify({
            event: 'command',
            func: 'setVolume',
            args: [volumeCourant]
          }), '*');
          iframe.contentWindow.postMessage(JSON.stringify({
            event: 'command',
            func: muetEffectif ? 'mute' : 'unMute',
            args: []
          }), '*');
        }
        iframe.contentWindow.postMessage({
          type: 'nm_ltv_audio',
          volume: volumeCourant,
          muted: muetEffectif
        }, '*');
      }
    } catch (_) {}

    clearTimeout(timerAudioCdp);
    if (immediat) {
      envoyerAudioBackend();
    } else {
      timerAudioCdp = setTimeout(envoyerAudioBackend, 120);
    }
  }

  function definirVolume(val, immediat) {
    const num = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
    volumeCourant = num;
    if (num > 0) {
      dernierVolumeNonNul = num;
      estMuet = false;
    } else {
      estMuet = true;
    }
    sauverLocal(CLE_VOLUME, volumeCourant);
    sauverLocal(CLE_MUET, estMuet);
    majInterfaceAudio();
    envoyerAudioIframe(Boolean(immediat));
    return { volume: volumeCourant, muted: estMuet };
  }

  function basculerMuet() {
    estMuet = !estMuet;
    if (!estMuet && volumeCourant === 0) {
      volumeCourant = dernierVolumeNonNul || 50;
      sauverLocal(CLE_VOLUME, volumeCourant);
    }
    sauverLocal(CLE_MUET, estMuet);
    majInterfaceAudio();
    envoyerAudioIframe(true);
    return { volume: volumeCourant, muted: estMuet };
  }

  function ajusterVolume(delta) {
    const base = (estMuet && delta > 0) ? 0 : volumeCourant;
    return definirVolume(base + delta, true);
  }

  // ---- Commandes magnétoscope (Début du programme, ◀◀, ▶/⏸, ■, ▶▶, LIVE) ----
  function attendreAckIframe(reqId, delaiMs) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        attentesAckCmd.delete(reqId);
        resolve(null);
      }, delaiMs || 450);
      attentesAckCmd.set(reqId, (ack) => {
        clearTimeout(timer);
        resolve(ack || null);
      });
    });
  }

  async function envoyerCommandeTransport(action, secondes) {
    const act = String(action || '').trim().toLowerCase();
    if (!act) return { ok: false };
    if (act === 'stop') {
      couperLecteur();
      return { ok: true, action: 'stop' };
    }

    const iframe = $('lecteur-tv-iframe');
    if (!iframe || !lecteurActif || iframe.hidden || !iframe.src || iframe.src === 'about:blank') {
      // Si l'écran est en veille et l'utilisateur appuie sur Lecture/Direct, relancer le dernier flux
      if (act === 'playpause' || act === 'play' || act === 'live') {
        const btnV = $('btn-ltv-veille-lancer');
        if (btnV) btnV.click();
      }
      return { ok: false, enVeille: true };
    }

    const sec = Math.max(5, Math.min(600, Number(secondes) || 30));
    // Résoudre l'action binaire explicite ('play' ou 'pause') pour éviter toute double bascule
    const actionEffective = (act === 'playpause') ? (enPause ? 'play' : 'pause') : act;
    const estYtEmbed = (sourceActive === 'youtube' || iframe.src.includes('youtube.com/embed') || iframe.src.includes('youtube-nocookie.com/embed'));
    const reqId = 'ltv_' + Date.now() + '_' + (++seqCmdTransport);

    if (actionEffective === 'pause') {
      enPause = true;
      majBoutonPlayPause();
    } else if (actionEffective === 'play' || actionEffective === 'start_over' || actionEffective === 'live') {
      enPause = false;
      majBoutonPlayPause();
    }

    const libellesAction = {
      start_over: 'Remise au début du programme…',
      rewind: `Retour rapide (-${sec} s)…`,
      forward: `Avance rapide (+${sec} s)…`,
      live: 'Retour au direct…',
      pause: 'Mise en pause…',
      play: 'Reprise de la lecture…'
    };
    if (libellesAction[actionEffective]) majStatut(libellesAction[actionEffective]);

    // 1. Couche instantanée postMessage
    let promAck = null;
    try {
      if (iframe.contentWindow) {
        if (estYtEmbed) {
          if (actionEffective === 'pause') {
            iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
          } else if (actionEffective === 'play') {
            iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
          } else if (actionEffective === 'start_over') {
            iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [0, true] }), '*');
            iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
          }
        } else {
          promAck = attendreAckIframe(reqId, 480);
          iframe.contentWindow.postMessage({
            type: 'nm_ltv_cmd',
            reqId: reqId,
            action: actionEffective,
            secondes: sec
          }, '*');
        }
      }
    } catch (_) {}

    if (promAck) {
      const ack = await promAck;
      if (ack && ack.ok) {
        if (typeof ack.paused === 'boolean') {
          enPause = ack.paused;
          majBoutonPlayPause();
        }
        if (ack.detail) majStatut(ack.detail);
        setTimeout(() => {
          if (lecteurActif) majStatut(enPause ? `En pause · ${titreCourant}` : titreCourant);
        }, 900);
        return { ok: true, via: 'postMessage', resultat: ack };
      }
    }

    // 2. Couche garantie CDP OOPIF côté backend (si userscript n'a pas pu agir ou sur YouTube embed)
    try {
      const data = await appelApiTv('POST', '/guidetv/lecteur/commande', {
        action: actionEffective,
        secondes: sec,
        plateforme: sourceActive,
        url: iframe.src || ''
      });
      if (data && data.resultat && typeof data.resultat.paused === 'boolean') {
        enPause = data.resultat.paused;
        majBoutonPlayPause();
      }
      if (data && data.resultat && data.resultat.detail) {
        majStatut(data.resultat.detail);
      } else if (data && !data.ok) {
        majStatut('Commande non disponible sur ce flux');
      }
      setTimeout(() => {
        if (lecteurActif) majStatut(enPause ? `En pause · ${titreCourant}` : titreCourant);
      }, 1100);
      return data;
    } catch (_) {
      setTimeout(() => {
        if (lecteurActif) majStatut(enPause ? `En pause · ${titreCourant}` : titreCourant);
      }, 900);
      return { ok: false };
    }
  }

  function synchroniserBoutonsGuideTv() {
    document.querySelectorAll('.btn-tv-source-toggle').forEach((b) => {
      const src = b.dataset.sourceTv || sourceTvPreferee;
      b.textContent = src === 'canalplus' ? 'Canal+' : 'FreeTV';
      b.classList.toggle('est-canal', src === 'canalplus');
    });
  }

  function appliquerInterfaceSource() {
    document.querySelectorAll('.ltv-src-btn').forEach((btn) => {
      btn.classList.toggle('actif', btn.dataset.ltvSrc === sourceActive);
    });
    const ctrlTv = $('ltv-controles-tv');
    const ctrlYt = $('ltv-controles-yt');
    const btnFavTv = $('btn-ltv-favori-tv');
    const tiroirFavTv = $('ltv-tiroir-favoris-tv');
    const estPlatFast = (sourceActive === 'pluto' || sourceActive === 'rakuten' || sourceActive === 'ligue1' || sourceActive === 'molotov' || sourceActive === 'plex');
    const btnActuLive = $('btn-ltv-actualiser-live');
    if (btnActuLive) btnActuLive.hidden = !(sourceActive === 'ligue1' || sourceActive === 'molotov' || sourceActive === 'plex');
    if (ctrlTv) ctrlTv.hidden = (sourceActive === 'youtube');
    if (ctrlYt) ctrlYt.hidden = (sourceActive !== 'youtube');
    if (btnFavTv) btnFavTv.hidden = estPlatFast;
    if (estPlatFast && tiroirFavTv) tiroirFavTv.hidden = true;
    if (sourceActive !== 'youtube') {
      remplirSelect();
    }
    synchroniserBoutonsGuideTv();
  }

  function majResumeDroits(droits) {
    if (droits) derniersDroits = droits;
    const el = $('ltv-droits-resume');
    if (!el) return;
    if (!derniersDroits || !derniersDroits.ok) {
      el.textContent = 'Chaînes non encore vérifiées · clique ci-dessous pour filtrer selon ton abonnement.';
      return;
    }
    const parts = [];
    if (derniersDroits.freetv_ok) parts.push(`Free TV : ${derniersDroits.freetv_nb} incl. (${derniersDroits.freetv_masquees} masquées)`);
    if (derniersDroits.canal_ok) parts.push(`Canal+ : ${derniersDroits.canal_nb} incl. (${derniersDroits.canal_masquees} masquées)`);
    el.textContent = parts.join(' · ') || 'Chaînes vérifiées';
  }

  // ---- Gestion ★ TV : liste déroulante + chaînes personnalisées ----
  function majEtatEtoileTv() {
    const sel = $('ltv-select-chaine');
    const btnEtoile = $('btn-ltv-favori-tv');
    const tiroir = $('ltv-tiroir-favoris-tv');
    const cle = sel ? String(sel.value) : (chaineCourante ? cleChaine(chaineCourante) : '1');
    const ch = trouverChaineParCle(cle);

    if (btnEtoile) {
      const actif = Boolean((ch && ch.perso) || (tiroir && !tiroir.hidden));
      btnEtoile.classList.toggle('est-fav', actif);
      btnEtoile.textContent = '★';
    }
  }

  function rendreListeChainesPerso() {
    const cont = $('ltv-perso-liste');
    if (!cont) return;
    if (!chainesPerso.length) {
      cont.innerHTML = '<div class="doux petit" style="font-size:10px;">Aucune chaîne personnalisée ajoutée.</div>';
      return;
    }
    cont.innerHTML = '';
    chainesPerso.forEach((ch) => {
      const k = cleChaine(ch);
      const row = document.createElement('div');
      row.className = 'ltv-perso-item';

      const span = document.createElement('span');
      span.className = 'ltv-perso-item-nom';
      span.textContent = ch.nom;
      span.title = ch.freetv_url || ch.canal_url || '';

      const btns = document.createElement('div');
      btns.className = 'ltv-perso-item-btns';

      const bDel = document.createElement('button');
      bDel.type = 'button';
      bDel.className = 'ltv-perso-mini-btn';
      bDel.textContent = '×';
      bDel.title = 'Supprimer de la liste déroulante';
      bDel.addEventListener('click', () => supprimerChainePerso(k));

      btns.appendChild(bDel);
      row.appendChild(span);
      row.appendChild(btns);
      cont.appendChild(row);
    });
  }

  function remplirSelect() {
    const liste = toutesLesChaines();
    const sel = $('ltv-select-chaine');
    const valeurPrecedente = sel ? sel.value : '';

    if (sel) {
      sel.innerHTML = '';
      let selectionFaite = false;
      liste.forEach((ch) => {
        const k = cleChaine(ch);
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = ch.perso
          ? `★ ${ch.nom}`
          : (PLATS_LISTE_SIMPLE.includes(sourceActive)
            ? ch.nom
            : `${ch.num ? ch.num + '. ' : ''}${ch.nom}`);
        if (ch.programme) opt.title = ch.programme;
        if (
          (chaineCourante && (cleChaine(chaineCourante) === k || ((sourceActive === 'freetv' || sourceActive === 'canalplus') && normNom(ch.nom) === normNom(chaineCourante.nom))))
          || (valeurPrecedente && valeurPrecedente === k)
        ) {
          opt.selected = true;
          selectionFaite = true;
        }
        sel.appendChild(opt);
      });
      if (!selectionFaite && sel.options.length > 0) {
        sel.options[0].selected = true;
      }
    }

    rendreListeChainesPerso();
    majEtatEtoileTv();
    majResumeDroits();
  }

  function ajouterChainePerso(nomBrut, urlOuIdBrut) {
    const nom = String(nomBrut || '').trim();
    const cible = String(urlOuIdBrut || '').trim();
    if (!nom || !cible) return null;

    const idPerso = 'perso_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    let oqeeId = 0;
    let canalId = 0;
    let freetvUrl = '';
    let canalUrl = '';

    if (/^\d+$/.test(cible)) {
      oqeeId = Number(cible);
      freetvUrl = `https://tv.free.fr/home/channels/${oqeeId}/play`;
      canalUrl = freetvUrl;
    } else if (/canalplus\.com/i.test(cible)) {
      const mC = cible.match(/[?&]channel=(\d+)/);
      canalId = mC ? Number(mC[1]) : 0;
      canalUrl = cible;
      freetvUrl = cible;
    } else if (/tv\.free\.fr|oqee\.tv/i.test(cible)) {
      const mF = cible.match(/channels?\/(\d+)/);
      oqeeId = mF ? Number(mF[1]) : 0;
      freetvUrl = cible;
      canalUrl = cible;
    } else {
      const urlClean = /^https?:/i.test(cible) ? cible : 'https://' + cible;
      freetvUrl = urlClean;
      canalUrl = urlClean;
    }

    const nouvelle = {
      id_perso: idPerso,
      num: 0,
      nom: nom,
      oqee_id: oqeeId,
      canal_id: canalId,
      freetv_url: freetvUrl,
      canal_url: canalUrl,
      perso: true
    };

    chainesPerso.push(nouvelle);
    sauverLocal(CLE_CHAINES_PERSO, chainesPerso);

    remplirSelect();
    const sel = $('ltv-select-chaine');
    if (sel) sel.value = idPerso;
    majEtatEtoileTv();
    return nouvelle;
  }

  function supprimerChainePerso(idPerso) {
    const k = String(idPerso || '');
    chainesPerso = chainesPerso.filter((c) => cleChaine(c) !== k);
    sauverLocal(CLE_CHAINES_PERSO, chainesPerso);
    remplirSelect();
  }

  // ---- Gestion ★ YouTube : liste déroulante uniquement ----
  function majEtatEtoileYt() {
    const sel = $('ltv-select-yt');
    const btnEtoile = $('btn-ltv-favori-yt');
    const curId = sel ? sel.value : '';
    const item = ytFavoris.find((x) => x.id === curId) || ytFavoris[0] || null;

    if (btnEtoile) {
      btnEtoile.classList.toggle('est-fav', Boolean(item));
      btnEtoile.textContent = item ? '★' : '☆';
    }
  }

  function remplirSelectYouTube() {
    const sel = $('ltv-select-yt');
    const prev = sel ? sel.value : '';
    if (sel) {
      sel.innerHTML = '';
      ytFavoris.forEach((yt, idx) => {
        const opt = document.createElement('option');
        opt.value = yt.id;
        opt.textContent = yt.nom;
        if ((prev && prev === yt.id) || (!prev && idx === 0)) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    const listeTiroir = $('ltv-yt-fav-liste');
    if (listeTiroir) {
      listeTiroir.innerHTML = '';
      ytFavoris.forEach((yt) => {
        const row = document.createElement('div');
        row.className = 'ltv-perso-item';

        const span = document.createElement('span');
        span.className = 'ltv-perso-item-nom';
        span.textContent = yt.nom;
        span.title = yt.ref;

        const btns = document.createElement('div');
        btns.className = 'ltv-perso-item-btns';

        const bDel = document.createElement('button');
        bDel.type = 'button';
        bDel.className = 'ltv-perso-mini-btn';
        bDel.textContent = '×';
        bDel.title = 'Supprimer de la liste déroulante';
        bDel.addEventListener('click', () => {
          ytFavoris = ytFavoris.filter((x) => x.id !== yt.id);
          sauverLocal(CLE_YT_FAVORIS, ytFavoris);
          remplirSelectYouTube();
        });

        btns.appendChild(bDel);
        row.appendChild(span);
        row.appendChild(btns);
        listeTiroir.appendChild(row);
      });
    }

    majEtatEtoileYt();
  }

  function ajouterYoutubeFavori(nomBrut, refBrute) {
    const nom = String(nomBrut || '').trim();
    const ref = String(refBrute || '').trim();
    if (!nom || !ref) return null;
    const item = {
      id: 'yt_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      nom: nom,
      ref: ref
    };
    ytFavoris.push(item);
    sauverLocal(CLE_YT_FAVORIS, ytFavoris);
    remplirSelectYouTube();
    const sel = $('ltv-select-yt');
    if (sel) sel.value = item.id;
    majEtatEtoileYt();
    return item;
  }

  function annulerTimersEncapsulation() {
    while (timersEncapCdp.length) {
      clearTimeout(timersEncapCdp.pop());
    }
  }

  function declencherEncapsulationCdp(plateforme, url, passeUnique) {
    if (!url || !/(tv\.free\.fr|oqee\.tv|canalplus\.com|pluto\.tv|rakuten\.tv|plus\.ligue1\.com|molotov\.tv|plex\.tv|:32400\/|youtube\.com\/embed|youtube-nocookie\.com\/embed)/i.test(url)) return;
    if (encapValideeUrl === url && passeUnique) return;

    const estPlatSpa = (plateforme === 'pluto' || plateforme === 'rakuten' || plateforme === 'ligue1' || plateforme === 'molotov' || plateforme === 'plex' || /pluto\.tv|rakuten\.tv|ligue1\.com|molotov\.tv|plex\.tv|:32400\//i.test(url));
    const appeler = async () => {
      if (!lecteurActif || encapValideeUrl === url || encapEnCours) return;
      encapEnCours = true;
      try {
        const rep = await appelApiTv('POST', '/guidetv/lecteur/encapsuler-iframe', {
          plateforme: plateforme,
          url: url
        });
        if (!estPlatSpa && rep && rep.ok && rep.resultat && rep.resultat.video && rep.resultat.playing) {
          encapValideeUrl = url;
          annulerTimersEncapsulation();
        }
      } catch (_) {} finally {
        encapEnCours = false;
      }
    };

    if (passeUnique) {
      timersEncapCdp.push(setTimeout(appeler, 250));
      return;
    }

    annulerTimersEncapsulation();
    encapValideeUrl = '';
    (estPlatSpa ? [900, 3200, 6200] : [900, 2300, 4500, 6800]).forEach((delai) => {
      timersEncapCdp.push(setTimeout(appeler, delai));
    });
  }

  async function activerRegleRefererYouTube() {
    // Fournit un en-tête Referer HTTP valide depuis la page chrome-extension:// pour éviter l'erreur 153 sur YouTube Embed
    if (typeof chrome === 'undefined' || !chrome.declarativeNetRequest || !chrome.tabs) return;
    try {
      const tab = await chrome.tabs.getCurrent();
      if (!tab || !tab.id) return;
      await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [99887],
        addRules: [{
          id: 99887,
          priority: 25,
          action: {
            type: 'modifyHeaders',
            requestHeaders: [
              { header: 'Referer', operation: 'set', value: BASE + '/' }
            ]
          },
          condition: {
            tabIds: [tab.id],
            urlFilter: '||youtube.com/embed/',
            resourceTypes: ['sub_frame']
          }
        }]
      });
    } catch (_) {}
  }

  async function chargerUrlDansEcran(urlFinale, titre, plateforme, urlExterne) {
    const iframe = $('lecteur-tv-iframe');
    const veille = $('ltv-veille');
    const bouclier = $('ltv-ecran-bouclier');
    if (!iframe) return;

    if (plateforme === 'youtube') {
      await activerRegleRefererYouTube();
    }
    if (typeof window.activerRegleEncapsulationBrowser === 'function') {
      await window.activerRegleEncapsulationBrowser().catch(() => {});
    }
    if (typeof window.preparerCookiesPourIframe === 'function') {
      await window.preparerCookiesPourIframe(urlFinale).catch(() => {});
    }

    if (veille) veille.hidden = true;
    iframe.hidden = false;
    if (bouclier) bouclier.hidden = false;
    // Anti frame-busting pour Ligue 1+ : sandbox sans allow-top-navigation ni allow-popups
    // empêche le site de remplacer la page d'accueil (top.location) ou d'ouvrir un onglet.
    if (plateforme === 'ligue1' || /ligue1\.com/i.test(urlFinale || '')) {
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
    } else {
      iframe.removeAttribute('sandbox');
    }
    iframe.src = urlFinale;
    lecteurActif = true;
    enPause = false;
    majBoutonPlayPause();
    urlCouranteBrute = urlExterne || urlFinale.split('#')[0];
    titreCourant = titre || 'Direct TV';
    majStatut(titreCourant);
    remplirSelect();

    encapValideeUrl = '';
    iframe.onload = () => {
      declencherEncapsulationCdp(plateforme, urlFinale, true);
      envoyerAudioIframe(true);
    };
    declencherEncapsulationCdp(plateforme, urlFinale, false);
    if (plateforme === 'pluto' || plateforme === 'rakuten' || plateforme === 'ligue1' || plateforme === 'molotov' || plateforme === 'plex') {
      setTimeout(() => envoyerAudioIframe(true), 3800);
      setTimeout(() => envoyerAudioIframe(true), 6800);
    } else {
      setTimeout(() => envoyerAudioIframe(true), 1200);
      setTimeout(() => envoyerAudioIframe(true), 3200);
    }
  }

  function revelerPanneauDroitEtLecteur() {
    document.documentElement.classList.remove('sans-droite');
    const boite = $('boite-lecteur-tv');
    if (boite) {
      boite.hidden = false;
      boite.style.display = '';
      if (boite.classList.contains('widget-compact') && !boite.dataset.tailleForcee) {
        boite.classList.remove('widget-compact');
      }
      const droite = $('droite');
      if (droite) droite.scrollTo({ top: Math.max(0, boite.offsetTop - 12), behavior: 'smooth' });
    }
  }

  async function lireChaine(opts, numOpt, platOpt) {
    const params = (opts && typeof opts === 'object')
      ? opts
      : { nom: opts, num: numOpt, plateforme: platOpt };
    const plat = (params.plateforme || (sourceActive === 'youtube' ? sourceTvPreferee : sourceActive) || 'freetv').toLowerCase();
    const plateformeNormalisee = plat.includes('pluto')
      ? 'pluto'
      : (plat.includes('rakuten')
        ? 'rakuten'
        : (plat.includes('ligue1')
          ? 'ligue1'
          : (plat.includes('molotov')
            ? 'molotov'
            : (plat.includes('plex')
              ? 'plex'
              : (plat.includes('canal') ? 'canalplus' : 'freetv')))));

    sourceActive = plateformeNormalisee;
    if (plateformeNormalisee === 'freetv' || plateformeNormalisee === 'canalplus') {
      sourceTvPreferee = plateformeNormalisee;
    }
    sauverLocal(CLE_SOURCE, sourceActive);
    appliquerInterfaceSource();
    revelerPanneauDroitEtLecteur();

    const nom = params.nom || (chaineCourante && chaineCourante.nom) || (plateformeNormalisee === 'rakuten' ? 'Top Films - Rakuten TV' : 'TF1');
    const num = Number(params.num || (chaineCourante && chaineCourante.num) || 0);
    majStatut(`Chargement ${nom}…`);

    // Cas direct d'une chaîne personnalisée avec URL explicite
    if (params.id_perso || (params.freetv_url && params.id_perso)) {
      const chPerso = trouverChaineParCle(params.id_perso) || params;
      chaineCourante = chPerso;
      sauverLocal(CLE_DERNIERE_CHAINE, chaineCourante);
      const uDirect = plateformeNormalisee === 'canalplus' ? (chPerso.canal_url || chPerso.freetv_url) : (chPerso.freetv_url || chPerso.canal_url);
      await chargerUrlDansEcran(ajouterParamEmbed(uDirect), `${chPerso.nom} · Perso`, plateformeNormalisee, uDirect);
      if (castEtat.actif && castEtat.sink_name) {
        lancerCastSurAppareil(castEtat.sink_name, false, { url: uDirect, titre: `${chPerso.nom} · Perso`, plateforme: plateformeNormalisee });
      }
      return;
    }

    const chCat = trouverChaineDansCatalogue(nom, num, plateformeNormalisee);
    if (plateformeNormalisee === 'ligue1' || plateformeNormalisee === 'molotov' || plateformeNormalisee === 'plex') {
      const estL1 = plateformeNormalisee === 'ligue1';
      const estPlex = plateformeNormalisee === 'plex';
      const urlDefautExt = estL1
        ? 'https://plus.ligue1.com/home#livenow'
        : (estPlex ? 'https://app.plex.tv/desktop#!/live-tv' : 'https://app.molotov.tv/p/live-tv');
      const urlExt = params.url
        || (estL1
          ? (params.ligue1_url || (chCat && (chCat.ligue1_url || chCat.url)))
          : (estPlex
            ? (params.plex_url || (chCat && (chCat.plex_url || chCat.url)))
            : (params.molotov_url || (chCat && (chCat.molotov_url || chCat.url)))))
        || urlDefautExt;
      chaineCourante = Object.assign({}, chCat || {}, {
        num: 0,
        nom: (chCat && chCat.nom) || nom,
        id_ligue1: estL1 ? ((chCat && chCat.id_ligue1) || params.id_ligue1 || '') : '',
        id_molotov: (!estL1 && !estPlex) ? ((chCat && chCat.id_molotov) || params.id_molotov || '') : '',
        id_plex: estPlex ? ((chCat && chCat.id_plex) || params.id_plex || '') : '',
        url: urlExt,
        ligue1_url: estL1 ? urlExt : '',
        molotov_url: (!estL1 && !estPlex) ? urlExt : '',
        plex_url: estPlex ? urlExt : '',
        plateforme: plateformeNormalisee
      });
      sauverLocal(CLE_DERNIERE_CHAINE, chaineCourante);
      const libExt = `${chaineCourante.nom} · ${estL1 ? 'Ligue 1+' : (estPlex ? 'Plex Live' : 'Molotov')}`;
      await chargerUrlDansEcran(ajouterParamEmbed(urlExt), libExt, plateformeNormalisee, urlExt);
      if (castEtat.actif && castEtat.sink_name) {
        lancerCastSurAppareil(castEtat.sink_name, false, { url: urlExt, titre: libExt, plateforme: plateformeNormalisee });
      }
      return;
    }
    if (plateformeNormalisee === 'pluto' || plateformeNormalisee === 'rakuten') {
      let urlDirecte = params.url
        || (plateformeNormalisee === 'pluto' ? (params.pluto_url || (chCat && (chCat.pluto_url || chCat.url))) : (params.rakuten_url || (chCat && (chCat.rakuten_url || chCat.url))));
      if (!urlDirecte) {
        try {
          const repFast = await appelApiTv('POST', '/guidetv/lecteur/resoudre', {
            chaine: nom,
            num: num,
            plateforme: plateformeNormalisee,
            titre: params.titre || ''
          });
          if (repFast && repFast.ok && repFast.url) urlDirecte = repFast.url;
        } catch (_) {}
      }
      if (!urlDirecte) {
        urlDirecte = plateformeNormalisee === 'pluto'
          ? 'https://pluto.tv/fr/live-tv/alerte-cobra-fr'
          : 'https://www.rakuten.tv/fr/live_channels/top-movies-rakuten-tv';
      }
      chaineCourante = Object.assign({}, chCat || {}, {
        num: (chCat && chCat.num) || num || 0,
        nom: (chCat && chCat.nom) || nom,
        id_pluto: (chCat && chCat.id_pluto) || params.id_pluto || '',
        id_rakuten: (chCat && chCat.id_rakuten) || params.id_rakuten || '',
        pluto_url: plateformeNormalisee === 'pluto' ? urlDirecte : '',
        rakuten_url: plateformeNormalisee === 'rakuten' ? urlDirecte : '',
        url: urlDirecte,
        plateforme: plateformeNormalisee
      });
      sauverLocal(CLE_DERNIERE_CHAINE, chaineCourante);
      const lib = `${chaineCourante.nom} · ${plateformeNormalisee === 'pluto' ? 'Pluto TV' : 'Rakuten TV'}`;
      await chargerUrlDansEcran(ajouterParamEmbed(urlDirecte), lib, plateformeNormalisee, urlDirecte);
      if (castEtat.actif && castEtat.sink_name) {
        lancerCastSurAppareil(castEtat.sink_name, false, { url: urlDirecte, titre: lib, plateforme: plateformeNormalisee });
      }
      return;
    }

    let rep = null;
    try {
      rep = await appelApiTv('POST', '/guidetv/lecteur/resoudre', {
        chaine: nom,
        num: num,
        plateforme: plateformeNormalisee,
        titre: params.titre || ''
      });
    } catch (_) {}

    let urlBase = '';
    if (rep && rep.ok && rep.url) {
      urlBase = rep.url;
      chaineCourante = {
        num: rep.num || (chCat && chCat.num) || num || 1,
        nom: rep.chaine || (chCat && chCat.nom) || nom,
        oqee_id: rep.oqee_id || (chCat && chCat.oqee_id) || 0,
        canal_id: rep.canal_id || (chCat && chCat.canal_id) || 0,
        freetv_url: rep.freetv_url,
        canal_url: rep.canal_url
      };
    } else if (chCat) {
      chaineCourante = chCat;
      urlBase = plateformeNormalisee === 'canalplus' ? chCat.canal_url : chCat.freetv_url;
    } else {
      urlBase = plateformeNormalisee === 'canalplus'
        ? 'https://www.canalplus.com/live/'
        : 'https://tv.free.fr/home/channels';
    }

    sauverLocal(CLE_DERNIERE_CHAINE, chaineCourante);
    const idLabel = plateformeNormalisee === 'canalplus' ? 'Canal+' : `Free TV${chaineCourante && chaineCourante.oqee_id ? ' #' + chaineCourante.oqee_id : ''}`;
    const titre = `${chaineCourante ? chaineCourante.nom : nom} · ${idLabel}`;
    const urlEmbed = ajouterParamEmbed(urlBase);
    await chargerUrlDansEcran(urlEmbed, titre, plateformeNormalisee, urlBase);
    if (castEtat.actif && castEtat.sink_name) {
      lancerCastSurAppareil(castEtat.sink_name, false, { url: urlBase, titre: titre, plateforme: plateformeNormalisee });
    }
  }

  async function lireYouTube(saisieOuUrl, titreOpt) {
    sourceActive = 'youtube';
    sauverLocal(CLE_SOURCE, 'youtube');
    appliquerInterfaceSource();
    revelerPanneauDroitEtLecteur();

    const raw = String(saisieOuUrl || '').trim();
    const inp = $('ltv-yt-input');
    if (inp && raw) inp.value = raw;

    let channelId = '';
    const mChan = raw.match(/^(?:channel:|.*youtube\.com\/embed\/live_stream\?.*?channel=)(UC[a-zA-Z0-9_-]{20,})/i);
    if (mChan && mChan[1]) {
      channelId = mChan[1];
    }

    const paramsYtClean = 'autoplay=1&rel=0&controls=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&enablejsapi=1';

    if (channelId) {
      const embedUrl = `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(channelId)}&${paramsYtClean}`;
      const extUrl = `https://www.youtube.com/channel/${channelId}/live`;
      await chargerUrlDansEcran(embedUrl, titreOpt || 'YouTube · Direct en cours', 'youtube', extUrl);
      if (castEtat.actif && castEtat.sink_name) {
        lancerCastSurAppareil(castEtat.sink_name, false, { url: extUrl, titre: titreOpt || 'YouTube · Direct en cours', plateforme: 'youtube' });
      }
      return;
    }

    const vidId = extraireIdYoutube(raw);
    if (vidId) {
      const embedUrl = `https://www.youtube.com/embed/${vidId}?${paramsYtClean}`;
      const extUrl = `https://www.youtube.com/watch?v=${vidId}`;
      await chargerUrlDansEcran(embedUrl, titreOpt || 'YouTube · Lecture en direct', 'youtube', extUrl);
      if (castEtat.actif && castEtat.sink_name) {
        lancerCastSurAppareil(castEtat.sink_name, false, { url: extUrl, titre: titreOpt || 'YouTube · Lecture en direct', plateforme: 'youtube' });
      }
    } else if (raw) {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(raw)}`;
      if (typeof window.ouvrirDansBrowser === 'function') {
        window.ouvrirDansBrowser(searchUrl, 'YouTube · ' + raw, true);
      } else {
        window.open(searchUrl, '_blank', 'noopener');
      }
      majStatut('Recherche YouTube ouverte dans Browser');
    }
  }

  function couperLecteur() {
    annulerTimersEncapsulation();
    clearTimeout(timerAudioCdp);
    encapValideeUrl = '';
    const iframe = $('lecteur-tv-iframe');
    const veille = $('ltv-veille');
    const bouclier = $('ltv-ecran-bouclier');
    if (iframe) {
      iframe.onload = null;
      iframe.src = 'about:blank';
      iframe.hidden = true;
    }
    if (bouclier) bouclier.hidden = true;
    if (veille) veille.hidden = false;
    lecteurActif = false;
    enPause = false;
    majBoutonPlayPause();
    urlCouranteBrute = '';
    majStatut('En veille');
    remplirSelect();
  }

  async function chargerCatalogueDepuisService(essaisRestants) {
    const restants = (typeof essaisRestants === 'number') ? essaisRestants : 2;
    try {
      const d = await appelApiTv('GET', '/guidetv/lecteur/chaines');
      if (d && d.ok) {
        if (Array.isArray(d.chaines_freetv) && d.chaines_freetv.length) {
          catalogueFreeTv = d.chaines_freetv;
        } else if (Array.isArray(d.chaines) && d.chaines.length) {
          catalogueFreeTv = d.chaines;
        }
        if (Array.isArray(d.chaines_canal) && d.chaines_canal.length) {
          catalogueCanal = d.chaines_canal;
        } else if (Array.isArray(d.chaines) && d.chaines.length) {
          catalogueCanal = d.chaines;
        }
        if (Array.isArray(d.chaines_pluto) && d.chaines_pluto.length) {
          cataloguePluto = d.chaines_pluto;
        }
        if (Array.isArray(d.chaines_rakuten) && d.chaines_rakuten.length) {
          catalogueRakuten = d.chaines_rakuten;
        }
        if (Array.isArray(d.chaines_ligue1) && d.chaines_ligue1.length) {
          catalogueLigue1 = d.chaines_ligue1;
        }
        if (Array.isArray(d.chaines_molotov) && d.chaines_molotov.length) {
          catalogueMolotov = d.chaines_molotov;
        }
        if (Array.isArray(d.chaines_plex) && d.chaines_plex.length) {
          cataloguePlex = d.chaines_plex;
        }
        // Le service rafraîchit Ligue 1+ / Molotov / Plex en arrière-plan : on relit la liste une fois un peu plus tard
        if (!(d.chaines_ligue1 && d.chaines_ligue1.length) || !(d.chaines_molotov && d.chaines_molotov.length) || !(d.chaines_plex && d.chaines_plex.length)) {
          if (!window.__nmLiveExtRelu) {
            window.__nmLiveExtRelu = true;
            setTimeout(() => chargerCatalogueDepuisService(0), 30000);
          }
        }
        majResumeDroits(d.droits || null);
        remplirSelect();
        return;
      }
    } catch (_) {}
    if (restants > 0) {
      setTimeout(() => chargerCatalogueDepuisService(restants - 1), 1200);
    }
  }

  // ---- Contrôleur Chromecast (Edge Media Router / Freebox / Google Home) ----
  function obtenirFluxCourantPourCast() {
    if (urlCouranteBrute && /^https?:/i.test(urlCouranteBrute)) {
      return {
        url: urlCouranteBrute.split('#')[0],
        titre: titreCourant || 'Direct TV',
        plateforme: sourceActive || 'freetv'
      };
    }
    if (sourceActive === 'youtube') {
      const inpYt = $('ltv-yt-input');
      const rawYt = (inpYt && inpYt.value.trim()) || (ytFavoris[0] && ytFavoris[0].ref) || '';
      const vidId = extraireIdYoutube(rawYt);
      const mCh = rawYt.match(/^(?:channel:|.*channel=)(UC[a-zA-Z0-9_-]{20,})/i);
      const urlYt = vidId
        ? `https://www.youtube.com/watch?v=${vidId}`
        : (mCh ? `https://www.youtube.com/channel/${mCh[1]}/live` : 'https://www.youtube.com/');
      return { url: urlYt, titre: 'YouTube', plateforme: 'youtube' };
    }
    const selTv = $('ltv-select-chaine');
    const chSel = selTv ? trouverChaineParCle(selTv.value) : null;
    const ch = chSel || chaineCourante || toutesLesChaines()[0] || CHAINES_DEFAUT[0];
    return {
      url: urlChainePourSource(ch, sourceActive).split('#')[0],
      titre: ch ? ch.nom : 'Direct TV',
      plateforme: sourceActive || 'freetv'
    };
  }

  function majUiCast() {
    const btnCast = $('btn-ltv-cast');
    const blocActif = $('ltv-cast-actif-bloc');
    const infoActif = $('ltv-cast-actif-info');
    if (btnCast) {
      btnCast.classList.toggle('est-cast-actif', Boolean(castEtat.actif));
      btnCast.title = castEtat.actif
        ? `Chromecast actif sur ${castEtat.sink_name} · Cliquer pour gérer`
        : 'Diffuser sur Chromecast (TV / Freebox / Google Home)';
    }
    if (blocActif) {
      blocActif.hidden = !castEtat.actif;
    }
    if (infoActif && castEtat.actif) {
      infoActif.textContent = `Diffusion sur ${castEtat.sink_name}${castEtat.titre ? ' · ' + castEtat.titre : ''}`;
    }
    rendreListeAppareilsCast();
  }

  let castErreurTexte = '';

  function rendreListeAppareilsCast() {
    const cont = $('ltv-cast-liste');
    if (!cont) return;
    if (castRechercheEnCours) {
      cont.innerHTML = '<div class="doux petit" style="font-size:10.5px;">Recherche des appareils Chromecast sur le réseau…</div>';
      return;
    }
    if (castErreurTexte) {
      cont.innerHTML = `<div class="doux petit" style="font-size:10.5px; color:#fca5a5;">${castErreurTexte}</div>`;
      return;
    }
    if (!castAppareils.length) {
      cont.innerHTML = '<div class="doux petit" style="font-size:10.5px;">Aucun appareil Chromecast détecté · clique sur ↻ ou ouvre Fenêtre Cast (Edge).</div>';
      return;
    }
    cont.innerHTML = '';
    castAppareils.forEach((ap) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const estActif = castEtat.actif && castEtat.sink_name === ap.name;
      btn.className = 'ltv-cast-item' + (estActif ? ' actif' : '');
      const nomAff = ap.nom_affiche || ap.name;
      if (ap.audio) btn.title = 'Chromecast audio · pour lire un livre, utilise « Lire sur Google Mini » dans le lecteur de livres';
      btn.innerHTML = `<span>${estActif ? '● ' : (ap.audio ? '🔈 ' : '📺 ')}${nomAff}</span><span style="font-size:10px; opacity:0.78;">${estActif ? 'Actif' : (ap.audio ? 'Diffuser · audio' : 'Diffuser')}</span>`;
      btn.addEventListener('click', () => lancerCastSurAppareil(ap.name, false));
      cont.appendChild(btn);
    });
  }

  async function synchroniserEtatCastSilencieux() {
    try {
      const rep = await appelApiTv('GET', '/guidetv/lecteur/cast/etat');
      if (rep && rep.ok) {
        castEtat = Object.assign({}, castEtat, rep);
        if (Array.isArray(rep.appareils) && rep.appareils.length) castAppareils = rep.appareils;
        majUiCast();
      }
    } catch (_) {}
  }

  async function rafraichirAppareilsCast(forcer) {
    castRechercheEnCours = true;
    castErreurTexte = '';
    rendreListeAppareilsCast();
    try {
      const rep = await appelApiTv('GET', '/guidetv/lecteur/cast/appareils?forcer=' + (forcer ? 'true' : 'false'));
      if (rep && rep.ok) {
        castAppareils = Array.isArray(rep.appareils) ? rep.appareils : [];
        castEtat.actif = Boolean(rep.actif);
        castEtat.sink_name = rep.sink_name || '';
        castEtat.titre = rep.titre || castEtat.titre;
        castEtat.visible = Boolean(rep.visible);
      } else {
        castErreurTexte = (rep && rep.erreur) ? rep.erreur : 'Détection Chromecast indisponible.';
      }
    } catch (err) {
      castErreurTexte = 'Erreur détection Chromecast : ' + (err && err.message ? err.message : 'service indisponible');
      majStatut('Erreur détection Chromecast');
    } finally {
      castRechercheEnCours = false;
      majUiCast();
    }
  }

  async function lancerCastSurAppareil(sinkName, visible, fluxOpt) {
    const flux = fluxOpt || obtenirFluxCourantPourCast();
    if (!flux || !flux.url) return;
    majStatut(sinkName ? `Chromecast vers ${sinkName}…` : 'Ouverture fenêtre Cast…');
    try {
      const rep = await appelApiTv('POST', '/guidetv/lecteur/cast/lancer', {
        sink_name: sinkName || '',
        url: flux.url,
        titre: flux.titre || 'Direct TV',
        plateforme: flux.plateforme || sourceActive || 'freetv',
        visible: Boolean(visible),
        volume: estMuet ? 0 : volumeCourant
      });
      if (rep && rep.ok) {
        castEtat.actif = Boolean(rep.actif);
        castEtat.sink_name = rep.sink_name || '';
        castEtat.url = rep.url || flux.url;
        castEtat.titre = rep.titre || flux.titre;
        castEtat.visible = Boolean(rep.visible);
        if (castEtat.actif) {
          // Couper le son local du mini-écran pour éviter le double audio PC + TV
          estMuet = true;
          sauverLocal(CLE_MUET, true);
          majInterfaceAudio();
          envoyerAudioIframe(true);
          majStatut(`Cast · ${castEtat.sink_name} · ${castEtat.titre}`);
        } else {
          majStatut(`Fenêtre Cast · ${castEtat.titre}`);
        }
        majUiCast();
      }
    } catch (_) {
      majStatut('Échec lancement Chromecast');
    }
  }

  async function arreterCast() {
    try {
      await appelApiTv('POST', '/guidetv/lecteur/cast/arreter', {});
    } catch (_) {}
    castEtat.actif = false;
    castEtat.sink_name = '';
    castEtat.visible = false;
    majUiCast();
    majStatut(lecteurActif ? titreCourant : 'Chromecast arrêté');
  }

  function initialiserLecteurTvWidget() {
    const boite = $('boite-lecteur-tv');
    if (!boite || boite.dataset.ltvInit) return;
    boite.dataset.ltvInit = '1';

    remplirSelect();
    remplirSelectYouTube();
    appliquerInterfaceSource();
    majInterfaceAudio();
    majBoutonPlayPause();
    activerRegleRefererYouTube();
    chargerCatalogueDepuisService();
    synchroniserEtatCastSilencieux();

    // Chromecast : bouton d'en-tête & panneau des appareils détectés
    const btnCast = $('btn-ltv-cast');
    const menuCast = $('ltv-cast-menu');
    const btnCastRefresh = $('btn-ltv-cast-refresh');
    const btnCastFermer = $('btn-ltv-cast-fermer');
    const btnCastStop = $('btn-ltv-cast-stop');
    const btnCastFenetre = $('btn-ltv-cast-fenetre');
    if (btnCast && menuCast) {
      btnCast.addEventListener('click', () => {
        const etaitOuvert = !menuCast.hidden;
        menuCast.hidden = etaitOuvert;
        btnCast.setAttribute('aria-expanded', etaitOuvert ? 'false' : 'true');
        if (!etaitOuvert) rafraichirAppareilsCast(false);
      });
    }
    if (btnCastFermer && menuCast && btnCast) {
      btnCastFermer.addEventListener('click', () => {
        menuCast.hidden = true;
        btnCast.setAttribute('aria-expanded', 'false');
      });
    }
    if (btnCastRefresh) {
      btnCastRefresh.addEventListener('click', () => rafraichirAppareilsCast(true));
    }
    if (btnCastStop) {
      btnCastStop.addEventListener('click', arreterCast);
    }
    if (btnCastFenetre) {
      btnCastFenetre.addEventListener('click', async () => {
        if (castEtat.actif) {
          try {
            const rep = await appelApiTv('POST', '/guidetv/lecteur/cast/fenetre', { visible: !castEtat.visible });
            if (rep && rep.ok) castEtat.visible = Boolean(rep.visible);
          } catch (_) {}
        } else {
          await lancerCastSurAppareil('', true);
        }
      });
    }

    // Bouclier anti sur-impression sur l'écran vidéo (clic = Pause/Lecture, double-clic = Agrandir)
    const bouclier = $('ltv-ecran-bouclier');
    if (bouclier) {
      bouclier.addEventListener('click', (e) => {
        e.preventDefault();
        clearTimeout(timerBouclierClic);
        timerBouclierClic = setTimeout(() => {
          envoyerCommandeTransport('playpause');
        }, 200);
      });
      bouclier.addEventListener('dblclick', (e) => {
        e.preventDefault();
        clearTimeout(timerBouclierClic);
        const btnTaille = $('btn-ltv-agrandir');
        if (btnTaille) btnTaille.click();
      });
    }

    // Touches magnétoscope N&B
    const btnDebut = $('btn-ltv-debut');
    const btnRwd = $('btn-ltv-rwd');
    const btnPlayPause = $('btn-ltv-playpause');
    const btnStopTr = $('btn-ltv-stop');
    const btnFwd = $('btn-ltv-fwd');
    const btnLive = $('btn-ltv-live');
    if (btnDebut) btnDebut.addEventListener('click', () => envoyerCommandeTransport('start_over'));
    if (btnRwd) btnRwd.addEventListener('click', () => envoyerCommandeTransport('rewind', 30));
    if (btnPlayPause) btnPlayPause.addEventListener('click', () => envoyerCommandeTransport('playpause'));
    if (btnStopTr) btnStopTr.addEventListener('click', () => envoyerCommandeTransport('stop'));
    if (btnFwd) btnFwd.addEventListener('click', () => envoyerCommandeTransport('forward', 30));
    if (btnLive) btnLive.addEventListener('click', () => envoyerCommandeTransport('live'));

    // Commandes audio N&B : couper/rétablir, baisser (-10 %), curseur, monter (+10 %), molette
    const btnMuet = $('btn-ltv-muet');
    const btnVolMoins = $('btn-ltv-vol-moins');
    const btnVolPlus = $('btn-ltv-vol-plus');
    const rangeVol = $('ltv-vol-range');
    const barreAudio = $('ltv-barre-audio');
    if (btnMuet) btnMuet.addEventListener('click', basculerMuet);
    if (btnVolMoins) btnVolMoins.addEventListener('click', () => ajusterVolume(-10));
    if (btnVolPlus) btnVolPlus.addEventListener('click', () => ajusterVolume(10));
    if (rangeVol) {
      rangeVol.addEventListener('input', () => definirVolume(rangeVol.value, false));
      rangeVol.addEventListener('change', () => definirVolume(rangeVol.value, true));
    }
    if (barreAudio) {
      barreAudio.addEventListener('wheel', (e) => {
        e.preventDefault();
        ajusterVolume(e.deltaY < 0 ? 5 : -5);
      }, { passive: false });
    }

    // Étoile ★ TV : ouvrir le tiroir + ajout de chaîne perso + vérification abonnements
    const btnFavTv = $('btn-ltv-favori-tv');
    const tiroirFavTv = $('ltv-tiroir-favoris-tv');
    if (btnFavTv && tiroirFavTv) {
      btnFavTv.addEventListener('click', () => {
        const ouvert = !tiroirFavTv.hidden;
        tiroirFavTv.hidden = ouvert;
        btnFavTv.setAttribute('aria-expanded', ouvert ? 'false' : 'true');
        if (!ouvert) {
          majEtatEtoileTv();
          majResumeDroits();
        }
      });
    }
    const btnCheckAbos = $('btn-ltv-check-abos');
    if (btnCheckAbos) {
      btnCheckAbos.addEventListener('click', async () => {
        const txtOrig = btnCheckAbos.textContent;
        btnCheckAbos.disabled = true;
        btnCheckAbos.textContent = '⟳ Vérification…';
        majStatut('Vérification des chaînes Free TV & Canal+…');
        try {
          const data = await appelApiTv('POST', '/guidetv/droits/verifier', {
            source: 'both',
            forcer: true
          });
          if (data && data.droits) majResumeDroits(data.droits);
          await chargerCatalogueDepuisService(0);
          if (typeof window.gtvRechargerApresDroits === 'function') {
            window.gtvRechargerApresDroits();
          }
          majStatut('Chaînes d’abonnement actualisées');
        } catch (_) {
          majStatut('Échec vérification chaînes');
        } finally {
          btnCheckAbos.disabled = false;
          btnCheckAbos.textContent = txtOrig;
        }
      });
    }
    const formAjoutCh = $('form-ltv-ajout-chaine');
    if (formAjoutCh) {
      formAjoutCh.addEventListener('submit', (e) => {
        e.preventDefault();
        const nomEl = $('ltv-ajout-nom');
        const urlEl = $('ltv-ajout-url');
        if (nomEl && urlEl && nomEl.value.trim() && urlEl.value.trim()) {
          ajouterChainePerso(nomEl.value.trim(), urlEl.value.trim());
          nomEl.value = '';
          urlEl.value = '';
        }
      });
    }

    // Étoile ★ YouTube : ouvrir le tiroir + ajout lien dans la liste déroulante
    const btnFavYt = $('btn-ltv-favori-yt');
    const tiroirFavYt = $('ltv-tiroir-favoris-yt');
    if (btnFavYt && tiroirFavYt) {
      btnFavYt.addEventListener('click', () => {
        const ouvert = !tiroirFavYt.hidden;
        tiroirFavYt.hidden = ouvert;
        btnFavYt.setAttribute('aria-expanded', ouvert ? 'false' : 'true');
        if (!ouvert) {
          const inpYt = $('ltv-yt-input');
          const urlFav = $('ltv-yt-fav-url');
          if (urlFav && !urlFav.value.trim()) {
            urlFav.value = (inpYt && inpYt.value.trim()) || urlCouranteBrute || '';
          }
          majEtatEtoileYt();
        }
      });
    }
    const formAjoutYt = $('form-ltv-ajout-yt');
    if (formAjoutYt) {
      formAjoutYt.addEventListener('submit', (e) => {
        e.preventDefault();
        const nomEl = $('ltv-yt-fav-nom');
        const urlEl = $('ltv-yt-fav-url');
        if (nomEl && urlEl && nomEl.value.trim() && urlEl.value.trim()) {
          ajouterYoutubeFavori(nomEl.value.trim(), urlEl.value.trim());
          nomEl.value = '';
          urlEl.value = '';
        }
      });
    }

    // Sélecteur 5 sources (Free TV / Canal+ / Pluto / Rakuten / YouTube)
    boite.querySelectorAll('.ltv-src-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ancSrc = sourceActive;
        const nouvSrc = btn.dataset.ltvSrc || 'freetv';
        const memeFamilleTv = (ancSrc === 'freetv' || ancSrc === 'canalplus') && (nouvSrc === 'freetv' || nouvSrc === 'canalplus');
        sourceActive = nouvSrc;
        if (nouvSrc === 'freetv' || nouvSrc === 'canalplus') {
          sourceTvPreferee = nouvSrc;
        }
        if (!memeFamilleTv && nouvSrc !== ancSrc) {
          chaineCourante = null;
        }
        sauverLocal(CLE_SOURCE, sourceActive);
        appliquerInterfaceSource();
        if ((nouvSrc === 'molotov' && !catalogueMolotov.length) || (nouvSrc === 'plex' && !cataloguePlex.length) || (nouvSrc === 'ligue1' && catalogueLigue1.length <= 1)) {
          const b = $('btn-ltv-actualiser-live');
          if (b && !b.disabled) b.click();
        }

        if (lecteurActif && nouvSrc !== 'youtube') {
          if (nouvSrc === 'freetv' || nouvSrc === 'canalplus') {
            if (chaineCourante) {
              const matchSrc = trouverChaineDansCatalogue(chaineCourante.nom, chaineCourante.num, nouvSrc);
              if (!matchSrc && !chaineCourante.perso) {
                const repli = toutesLesChaines(nouvSrc)[0];
                if (repli) lireChaine(Object.assign({}, repli, { plateforme: nouvSrc }));
                else couperLecteur();
              } else {
                const cible = matchSrc || chaineCourante;
                lireChaine({
                  nom: cible.nom,
                  num: cible.num,
                  id_perso: cible.id_perso,
                  freetv_url: cible.freetv_url,
                  canal_url: cible.canal_url,
                  plateforme: nouvSrc
                });
              }
            }
          } else {
            const selTv = $('ltv-select-chaine');
            const chSel = selTv ? trouverChaineParCle(selTv.value, nouvSrc) : null;
            const cibleFast = chSel || toutesLesChaines(nouvSrc)[0];
            if (cibleFast) {
              lireChaine(Object.assign({}, cibleFast, { plateforme: nouvSrc }));
            }
          }
        }
      });
    });

    // Liste déroulante des chaînes TV
    const sel = $('ltv-select-chaine');
    if (sel) {
      sel.addEventListener('change', () => {
        majEtatEtoileTv();
        const ch = trouverChaineParCle(sel.value);
        if (ch) {
          lireChaine(Object.assign({}, ch, {
            plateforme: sourceActive === 'youtube' ? sourceTvPreferee : sourceActive
          }));
        }
      });
    }

    const btnActuLiveEl = $('btn-ltv-actualiser-live');
    if (btnActuLiveEl) {
      btnActuLiveEl.addEventListener('click', async () => {
        const src = sourceActive;
        if (src !== 'ligue1' && src !== 'molotov' && src !== 'plex') return;
        const txtOrig = btnActuLiveEl.textContent;
        btnActuLiveEl.disabled = true;
        btnActuLiveEl.textContent = '⟳ …';
        const nomSrc = src === 'ligue1' ? 'Ligue 1+' : (src === 'plex' ? 'Plex Live' : 'Molotov');
        majStatut(`Actualisation de la liste ${nomSrc}…`);
        try {
          const rep = await appelApiTv('POST', '/guidetv/lecteur/rafraichir-live', { source: src });
          if (rep && Array.isArray(rep.chaines_ligue1)) catalogueLigue1 = rep.chaines_ligue1.length ? rep.chaines_ligue1 : LIGUE1_DEFAUT.slice();
          if (rep && Array.isArray(rep.chaines_molotov)) catalogueMolotov = rep.chaines_molotov;
          if (rep && Array.isArray(rep.chaines_plex)) cataloguePlex = rep.chaines_plex;
          remplirSelect();
          const nb = toutesLesChaines(src).length;
          const etatSrc = rep && rep.sources && rep.sources[src];
          majStatut(etatSrc && etatSrc.ok ? `Liste actualisée · ${nb} chaîne(s)` : 'Actualisation impossible (navigateur ou site indisponible)');
        } catch (_) {
          majStatut('Échec de l’actualisation de la liste');
        } finally {
          btnActuLiveEl.disabled = false;
          btnActuLiveEl.textContent = txtOrig;
        }
      });
    }

    const btnLancerChaine = $('ltv-btn-lire-chaine');
    if (btnLancerChaine && sel) {
      btnLancerChaine.addEventListener('click', () => {
        const srcCible = sourceActive === 'youtube' ? sourceTvPreferee : sourceActive;
        const ch = trouverChaineParCle(sel.value, srcCible) || toutesLesChaines(srcCible)[0] || CHAINES_DEFAUT[0];
        if (ch) {
          lireChaine(Object.assign({}, ch, { plateforme: srcCible }));
        }
      });
    }

    // Liste déroulante & saisie YouTube
    const selYt = $('ltv-select-yt');
    if (selYt) {
      selYt.addEventListener('change', () => {
        majEtatEtoileYt();
        const it = ytFavoris.find((x) => x.id === selYt.value);
        if (it) lireYouTube(it.ref, `YouTube · ${it.nom}`);
      });
    }
    const btnVoirYtSel = $('ltv-btn-lire-yt-sel');
    if (btnVoirYtSel && selYt) {
      btnVoirYtSel.addEventListener('click', () => {
        const it = ytFavoris.find((x) => x.id === selYt.value) || ytFavoris[0];
        if (it) lireYouTube(it.ref, `YouTube · ${it.nom}`);
      });
    }
    const formYt = $('ltv-form-yt');
    if (formYt) {
      formYt.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = $('ltv-yt-input');
        if (inp && inp.value.trim()) lireYouTube(inp.value.trim());
      });
    }

    // Boutons d'en-tête du petit écran
    const btnRech = $('btn-ltv-recharger');
    if (btnRech) {
      btnRech.addEventListener('click', () => {
        const iframe = $('lecteur-tv-iframe');
        if (iframe && lecteurActif && iframe.src && iframe.src !== 'about:blank') {
          const s = iframe.src;
          iframe.src = s;
          declencherEncapsulationCdp(sourceActive, s);
        } else if (sourceActive === 'youtube') {
          const inp = $('ltv-yt-input');
          if (inp && inp.value.trim()) lireYouTube(inp.value.trim());
          else if (ytFavoris[0]) lireYouTube(ytFavoris[0].ref, `YouTube · ${ytFavoris[0].nom}`);
        } else if (chaineCourante) {
          lireChaine(Object.assign({}, chaineCourante, { plateforme: sourceActive }));
        }
      });
    }

    const btnTaille = $('btn-ltv-agrandir');
    if (btnTaille) {
      btnTaille.addEventListener('click', () => {
        const wrap = $('ltv-ecran-wrap');
        if (!wrap) return;
        const estGrand = wrap.classList.toggle('agrandi');
        btnTaille.textContent = estGrand ? '▣' : '⛶';
        btnTaille.title = estGrand ? 'Taille 16:9 standard' : 'Agrandir le mini-écran';
      });
    }

    const btnBrowser = $('btn-ltv-browser');
    if (btnBrowser) {
      btnBrowser.addEventListener('click', () => {
        const u = urlCouranteBrute || urlChainePourSource(chaineCourante, sourceActive);
        if (typeof window.ouvrirDansBrowser === 'function') {
          window.ouvrirDansBrowser(ajouterParamEmbed(u), titreCourant || 'Direct TV', true);
        }
      });
    }

    const btnOnglet = $('btn-ltv-onglet');
    if (btnOnglet) {
      btnOnglet.addEventListener('click', () => {
        const u = urlCouranteBrute || urlChainePourSource(chaineCourante, sourceActive);
        window.open(u, '_blank', 'noopener');
      });
    }

    const btnStop = $('btn-ltv-fermer');
    if (btnStop) {
      btnStop.addEventListener('click', couperLecteur);
    }

    const btnVeilleLancer = $('btn-ltv-veille-lancer');
    if (btnVeilleLancer) {
      btnVeilleLancer.addEventListener('click', () => {
        if (sourceActive === 'youtube') {
          const premier = ytFavoris[0] || YOUTUBE_DEFAUT[0];
          lireYouTube(premier.ref, `YouTube · ${premier.nom}`);
        } else {
          const selTv = $('ltv-select-chaine');
          const chSel = selTv ? trouverChaineParCle(selTv.value) : null;
          const ch = chSel || chaineCourante || toutesLesChaines()[0] || CHAINES_DEFAUT[0];
          lireChaine(Object.assign({}, ch, { plateforme: sourceActive }));
        }
      });
    }
  }

  // API publique pour le Guide des programmes et le reste de l'application
  window.lecteurTvLireChaine = lireChaine;
  window.lecteurTvLireYouTube = lireYouTube;
  window.lecteurTvCouper = couperLecteur;
  window.lecteurTvCommande = envoyerCommandeTransport;
  window.lecteurTvSetVolume = function (val) { return definirVolume(val, true); };
  window.lecteurTvToggleMuet = basculerMuet;
  window.lecteurTvGetAudio = function () { return { volume: volumeCourant, muted: estMuet }; };
  window.lecteurTvAjouterChainePerso = ajouterChainePerso;
  window.lecteurTvRechargerChaines = chargerCatalogueDepuisService;
  window.lecteurTvAjouterYoutube = ajouterYoutubeFavori;
  window.lecteurTvGetSource = function () { return sourceTvPreferee; };
  window.lecteurTvSetSource = function (src) {
    sourceTvPreferee = (String(src || '').toLowerCase().includes('canal')) ? 'canalplus' : 'freetv';
    if (sourceActive !== 'youtube') sourceActive = sourceTvPreferee;
    sauverLocal(CLE_SOURCE, sourceTvPreferee);
    appliquerInterfaceSource();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiserLecteurTvWidget);
  } else {
    initialiserLecteurTvWidget();
  }
})();
