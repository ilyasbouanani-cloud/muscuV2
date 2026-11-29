(function () {
'use strict';

/* =====================================================================
   Suivi de musculation — tout est stocké dans le localStorage de l'iPhone.
   Aucun compte, aucun serveur.
   ===================================================================== */

var KEY = 'suivi-muscu-v1';
var START_DATE = '2026-11-28';
var TYPES = {
  halt: { label: 'Haltères', unit: 'par haltère' },
  cote: { label: 'Barre ou machine', unit: 'par côté' },
  corps: { label: 'Poids du corps', unit: '' },
  cardio: { label: 'Vitesse et temps (cardio)', unit: '' }
};

/* ---------- Utilitaires ---------- */
function $(s) { return document.querySelector(s); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function pad(n) { return String(n).padStart(2, '0'); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function fmtN(n) { return (Math.round(n * 100) / 100).toString().replace('.', ','); }
function parseN(v) {
  var t = String(v == null ? '' : v).trim().replace(',', '.');
  if (t === '') return null;
  var n = parseFloat(t);
  return isFinite(n) ? n : null;
}
function todayISO() {
  var d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function fmtDate(iso) { return iso ? iso.split('-').reverse().join('/') : ''; }

/* ---------- Données de départ (valeurs au 28/11/2026, toutes modifiables) ---------- */
function seed() {
  var parts = [], exs = [];
  function P(name, note) {
    var p = { id: uid(), name: name, note: note || '', order: parts.length };
    parts.push(p);
    return p.id;
  }
  function E(pid, name, type, weight, o) {
    o = o || {};
    exs.push({
      id: uid(), partId: pid, name: name, type: type,
      weight: weight == null ? null : weight,
      values: o.values || [], startText: o.startText || '',
      note: o.note || '', group: o.group || '',
      sets: 4, reps: 10, weightDate: START_DATE,
      order: exs.filter(function (x) { return x.partId === pid; }).length
    });
  }
  var p, g;

  p = P('Pectoraux');
  g = 'Pectoraux avec haltères et pompes';
  E(p, 'Développé couché avec haltères', 'halt', 32, { group: g });
  E(p, 'Butterfly sur banc avec haltères', 'halt', 16, { group: g });
  E(p, 'Pull-over avec haltère', 'halt', 26, { group: g });
  E(p, 'Pompes', 'corps', null, { group: g });
  E(p, 'Iso latéral horizontal bench press', 'cote', 40);
  E(p, 'Standing chest press', 'cote', 50);
  E(p, 'Wide chest press', 'cote', 40);
  E(p, 'Butterfly pectoral', 'cote', 25);

  p = P('Triceps');
  E(p, 'Cable tower, position haute, face à la machine', 'cote', 27.5);
  E(p, 'Seated dip, position assise', 'cote', 60);
  g = 'Triceps';
  E(p, 'Barre', 'cote', 5, { group: g });
  E(p, 'Triceps couché avec haltères', 'halt', 8, { group: g });
  E(p, 'Cable tower, dos à la machine', 'cote', 15, { group: g });
  E(p, 'Dips', 'corps', null, { group: g });

  p = P('Épaules');
  g = 'Échauffement';
  for (var w = 1; w <= 3; w++) E(p, 'Échauffement ' + w, 'halt', 2.5, { group: g, note: 'Note d\u2019origine : « 3 exos × 3 »' });
  g = 'Épaules avec haltères';
  E(p, 'Développé militaire avec haltères', 'halt', 26, { group: g });
  E(p, 'Développé militaire avec retour au milieu', 'halt', 12, { group: g });
  E(p, 'Oiseau', 'halt', 6, { group: g });
  E(p, 'Oiseau gainé 10 secondes', 'halt', 6, { group: g });
  E(p, 'Shoulder press', 'cote', 40);
  E(p, 'Squat lunge', 'cote', 25);
  E(p, 'Reverse fly', 'cote', 25);

  p = P('Dos');
  E(p, 'Tractions', 'corps', null, { note: '10 répétitions au poids du corps' });
  E(p, 'Upper back', 'cote', 55, { note: 'Réglages : siège position 6, appui poitrine position 8' });
  E(p, 'Lat machine prise large', 'cote', null, { values: [60, 45], startText: '60 kg puis 45 kg par côté' });
  E(p, 'Lat machine prise courte', 'cote', 50);
  E(p, 'Tirage', 'cote', null, { values: [40, 55], startText: '40 kg à 55 kg par côté' });

  p = P('Biceps et avant-bras');
  g = 'Biceps avec haltères';
  E(p, 'Curl avec haltères, lent jusqu\u2019à la moitié', 'halt', 8, { group: g });
  E(p, 'Curl avec haltères, mouvement complet', 'halt', 8, { group: g });
  E(p, 'Curl marteau', 'halt', 12, { group: g });
  g = 'Biceps avec barre';
  E(p, 'Curl barre, mouvement haut', 'cote', 5, { group: g });
  E(p, 'Curl barre, mouvement à moitié', 'cote', 5, { group: g });
  E(p, 'Curl barre, mouvement complet', 'cote', 5, { group: g });
  E(p, 'Cable tower, position basse', 'cote', 25);
  E(p, 'Biceps devant la salle de massage', 'cote', 35);
  E(p, 'Avant-bras', 'cote', 15);

  return { version: 4, created: todayISO(), lastExport: null, parts: parts, exercises: exs, logs: [], weights: [] };
}

/* ---------- Stockage ---------- */
var S;
function migrateV2(o) {
  // « Cable tower, dos à la machine » appartient au parcours Triceps (pas « face à la machine »).
  var dos = o.exercises.find(function (e) { return e.name === 'Cable tower, dos à la machine' && !e.group; });
  var face = o.exercises.find(function (e) { return e.name === 'Cable tower, position haute, face à la machine' && e.group === 'Triceps'; });
  if (!dos || !face || dos.partId !== face.partId) return;
  dos.group = 'Triceps'; face.group = '';
  var names = ['Cable tower, position haute, face à la machine', 'Seated dip, position assise', 'Barre', 'Triceps couché avec haltères', 'Cable tower, dos à la machine', 'Dips'];
  var found = names.map(function (n) { return o.exercises.find(function (e) { return e.partId === dos.partId && e.name === n; }); }).filter(Boolean);
  var slots = found.map(function (e) { return e.order; }).sort(function (a, b) { return a - b; });
  found.forEach(function (e, i) { e.order = slots[i]; });
}
function migrateV3(o) {
  // Échauffement des épaules : du bandeau vers un parcours de 3 lignes (noms à personnaliser).
  var ep = o.parts.find(function (p) { return p.name === 'Épaules'; });
  if (!ep) return;
  if (ep.note === 'Échauffement : haltères de 2,5 kg ; note d\u2019origine : « 3 exos × 3 »') ep.note = '';
  if (o.exercises.some(function (e) { return e.partId === ep.id && e.group === 'Échauffement'; })) return;
  o.exercises.forEach(function (e) { if (e.partId === ep.id) e.order += 3; });
  for (var i = 1; i <= 3; i++) {
    o.exercises.push({ id: uid(), partId: ep.id, name: 'Échauffement ' + i, type: 'halt', weight: 2.5, values: [], startText: '',
      note: 'Note d\u2019origine : « 3 exos × 3 »', group: 'Échauffement', sets: 4, reps: 10, weightDate: START_DATE, order: i - 1 });
  }
}
function normalize(o) {
  o.parts = o.parts || []; o.exercises = o.exercises || []; o.logs = o.logs || []; o.weights = o.weights || [];
  o.exercises.forEach(function (e) {
    if (!e.values) e.values = [];
    if (!e.group) e.group = '';
    if (!e.note) e.note = '';
    if (!e.startText) e.startText = '';
    if (!e.sets) e.sets = 4;
    if (!e.reps) e.reps = 10;
    if (!e.weightDate) e.weightDate = START_DATE;
  });
  if ((o.version || 1) < 2) { migrateV2(o); o.version = 2; }
  if (o.version < 3) { migrateV3(o); o.version = 3; }
  if (o.version < 4) { o.version = 4; }
  return o;
}
function load() {
  var raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
  if (raw) {
    try {
      var o = JSON.parse(raw);
      if (!o || !Array.isArray(o.parts) || !Array.isArray(o.exercises)) throw new Error('format');
      S = normalize(o);
      return;
    } catch (e) {
      // Données illisibles : on les met de côté au lieu de les écraser.
      try { localStorage.setItem(KEY + '-illisible-' + Date.now(), raw); } catch (_) {}
    }
  }
  S = seed();
  save();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('⚠️ Enregistrement impossible (stockage plein ou bloqué)'); }
}

/* ---------- Accès aux données ---------- */
function parts() { return S.parts.slice().sort(function (a, b) { return a.order - b.order; }); }
function exsOf(pid) { return S.exercises.filter(function (e) { return e.partId === pid; }).sort(function (a, b) { return a.order - b.order; }); }
function exById(id) { return S.exercises.find(function (e) { return e.id === id; }); }
function partById(id) { return S.parts.find(function (p) { return p.id === id; }); }
function logsOf(id) { return S.logs.filter(function (l) { return l.exId === id; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }); }
function logFor(exId, date) { return S.logs.find(function (l) { return l.exId === exId && l.date === date; }); }
function uniqDates() {
  var m = {};
  S.logs.forEach(function (l) { m[l.date] = 1; });
  return Object.keys(m).sort().reverse();
}
function unitOf(e) { return TYPES[e.type] ? TYPES[e.type].unit : ''; }

function wLabel(e, w) {
  if (e.type === 'corps') return 'poids du corps';
  if (w == null) return '—';
  return fmtN(w) + ' kg ' + unitOf(e);
}
function startInfo(e) {
  if (e.type === 'corps') return 'poids du corps';
  if (e.type === 'cardio') return 'vitesse et temps (cardio)';
  if (e.weight != null) return fmtN(e.weight) + ' kg ' + unitOf(e);
  if (e.startText) return 'valeurs notées : ' + e.startText;
  return 'poids non défini';
}
function parseDur(str, plain) {
  var t = String(str == null ? '' : str).trim().toLowerCase().replace(',', '.');
  if (t === '') return null;
  var m;
  if ((m = t.match(/^(\d+(?:\.\d+)?)$/))) return Math.round(parseFloat(m[1]) * plain);
  if ((m = t.match(/^(\d+):(\d{1,2})$/))) return +m[1] * 60 + +m[2];
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*(?:min|mn|m)\s*(?:(\d+)\s*(?:s|sec)?)?$/))) return Math.round(parseFloat(m[1]) * 60) + (m[2] ? +m[2] : 0);
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec)$/))) return Math.round(parseFloat(m[1]));
  return null;
}
function fmtDur(sec) {
  var m = Math.floor(sec / 60), r = sec % 60;
  if (m && r) return m + ' min ' + r + ' s';
  if (m) return m + ' min';
  return r + ' s';
}
function fmtDurInput(sec, plain) {
  if (sec == null) return '';
  if (plain === 60) return sec % 60 === 0 ? String(sec / 60) : Math.floor(sec / 60) + ':' + pad(sec % 60);
  return sec < 60 ? String(sec) : Math.floor(sec / 60) + ':' + pad(sec % 60);
}
function cardioKind(e) {
  return logsOf(e.id).some(function (l) { return l.sets.some(function (s) { return s.v != null; }); }) ? 'speed' : 'time';
}
function metric(e, l) {
  if (e.type === 'cardio') {
    if (cardioKind(e) === 'speed') {
      var sv = l.sets.map(function (s) { return s.v; }).filter(function (v) { return v != null; });
      return sv.length ? Math.max.apply(null, sv) : null;
    }
    var tot = 0, any = false;
    l.sets.forEach(function (s) { if (s.d != null) { tot += s.d; any = true; } });
    return any ? Math.round(tot / 6) / 10 : null;
  }
  var vals = l.sets.map(function (s) { return e.type === 'corps' ? s.r : s.w; }).filter(function (v) { return v != null; });
  return vals.length ? Math.max.apply(null, vals) : null;
}
function metricLabel(e, v) {
  if (v == null) return '—';
  if (e.type === 'cardio') return fmtN(v) + (cardioKind(e) === 'speed' ? ' km/h' : ' min');
  return e.type === 'corps' ? v + ' rép.' : fmtN(v) + ' kg ' + unitOf(e);
}
function metricNote(e) {
  if (e.type === 'corps') return 'Meilleure série de chaque séance, en répétitions.';
  if (e.type === 'cardio') return cardioKind(e) === 'speed' ? 'Vitesse la plus élevée de chaque séance, en km/h.' : 'Durée totale de chaque séance, en minutes.';
  return 'Poids le plus lourd de chaque séance, en kg ' + unitOf(e) + '.';
}
function typeLabel(e) {
  if (e.type === 'corps') return 'poids du corps';
  if (e.type === 'cardio') return 'vitesse et temps';
  return 'poids ' + unitOf(e);
}
function typeBadge(e) {
  if (e.type === 'corps') return '🧍 Poids du corps (répétitions seulement)';
  if (e.type === 'cardio') return '🏃 Vitesse et temps (cardio)';
  return '⚖️ Poids <b>' + esc(unitOf(e)) + '</b>';
}
function setLabel(e) { return e.type === 'cardio' ? 'Intervalle ' : 'Série '; }
function countLabel(e, n) {
  var w = e.type === 'cardio' ? 'intervalle' : 'série';
  return n + ' ' + w + (n > 1 ? 's' : '');
}
function stats(e) {
  var ls = logsOf(e.id), pts = [], best = null;
  ls.forEach(function (l) {
    var v = metric(e, l);
    if (v != null) {
      pts.push({ date: l.date, v: v });
      if (!best || v > best.v) best = { v: v, date: l.date };
    }
  });
  var last = ls.length ? ls[ls.length - 1] : null;
  return { logs: ls, pts: pts, best: best, last: last, lastV: last ? metric(e, last) : null };
}
function setText(e, s) {
  if (e.type === 'cardio') {
    var bits = [];
    if (s.v != null) bits.push(fmtN(s.v) + ' km/h');
    if (s.d != null) bits.push('pendant ' + fmtDur(s.d));
    if (s.rest != null) bits.push('repos ' + fmtDur(s.rest));
    if (bits.length) return bits.join(', ');
    if (s.w == null && s.r == null) return 'non renseigné';
  }
  var r = s.r != null ? s.r + ' répétitions' : 'répétitions non renseignées';
  if (e.type === 'corps') return r + ' (poids du corps)';
  var w = s.w != null ? fmtN(s.w) + ' kg ' + unitOf(e) : 'poids non renseigné';
  return w + ' × ' + r;
}
function setLines(e, l) {
  var sets = l.sets;
  if (e.type !== 'cardio' && sets.length > 1) {
    var f = sets[0];
    if (sets.every(function (x) { return x.w === f.w && x.r === f.r; })) return [sets.length + ' séries · ' + setText(e, f)];
  }
  return sets.map(function (x, i) { return setLabel(e) + (i + 1) + ' · ' + setText(e, x); });
}

