/* Saisie vocale des notes — prototype
 * Fonctionne sur toute page où chaque élève est une ligne de tableau
 * contenant son nom et un champ <input> pour la note (ex. SYGES).
 * Usage : dire le NOM, petite pause, puis la NOTE.
 */
(function () {
  'use strict';
  if (window.__saisieVocale) { window.__saisieVocale.toggle(); return; }

  /* ---------- Normalisation & phonétique ---------- */
  function strip(s) {
    return (s || '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function phon(w) {
    w = w.replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/gu(?=[eiy])/g, 'g')
      .replace(/c(?=[eiy])/g, 's').replace(/ck/g, 'k').replace(/c/g, 'k')
      .replace(/w/g, 'v').replace(/y/g, 'i').replace(/z/g, 's').replace(/x/g, 'ks')
      .replace(/h/g, '').replace(/eau|au/g, 'o').replace(/ou/g, 'u')
      .replace(/ai|ei/g, 'e').replace(/(.)\1+/g, '$1');
    if (w.length > 3) w = w.replace(/[estdx]$/, '');
    return w;
  }
  function key(s) { return strip(s).split(' ').filter(Boolean).map(phon); }
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) d[j] = j;
    for (i = 1; i <= m; i++) {
      var p = d[0]; d[0] = i;
      for (j = 1; j <= n; j++) {
        var t = d[j];
        d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1));
        p = t;
      }
    }
    return d[n];
  }
  function sim(a, b) { return a === b ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length); }

  /* ---------- Lecture du tableau ---------- */
  var rows = [];
  function scanRows() {
    rows = [];
    var inputs = document.querySelectorAll('tr input[type=number], tr input[type=text]');
    inputs.forEach(function (inp) {
      var tr = inp.closest('tr'); if (!tr || inp.closest('#sv-panel')) return;
      var best = '', num = '';
      tr.querySelectorAll('td').forEach(function (td) {
        if (td.contains(inp)) return;
        var t = td.textContent.replace(/®/g, '').replace(/\s+/g, ' ').trim();
        if (/^\d+$/.test(t)) num = t;
        else if (t.replace(/[^A-Za-zÀ-ÿ]/g, '').length > best.replace(/[^A-Za-zÀ-ÿ]/g, '').length) best = t;
      });
      if (best.length < 3) return;
      // supprime les répétitions (ex. « NKUIKEU Lara Evelyne Lara Evelyne »)
      var seen = {}, words = best.split(' ').filter(function (w) {
        var k = w.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true;
      });
      var name = words.join(' ');
      rows.push({ tr: tr, input: inp, name: name, num: num || String(rows.length + 1), keys: key(name) });
    });
    return rows;
  }

  function scoreName(spoken, row) {
    var sk = key(spoken).filter(function (w) { return w.length > 1 || /\d/.test(w) === false; });
    if (!sk.length) return 0;
    var nk = row.keys, tot = 0, wsum = 0;
    sk.forEach(function (s) {
      var m = 0; nk.forEach(function (n) { m = Math.max(m, sim(s, n)); });
      tot += m * s.length; wsum += s.length;
    });
    var byWord = tot / wsum;
    // comparaison collée (la reconnaissance coupe parfois mal les noms)
    var joined = sk.join(''), byJoin = 0;
    for (var i = 0; i < nk.length; i++)
      for (var j = i; j < Math.min(nk.length, i + 3); j++)
        byJoin = Math.max(byJoin, sim(joined, nk.slice(i, j + 1).join('')));
    // léger bonus quand le mot dit correspond au NOM de famille (premier mot)
    var first = 0; sk.forEach(function (w) { first = Math.max(first, sim(w, nk[0])); });
    return Math.max(byWord, byJoin) + (first >= 0.85 ? 0.05 : 0);
  }

  function findStudents(alternatives) {
    var res = rows.map(function (r) {
      var s = 0; alternatives.forEach(function (a) { s = Math.max(s, scoreName(a, r)); });
      return { row: r, score: s };
    }).sort(function (a, b) { return b.score - a.score; });
    return res;
  }

  /* ---------- Lecture des nombres en français ---------- */
  var W = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9,
    dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
    vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };

  // mots que la reconnaissance écrit à la place des nombres dits seuls
  var HOMO = { dis: 'dix', dit: 'dix', dits: 'dix', die: 'dix', disse: 'dix', dise: 'dix',
    oeuf: 'neuf', neuve: 'neuf', neufs: 'neuf', nef: 'neuf', noeuf: 'neuf', neu: 'neuf',
    cette: 'sept', set: 'sept', sete: 'sept', septs: 'sept',
    si: 'six', scie: 'six', cis: 'six', sis: 'six', ci: 'six', sixe: 'six',
    saint: 'cinq', sein: 'cinq', sain: 'cinq', seins: 'cinq', cinque: 'cinq', sinq: 'cinq', sink: 'cinq',
    de: 'deux', deu: 'deux', eux: 'deux', douce: 'douze', douse: 'douze', troie: 'trois', troy: 'trois',
    vin: 'vingt', vain: 'vingt', vint: 'vingt', vins: 'vingt', hein: 'un', huite: 'huit', wit: 'huit',
    onz: 'onze', kinz: 'quinze', kinze: 'quinze', seise: 'seize', trese: 'treize', katre: 'quatre', quatres: 'quatre' };

  // Transforme un texte en groupes : [{v:12, d:'12'}, {v:25, d:'25'}] ou null si ce n'est pas un nombre
  function numberGroups(text) {
    var t = strip(text.replace(/(\d)[.,](\d)/g, '$1 virgule $2'))
      .replace(/\bet demie?\b/g, ' virgule 5').replace(/\bet quart\b/g, ' virgule 25')
      .replace(/\btrois quarts?\b/g, ' virgule 75').replace(/\bpoints?\b/g, ' ')
      .replace(/\b(sur vingt|sur 20)\b/g, ' ').replace(/\bheures?\b/g, ' ').replace(/\b(\d+)h(\d+)\b/g, '$1 $2')
      .replace(/^(?:(?:la )?note|c est|il a|elle a|ca fait)\s+/, '')
      .replace(/\bvirgule\b/g, ' , ').trim();
    if (!t) return null;
    var toks = t.split(/\s+/), groups = [], cur = null, comma = false;
    function push() { if (cur) { groups.push(cur); cur = null; } }
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i];
      if (w === ',') { push(); comma = true; continue; }
      if (w === 'et') continue;
      if (w === 'o' || w === 'zero' || w === 'zeros') w = 'zero';
      if (HOMO[w]) w = HOMO[w];
      if (/^\d+$/.test(w)) { push(); groups.push({ v: +w, d: w, digits: true }); continue; }
      if (!(w in W)) return null;
      var v = W[w];
      if (cur) {
        var c = cur.v;
        if (v === 20 && c === 4) { cur.v = 80; continue; }                         // quatre-vingt
        if (v < 10 && v > 0 && c >= 20 && c % 10 === 0 && c !== 70 && c !== 90) { cur.v += v; continue; }
        if (v >= 10 && v < 20 && (c === 60 || c === 80)) { cur.v += v; continue; } // soixante-quinze
        if (c === 10 && v >= 7 && v <= 9) { cur.v += v; continue; }                // dix sept
      }
      push(); cur = { v: v };
    }
    push();
    groups.forEach(function (g) { if (!g.d) g.d = String(g.v); });
    return groups.length ? groups : null;
  }

  function toNote(groups) {
    var n;
    if (groups.length === 1) {
      var g = groups[0], d = g.d.replace(/^0+(?=\d)/, '');
      n = g.v;
      if (n > 20) { // « douze vingt-cinq » collé en « 1225 », « sept cinq » en « 75 »…
        if (d.length === 2) n = +d[0] + +d[1] / 10;
        else if (d.length === 3) n = +d.slice(0, 2) <= 20 ? +d.slice(0, 2) + +d[2] / 10 : +d[0] + +d.slice(1) / 100;
        else if (d.length === 4) n = +d.slice(0, 2) + +d.slice(2) / 100;
      }
    } else if (groups.length === 2) {
      var a = groups[0], b = groups[1];
      n = a.v + b.v / Math.pow(10, b.d.length);
    } else if (groups.length === 3 && groups[1].v === 0) { // douze zéro cinq
      n = groups[0].v + groups[2].v / 100;
    } else return null;
    if (isNaN(n) || n < 0 || n > 20) return null;
    return Math.round(n * 100) / 100;
  }

  function parseNote(text) {
    var s = strip(text);
    if (/^(absent|absente|absence|abs|vide|rien)( justifiee?)?$/.test(s)) return { value: '' };
    var g = numberGroups(text); if (!g) return null;
    var n = toNote(g); return n === null ? { invalid: true } : { value: n };
  }

  // « AZAMO douze vingt-cinq » -> {name:'AZAMO', note:...}
  function splitNameNote(text) {
    var toks = text.trim().split(/\s+/);
    for (var i = 1; i < toks.length; i++) {
      var tail = toks.slice(i).join(' '), p = parseNote(tail);
      if (p && !p.invalid) return { name: toks.slice(0, i).join(' '), note: p };
    }
    return null;
  }

  /* ---------- Saisie ---------- */
  var current = null, history = [];
  function fmt(n) { // format SYGES : partie entière sur 2 chiffres (07.5, 09, 12.25)
    if (n === '') return '';
    var p = String(n).split('.'); if (p[0].length < 2) p[0] = '0' + p[0];
    return p.join('.');
  }
  function fmtShow(n) { return n === '' ? 'absent' : String(n).replace('.', ','); }

  function select(row) {
    clearMarks();
    current = row;
    row.tr.classList.add('sv-current');
    row.tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
    showStudent(row, null);
  }
  function writeNote(row, val) {
    var inp = row.input;
    history.push({ row: row, old: inp.value });
    var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(inp, fmt(val));
    ['input', 'change', 'keyup', 'blur', 'focusout'].forEach(function (ev) {
      inp.dispatchEvent(new Event(ev, { bubbles: ev !== 'blur' }));
    });
    row.tr.classList.remove('sv-current'); row.tr.classList.add('sv-done');
    setTimeout(function () { row.tr.classList.remove('sv-done'); }, 1500);
    showStudent(row, val);
    beep(880);
    current = null;
  }
  function undo() {
    var h = history.pop();
    if (!h) { status('Rien à annuler', 'warn'); return; }
    h.row.input.value = h.old;
    h.row.input.dispatchEvent(new Event('input', { bubbles: true }));
    h.row.input.dispatchEvent(new Event('change', { bubbles: true }));
    select(h.row);
    status('Annulé — note précédente rétablie (' + (h.old || 'vide') + ')', 'ok');
  }
  function clearMarks() {
    document.querySelectorAll('.sv-current').forEach(function (e) { e.classList.remove('sv-current'); });
  }

  /* ---------- Traitement d'une phrase reconnue ---------- */
  function handle(alternatives) {
    if (typeof alternatives === 'string') alternatives = [alternatives];
    var text = alternatives[0] || '';
    heard(text);
    var s = strip(text);
    if (!s) return;

    if (/^(annule|annuler|annulez|retour)$/.test(s)) return undo();
    if (/^(pause|stop|arrete|arreter)$/.test(s)) return stopListening();
    var mNum = s.match(/^numero\s+(.+)$/);
    if (mNum) {
      var g = numberGroups(mNum[1]);
      var r = g && g.length === 1 && rows.filter(function (x) { return +x.num === g[0].v; })[0];
      if (r) { select(r); return status('Élève n°' + r.num + ' sélectionné. Dites la note.', 'ok'); }
      return status('Numéro introuvable', 'err');
    }

    // 1) Uniquement une note ?
    var note = null;
    for (var i = 0; i < alternatives.length && !note; i++) {
      var p = parseNote(alternatives[i]); if (p) note = p;
    }
    if (note) {
      if (note.invalid) { beep(220); return status('Note non valide (doit être entre 0 et 20) : « ' + text + ' »', 'err'); }
      if (!current) { beep(220); return status('Dites d\'abord le nom de l\'élève.', 'warn'); }
      writeNote(current, note.value);
      return status('✔ ' + fmtShow(note.value) + ' saisi pour ' + history[history.length - 1].row.name, 'ok');
    }

    // 2) Nom + note dans la même phrase ?
    var combo = null;
    for (i = 0; i < alternatives.length && !combo; i++) combo = splitNameNote(alternatives[i]);

    // 3) Recherche du nom
    var nameAlts = combo ? [combo.name] : alternatives;
    var res = findStudents(nameAlts);
    var best = res[0];
    if (current && !combo && s.replace(/ /g, '').length <= 5 && (!best || best.score < 0.85)) {
      beep(220);
      return status('Note non comprise : « ' + text + ' ». Répétez la note (ex. « dix sur vingt »).', 'err');
    }
    if (!best || best.score < 0.6) {
      beep(220); showCandidates([]);
      return status('Nom non reconnu : « ' + text + ' »', 'err');
    }
    var close = res.filter(function (r) { return r.score >= best.score - 0.04 && r.score >= 0.6; }).slice(0, 4);
    if (close.length > 1) {
      clearMarks(); current = null;
      el.stu.textContent = '?'; el.note.textContent = '';
      showCandidates(close.map(function (c) { return c.row; }), combo && combo.note);
      beep(440);
      return status('Plusieurs élèves possibles : touchez le bon, ou dites plus du nom.', 'warn');
    }
    showCandidates([]);
    select(best.row);
    if (combo) {
      writeNote(best.row, combo.note.value);
      return status('✔ ' + fmtShow(combo.note.value) + ' saisi pour ' + best.row.name, 'ok');
    }
    beep(660);
    status('Élève trouvé. Dites la note.', 'ok');
  }

  /* ---------- Reconnaissance vocale ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, listening = false;
  function startListening() {
    if (!SR) return status('Reconnaissance vocale indisponible : utilisez Google Chrome.', 'err');
    if (listening) return;
    listening = true; setMicUI();
    run();
  }
  function run() {
    if (!listening) return;
    rec = new SR();
    rec.lang = 'fr-FR'; rec.continuous = false; rec.interimResults = true; rec.maxAlternatives = 5;
    rec.onresult = function (e) {
      var r = e.results[e.results.length - 1];
      if (!r.isFinal) { heard(r[0].transcript + ' …'); return; }
      var alts = []; for (var i = 0; i < r.length; i++) alts.push(r[i].transcript);
      handle(alts);
    };
    rec.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        listening = false; setMicUI();
        status('Micro refusé. Autorisez le micro pour ce site.', 'err');
      } else if (e.error === 'network') {
        status('Pas de connexion Internet pour la reconnaissance vocale.', 'err');
      }
    };
    rec.onend = function () { if (listening) setTimeout(run, 150); };
    try { rec.start(); } catch (err) { setTimeout(run, 400); }
  }
  function stopListening() {
    listening = false; setMicUI();
    if (rec) try { rec.abort(); } catch (e) {}
    status('Écoute en pause.', 'warn');
  }

  /* ---------- Interface ---------- */
  var actx;
  function beep(f) {
    if (!opts.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + 0.12);
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate(f < 300 ? [60, 60, 60] : 40);
  }
  var opts = { sound: true };
  var css = '#sv-panel{position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483647;max-width:560px;margin:0 auto;' +
    'background:#14213d;color:#fff;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.35);font:15px/1.35 system-ui,Roboto,Arial,sans-serif;padding:12px}' +
    '#sv-panel *{box-sizing:border-box}' +
    '#sv-top{display:flex;align-items:center;gap:10px}' +
    '#sv-mic{flex:none;width:64px;height:64px;border-radius:50%;border:0;font-size:28px;background:#e63946;color:#fff;cursor:pointer}' +
    '#sv-mic.on{background:#2a9d8f;animation:svp 1.4s infinite}' +
    '@keyframes svp{0%{box-shadow:0 0 0 0 rgba(42,157,143,.7)}70%{box-shadow:0 0 0 14px rgba(42,157,143,0)}100%{box-shadow:0 0 0 0 rgba(42,157,143,0)}}' +
    '#sv-info{flex:1;min-width:0}#sv-stu{font-weight:700;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#sv-note{font-size:26px;font-weight:800;color:#ffd166;flex:none;min-width:60px;text-align:right}' +
    '#sv-heard{opacity:.75;font-style:italic;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}' +
    '#sv-status{margin-top:8px;padding:6px 10px;border-radius:8px;background:#ffffff1a}' +
    '#sv-status.ok{background:#2a9d8f55}#sv-status.err{background:#e6394677}#sv-status.warn{background:#f4a26155}' +
    '#sv-cands{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#sv-cands:empty{display:none}' +
    '#sv-cands button{border:0;border-radius:8px;padding:8px 10px;background:#ffd166;color:#14213d;font-weight:700;font-size:14px}' +
    '#sv-bar{display:flex;gap:6px;margin-top:8px}#sv-bar button{flex:1;border:0;border-radius:8px;padding:7px;background:#ffffff22;color:#fff;font-size:13px}' +
    'tr.sv-current>td{background:#ffd166!important}tr.sv-current input{outline:3px solid #e63946;font-weight:bold}' +
    'tr.sv-done>td{background:#90e0b0!important;transition:background .4s}';
  var panel, el = {};
  function buildUI() {
    var st = document.createElement('style'); st.id = 'sv-style'; st.textContent = css; document.head.appendChild(st);
    panel = document.createElement('div'); panel.id = 'sv-panel';
    panel.innerHTML = '<div id="sv-top"><button id="sv-mic" title="Micro">🎤</button>' +
      '<div id="sv-info"><div id="sv-stu">Saisie vocale prête (v2)</div><div id="sv-heard">Touchez le micro, puis dites : nom… note</div></div>' +
      '<div id="sv-note"></div></div><div id="sv-status"></div><div id="sv-cands"></div>' +
      '<div id="sv-bar"><button id="sv-undo">↶ Annuler</button><button id="sv-snd">🔊 Son</button><button id="sv-help">? Aide</button><button id="sv-close">✕ Fermer</button></div>';
    document.body.appendChild(panel);
    document.body.style.paddingBottom = '220px';
    ['mic', 'stu', 'heard', 'note', 'status', 'cands'].forEach(function (k) { el[k] = panel.querySelector('#sv-' + k); });
    el.mic.onclick = function () { listening ? stopListening() : (status('J\'écoute…', 'ok'), startListening()); };
    panel.querySelector('#sv-undo').onclick = undo;
    panel.querySelector('#sv-snd').onclick = function () { opts.sound = !opts.sound; this.textContent = opts.sound ? '🔊 Son' : '🔇 Muet'; };
    panel.querySelector('#sv-close').onclick = function () { stopListening(); panel.style.display = 'none'; clearMarks(); };
    panel.querySelector('#sv-help').onclick = function () {
      status('Dites le NOM (ou une partie), une petite pause, puis la NOTE : « douze vingt-cinq » = 12,25 · « quinze et demi » = 15,5 · « absent » = case vide. ' +
        'Commandes : « annule », « pause », « numéro 12 ».', 'ok');
    };
  }
  function status(t, cls) { el.status.textContent = t; el.status.className = cls || ''; }
  function heard(t) { el.heard.textContent = '« ' + t + ' »'; }
  function showStudent(row, val) {
    el.stu.textContent = row.num + '. ' + row.name;
    el.note.textContent = val === null || val === undefined ? '…' : fmtShow(val);
  }
  function setMicUI() { el.mic.classList.toggle('on', listening); el.mic.textContent = listening ? '🎙️' : '🎤'; }
  function showCandidates(list, pendingNote) {
    el.cands.innerHTML = '';
    list.forEach(function (r) {
      var b = document.createElement('button'); b.textContent = r.num + '. ' + r.name;
      b.onclick = function () {
        el.cands.innerHTML = ''; select(r);
        if (pendingNote) { writeNote(r, pendingNote.value); status('✔ ' + fmtShow(pendingNote.value) + ' saisi pour ' + r.name, 'ok'); }
        else status('Élève choisi. Dites la note.', 'ok');
      };
      el.cands.appendChild(b);
    });
  }

  buildUI();
  scanRows();
  if (!rows.length) status('Aucun tableau de notes trouvé sur cette page.', 'err');
  else status(rows.length + ' élèves détectés. Touchez 🎤 pour commencer.', 'ok');

  window.__saisieVocale = {
    toggle: function () { panel.style.display = panel.style.display === 'none' ? '' : 'none'; scanRows(); },
    handle: handle, parseNote: parseNote, rows: function () { return rows; }, rescan: scanRows
  };
})();
