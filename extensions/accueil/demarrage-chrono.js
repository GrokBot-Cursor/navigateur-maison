// Écran de démarrage « amorce de film » (noir et blanc, pellicule).
// S'affiche une seule fois par session du navigateur (première page d'accueil), lit l'état RÉEL du service
// (GET /demarrage/chrono : journal des étapes du pilote avec leurs durées) et disparaît tout seul.
// Léger : un seul sondage toutes les 600 ms, un petit canvas de grain à ~12 images/s, tout est retiré à la fin.
(function () {
  'use strict';
  const SERVICE = 'http://127.0.0.1:9223';
  const CLE_SESSION = 'chronoDemarrageVu';
  const SONDAGE_MS = 600;
  const TICK_MS = 83;
  const DELAI_SERVICE_S = 30;   // service injoignable au-delà
  const DUREE_MAX_S = 150;      // garde-fou absolu
  const NOMS_PREVUS = [
    ['accueil', 'Page d\u2019accueil'], ['scripts', 'Scripts Tampermonkey générés'], ['onepassword', '1Password'],
    ['webstore', 'Extensions Web Store · AdGuard'], ['droits_tv', 'Droits TV · Free TV & Canal+'], ['guidetv', 'Guide TV'],
    ['plateformes', 'Plateformes de streaming'], ['cafeyn', 'Cafeyn'], ['dictee', 'Voix · dictée']
  ];
  const LIBELLE = { ok: 'OK', echec: '\u00c9CHEC', attente: 'EN ATTENTE', en_cours: 'EN COURS' };
  const GLYPHE = { ok: '\u25cf', echec: '\u2715', attente: '\u25cb', en_cours: '\u25d0' };

  const perfo = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46"><rect width="34" height="46" fill="#0b0b0b"/>' +
    '<rect x="9" y="12" width="16" height="22" rx="5" fill="#b9b9b9"/></svg>');

  const CSS = `
#nm-chrono{position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:#6f6f6f;color:#f2f2f2;
  font-family:"Courier New",Courier,monospace;transition:opacity .6s ease;--d:min(58vh,40vw);--cx:38vw}
#nm-chrono.nmc-sortie{opacity:0;pointer-events:none}
#nm-chrono *{box-sizing:border-box}
#nm-chrono .nmc-fond{position:absolute;inset:0;background:radial-gradient(ellipse at var(--cx) 50%,#b4b4b4 0%,#8d8d8d 38%,#5a5a5a 78%,#3b3b3b 100%)}
#nm-chrono .nmc-grain{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;opacity:.38;pointer-events:none}
#nm-chrono .nmc-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 45%,rgba(0,0,0,.55) 85%,rgba(0,0,0,.85) 100%)}
#nm-chrono .nmc-flick{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}
#nm-chrono .nmc-h{position:absolute;left:0;right:0;top:50%;height:2px;background:#0b0b0b;margin-top:-1px;opacity:.88}
#nm-chrono .nmc-v{position:absolute;top:0;bottom:0;left:var(--cx);width:2px;background:#0b0b0b;margin-left:-1px;opacity:.88}
#nm-chrono .nmc-ray{position:absolute;top:0;bottom:0;width:1px;background:rgba(255,255,255,.55);pointer-events:none}
#nm-chrono .nmc-poussiere{position:absolute;border-radius:50%;background:rgba(0,0,0,.7);pointer-events:none}
#nm-chrono .nmc-perfo{position:absolute;top:0;bottom:0;width:34px;background:#0b0b0b url("${perfo}") repeat-y;animation:nmc-defile 2.4s linear infinite;pointer-events:none}
#nm-chrono .nmc-perfo.g{left:0}#nm-chrono .nmc-perfo.d{right:0}
@keyframes nmc-defile{from{background-position:0 0}to{background-position:0 46px}}
#nm-chrono .nmc-leader{position:absolute;left:var(--cx);top:50%;width:var(--d);height:var(--d);margin:calc(var(--d)/-2) 0 0 calc(var(--d)/-2)}
#nm-chrono .nmc-disque{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(150,150,150,.55) 0%,rgba(110,110,110,.35) 100%);overflow:hidden}
#nm-chrono .nmc-secteur{position:absolute;inset:0;border-radius:50%;animation:nmc-tour 1s linear infinite;will-change:transform;
  background:conic-gradient(from 0deg,rgba(255,255,255,0) 0deg,rgba(255,255,255,0) 285deg,rgba(255,255,255,.55) 359deg,rgba(255,255,255,.75) 360deg)}
@keyframes nmc-tour{to{transform:rotate(360deg)}}
#nm-chrono .nmc-svg{position:absolute;inset:0;width:100%;height:100%}
#nm-chrono .nmc-chiffre{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#0b0b0b;
  font-family:"Arial Narrow","Helvetica Neue",Arial,sans-serif;font-weight:200;font-size:calc(var(--d)*.66);line-height:1;letter-spacing:-.04em;text-shadow:0 0 1px rgba(0,0,0,.4)}
#nm-chrono .nmc-chrono{position:absolute;left:0;right:0;top:calc(100% + 14px);text-align:center;font-size:clamp(14px,2.4vh,22px);letter-spacing:.3em;color:#101010;text-shadow:0 0 6px rgba(255,255,255,.35)}
#nm-chrono .nmc-liste{position:absolute;left:calc(var(--cx) + var(--d)/2 + 4vw);right:calc(34px + 3vw);top:50%;transform:translateY(-50%);max-height:86vh;
  background:rgba(8,8,8,.74);border:1px solid rgba(255,255,255,.55);padding:16px 18px;box-shadow:0 0 0 3px rgba(0,0,0,.35)}
#nm-chrono .nmc-titre{font-size:12px;letter-spacing:.32em;text-transform:uppercase;color:#d0d0d0;border-bottom:1px solid rgba(255,255,255,.4);padding-bottom:8px;margin-bottom:6px}
#nm-chrono .nmc-ligne{display:grid;grid-template-columns:20px 1fr auto 92px;gap:8px;align-items:baseline;padding:5px 0;border-bottom:1px dotted rgba(255,255,255,.18);font-size:13px}
#nm-chrono .nmc-ligne .g{text-align:center}
#nm-chrono .nmc-ligne .t{color:#bdbdbd;font-variant-numeric:tabular-nums;text-align:right}
#nm-chrono .nmc-ligne .s{text-align:right;font-size:11px;letter-spacing:.12em}
#nm-chrono .nmc-ligne .dt{grid-column:2 / 5;color:#8e8e8e;font-size:11px;margin-top:-2px;min-height:0}
#nm-chrono .nmc-ligne .dt:empty{display:none}
#nm-chrono .nmc-ligne.attente{color:#8a8a8a}
#nm-chrono .nmc-ligne.en_cours .g{animation:nmc-clig .5s steps(2) infinite}
#nm-chrono .nmc-ligne.echec .s{background:#f2f2f2;color:#000;padding:0 4px}
#nm-chrono .nmc-ligne.echec .n{text-decoration:underline}
@keyframes nmc-clig{50%{opacity:.15}}
#nm-chrono .nmc-pied{margin-top:10px;font-size:11px;color:#a8a8a8;letter-spacing:.14em;display:flex;justify-content:space-between;gap:10px}
#nm-chrono .nmc-passer{position:absolute;right:calc(34px + 3vw);top:3vh;background:rgba(8,8,8,.75);color:#f2f2f2;border:1px solid rgba(255,255,255,.7);
  font:inherit;font-size:12px;letter-spacing:.2em;padding:7px 14px;cursor:pointer;text-transform:uppercase}
#nm-chrono .nmc-passer:hover,#nm-chrono .nmc-passer:focus-visible{background:#f2f2f2;color:#000;outline:none}
@media (max-width:900px){#nm-chrono{--cx:50vw;--d:min(34vh,60vw)}#nm-chrono .nmc-leader{top:26%}#nm-chrono .nmc-h{top:26%}
 #nm-chrono .nmc-liste{left:calc(34px + 3vw);top:auto;bottom:3vh;transform:none;max-height:50vh;overflow:auto}}
@media (prefers-reduced-motion:reduce){#nm-chrono .nmc-secteur{animation-duration:4s}#nm-chrono .nmc-perfo{animation:none}}
`;

  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  const fmtS = function (ms) { return (ms / 1000).toFixed(1).replace('.', ',') + ' s'; };
  const fmtChrono = function (ms) {
    ms = Math.max(0, ms);
    const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), d = Math.floor((ms % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  };

  async function lireJeton() {
    try { const r = await chrome.storage.session.get('jetonService'); return r.jetonService || ''; } catch (_) { return ''; }
  }

  async function demarrer() {
    try {
      const r = await chrome.storage.session.get(CLE_SESSION);
      if (r && r[CLE_SESSION]) return;                      // déjà montré dans cette session du navigateur
      await chrome.storage.session.set({ [CLE_SESSION]: Date.now() });
    } catch (_) { return; }
    monter();
  }

  function monter() {
    const t0Page = Date.now();
    const style = el('style'); style.id = 'nm-chrono-style'; style.textContent = CSS;
    const racine = el('div'); racine.id = 'nm-chrono'; racine.setAttribute('role', 'status'); racine.setAttribute('aria-live', 'polite');
    racine.appendChild(el('div', 'nmc-fond'));
    const grain = el('canvas', 'nmc-grain'); grain.width = 256; grain.height = 144; racine.appendChild(grain);
    racine.appendChild(el('div', 'nmc-h')); racine.appendChild(el('div', 'nmc-v'));

    const leader = el('div', 'nmc-leader');
    const disque = el('div', 'nmc-disque'); disque.appendChild(el('div', 'nmc-secteur')); leader.appendChild(disque);
    leader.insertAdjacentHTML('beforeend',
      '<svg class="nmc-svg" viewBox="0 0 200 200" aria-hidden="true">' +
      '<circle cx="100" cy="100" r="97" fill="none" stroke="#fff" stroke-width="2.6"/>' +
      '<circle cx="100" cy="100" r="76" fill="none" stroke="#fff" stroke-width="1.6"/>' +
      '<line x1="100" y1="100" x2="100" y2="3" stroke="#fff" stroke-opacity=".0" stroke-width="1"/></svg>');
    const chiffre = el('div', 'nmc-chiffre', '\u2014'); leader.appendChild(chiffre);
    const chrono = el('div', 'nmc-chrono', '00:00.0'); leader.appendChild(chrono);
    racine.appendChild(leader);

    const rays = []; for (let i = 0; i < 3; i++) { const r = el('div', 'nmc-ray'); racine.appendChild(r); rays.push(r); }
    const poussieres = []; for (let i = 0; i < 7; i++) { const p = el('div', 'nmc-poussiere'); racine.appendChild(p); poussieres.push(p); }
    racine.appendChild(el('div', 'nmc-perfo g')); racine.appendChild(el('div', 'nmc-perfo d'));
    const flick = el('div', 'nmc-flick'); racine.appendChild(flick);
    racine.appendChild(el('div', 'nmc-vignette'));

    const liste = el('div', 'nmc-liste');
    liste.appendChild(el('div', 'nmc-titre', 'Chargement des modules'));
    const lignes = {};
    NOMS_PREVUS.forEach(function (p) {
      const l = el('div', 'nmc-ligne attente');
      const g = el('span', 'g', GLYPHE.attente), n = el('span', 'n', p[1]), t = el('span', 't', '\u2014'), s = el('span', 's', LIBELLE.attente), dt = el('div', 'dt');
      l.append(g, n, t, s, dt); liste.appendChild(l); lignes[p[0]] = { l: l, g: g, n: n, t: t, s: s, dt: dt };
    });
    const pied = el('div', 'nmc-pied'); const piedG = el('span', '', 'Connexion au service\u2026'); const piedD = el('span', '', '');
    pied.append(piedG, piedD); liste.appendChild(pied);
    racine.appendChild(liste);

    const passer = el('button', 'nmc-passer', 'Passer \u25b6\u25b6'); passer.type = 'button'; passer.title = 'Fermer cet écran (Échap)';
    racine.appendChild(passer);

    racine.style.display = 'none';   // invisible tant qu'on ne sait pas s'il s'agit bien du démarrage du navigateur
    document.head.appendChild(style); document.body.appendChild(racine);

    let etat = null, decalage = 0, fini = false, sortie = false, tFin = 0, sondeId = 0, tickId = 0;
    const reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = grain.getContext('2d'); const img = ctx.createImageData(256, 144);

    function fermer(immediat) {
      if (sortie) return; sortie = true;
      clearTimeout(sondeId); clearInterval(tickId); document.removeEventListener('keydown', onKey, true);
      const fin = function () { try { racine.remove(); style.remove(); } catch (_) {} };
      if (immediat) { fin(); return; }
      racine.classList.add('nmc-sortie'); setTimeout(fin, 700);
    }
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); fermer(false); } }
    document.addEventListener('keydown', onKey, true);
    passer.addEventListener('click', function () { fermer(false); });
    passer.focus({ preventScroll: true });

    function maintenantS() { return Date.now() / 1000 + decalage; }

    function rendre() {
      const now = maintenantS();
      const journal = (etat && etat.journal) || [];
      let restant = 0, echecs = 0, attente1p = 0;
      journal.forEach(function (it) {
        const L = lignes[it.id]; if (!L) return;
        const st = it.statut || 'attente';
        if (st === 'attente' && !it.debut && !(etat && etat.termine)) restant++;
        if (st === 'en_cours') restant++;
        if (st === 'echec') echecs++;
        if (st === 'attente' && it.debut) attente1p++;
        L.l.className = 'nmc-ligne ' + st;
        L.g.textContent = GLYPHE[st] || GLYPHE.attente;
        L.s.textContent = LIBELLE[st] || '';
        L.dt.textContent = it.detail || '';
        let ms = null;
        if (it.debut) ms = ((it.fin || (st === 'en_cours' ? now : it.debut)) - it.debut) * 1000;
        L.t.textContent = ms == null ? '\u2014' : fmtS(ms);
      });
      chiffre.textContent = etat ? String(restant) : '\u2014';
      const debutRun = etat && etat.debut ? etat.debut : null;
      const refMs = debutRun ? (((etat.fin && etat.termine) ? etat.fin : now) - debutRun) * 1000 : (Date.now() - t0Page);
      chrono.textContent = fmtChrono(refMs);
      if (!etat) piedG.textContent = 'Connexion au service\u2026';
      else if (!etat.lance) piedG.textContent = 'Le navigateur démarre\u2026';
      else if (!etat.termine) piedG.textContent = restant + ' restant' + (restant > 1 ? 's' : '');
      else piedG.textContent = echecs ? (echecs + ' échec' + (echecs > 1 ? 's' : '')) : (attente1p ? 'Prêt \u2014 une action t\u2019attend' : 'Tout est prêt');
      piedD.textContent = etat && etat.termine ? 'TOTAL ' + fmtS(refMs) : '';
    }

    function tick() {
      // grain, rayures, poussières, scintillement et léger tremblement de la pellicule
      const d = img.data; const n = d.length;
      for (let i = 0; i < n; i += 4) { const v = Math.random() < .5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = (Math.random() * 62) | 0; }
      ctx.putImageData(img, 0, 0);
      rays.forEach(function (r) {
        if (Math.random() < .35) { r.style.left = (Math.random() * 100).toFixed(2) + '%'; r.style.opacity = (Math.random() * .6).toFixed(2); }
        else r.style.opacity = '0';
      });
      poussieres.forEach(function (p) {
        if (Math.random() < .3) {
          const s = 1 + Math.random() * 3.5;
          p.style.width = p.style.height = s.toFixed(1) + 'px'; p.style.left = (Math.random() * 100).toFixed(1) + '%'; p.style.top = (Math.random() * 100).toFixed(1) + '%'; p.style.opacity = '1';
        } else p.style.opacity = '0';
      });
      if (!reduit) {
        flick.style.opacity = (Math.random() * .11).toFixed(3);
        leader.style.transform = 'translate(' + ((Math.random() - .5) * 2.2).toFixed(1) + 'px,' + ((Math.random() - .5) * 2.2).toFixed(1) + 'px)';
      }
      rendre();
      const nowMs = Date.now();
      if (!fini && etat && etat.termine) {
        fini = true; tFin = nowMs;
      }
      if (fini) {
        const echec = ((etat && etat.journal) || []).some(function (x) { return x.statut === 'echec'; });
        if (nowMs - tFin > (echec ? 6000 : 2200)) fermer(false);
      }
      if (!etat && nowMs - t0Page > DELAI_SERVICE_S * 1000) { piedG.textContent = 'Service local injoignable'; if (nowMs - t0Page > (DELAI_SERVICE_S + 4) * 1000) fermer(false); }
      if (nowMs - t0Page > DUREE_MAX_S * 1000) fermer(false);
    }

    async function sonder() {
      if (sortie) return;
      try {
        const jeton = await lireJeton();
        if (jeton) {
          const r = await fetch(SERVICE + '/demarrage/chrono', { headers: { 'X-Jeton-Page': jeton }, cache: 'no-store' });
          if (r.ok) {
            const d = await r.json();
            if (d && d.ok) {
              decalage = (d.now || 0) - Date.now() / 1000;
              if (d.lance && d.meme_session && d.termine && d.debut < (t0Page / 1000 + decalage - 90)) {
                fermer(true);               // simple rechargement de la page bien après le démarrage : on n'affiche rien
                return;
              }
              // Exécution d'un navigateur précédent : le nouveau démarrage va commencer, on montre l'attente.
              etat = (d.lance && !d.meme_session)
                ? { ok: true, lance: false, termine: false, en_cours: false, debut: 0, fin: 0, journal: d.journal.map(function (x) { return { id: x.id, nom: x.nom, statut: 'attente', debut: 0, fin: 0, detail: '' }; }) }
                : d;
              reveler();
            }
          }
        }
      } catch (_) { /* service pas encore prêt : on réessaie */ }
      if (!sortie) sondeId = setTimeout(sonder, SONDAGE_MS);
    }

    function reveler() {
      if (sortie || tickId) return;
      racine.style.display = '';
      tickId = setInterval(tick, TICK_MS);
      tick();
    }
    setTimeout(reveler, 2000);          // service pas encore joignable : on affiche quand même l'attente
    sonder();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer, { once: true });
  else demarrer();
})();