/* ---------- Poids de corps ---------- */
function weightOn(date) { return S.weights.find(function (w) { return w.date === date; }); }
function setWeight(date, kg) {
  S.weights = S.weights.filter(function (w) { return w.date !== date; });
  if (kg != null) S.weights.push({ date: date, kg: kg });
  S.weights.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  save();
}
function weightPts() { return S.weights.map(function (w) { return { date: w.date, v: w.kg }; }); }
function weightOK(v) { return v != null && v >= 20 && v <= 400; }

/* ---------- Interface : état ---------- */
var ui = { tab: 'home', progView: null, openSess: {}, openSessPart: {}, progOpen: {}, date: todayISO(), partId: null, open: {}, back: null, logEx: null, logDate: null, lastW: null };

function toast(msg) {
  var t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { t.hidden = true; }, 2600);
}

/* ---------- Graphiques SVG ---------- */
function shortDate(iso) { var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0].slice(2); }
function chartSVG(pts, big) {
  if (!pts.length) return '';
  var W = 320, H = big ? 200 : 40;
  var pl = big ? 40 : 4, pr = big ? 12 : 4, pt = big ? 14 : 5, pb = big ? 28 : 5;
  var ts = pts.map(function (p) { return Date.parse(p.date + 'T12:00:00'); });
  var tmin = Math.min.apply(null, ts), tmax = Math.max.apply(null, ts);
  var vs = pts.map(function (p) { return p.v; });
  var vmin = Math.min.apply(null, vs), vmax = Math.max.apply(null, vs);
  var equal = vmin === vmax;
  var lo = equal ? vmin - 1 : vmin, hi = equal ? vmax + 1 : vmax;
  function X(t) { return tmax === tmin ? pl + (W - pl - pr) / 2 : pl + (t - tmin) / (tmax - tmin) * (W - pl - pr); }
  function Y(v) { return pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb); }
  var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(ts[i]).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join(' ');
  var s = '<svg class="' + (big ? 'chart' : 'spark') + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Graphique de progression">';
  if (big) {
    var ticks = equal ? [vmin] : [vmin, (vmin + vmax) / 2, vmax];
    ticks.forEach(function (v) {
      var y = Y(v).toFixed(1);
      s += '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/>';
      s += '<text x="' + (pl - 5) + '" y="' + (+y + 3) + '" text-anchor="end">' + fmtN(Math.round(v * 10) / 10) + '</text>';
    });
    s += '<text x="' + pl + '" y="' + (H - 8) + '" text-anchor="start">' + shortDate(pts[0].date) + '</text>';
    if (pts.length > 1 && tmax !== tmin) s += '<text x="' + (W - pr) + '" y="' + (H - 8) + '" text-anchor="end">' + shortDate(pts[pts.length - 1].date) + '</text>';
  }
  if (pts.length > 1) s += '<path class="line" d="' + d + '"/>';
  pts.forEach(function (p, i) {
    if (big || i === pts.length - 1) s += '<circle class="dot" cx="' + X(ts[i]).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (big ? 4 : 3) + '"/>';
  });
  return s + '</svg>';
}

