// Mode conversation vocal des cartes « Google IA » et « Grok Bot » (bouton onde sonore).
// 28/11 s : bouton Grok masqué tant que GROK_EMBED=false (plus de cadre, lecture de la réponse impossible).
// Boucle : écoute (module micro EXISTANT, réutilisé sans modification) -> transcription locale (Whisper du service)
//          -> envoi de la question dans la vue encapsulée -> lecture de la réponse -> lecture à voix haute
//          (synthèse vocale du navigateur, voix française locale) -> réécoute, jusqu'à « stop » / « merci ».
// Rien n'est envoyé sans le clic de l'utilisateur sur le bouton onde sonore (ce clic vaut accord pour la conversation).
// Aucune API payante. Google : la question est envoyée par l'adresse ?q= ; Grok Bot : saisie dans le cadre par le service local.
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const CLE_URL = 'nm_grokbot_url_v1';
  const ETIQ = { google: 'Google IA', grokbot: 'Grok Bot' };
  const BTN = { google: 'btn-google-ia-conv', grokbot: 'btn-grokbot-conv' };
  const FIN_RE = /(^|\s)(stop|stoppe|stoppez|merci|arr[eê]te|arr[eê]tez|termin[eé]|au revoir)(\s|$)/i;

  const etat = { actif: false, cible: null, jeton: 0, enParole: false };

  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function toast(msg, persistant) {
    try { if (typeof afficherToastVocal === 'function') { afficherToastVocal(msg, !!persistant); return; } } catch (_) {}
  }
  function majBouton(etatBouton) {
    Object.keys(BTN).forEach(function (c) {
      const b = $(BTN[c]);
      if (!b) return;
      const on = etat.actif && etat.cible === c;
      b.classList.toggle('en-conversation', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on && etatBouton) b.setAttribute('data-etat', etatBouton); else b.removeAttribute('data-etat');
    });
  }

  // ---------- synthèse vocale ----------
  function nettoyerPourLecture(t) {
    return (t || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/[*_#>`~|]+/g, ' ')
      .replace(/^\s*[-•·]\s+/gm, '')
      .replace(/\s*\n\s*/g, '. ')
      .replace(/\.\s*\./g, '.')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  function decouper(t) {
    const morceaux = [];
    let reste = t.slice(0, 2400);
    while (reste.length > 0) {
      if (reste.length <= 220) { morceaux.push(reste); break; }
      let k = Math.max(reste.lastIndexOf('. ', 220), reste.lastIndexOf(', ', 220), reste.lastIndexOf(' ', 220));
      if (k < 80) k = 220;
      morceaux.push(reste.slice(0, k + 1));
      reste = reste.slice(k + 1).trim();
    }
    return morceaux;
  }
  function choisirVoix() {
    try {
      const v = window.speechSynthesis.getVoices() || [];
      return v.find(function (x) { return /^fr/i.test(x.lang) && /natural|online/i.test(x.name) && x.localService === false; })
        || v.find(function (x) { return x.lang === 'fr-FR'; })
        || v.find(function (x) { return /^fr/i.test(x.lang); }) || null;
    } catch (_) { return null; }
  }
  function parler(texte, jeton) {
    return new Promise(function (resolve) {
      const ss = window.speechSynthesis;
      const propre = nettoyerPourLecture(texte);
      if (!ss || typeof SpeechSynthesisUtterance === 'undefined' || !propre) { resolve(false); return; }
      try { ss.cancel(); } catch (_) {}
      const voix = choisirVoix();
      const morceaux = decouper(propre);
      let i = 0;
      etat.enParole = true;
      majBouton('parle');
      const suivant = function () {
        if (jeton !== etat.jeton || !etat.actif || i >= morceaux.length) { etat.enParole = false; resolve(true); return; }
        const u = new SpeechSynthesisUtterance(morceaux[i++]);
        u.lang = 'fr-FR'; u.rate = 1.05; u.pitch = 1;
        if (voix) u.voice = voix;
        u.onend = suivant;
        u.onerror = suivant;
        ss.speak(u);
      };
      suivant();
    });
  }
  function couperParole() {
    try { window.speechSynthesis.cancel(); } catch (_) {}
    etat.enParole = false;
  }

  // ---------- écoute (module micro existant) ----------
  async function ecouter() {
    if (typeof enregistrerAudioNavigateur !== 'function' || typeof transcrireWavLocal !== 'function') {
      throw new Error('Module micro indisponible.');
    }
    const wav = await enregistrerAudioNavigateur();
    return await transcrireWavLocal(wav);
  }
  function arreterEcouteEnCours() {
    try { if (typeof voixArreterManuel === 'function') voixArreterManuel(); } catch (_) {}
  }

  // ---------- envoi / lecture de la réponse ----------
  async function lire(cible, question) {
    try { return await window.appelService('/bots/conv/lire', { cible: cible, question: question || '' }); }
    catch (e) { return { ok: false, texte: '', generation: true, erreur: e.message }; }
  }

  async function ouvrirCible(cible) {
    if (cible === 'google') {
      if (typeof window.ouvrirGoogleIa === 'function') await window.ouvrirGoogleIa('');
      await attendre(3500);
      return true;
    }
    const url = (function () { try { return JSON.parse(localStorage.getItem(CLE_URL) || '""'); } catch (_) { return ''; } })();
    if (!url || !/^https:\/\//i.test(url)) {
      toast('Grok Bot : aucune page web intégrée. Saisissez l’adresse dans la vue Grok Bot pour utiliser la conversation.');
      return false;
    }
    const b = $('btn-grokbot-ouvrir-vue');
    if (b) b.click();
    const f = $('iframe-grokbot');
    if (f) { f.dataset.src = url; f.src = url; } // nouvelle discussion propre au début de la conversation
    await attendre(6000);
    return true;
  }

  async function poserQuestion(cible, texte, jeton) {
    const avant = (await lire(cible, texte)).texte || '';
    if (cible === 'google') {
      if (typeof window.ouvrirGoogleIa !== 'function') throw new Error('Google IA indisponible.');
      await window.ouvrirGoogleIa(texte);
    } else {
      let ok = false, err = '';
      for (let t = 0; t < 6 && !ok && jeton === etat.jeton; t++) {
        const r = await window.appelService('/bots/conv/envoyer', { cible: cible, texte: texte }).catch(function (e) { return { ok: false, erreur: e.message }; });
        ok = !!r.ok; err = r.erreur || '';
        if (!ok) await attendre(1500);
      }
      if (!ok) throw new Error(err || 'envoi impossible');
    }
    // attente de la réponse : texte nouveau, génération terminée, stable 3 lectures de suite
    const debut = Date.now();
    let dernier = '', stable = 0;
    await attendre(2500);
    while (jeton === etat.jeton && etat.actif && Date.now() - debut < 100000) {
      const r = await lire(cible, texte);
      const t = (r.texte || '').trim();
      if (t && t !== avant && !r.generation) {
        if (t === dernier) { stable++; if (stable >= (cible === 'google' ? 3 : 2)) return t; } else { stable = 0; dernier = t; }
      } else if (t && t !== avant && t === dernier && Date.now() - debut > 45000) {
        return t;
      } else if (t && t !== avant) { dernier = t; }
      await attendre(1100);
    }
    return '';
  }

  // ---------- boucle ----------
  function terminer(raison) {
    const etait = etat.actif;
    etat.actif = false;
    etat.jeton++;
    couperParole();
    arreterEcouteEnCours();
    majBouton();
    if (etait) toast('Mode conversation terminé' + (raison ? ' (' + raison + ')' : '') + '.');
  }

  async function boucle(cible, jeton) {
    let silences = 0;
    toast('🎙️ Conversation ' + ETIQ[cible] + ' : parlez. Dites « stop » ou « merci » pour terminer.', true);
    while (etat.actif && etat.jeton === jeton) {
      let texte = '';
      try {
        majBouton('ecoute');
        texte = (await ecouter() || '').trim();
      } catch (e) {
        if (!etat.actif || etat.jeton !== jeton) return;
        if (/microphone|module micro|Accès/i.test(e.message || '')) { terminer('micro indisponible'); return; }
        silences++;
        if (silences >= 3) { terminer('silence'); return; }
        toast('🎙️ Je n’ai rien entendu. Parlez, ou dites « stop » pour terminer.', true);
        continue;
      }
      if (!etat.actif || etat.jeton !== jeton) return;
      if (texte.length < 2) { silences++; if (silences >= 3) { terminer('silence'); return; } continue; }
      silences = 0;
      const mots = texte.replace(/[.,!?…]/g, ' ').split(/\s+/).filter(Boolean);
      if (mots.length <= 4 && FIN_RE.test(' ' + texte + ' ')) {
        await parler('D’accord, à bientôt.', jeton);
        terminer('« ' + texte + ' »');
        return;
      }
      toast('➡️ « ' + texte + ' » envoyé à ' + ETIQ[cible] + '. Réponse en cours…', true);
      majBouton('attente');
      let reponse = '';
      try {
        reponse = await poserQuestion(cible, texte, jeton);
      } catch (e) {
        if (!etat.actif || etat.jeton !== jeton) return;
        toast('⚠️ ' + (e.message || 'Envoi impossible') + ' : conversation arrêtée.');
        terminer('erreur');
        return;
      }
      if (!etat.actif || etat.jeton !== jeton) return;
      if (!reponse) {
        await parler('Je n’ai pas pu lire la réponse. Elle reste affichée à l’écran.', jeton);
        continue;
      }
      toast('🔊 Lecture de la réponse…', true);
      await parler(reponse, jeton);
      await attendre(350);
    }
  }

  async function demarrer(cible) {
    if (etat.actif) {
      const memeCarte = etat.cible === cible;
      terminer(memeCarte ? 'arrêt demandé' : 'changement de carte');
      if (memeCarte) return;
      await attendre(300);
    }
    if (cible === 'grokbot' && !embedGrokActif()) {
      toast('Mode conversation Grok indisponible sans page intégrée.');
      return;
    }
    if (typeof window.appelService !== 'function') { toast('Service local pas prêt.'); return; }
    etat.actif = true; etat.cible = cible; etat.jeton++;
    const jeton = etat.jeton;
    majBouton('attente');
    toast('Ouverture de ' + ETIQ[cible] + '…', true);
    let ok = false;
    try { ok = await ouvrirCible(cible); } catch (_) { ok = false; }
    if (!ok || !etat.actif || etat.jeton !== jeton) { if (etat.jeton === jeton) terminer(''); return; }
    boucle(cible, jeton);
  }

  function embedGrokActif() { return window.GROK_EMBED === true; }

  function init() {
    // 28/11 s : sans encapsulage, le mode conversation Grok ne peut plus lire la réponse. Bouton masqué (code conservé).
    const btnGrok = $(BTN.grokbot);
    if (btnGrok && !embedGrokActif()) btnGrok.hidden = true;
    Object.keys(BTN).forEach(function (c) {
      const b = $(BTN[c]);
      if (!b || b.dataset.convInit) return;
      if (c === 'grokbot' && !embedGrokActif()) return;
      b.dataset.convInit = '1';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); demarrer(c); });
    });
    try { if (window.speechSynthesis) window.speechSynthesis.getVoices(); } catch (_) {}
    window.addEventListener('beforeunload', function () { couperParole(); });
  }
  window.nmConversationIA = { demarrer: demarrer, arreter: function () { terminer('arrêt'); }, etat: etat };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();