/* ---------- Rendu principal ---------- */
function groupedExs(pid) {
  var out = [];
  exsOf(pid).forEach(function (e) {
    var last = out[out.length - 1];
    if (e.group && last && last.group === e.group) last.items.push(e);
    else out.push({ group: e.group, items: [e] });
  });
  return out;
}
function renderGroups(pid, rowFn, manage) {
  var h = '';
  var blocks = groupedExs(pid);
  var plain = '';
  blocks.forEach(function (b) {
    if (b.group) {
      if (plain) { h += '<div class="list">' + plain + '</div>'; plain = ''; }
      h += '<div class="parcours"><div class="parcours-h"><span>Parcours « ' + esc(b.group) + ' »</span>' +
        (manage ? '<button class="icon" data-action="rename-group" data-id="' + pid + '" data-group="' + esc(b.group) + '" aria-label="Renommer le parcours">✎</button>' : '') +
        '</div>' + b.items.map(rowFn).join('') + '</div>';
    } else {
      plain += b.items.map(rowFn).join('');
    }
  });
  if (plain) h += '<div class="list">' + plain + '</div>';
  return h;
}

function backupDue() {
  if (S.logs.length < 3) return false;
  if (!S.lastExport) return true;
  return (Date.now() - Date.parse(S.lastExport)) > 14 * 86400000;
}

function daysAgo(iso) {
  var n = Math.round((Date.parse(todayISO() + 'T12:00:00') - Date.parse(iso + 'T12:00:00')) / 86400000);
  if (n <= 0) return 'aujourd\u2019hui';
  if (n === 1) return 'hier';
  return 'il y a ' + n + ' jours';
}
function partsDone(date) {
  return parts().filter(function (p) { return exsOf(p.id).some(function (e) { return logFor(e.id, date); }); });
}
function lastDateOfPart(pid) {
  var best = null;
  exsOf(pid).forEach(function (e) { logsOf(e.id).forEach(function (l) { if (!best || l.date > best) best = l.date; }); });
  return best;
}
function suggestParts() {
  return parts().filter(function (p) { return exsOf(p.id).length; })
    .map(function (p) { return { p: p, last: lastDateOfPart(p.id) }; })
    .sort(function (a, b) {
      if (!a.last && !b.last) return a.p.order - b.p.order;
      if (!a.last) return -1;
      if (!b.last) return 1;
      return a.last < b.last ? -1 : a.last > b.last ? 1 : a.p.order - b.p.order;
    }).slice(0, 2);
}
function vWeightCard() {
  var pts = weightPts();
  var h = '<section class="card"><h3>⚖️ Mon poids</h3>';
  if (pts.length) {
    var last = pts[pts.length - 1], first = pts[0];
    h += '<p><b style="font-size:22px">' + fmtN(last.v) + ' kg</b> <span class="muted">le ' + fmtDate(last.date) + '</span></p>';
    if (pts.length > 1) {
      var d = Math.round((last.v - first.v) * 10) / 10;
      h += '<p class="muted">' + (d === 0 ? 'Stable' : (d > 0 ? '+' : '−') + fmtN(Math.abs(d)) + ' kg') + ' depuis le ' + fmtDate(first.date) + '</p>';
    }
    h += chartSVG(pts, true);
  } else {
    h += '<p class="muted">Aucune pesée enregistrée. Ajoute ton poids pour voir sa courbe ici.</p>';
  }
  return h + '<button class="btn" data-action="open-weight">＋ Ajouter ou modifier mon poids</button></section>';
}
function vHome() {
  var dates = uniqDates();
  var h = '<section class="hero"><h2>Salut Ilyas 👋</h2>';
  if (dates.length) {
    var d = dates[0], ps = partsDone(d);
    h += '<p>Dernière séance : <b>' + fmtDate(d) + '</b> (' + daysAgo(d) + ')</p>' +
      '<div class="chips">' + ps.map(function (p) { return '<span class="tag">' + esc(p.name) + '</span>'; }).join('') + '</div>';
  } else {
    h += '<p class="muted">Aucune séance enregistrée pour l\u2019instant. Commence par « Saisir ».</p>';
  }
  h += '</section>';
  if (backupDue()) h += '<div class="warn">💾 Pas de sauvegarde récente. Une touche suffit :<button class="btn small" data-action="export-json">Sauvegarder maintenant</button></div>';
  var sg = suggestParts();
  if (sg.length) {
    h += '<section class="card"><h3>💡 À faire aujourd\u2019hui</h3><p class="muted">Les 2 parties du corps que tu as faites il y a le plus longtemps.</p>' +
      sg.map(function (x) {
        return '<button class="sugg" data-action="go-part" data-id="' + x.p.id + '"><span><b>' + esc(x.p.name) + '</b>' +
          '<small>' + (x.last ? 'Dernière fois : ' + fmtDate(x.last) + ' (' + daysAgo(x.last) + ')' : 'Jamais faite') + '</small></span><span class="plus">›</span></button>';
      }).join('') + '</section>';
  }
  h += vWeightCard();
  h += '<div class="homegrid">' +
    '<button data-action="tab" data-id="exos"><span class="ico">🏋️</span>Exercices</button>' +
    '<button data-action="tab" data-id="prog"><span class="ico">📈</span>Progrès</button>' +
    '<button data-action="tab" data-id="saisie"><span class="ico">✏️</span>Saisir</button>' +
    '<button data-action="tab" data-id="data"><span class="ico">💾</span>Données</button></div>';
  return h;
}

function weightField() {
  var w = weightOn(ui.date);
  return '<label class="field"><span>Mon poids ce jour-là (kg)' + (w ? '' : ' — à renseigner') + '</span>' +
    '<input type="text" inputmode="decimal" id="dayWeight" placeholder="ex. 78,5" value="' + (w ? fmtN(w.kg) : '') + '"></label>';
}
function vSaisie() {
  var ps = parts();
  if (!ps.length) return '<div class="card"><p>Aucune partie du corps. Va dans « Exercices » pour en ajouter.</p></div>';
  if (!ui.partId || !partById(ui.partId)) ui.partId = ps[0].id;
  var day = S.logs.filter(function (l) { return l.date === ui.date; });
  var h = '';
  if (backupDue()) h += '<div class="warn">💾 Pas de sauvegarde récente. Une touche suffit :<button class="btn small" data-action="export-json">Sauvegarder maintenant</button></div>';
  h += '<section class="card"><label class="field"><span>Date de la séance</span><input type="date" id="dayDate" value="' + esc(ui.date) + '"></label>' + weightField() +
    '<p class="muted">' + (day.length ? day.length + ' exercice' + (day.length > 1 ? 's' : '') + ' enregistré' + (day.length > 1 ? 's' : '') + ' ce jour-là' : 'Aucun exercice enregistré à cette date') + '</p></section>';
  h += '<div class="pills">' + ps.map(function (p) {
    var n = exsOf(p.id).filter(function (e) { return logFor(e.id, ui.date); }).length;
    return '<button class="pill ' + (p.id === ui.partId ? 'on' : '') + '" data-action="pick-part" data-id="' + p.id + '">' + esc(p.name) + (n ? '<span class="badge">' + n + '</span>' : '') + '</button>';
  }).join('') + '</div>';
  var p = partById(ui.partId);
  if (p.note) h += '<div class="note">💡 ' + esc(p.note) + '</div>';
  h += renderGroups(p.id, function (e) {
    var l = logFor(e.id, ui.date), st = stats(e);
    var sub = st.last ? 'Dernier : ' + metricLabel(e, st.lastV) + ' (' + fmtDate(st.last.date) + ')' : 'Départ : ' + startInfo(e);
    return '<div class="row"><button class="row-main" data-action="open-log" data-id="' + e.id + '">' +
      '<span class="row-title">' + esc(e.name) + '</span><span class="row-sub">' + esc(sub) + '</span>' +
      (e.note ? '<span class="row-note">' + esc(e.note) + '</span>' : '') + '</button>' +
      '<span class="row-end">' + (l ? '<span class="done">✓ ' + countLabel(e, l.sets.length) + '</span>' : '<span class="plus">＋</span>') +
      '<button class="icon" data-action="open-detail" data-id="' + e.id + '" aria-label="Historique et progression">📈</button></span></div>';
  }, false);
  h += '<button class="btn" data-action="new-ex" data-id="' + p.id + '">＋ Ajouter un exercice à « ' + esc(p.name) + ' »</button>';
  return h;
}

function vExos() {
  var ps = parts();
  var h = '<button class="btn primary" data-action="new-part">＋ Ajouter une partie du corps</button>';
  ps.forEach(function (p, i) {
    var list = exsOf(p.id), open = !!ui.open[p.id];
    h += '<section class="card"><div class="part-head">' +
      '<button class="part-toggle" data-action="toggle-part" data-id="' + p.id + '"><span class="chev">' + (open ? '▾' : '▸') + '</span><span><b>' + esc(p.name) + '</b><small>' + list.length + ' exercice' + (list.length > 1 ? 's' : '') + '</small></span></button>' +
      '<span class="mini">' +
      '<button class="icon" data-action="move-part" data-id="' + p.id + '" data-dir="-1" ' + (i === 0 ? 'disabled' : '') + ' aria-label="Monter">▲</button>' +
      '<button class="icon" data-action="move-part" data-id="' + p.id + '" data-dir="1" ' + (i === ps.length - 1 ? 'disabled' : '') + ' aria-label="Descendre">▼</button>' +
      '<button class="icon" data-action="edit-part" data-id="' + p.id + '" aria-label="Modifier la partie du corps">✎</button></span></div>';
    if (open) {
      if (p.note) h += '<div class="note">💡 ' + esc(p.note) + '</div>';
      h += renderGroups(p.id, function (e) {
        var idx = list.indexOf(e);
        return '<div class="row"><button class="row-main" data-action="open-detail" data-id="' + e.id + '">' +
          '<span class="row-title">' + esc(e.name) + '</span><span class="row-sub">' + esc(startInfo(e)) + '</span>' +
          (e.note ? '<span class="row-note">' + esc(e.note) + '</span>' : '') + '</button>' +
          '<span class="mini">' +
          '<button class="icon" data-action="move-ex" data-id="' + e.id + '" data-dir="-1" ' + (idx === 0 ? 'disabled' : '') + ' aria-label="Monter">▲</button>' +
          '<button class="icon" data-action="move-ex" data-id="' + e.id + '" data-dir="1" ' + (idx === list.length - 1 ? 'disabled' : '') + ' aria-label="Descendre">▼</button>' +
          '<button class="icon" data-action="edit-ex" data-id="' + e.id + '" aria-label="Modifier l\u2019exercice">✎</button></span></div>';
      }, true);
      h += '<button class="btn" data-action="new-ex" data-id="' + p.id + '">＋ Ajouter un exercice</button>';
    }
    h += '</section>';
  });
  if (!ps.length) h += '<div class="card"><p>Aucune partie du corps pour l\u2019instant.</p></div>';
  return h;
}

function evoHTML(e, st) {
  if (st.pts.length < 2) return '<small>' + st.logs.length + ' séance enregistrée</small>';
  var first = st.pts[0], last = st.pts[st.pts.length - 1];
  var d = Math.round((last.v - first.v) * 100) / 100;
  var cls = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
  var sign = d > 0 ? '+' : d < 0 ? '−' : '';
  var txt = e.type === 'corps' ? sign + Math.abs(d) + ' rép.' : e.type === 'cardio' ? sign + fmtN(Math.abs(d)) + (cardioKind(e) === 'speed' ? ' km/h' : ' min') : sign + fmtN(Math.abs(d)) + ' kg ' + unitOf(e);
  return '<small class="evo ' + cls + '">' + (d === 0 ? 'Stable' : txt) + ' <span class="muted" style="font-weight:400">depuis le ' + fmtDate(first.date) + '</span></small>';
}

function vSessions() {
  var dates = uniqDates();
  var h = '<button class="btn small" data-action="prog-back">← Progrès</button>';
  if (!dates.length) return h + '<div class="card"><p class="muted">Aucune séance enregistrée pour l\u2019instant.</p></div>';
  dates.forEach(function (d) {
    var ps = partsDone(d), open = !!ui.openSess[d], w = weightOn(d);
    h += '<section class="card"><button class="part-toggle" data-action="toggle-sess" data-id="' + d + '"><span class="chev">' + (open ? '▾' : '▸') + '</span>' +
      '<span><b>' + fmtDate(d) + '</b><small>' + daysAgo(d) + ' · ' + esc(ps.map(function (p) { return p.name; }).join(', ')) + '</small></span></button>';
    if (open) {
      if (w) h += '<p class="muted">⚖️ Poids ce jour-là : ' + fmtN(w.kg) + ' kg</p>';
      ps.forEach(function (p) {
        var key = d + '|' + p.id, po = !!ui.openSessPart[key];
        var items = exsOf(p.id).filter(function (e) { return logFor(e.id, d); });
        h += '<div class="subpart"><button class="part-toggle" data-action="toggle-sesspart" data-id="' + key + '"><span class="chev">' + (po ? '▾' : '▸') + '</span>' +
          '<span><b>' + esc(p.name) + '</b><small>' + items.length + ' exercice' + (items.length > 1 ? 's' : '') + '</small></span></button>';
        if (po) {
          items.forEach(function (e) {
            var l = logFor(e.id, d);
            h += '<button class="exlog" data-action="open-log" data-id="' + e.id + '" data-date="' + d + '"><b>' + esc(e.name) + '</b>' +
              (e.group ? '<small>Parcours « ' + esc(e.group) + ' »</small>' : '') +
              setLines(e, l).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') +
              (l.note ? '<span>📝 ' + esc(l.note) + '</span>' : '') + '</button>';
          });
        }
        h += '</div>';
      });
      h += '<button class="btn small" data-action="goto-day" data-id="' + d + '">✏️ Ouvrir dans Saisir</button>';
    }
    h += '</section>';
  });
  return h;
}
function vProgression() {
  var h = '<button class="btn small" data-action="prog-back">← Progrès</button>';
  parts().forEach(function (p) {
    var last = lastDateOfPart(p.id);
    var open = !!last && !!ui.progOpen[p.id];
    h += '<section class="card"><button class="part-toggle" data-action="toggle-prog" data-id="' + p.id + '"' + (last ? '' : ' disabled') + '>' +
      '<span class="chev">' + (last ? (open ? '▾' : '▸') : '') + '</span><span><b>' + esc(p.name) + '</b>' +
      '<small>' + (last ? 'Dernière fois : ' + fmtDate(last) + ' (' + daysAgo(last) + ')' : 'Pas encore fait') + '</small></span></button>';
    if (open) {
      exsOf(p.id).map(function (e) { return { e: e, st: stats(e) }; }).filter(function (x) { return x.st.logs.length; }).forEach(function (x) {
        var e = x.e, st = x.st;
        h += '<button class="prow" data-action="open-detail" data-id="' + e.id + '"><span class="grow"><b>' + esc(e.name) + '</b>' +
          '<small>Dernier : ' + esc(metricLabel(e, st.lastV)) + ' · Meilleur : ' + esc(st.best ? metricLabel(e, st.best.v) : '—') + '</small>' +
          evoHTML(e, st) + '</span>' + chartSVG(st.pts, false) + '</button>';
      });
    }
    h += '</section>';
  });
  return h;
}
function vProg() {
  if (ui.progView === 'sessions') return vSessions();
  if (ui.progView === 'progression') return vProgression();
  var dates = uniqDates();
  return '<div class="tiles two"><div class="tile"><b>' + dates.length + '</b><span>séance' + (dates.length > 1 ? 's' : '') + '</span></div>' +
    '<div class="tile"><b>' + (dates.length ? fmtDate(dates[0]).slice(0, 5) : '—') + '</b><span>dernière séance</span></div></div>' +
    '<button class="bigbtn" data-action="prog-sessions"><span class="ico">🕘</span><span><b>Dernières séances</b><small>L\u2019historique, séance par séance</small></span></button>' +
    '<button class="bigbtn" data-action="prog-progression"><span class="ico">📈</span><span><b>Progression</b><small>Poids et graphiques, par partie du corps</small></span></button>';
}

function vData() {
  var h = '<section class="card"><h3>Où sont mes données ?</h3>' +
    '<p>Elles restent sur cet iPhone, dans l\u2019application. Aucun compte, rien n\u2019est envoyé sur Internet.</p>' +
    '<div class="warn">⚠️ Utilise toujours l\u2019icône <b>Muscu</b> de ton écran d\u2019accueil. Les données saisies dans Safari ne sont pas partagées avec l\u2019icône de l\u2019écran d\u2019accueil.</div>' +
    '<p class="muted">' + S.logs.length + ' exercice' + (S.logs.length > 1 ? 's' : '') + ' enregistré' + (S.logs.length > 1 ? 's' : '') + ' sur ' + uniqDates().length + ' séance' + (uniqDates().length > 1 ? 's' : '') + '.</p></section>';
  h += '<section class="card"><h3>Exporter</h3>' +
    '<button class="btn primary" data-action="export-txt">📄 Exporter en fichier texte (.txt)</button>' +
    '<button class="btn" data-action="copy-txt">📋 Copier le texte</button>' +
    '<button class="btn" data-action="export-json">💾 Sauvegarde complète (.json)</button>' +
    '<p class="muted">Le .txt se lit facilement (par date, partie du corps, exercice). Le .json sert à tout restaurer.</p>' +
    '<p class="muted">' + (S.lastExport ? 'Dernière sauvegarde : ' + fmtDate(S.lastExport.slice(0, 10)) : 'Aucune sauvegarde faite pour l\u2019instant.') + '</p></section>';
  h += '<section class="card"><h3>Restaurer</h3><p class="muted">Remplace toutes les données actuelles par celles d\u2019un fichier .json de sauvegarde.</p>' +
    '<button class="btn" data-action="import-json">📥 Restaurer depuis un fichier .json</button></section>';
  h += '<section class="card"><h3>Zone sensible</h3><p class="muted">Efface toutes tes séances et remet la liste d\u2019exercices de départ.</p>' +
    '<button class="btn danger" data-action="reset">Tout effacer et recommencer</button></section>';
  return h;
}

var TITLES = { home: 'Accueil', saisie: 'Saisir une séance', exos: 'Mes exercices', prog: 'Ma progression', data: 'Mes données' };
function render(keepScroll) {
  var y = window.scrollY || 0;
  $('#title').textContent = ui.tab === 'prog' && ui.progView ? (ui.progView === 'sessions' ? 'Dernières séances' : 'Progression') : (TITLES[ui.tab] || 'Muscu');
  var f = { home: vHome, saisie: vSaisie, exos: vExos, prog: vProg, data: vData }[ui.tab] || vSaisie;
  $('#view').innerHTML = f();
  var tabs = document.querySelectorAll('#tabs button');
  Array.prototype.forEach.call(tabs, function (b) { b.classList.toggle('on', b.dataset.id === ui.tab); });
  window.scrollTo(0, keepScroll === false ? 0 : y);
}

/* ---------- Feuilles (fenêtres du bas) ---------- */
function openSheet(html) {
  var s = $('#sheet');
  s.innerHTML = '<div class="backdrop" data-action="close"></div><div class="panel" role="dialog" aria-modal="true">' + html + '</div>';
  s.hidden = false;
  document.body.classList.add('noscroll');
}
function closeSheet() {
  var s = $('#sheet');
  s.hidden = true; s.innerHTML = '';
  document.body.classList.remove('noscroll');
}
function closeOrBack() {
  var b = ui.back; ui.back = null;
  if (b) b(); else closeSheet();
}
function sheetHead(title, sub) {
  return '<div class="sheet-head"><div><h2>' + esc(title) + '</h2>' + (sub ? '<p class="muted">' + esc(sub) + '</p>' : '') + '</div>' +
    '<button class="x" data-action="close" aria-label="Fermer">✕</button></div>';
}

/* ---------- Saisie d'un exercice ---------- */
function setsHTML(e, sets) {
  if (e.type === 'cardio') {
    var hc = '<div class="setshead cardio"><span>#</span><span>km/h</span><span>Durée</span><span>Repos (s)</span><span></span></div>';
    sets.forEach(function (s, i) {
      hc += '<div class="setrow cardio" data-i="' + i + '"><span class="n">' + (i + 1) + '</span>' +
        '<input class="cv" type="text" inputmode="decimal" placeholder="km/h" aria-label="Vitesse de l\u2019intervalle ' + (i + 1) + ' en km/h" value="' + (s.v != null ? fmtN(s.v) : '') + '">' +
        '<input class="cd" type="text" inputmode="text" placeholder="2:30" aria-label="Durée de l\u2019intervalle ' + (i + 1) + '" value="' + fmtDurInput(s.d, 60) + '">' +
        '<input class="cr" type="text" inputmode="numeric" placeholder="30" aria-label="Repos après l\u2019intervalle ' + (i + 1) + ', en secondes" value="' + fmtDurInput(s.rest, 1) + '">' +
        '<button class="icon" data-action="del-set" data-i="' + i + '" aria-label="Retirer l\u2019intervalle">✕</button></div>';
    });
    return hc;
  }
  var nowt = e.type === 'corps';
  var h = '<div class="setshead ' + (nowt ? 'nowt' : '') + '"><span>Série</span>' +
    (nowt ? '' : '<span>Poids (kg ' + esc(unitOf(e)) + ')</span>') + '<span>Répétitions</span><span></span></div>';
  sets.forEach(function (s, i) {
    h += '<div class="setrow ' + (nowt ? 'nowt' : '') + '" data-i="' + i + '"><span class="n">' + (i + 1) + '</span>' +
      (nowt ? '' : '<input class="w" type="text" inputmode="decimal" placeholder="kg" aria-label="Poids de la série ' + (i + 1) + ' (' + esc(unitOf(e)) + ')" value="' + (s.w != null ? fmtN(s.w) : '') + '">') +
      '<input class="r" type="text" inputmode="numeric" placeholder="rép." aria-label="Répétitions de la série ' + (i + 1) + '" value="' + (s.r != null ? s.r : '') + '">' +
      '<button class="icon" data-action="del-set" data-i="' + i + '" aria-label="Retirer la série">✕</button></div>';
  });
  return h;
}
function readSets() {
  var rows = document.querySelectorAll('#sets .setrow'), out = [];
  Array.prototype.forEach.call(rows, function (row) {
    if (row.classList.contains('cardio')) {
      out.push({ v: parseN(row.querySelector('.cv').value), d: parseDur(row.querySelector('.cd').value, 60), rest: parseDur(row.querySelector('.cr').value, 1) });
      return;
    }
    var w = row.querySelector('.w'), r = row.querySelector('.r');
    var rv = parseN(r ? r.value : null);
    out.push({ w: w ? parseN(w.value) : null, r: rv == null ? null : Math.round(rv) });
  });
  return out;
}
function copySet(s) { return { w: s.w, r: s.r, v: s.v, d: s.d, rest: s.rest }; }
function uniform(sets) {
  if (!sets.length) return null;
  var f = sets[0];
  for (var i = 1; i < sets.length; i++) if (sets[i].w !== f.w || sets[i].r !== f.r) return null;
  return { w: f.w, r: f.r, n: sets.length };
}
function dateNoteFields(date, note) {
  return '<label class="field"><span>Date</span><input type="date" id="logDate" value="' + esc(date) + '"></label>' +
    '<label class="field"><span>Remarque (facultatif)</span><input type="text" id="logNote" value="' + esc(note) + '" placeholder="ex. dernière série difficile"></label>';
}
function simpleBody(e, st, date, note) {
  var corps = e.type === 'corps', h = '';
  if (corps) {
    h += '<label class="field big"><span>Répétitions par série</span><input id="sr" type="text" inputmode="numeric" value="' + (st.r != null ? st.r : '') + '"></label>';
  } else {
    h += '<label class="field big"><span>Poids (kg ' + esc(unitOf(e)) + ')</span><input id="sw" type="text" inputmode="decimal" placeholder="kg" value="' + (st.w != null ? fmtN(st.w) : '') + '"></label>';
  }
  h += '<p class="muted center" id="sumline"></p>';
  h += '<details><summary>⚙️ Plus d’options</summary><div class="two"><label class="field"><span>Nombre de séries</span><input id="sn" type="text" inputmode="numeric" value="' + st.n + '"></label>';
  if (!corps) h += '<label class="field"><span>Répétitions par série</span><input id="sr" type="text" inputmode="numeric" value="' + (st.r != null ? st.r : '') + '"></label>';
  h += '</div>' + dateNoteFields(date, note) +
    '<button class="btn" data-action="detail-mode">Séries différentes (poids ou répétitions)</button></details>';
  return h;
}
function detailBody(e, sets, date, note) {
  var cardio = e.type === 'cardio';
  return '<p class="muted">' + (cardio ? 'Une ligne par intervalle. Tout est facultatif.' : 'Une ligne par série.') + '</p><div id="sets">' + setsHTML(e, sets) + '</div>' +
    '<button class="btn" data-action="add-set">＋ Ajouter ' + (cardio ? 'un intervalle' : 'une série') + '</button>' + dateNoteFields(date, note);
}
function updateSum() {
  var s = $('#sumline'), n = $('#sn'), r = $('#sr');
  if (!s || !n || !r) return;
  s.textContent = (parseN(n.value) || 0) + ' séries × ' + (parseN(r.value) || 0) + ' répétitions';
}
function toDetailMode() {
  var e = exById(ui.logEx); if (!e) return;
  var w = $('#sw') ? parseN($('#sw').value) : null;
  var r = $('#sr') ? parseN($('#sr').value) : null;
  var n = $('#sn') ? Math.min(30, Math.max(1, Math.round(parseN($('#sn').value) || 1))) : 4;
  var date = $('#logDate').value || ui.logDate, note = $('#logNote').value;
  var sets = [];
  for (var i = 0; i < n; i++) sets.push({ w: e.type === 'corps' ? null : w, r: r == null ? null : Math.round(r) });
  $('#logbody').innerHTML = detailBody(e, sets, date, note);
}
function openLog(exId, date, back) {
  var e = exById(exId); if (!e) return;
  ui.back = back || null; ui.logEx = exId; ui.logDate = date || ui.date; ui.lastW = null;
  var existing = logFor(exId, ui.logDate), st = null, detailSets = null;
  if (e.type === 'cardio') {
    if (existing) detailSets = existing.sets.map(copySet);
    else {
      var pls = logsOf(exId), pv = pls.length ? pls[pls.length - 1] : null;
      detailSets = pv && pv.sets.length ? pv.sets.map(copySet) : [{ v: null, d: null, rest: null }];
    }
  }
  if (existing) {
    var sets = existing.sets.map(copySet);
    st = uniform(sets);
    if (!st) detailSets = sets;
  } else {
    var ls = logsOf(exId), prev = ls.length ? ls[ls.length - 1] : null, w = null;
    if (e.type !== 'corps') {
      if (prev) w = metric(e, prev);
      else if (e.weight != null) w = e.weight;
    }
    st = { w: w, r: e.reps || 10, n: e.sets || 4 };
  }
  var note = existing ? existing.note : '';
  var p = partById(e.partId);
  var h = sheetHead(e.name, (p ? p.name : '') + (e.group ? ' · ' + e.group : '') + ' · ' + fmtDate(ui.logDate));
  h += '<div class="unitbar">' + (e.type === 'corps' ? '🧍 <b>Poids du corps</b> : note seulement les répétitions.' :
    e.type === 'cardio' ? '🏃 <b>Vitesse (km/h)</b>, <b>durée</b> (2 = 2 min, 2:30 = 2 min 30 s) et <b>repos</b> en secondes, par intervalle.' :
    '⚖️ Poids saisi : <b>' + esc(unitOf(e)) + '</b> (jamais le total).') + '</div>';
  if (e.note) h += '<div class="note">' + esc(e.note) + '</div>';
  if (e.type !== 'corps' && e.values && e.values.length) {
    h += '<div class="chips"><span class="muted">Valeurs notées (touche pour remplir) :</span>' + e.values.map(function (v) {
      return '<button class="chip" data-action="chip" data-v="' + v + '">' + fmtN(v) + ' kg</button>';
    }).join('') + '</div>';
  }
  h += '<div id="logbody">' + (detailSets ? detailBody(e, detailSets, ui.logDate, note) : simpleBody(e, st, ui.logDate, note)) + '</div>';
  h += '<button class="btn primary" data-action="save-log">Enregistrer</button>';
  if (existing) h += '<button class="btn danger" data-action="del-log">Supprimer cet enregistrement</button>';
  openSheet(h);
  updateSum();
  var f = $('#sw') || $('#sr');
  if (f && !detailSets) { try { f.focus(); f.select(); } catch (err) {} }
}
function saveLog() {
  var e = exById(ui.logEx); if (!e) return;
  var sets = [];
  if ($('#sets')) {
    sets = readSets().filter(function (s) { return s.w != null || s.r != null || s.v != null || s.d != null || s.rest != null; });
    if (!sets.length) { toast(e.type === 'cardio' ? 'Ajoute au moins un intervalle' : 'Ajoute au moins une série'); return; }
  } else {
    var n = Math.min(30, Math.max(1, Math.round(parseN($('#sn').value) || 0)));
    if (!parseN($('#sn').value)) { toast('Indique le nombre de séries'); return; }
    var rv = parseN($('#sr').value), r = rv == null ? null : Math.round(rv), w = null;
    if (e.type !== 'corps') {
      w = parseN($('#sw').value);
      if (w == null) { toast('Indique le poids'); return; }
    } else if (r == null) { toast('Indique les répétitions'); return; }
    for (var i = 0; i < n; i++) sets.push({ w: w, r: r });
  }
  var date = $('#logDate').value || ui.logDate;
  var note = $('#logNote').value.trim();
  var cur = logFor(e.id, ui.logDate), clash = logFor(e.id, date);
  if (clash && clash !== cur) {
    if (!confirm('Il existe déjà un enregistrement de cet exercice le ' + fmtDate(date) + '. Le remplacer ?')) return;
    S.logs = S.logs.filter(function (l) { return l !== clash; });
  }
  if (cur) { cur.date = date; cur.sets = sets; cur.note = note; }
  else S.logs.push({ id: uid(), exId: e.id, date: date, sets: sets, note: note });
  if (ui.tab === 'saisie') ui.date = date;
  save(); toast('Enregistré ✓');
  render();
  closeOrBack();
}
function deleteLog() {
  var cur = logFor(ui.logEx, ui.logDate); if (!cur) return;
  if (!confirm('Supprimer cet enregistrement ?')) return;
  S.logs = S.logs.filter(function (l) { return l !== cur; });
  save(); render(); closeOrBack();
}

/* ---------- Fiche d'un exercice : historique + graphique ---------- */
function openDetail(id) {
  var e = exById(id); if (!e) return;
  ui.back = null;
  var st = stats(e), p = partById(e.partId);
  var h = sheetHead(e.name, (p ? p.name : '') + (e.group ? ' · parcours « ' + e.group + ' »' : ''));
  h += '<div class="unitbar">' + typeBadge(e) + '</div>';
  if (e.note) h += '<div class="note">' + esc(e.note) + '</div>';
  h += '<div class="stats3">' +
    '<div class="stat">Départ<br><b>' + esc(startInfo(e)) + '</b>' + fmtDate(e.weightDate) + '</div>' +
    '<div class="stat">Dernier<br><b>' + esc(st.last ? metricLabel(e, st.lastV) : '—') + '</b>' + (st.last ? fmtDate(st.last.date) : '') + '</div>' +
    '<div class="stat">Meilleur<br><b>' + esc(st.best ? metricLabel(e, st.best.v) : '—') + '</b>' + (st.best ? fmtDate(st.best.date) : '') + '</div></div>';
  if (st.pts.length) {
    h += chartSVG(st.pts, true);
    h += '<p class="muted">' + esc(metricNote(e)) + '</p>';
  } else {
    h += '<p class="muted">Pas encore de séance enregistrée : le graphique apparaîtra après ta première saisie.</p>';
  }
  h += '<button class="btn primary" data-action="open-log" data-id="' + e.id + '" data-from="detail" data-date="' + esc(todayISO()) + '">＋ Saisir une séance</button>';
  h += '<button class="btn" data-action="edit-ex" data-id="' + e.id + '" data-from="detail">✎ Modifier l\u2019exercice</button>';
  if (st.logs.length) {
    h += '<h3 style="margin-top:14px">Historique</h3>';
    st.logs.slice().reverse().forEach(function (l) {
      h += '<button class="hist" data-action="open-log" data-id="' + e.id + '" data-date="' + l.date + '" data-from="detail"><b>' + fmtDate(l.date) + '</b>' +
        l.sets.map(function (s, i) { return '<span>' + setLabel(e) + (i + 1) + ' · ' + esc(setText(e, s)) + '</span>'; }).join('') +
        (l.note ? '<span>📝 ' + esc(l.note) + '</span>' : '') + '</button>';
    });
  }
  openSheet(h);
}

/* ---------- Formulaires : exercice, partie du corps ---------- */
function openExForm(id, partId, back) {
  var e = id ? exById(id) : { name: '', type: 'halt', weight: null, values: [], startText: '', note: '', group: '', sets: 4, reps: 10, partId: partId };
  ui.back = back || null; ui.exEdit = id || null;
  var groups = {};
  exsOf(e.partId).forEach(function (x) { if (x.group) groups[x.group] = 1; });
  var h = sheetHead(id ? 'Modifier l\u2019exercice' : 'Nouvel exercice');
  h += '<label class="field"><span>Nom</span><input type="text" id="f_name" value="' + esc(e.name) + '"></label>';
  h += '<label class="field"><span>Partie du corps</span><select id="f_part">' + parts().map(function (p) {
    return '<option value="' + p.id + '"' + (p.id === e.partId ? ' selected' : '') + '>' + esc(p.name) + '</option>';
  }).join('') + '</select></label>';
  h += '<label class="field"><span>Matériel</span><select id="f_type">' + Object.keys(TYPES).map(function (k) {
    var t = TYPES[k];
    return '<option value="' + k + '"' + (k === e.type ? ' selected' : '') + '>' + t.label + (k === 'cardio' ? ' (vitesse, durée, repos)' : t.unit ? ' (poids ' + t.unit + ')' : ' (répétitions seulement)') + '</option>';
  }).join('') + '</select></label>';
  h += '<div id="f_wbox"><label class="field"><span>Poids de départ (kg, <span id="f_unit"></span>)</span><input type="text" inputmode="decimal" id="f_weight" value="' + (e.weight != null ? fmtN(e.weight) : '') + '" placeholder="laisser vide si plusieurs poids"></label>';
  h += '<details' + ((e.values && e.values.length) || e.startText ? ' open' : '') + '><summary>Plusieurs poids notés (facultatif)</summary>' +
    '<label class="field"><span>Valeurs rapides (séparées par des virgules)</span><input type="text" id="f_values" value="' + esc((e.values || []).map(fmtN).join(', ')) + '" placeholder="ex. 60, 45"></label>' +
    '<label class="field"><span>Texte libre</span><input type="text" id="f_text" value="' + esc(e.startText || '') + '" placeholder="ex. 60 kg puis 45 kg par côté"></label></details></div>';
  h += '<label class="field"><span>Parcours (facultatif)</span><input type="text" id="f_group" list="f_groups" value="' + esc(e.group) + '" placeholder="ex. Biceps avec haltères">' +
    '<datalist id="f_groups">' + Object.keys(groups).map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist></label>';
  h += '<label class="field"><span>Note / réglages (facultatif)</span><input type="text" id="f_note" value="' + esc(e.note) + '"></label>';
  h += '<div id="f_defaults"><div class="setshead" style="grid-template-columns:1fr 1fr"><span>Séries par défaut</span><span>Répétitions par défaut</span></div>' +
    '<div class="setshead" style="grid-template-columns:1fr 1fr;margin-top:4px"><input type="text" inputmode="numeric" id="f_sets" value="' + (e.sets || 4) + '"><input type="text" inputmode="numeric" id="f_reps" value="' + (e.reps || 10) + '"></div></div>';
  h += '<button class="btn primary" data-action="save-ex">Enregistrer</button>';
  if (id) h += '<button class="btn danger" data-action="del-ex">Supprimer l\u2019exercice</button>';
  openSheet(h);
  updateTypeUI();
}
function updateTypeUI() {
  var t = $('#f_type'); if (!t) return;
  var type = TYPES[t.value] ? t.value : 'halt';
  $('#f_wbox').hidden = type === 'corps' || type === 'cardio';
  $('#f_defaults').hidden = type === 'cardio';
  $('#f_unit').textContent = TYPES[type].unit;
}
function saveEx() {
  var name = $('#f_name').value.trim();
  if (!name) { toast('Donne un nom à l\u2019exercice'); return; }
  var type = $('#f_type').value;
  var noW = type === 'corps' || type === 'cardio';
  if (ui.exEdit) {
    var e0 = exById(ui.exEdit);
    if (e0 && e0.type !== type && (e0.type === 'cardio' || type === 'cardio') && S.logs.some(function (l) { return l.exId === e0.id; }) &&
      !confirm('Cet exercice a déjà des enregistrements. Ils seront conservés mais affichés dans l\u2019ancien format. Continuer ?')) return;
  }
  var weight = noW ? null : parseN($('#f_weight').value);
  var values = noW ? [] : $('#f_values').value.split(/[;,]\s*|\s{2,}/).map(parseN).filter(function (v) { return v != null; });
  var text = noW ? '' : $('#f_text').value.trim();
  var sets = Math.max(1, Math.round(parseN($('#f_sets').value) || 4));
  var reps = Math.max(1, Math.round(parseN($('#f_reps').value) || 10));
  var partId = $('#f_part').value;
  var data = { name: name, type: type, weight: weight, values: values, startText: text, note: $('#f_note').value.trim(), group: $('#f_group').value.trim(), sets: sets, reps: reps };
  if (ui.exEdit) {
    var e = exById(ui.exEdit);
    var changed = e.weight !== weight || e.startText !== text || e.values.join(',') !== values.join(',');
    if (e.partId !== partId) { e.partId = partId; e.order = exsOf(partId).length; }
    Object.keys(data).forEach(function (k) { e[k] = data[k]; });
    if (changed) e.weightDate = todayISO();
  } else {
    data.id = uid(); data.partId = partId; data.order = exsOf(partId).length; data.weightDate = todayISO();
    S.exercises.push(data);
    ui.exEdit = data.id;
  }
  ui.open[partId] = true;
  save(); toast('Enregistré ✓'); render();
  closeOrBack();
}
function deleteEx() {
  var e = exById(ui.exEdit); if (!e) return;
  var n = S.logs.filter(function (l) { return l.exId === e.id; }).length;
  var msg = 'Supprimer « ' + e.name + ' » ?' + (n ? '\n\nSes ' + n + ' enregistrement' + (n > 1 ? 's' : '') + ' seront aussi supprimés.' : '');
  if (!confirm(msg)) return;
  S.logs = S.logs.filter(function (l) { return l.exId !== e.id; });
  S.exercises = S.exercises.filter(function (x) { return x.id !== e.id; });
  save(); ui.back = null; closeSheet(); render();
}
function openPartForm(id) {
  var p = id ? partById(id) : { name: '', note: '' };
  ui.back = null; ui.partEdit = id || null;
  var h = sheetHead(id ? 'Modifier la partie du corps' : 'Nouvelle partie du corps');
  h += '<label class="field"><span>Nom</span><input type="text" id="p_name" value="' + esc(p.name) + '"></label>';
  h += '<label class="field"><span>Note (facultatif, ex. échauffement)</span><textarea id="p_note">' + esc(p.note) + '</textarea></label>';
  h += '<button class="btn primary" data-action="save-part">Enregistrer</button>';
  if (id) h += '<button class="btn danger" data-action="del-part">Supprimer cette partie du corps</button>';
  openSheet(h);
}
function savePart() {
  var name = $('#p_name').value.trim();
  if (!name) { toast('Donne un nom'); return; }
  var note = $('#p_note').value.trim();
  if (ui.partEdit) { var p = partById(ui.partEdit); p.name = name; p.note = note; }
  else { var np = { id: uid(), name: name, note: note, order: S.parts.length }; S.parts.push(np); ui.open[np.id] = true; }
  save(); toast('Enregistré ✓'); closeSheet(); render();
}
function deletePart() {
  var p = partById(ui.partEdit); if (!p) return;
  var ids = exsOf(p.id).map(function (e) { return e.id; });
  var n = S.logs.filter(function (l) { return ids.indexOf(l.exId) >= 0; }).length;
  var msg = 'Supprimer « ' + p.name + ' » et ses ' + ids.length + ' exercice' + (ids.length > 1 ? 's' : '') + ' ?' + (n ? '\n\nLes ' + n + ' enregistrement' + (n > 1 ? 's' : '') + ' associés seront aussi supprimés.' : '');
  if (!confirm(msg)) return;
  S.logs = S.logs.filter(function (l) { return ids.indexOf(l.exId) < 0; });
  S.exercises = S.exercises.filter(function (e) { return e.partId !== p.id; });
  S.parts = S.parts.filter(function (x) { return x.id !== p.id; });
  if (ui.partId === p.id) ui.partId = null;
  save(); closeSheet(); render();
}
function move(list, id, dir) {
  var i = list.findIndex(function (x) { return x.id === id; }), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  list.forEach(function (x, k) { x.order = k; });
  var t = list[i].order; list[i].order = list[j].order; list[j].order = t;
  save(); render();
}

/* ---------- Feuille « Mon poids » ---------- */
function openWeight() {
  ui.back = null;
  var date = todayISO(), w = weightOn(date);
  var h = sheetHead('Mon poids');
  h += '<label class="field"><span>Date</span><input type="date" id="wDate" value="' + esc(date) + '"></label>';
  h += '<label class="field big"><span>Poids (kg)</span><input id="wKg" type="text" inputmode="decimal" placeholder="kg" value="' + (w ? fmtN(w.kg) : '') + '"></label>';
  h += '<button class="btn primary" data-action="save-weight">Enregistrer</button>';
  h += '<button class="btn danger" data-action="del-weight">Supprimer la pesée de cette date</button>';
  openSheet(h);
  try { $('#wKg').focus(); } catch (err) {}
}

/* ---------- Export / import ---------- */
function buildTxt() {
  var L = [], now = new Date();
  L.push('SUIVI DE MUSCULATION');
  L.push('Export du ' + fmtDate(todayISO()) + ' à ' + pad(now.getHours()) + ':' + pad(now.getMinutes()));
  L.push('Poids : par haltère pour les haltères, par côté pour les barres et machines (valeurs non converties).');
  L.push('Séances classées de la plus récente à la plus ancienne.');
  L.push('');
  var dates = uniqDates();
  if (!dates.length) { L.push('Aucune séance enregistrée pour le moment.'); L.push(''); }
  dates.forEach(function (d) {
    L.push('==================================================');
    L.push('SÉANCE DU ' + fmtDate(d));
    L.push('==================================================');
    var wd = weightOn(d);
    if (wd) L.push('Poids de corps : ' + fmtN(wd.kg) + ' kg');
    parts().forEach(function (p) {
      var items = exsOf(p.id).map(function (e) { return { e: e, l: logFor(e.id, d) }; }).filter(function (x) { return x.l; });
      if (!items.length) return;
      L.push(''); L.push('# ' + p.name.toUpperCase());
      items.forEach(function (x) {
        var e = x.e;
        L.push('');
        L.push('  ' + e.name + (e.group ? '  [parcours : ' + e.group + ']' : '') + '  (' + typeLabel(e) + ')');
        x.l.sets.forEach(function (s, i) { L.push('    ' + setLabel(e) + (i + 1) + ' : ' + setText(e, s)); });
        if (x.l.note) L.push('    Remarque : ' + x.l.note);
      });
    });
    L.push('');
  });
  if (S.weights.length) {
    L.push('--------------------------------------------------');
    L.push('POIDS DE CORPS');
    L.push('--------------------------------------------------');
    S.weights.slice().reverse().forEach(function (w) { L.push('  ' + fmtDate(w.date) + ' : ' + fmtN(w.kg) + ' kg'); });
    L.push('');
  }
  L.push('--------------------------------------------------');
  L.push('LISTE DES EXERCICES ET VALEURS DE DÉPART');
  L.push('--------------------------------------------------');
  parts().forEach(function (p) {
    L.push(''); L.push('# ' + p.name.toUpperCase());
    if (p.note) L.push('  Note : ' + p.note);
    exsOf(p.id).forEach(function (e) {
      L.push('  - ' + e.name + (e.group ? ' [parcours : ' + e.group + ']' : '') + ' : ' + startInfo(e) + ' (départ du ' + fmtDate(e.weightDate) + ')' + (e.note ? ' — ' + e.note : ''));
    });
  });
  L.push('');
  return L.join('\n');
}
function download(blob, name) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
}
function shareOrDownload(text, name, mime) {
  var blob = new Blob([text], { type: mime });
  try {
    var file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: name }).catch(function (err) {
        if (!err || err.name !== 'AbortError') download(blob, name);
      });
    }
  } catch (err) { /* on retombe sur le téléchargement */ }
  download(blob, name);
  return Promise.resolve();
}
function markExport() { S.lastExport = new Date().toISOString(); save(); }
function importJSON(file) {
  if (!file) return;
  var r = new FileReader();
  r.onload = function () {
    try {
      var o = JSON.parse(r.result);
      if (!o || !Array.isArray(o.parts) || !Array.isArray(o.exercises) || !Array.isArray(o.logs)) throw new Error('format');
      if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde (' + o.logs.length + ' enregistrements) ?')) return;
      S = normalize(o); ui.partId = null; save(); render(); toast('Données restaurées ✓');
    } catch (e) { toast('Fichier non valide'); }
  };
  r.readAsText(file);
  $('#importFile').value = '';
}

/* ---------- Événements ---------- */
document.addEventListener('click', function (ev) {
  var el = ev.target.closest ? ev.target.closest('[data-action]') : null;
  if (!el) return;
  var a = el.dataset.action, id = el.dataset.id;
  switch (a) {
    case 'tab': ui.tab = id; if (id === 'prog') ui.progView = null; ui.back = null; closeSheet(); render(false); break;
    case 'prog-sessions': ui.progView = 'sessions'; render(false); break;
    case 'prog-progression': ui.progView = 'progression'; render(false); break;
    case 'prog-back': ui.progView = null; render(false); break;
    case 'toggle-sess': ui.openSess[id] = !ui.openSess[id]; render(); break;
    case 'toggle-sesspart': ui.openSessPart[id] = !ui.openSessPart[id]; render(); break;
    case 'go-part': ui.partId = id; ui.date = todayISO(); ui.tab = 'saisie'; render(false); break;
    case 'open-weight': openWeight(); break;
    case 'save-weight': {
      var wd = $('#wDate').value, wv = parseN($('#wKg').value);
      if (!wd) { toast('Choisis une date'); break; }
      if (!weightOK(wv)) { toast('Indique un poids valide (en kg)'); break; }
      setWeight(wd, wv); closeSheet(); render(); toast('Poids enregistré ✓'); break;
    }
    case 'del-weight': {
      var wd2 = $('#wDate').value;
      if (!weightOn(wd2)) { toast('Aucune pesée à cette date'); break; }
      if (confirm('Supprimer la pesée du ' + fmtDate(wd2) + ' ?')) { setWeight(wd2, null); closeSheet(); render(); }
      break;
    }
    case 'close': closeOrBack(); break;
    case 'pick-part': ui.partId = id; render(); break;
    case 'toggle-part': ui.open[id] = !ui.open[id]; render(); break;
    case 'toggle-prog': ui.progOpen[id] = !ui.progOpen[id]; render(); break;
    case 'goto-day': ui.date = id; ui.tab = 'saisie'; render(false); break;
    case 'open-detail': openDetail(id); break;
    case 'open-log':
      openLog(id, el.dataset.date, el.dataset.from === 'detail' ? function () { openDetail(id); } : null); break;
    case 'add-set': {
      var e = exById(ui.logEx), s = readSets(), last = s[s.length - 1];
      s.push(e.type === 'cardio' ? (last ? { v: last.v, d: last.d, rest: last.rest } : { v: null, d: null, rest: null }) : { w: last ? last.w : null, r: last ? last.r : (e.reps || 10) });
      $('#sets').innerHTML = setsHTML(e, s); break;
    }
    case 'del-set': {
      var e2 = exById(ui.logEx), s2 = readSets(); s2.splice(+el.dataset.i, 1);
      $('#sets').innerHTML = setsHTML(e2, s2); break;
    }
    case 'chip': {
      var sw = $('#sw');
      if (sw) { sw.value = fmtN(+el.dataset.v); break; }
      var inputs = document.querySelectorAll('#sets .w'), target = ui.lastW && document.body.contains(ui.lastW) ? ui.lastW : null;
      if (!target) Array.prototype.some.call(inputs, function (i) { if (!i.value.trim()) { target = i; return true; } return false; });
      if (!target) target = inputs[0];
      if (target) { target.value = fmtN(+el.dataset.v); }
      break;
    }
    case 'save-log': saveLog(); break;
    case 'detail-mode': toDetailMode(); break;
    case 'del-log': deleteLog(); break;
    case 'new-ex': openExForm(null, id, null); break;
    case 'edit-ex': {
      var from = el.dataset.from === 'detail';
      openExForm(id, null, from ? function () { openDetail(id); } : null); break;
    }
    case 'save-ex': saveEx(); break;
    case 'del-ex': deleteEx(); break;
    case 'new-part': openPartForm(null); break;
    case 'edit-part': openPartForm(id); break;
    case 'save-part': savePart(); break;
    case 'del-part': deletePart(); break;
    case 'move-part': move(parts(), id, +el.dataset.dir); break;
    case 'move-ex': { var ex = exById(id); move(exsOf(ex.partId), id, +el.dataset.dir); break; }
    case 'rename-group': {
      var old = el.dataset.group, nv = prompt('Nouveau nom du parcours :', old);
      if (nv && nv.trim() && nv.trim() !== old) {
        exsOf(id).forEach(function (x) { if (x.group === old) x.group = nv.trim(); });
        save(); render();
      }
      break;
    }
    case 'export-txt':
      markExport();
      shareOrDownload(buildTxt(), 'suivi-musculation-' + todayISO() + '.txt', 'text/plain');
      render(); break;
    case 'copy-txt': {
      var txt = buildTxt();
      var done = function () { markExport(); toast('Texte copié ✓'); render(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { toast('Copie impossible'); });
      else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e3) { toast('Copie impossible'); } ta.remove(); }
      break;
    }
    case 'export-json':
      markExport();
      shareOrDownload(JSON.stringify(S, null, 2), 'sauvegarde-musculation-' + todayISO() + '.json', 'application/json');
      render(); break;
    case 'import-json': $('#importFile').click(); break;
    case 'reset':
      if (confirm('Effacer TOUTES tes séances et remettre la liste de départ ?') && confirm('Dernière confirmation : cette action est définitive.')) {
        S = seed(); ui.partId = null; ui.open = {}; save(); render(); toast('Données réinitialisées');
      }
      break;
  }
});
document.addEventListener('change', function (ev) {
  var t = ev.target;
  if (t.id === 'dayDate') { if (t.value) { ui.date = t.value; render(); } }
  else if (t.id === 'f_type') updateTypeUI();
  else if (t.id === 'dayWeight') {
    var v = parseN(t.value);
    if (t.value.trim() === '') { setWeight(ui.date, null); toast('Poids retiré'); }
    else if (!weightOK(v)) toast('Poids non valide (en kg)');
    else { setWeight(ui.date, v); toast('Poids enregistré ✓'); }
  }
  else if (t.id === 'wDate') { var ww = weightOn(t.value); $('#wKg').value = ww ? fmtN(ww.kg) : ''; }
  else if (t.id === 'importFile') importJSON(t.files && t.files[0]);
});
document.addEventListener('focusin', function (ev) {
  var t = ev.target;
  if (t.classList && t.classList.contains('w')) ui.lastW = t;
});

document.addEventListener('input', function (ev) {
  var id = ev.target && ev.target.id;
  if (id === 'sn' || id === 'sr') updateSum();
});

/* ---------- Démarrage ---------- */
(function buildNav() {
  var items = [['exos', '🏋️', 'Exercices'], ['prog', '📈', 'Progrès'], ['home', '🏠', 'Accueil'], ['saisie', '✏️', 'Saisir'], ['data', '💾', 'Données']];
  $('#tabs').innerHTML = items.map(function (t) {
    return '<button data-action="tab" data-id="' + t[0] + '"><span class="ico">' + t[1] + '</span>' + t[2] + '</button>';
  }).join('');
  var hb = $('#homeBtn'); if (hb && hb.parentNode) hb.parentNode.removeChild(hb);
})();
load();
render(false);
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}

if (window.__TEST__) {
  window.__TEST__.api = {
    get S() { return S; }, buildTxt: buildTxt, vSaisie: vSaisie, vExos: vExos, vProg: vProg, vData: vData,
    stats: stats, exsOf: exsOf, parts: parts, openLog: openLog, openDetail: openDetail, openExForm: openExForm,
    vHome: vHome, vSessions: vSessions, vProgression: vProgression, setWeight: setWeight, suggestParts: suggestParts, parseDur: parseDur, setText: setText, readSets: readSets, setLines: setLines, chartSVG: chartSVG, setsHTML: setsHTML, normalize: normalize, toDetailMode: toDetailMode, ui: ui, uid: uid
  };
}
})();
