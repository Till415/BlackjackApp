/* Blackjack-Trainer: Oberfläche. Keine Netzwerkzugriffe, alles lokal. */
(function () {
  'use strict';
  var BJ = window.BJ;

  // Sichtbare Höhe als CSS-Variable (für Karten- und Tabellengrößen).
  function fitHeight() {
    var h = window.innerHeight;
    var r = document.documentElement.style;
    r.setProperty('--H', h + 'px');
    r.setProperty('--vh', (h / 100) + 'px');
  }
  fitHeight();
  window.addEventListener('resize', fitHeight);
  window.addEventListener('orientationchange', function () { setTimeout(fitHeight, 300); });
  var COLS = BJ.COLS, ACT = BJ.ACTIONS;
  var KEY = 'bjt.v1';

  /* ---------- Speicher: nur Zähler, kein Handverlauf -> feste Größe ---------- */
  function fresh() { return { v: 1, stats: {}, hands: 0, correct: 0, streak: 0, best: 0, edits: {}, explain: true, franzi: false, family: true, speedBests: {}, speedSec: 3, retry: true, retryN: 3 }; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === 1) { var f = fresh(); for (var k in f) if (!(k in d)) d[k] = f[k]; return d; }
    } catch (e) {}
    return fresh();
  }
  var D = load();
  if (D.speedBest) { if (!D.speedBests['3'] || D.speedBests['3'] < D.speedBest) D.speedBests['3'] = D.speedBest; delete D.speedBest; }
  function sBest() { return D.speedBests[String(D.speedSec)] || 0; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }

  /* ---------- Laufzeitzustand ---------- */
  var ui = { screen: 'home', anim: '', tab: 'hard', statTab: 'hard', editing: false, sel: null,
    mode: 'all', sc: 0, st: 0, hand: null, dealt: false, answer: null, flip: false,
    confirmReset: false, confirmTable: false, queue: [], count: 0, retry: false };

  var TEXT = {
    hard: 'Hard Hands haben kein Ass, das als 11 zählt, und damit kein Sicherheitsnetz. Vertrau der Mathematik statt dem Gefühl: Bei 12 bis 16 gegen schwache Dealerkarten stehst du und lässt den Dealer sich überkaufen.',
    soft: 'Soft Hands haben ein Ass, das als 11 zählt und dich vor dem Überkaufen schützt. Sei nicht zu passiv: Nutze die Flexibilität, um mutig zu verdoppeln oder zu ziehen.',
    pairs: 'Bei zwei gleichen Karten darfst du teilen. Teile nie Zehner, denn 20 ist zu stark. Asse und Achten teilst du immer, so werden aus einer schwierigen Hand zwei Chancen.'
  };
  var TABS = [['hard', 'Hard'], ['soft', 'Soft'], ['pairs', 'Paare']];
  var ICON = {
    home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
    strategy: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16',
    stats: 'M5 20V10M12 20V4M19 20v-7',
    settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
    back: 'M15 18l-6-6 6-6', chev: 'M9 6l6 6-6 6',
    help: 'M9.5 9.5a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17.5h.01'
  };
  function svg(p, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  function chev() { return '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="' + ICON.chev + '"/></svg>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- Startseite ---------- */
  function home() {
    var pct = D.hands ? Math.round(100 * D.correct / D.hands) + ' %' : '–';
    var modes = [['pairs', 'Paare', 'Nur Paare üben', [['9', '♠'], ['9', '♥']]], ['soft', 'Soft Hands', 'Hände mit Ass', [['A', '♣'], ['7', '♦']]],
      ['hard', 'Hard Hands', 'Hände ohne Ass', [['9', '♠'], ['3', '♥']]], ['weak', 'Schwächste Hände', 'Deine Fehler üben', null]];
    return '<div class="scroll"><div class="col">' +
      '<div class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C9 6 4 8.5 4 13a4 4 0 0 0 7 2.6L10 21h4l-1-5.4A4 4 0 0 0 20 13c0-4.5-5-7-8-11z"/></svg><span>Blackjack-Trainer</span></div>' +
      '<button class="tile-main" data-a="start" data-x="all"><span><span class="t-title">Training</span><span class="t-sub">Alle Hände, starte hier</span></span>' + chev() + '</button>' +
      '<div class="grid2">' + modes.map(function (m) {
        return '<button class="tile" data-a="start" data-x="' + m[0] + '">' + (m[3] ? '<span class="mcs" aria-hidden="true">' + m[3].map(function (c) {
          return '<span class="mc' + (c[1] === '♥' || c[1] === '♦' ? ' red' : '') + '">' + c[0] + '<i>' + (c[0] === 'A' && !D.family ? '🍑' : c[1]) + '</i></span>';
        }).join('') + '</span>' : '') + '<b>' + m[1] + '</b><small>' + m[2] + '</small></button>';
      }).join('') + '</div>' +
      '<div class="row-sp"><button class="tile-speed" data-a="start" data-x="speed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7.5"/><path d="M12 14V10.5M10 3h4M18.5 7.5l1.5-1.5"/></svg><b>Speed</b><small>Rekord</small><strong>' + sBest() + '</strong></button>' +
      '<div class="tile-cc" aria-disabled="true"><span class="badge">Bald verfügbar</span><span class="t-title">Card Counting</span></div></div>' +
      '<div class="perf-head"><h2>Deine Leistung</h2><button class="btn-outline' + (ui.confirmReset ? ' warn' : '') + '" data-a="reset">' + (ui.confirmReset ? 'Wirklich?' : 'Zurücksetzen') + '</button></div>' +
      '<div class="perf"><div class="perf-nums">' +
        '<div><b>' + D.hands + '</b><span>Hände gespielt</span></div>' +
        '<div><b>' + D.best + '</b><span>Längste Serie (alle Hände)</span></div>' +
        '<div><b>' + pct + '</b><span>Richtig</span></div></div>' +
        '<button class="link-row" data-a="nav" data-x="stats"><span>Stärken &amp; Schwächen ansehen</span>' + chev() + '</button></div>' +
      '</div></div>';
  }

  /* ---------- Training ---------- */
  function cardHTML(c, dealer) {
    return '<div class="card' + (dealer ? ' dealer' : '') + (c.red ? ' red' : '') + (ui.flip ? ' flip' : '') + '">' +
      '<span class="rk">' + c.rank + '</span><span class="st">' + (!D.family && c.rank === 'A' ? '🍑' : !D.family && c.rank === 'K' ? '🍆' : c.suit) + '</span><span class="ct">' + c.suit + '</span><span class="bk"></span></div>';
  }
  function training() {
    var h = ui.hand, pct = ui.st ? Math.round(100 * ui.sc / ui.st) + ' %' : '–';
    var dealerCard = ui.dealt ? cardHTML(h.dealer, true) : '<div class="card dealer back"></div>';
    var pCards = ui.dealt ? h.player.map(function (c) { return cardHTML(c); }).join('') : '<div class="card back"></div><div class="card back"></div>';
    var panel;
    var speed = ui.mode === 'speed';
    if (!ui.dealt) {
      panel = speed
        ? '<div class="panel deal-panel"><p>' + D.speedSec + (D.speedSec === 1 ? ' Sekunde' : ' Sekunden') + ' pro Hand.<br>Zu langsam oder falsch: Game Over.</p><button class="btn-big yellow" data-a="deal">Start</button></div>'
        : '<div class="panel deal-panel"><p>Drücke „Austeilen“,<br>um zu starten.</p><button class="btn-big" data-a="deal">Austeilen</button></div>';
    } else if (ui.answer && ui.answer.over) {
      var o = ui.answer;
      panel = '<div class="panel feedback bad over"><div class="fb-head"><b>GAME OVER</b><span>' + (o.reason === 'time' ? 'Zeit abgelaufen' : 'Falsch, richtig wäre: ' + ACT[o.right]) + '</span></div>' +
        '<div class="over-score"><div><b>' + ui.sc + '</b><span>Serie</span></div><div><b>' + sBest() + '</b><span>Rekord (' + D.speedSec + ' s)</span></div></div>' +
        '<button class="btn-next" data-a="restart">Neustart</button></div>';
    } else if (ui.answer && ui.answer.speed) {
      panel = '<div class="panel feedback ok franzi quick"><div class="fb-head"><b>RICHTIG</b></div></div>';
    } else if (!ui.answer) {
      var pair = h.cell.cat === 'pairs';
      panel = '<div class="panel actions">' + (speed ? '<div class="timer t' + D.speedSec + '"><i></i></div>' : '') + '<div class="act-row"><button class="act big" data-a="act" data-x="H">Hit</button><button class="act big" data-a="act" data-x="ST">Stand</button></div>' +
        '<div class="act-row sm"><button class="act small" data-a="act" data-x="SP"' + (pair ? '' : ' disabled') + '>Split</button><button class="act small" data-a="act" data-x="D">Double</button></div></div>';
    } else {
      var a = ui.answer;
      panel = '<div class="panel feedback ' + (a.ok ? 'ok' : 'bad') + (a.franzi ? ' franzi' : '') + '"><div class="fb-head"><b>' + (a.ok ? 'RICHTIG' : 'FALSCH') + '</b>' + (a.franzi ? '' : '<span>' +
        (a.ok ? ACT[a.right] + ' ist laut Tabelle richtig.' : 'Richtig wäre: ' + ACT[a.right]) + '</span>') + '</div>' +
        (D.explain && !a.franzi ? '<div class="why"><b>Warum?</b>' + esc(a.why) + '</div>' : '') +
        '<button class="btn-next" data-a="next">Nächste Hand</button></div>';
    }
    return '<div class="felt"><div class="topbar">' +
      '<button class="round" data-a="home" aria-label="Zurück zur Startseite">' + svg(ICON.back) + '</button>' +
      '<div class="mode"><small>Modus</small><b>' + BJ.MODES[ui.mode].name + '</b></div>' +
      (speed ? '<div class="score"><b>Serie ' + ui.sc + '</b><span>Rekord ' + sBest() + '</span></div></div>'
             : '<div class="score"><b>' + ui.sc + ' / ' + ui.st + '</b><span>' + pct + '</span></div></div>') +
      '<div class="table-area"><div class="row-cards">' + dealerCard + '<div class="deck"></div></div>' +
      '<div class="dealer-lbl">Dealer</div>' +
      '<div class="row-cards player-row">' + pCards + '</div>' +
      '<div class="hand-lbl">' + (ui.dealt ? (ui.retry ? '<span class="pill">Wiederholung</span>' : '') + h.label : '') + '</div></div>' +
      (speed ? '' : '<button class="fab" data-a="help" aria-label="Strategie-Übersicht öffnen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="' + ICON.help + '"/></svg></button>') + '</div>' + panel;
  }

  /* ---------- Tabellen ---------- */
  function seg(cur, act) {
    return '<div class="seg">' + TABS.map(function (t) {
      return '<button class="' + (cur === t[0] ? 'on' : '') + '" data-a="' + act + '" data-x="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  function head(first) {
    return '<div class="g">' + first + COLS.map(function (c) { return '<div class="h">' + c + '</div>'; }).join('') + '</div>';
  }
  function stratRows(cat, clickable) {
    return BJ.DEFAULT[cat].rows.map(function (r) {
      return '<div class="g"><div class="rl">' + r + '</div>' + COLS.map(function (col) {
        var a = BJ.action(cat, r, col, D.edits), k = BJ.cellKey(cat, r, col);
        var cls = 'cell ' + a + (BJ.isDefault(cat, r, col, D.edits) ? '' : ' edited') + (ui.sel === k ? ' sel' : '');
        return clickable ? '<button class="' + cls + '" data-a="cell" data-x="' + k + '" aria-label="' + r + ' gegen ' + col + ': ' + ACT[a] + '">' + a + '</button>'
                         : '<div class="' + cls + '">' + a + '</div>';
      }).join('') + '</div>';
    }).join('');
  }
  function legend(cls) {
    return '<div class="legend ' + (cls || '') + '">' + [['H', 'Hit'], ['ST', 'Stand'], ['D', 'Double'], ['SP', 'Split']].map(function (l) {
      return '<div><span class="cell ' + l[0] + '">' + l[0] + '</span>' + l[1] + '</div>';
    }).join('') + '</div>';
  }
  function strategy() {
    var t = ui.tab, info, edited = Object.keys(D.edits).length;
    if (!ui.editing) info = '<p class="desc">' + TEXT[t] + '</p>';
    else if (ui.sel) {
      var p = ui.sel.split('|'), cur = BJ.action(p[0], p[1], p[2], D.edits);
      info = '<div class="edit-box"><p>' + p[1] + ' gegen ' + p[2] + ' <span class="hint">(Standard: ' + ACT[BJ.action(p[0], p[1], p[2], {})] + ')</span></p><div class="pick">' +
        ['H', 'ST', 'D', 'SP'].map(function (a) {
          return '<button class="' + a + (a === cur ? ' cur' : '') + '" data-a="set" data-x="' + a + '"' + (a === 'SP' && p[0] !== 'pairs' ? ' disabled' : '') + '>' + ACT[a] + '</button>';
        }).join('') + '</div></div>';
    } else {
      info = '<p class="desc">Tippe auf ein Feld, um Hit, Stand, Double oder Split festzulegen. Geänderte Felder sind weiß umrandet.</p>';
    }
    return '<div class="scroll fixed"><div class="col tight">' +
      '<div class="title-row"><h1>Strategie-Tabelle</h1><button class="btn-outline" data-a="edit">' + (ui.editing ? 'Fertig' : 'Bearbeiten') + '</button></div>' +
      seg(t, 'tab') + '<div class="info">' + info + '</div>' +
      (edited ? '<div class="reset-row"><span>' + edited + (edited === 1 ? ' Feld' : ' Felder') + ' geändert</span><button class="btn-outline sm' + (ui.confirmTable ? ' warn' : '') + '" data-a="resetTable">' + (ui.confirmTable ? 'Wirklich zurücksetzen?' : 'Auf Standard zurücksetzen') + '</button></div>' : '') +
      '<div class="tbl fit' + (edited ? ' has-edits' : '') + (ui.editing ? ' editing' : '') + '"><div class="dl">Dealer</div>' + head('<div></div>') + stratRows(t, ui.editing) + '</div>' +
      legend('row4') + '</div></div>';
  }
  function stats() {
    var t = ui.statTab;
    var rows = BJ.DEFAULT[t].rows.map(function (r) {
      return '<div class="g"><div class="rl">' + r + '</div>' + COLS.map(function (col) {
        var s = D.stats[BJ.cellKey(t, r, col)];
        if (!s || !s[1]) return '<div class="cell nd">–</div>';
        var p = Math.round(100 * s[0] / s[1]);
        return '<div class="cell ' + (p >= 80 ? 'H' : p >= 50 ? 'ST' : 'D') + '">' + p + '</div>';
      }).join('') + '</div>';
    }).join('');
    return '<div class="scroll"><div class="col"><h1>Stärken &amp; Schwächen</h1>' + seg(t, 'stab') +
      '<p class="desc">Trefferquote in Prozent für jede Kombination aus deiner Hand und der Dealerkarte. Rote Felder übst du gezielt im Modus „Schwächste Hände“.</p>' +
      '<div class="tbl"><div class="dl">Dealer</div>' + head('<div></div>') + rows + '</div>' +
      '<div class="legend"><div><span class="cell nd">%</span>Keine Daten</div><div><span class="cell H">%</span>Sehr gut</div>' +
      '<div><span class="cell ST">%</span>Okay</div><div><span class="cell D">%</span>Schwach</div></div></div></div>';
  }
  function help() {
    return '<div class="scroll"><div class="help-head"><button class="round" data-a="closeHelp" aria-label="Zurück zum Training">' + svg(ICON.back) + '</button><b>Übersicht</b></div>' +
      TABS.map(function (t) {
        return '<div class="mini">' + head('<div class="h name">' + t[1] + '</div>') + stratRows(t[0], false) + '</div>';
      }).join('') + legend('small') + '</div>';
  }
  function settings() {
    return '<div class="scroll"><div class="col"><h1>Einstellungen</h1><h3 class="sect">Allgemein</h3><div class="list">' +
      '<div class="li"><span>Dealer bei Soft 17</span><span>Zieht (H17)</span></div>' +
      '<div class="li"><span>Surrender</span><span>Nein</span></div>' +
      '<div class="li"><span>Franzi-Modus</span><button class="toggle' + (D.franzi ? ' on' : '') + '" data-a="toggleFranzi" aria-label="Franzi-Modus" aria-pressed="' + D.franzi + '"></button></div>' +
      '<div class="li"><span>Entwickler Modus</span><button class="toggle' + (!D.family ? ' on' : '') + '" data-a="toggleFamily" aria-label="Entwickler Modus" aria-pressed="' + !D.family + '"></button></div>' +
      '<div class="li"><span>Erklärung nach jeder Hand</span><button class="toggle' + (D.explain ? ' on' : '') + '" data-a="toggleExplain" aria-label="Erklärung nach jeder Hand" aria-pressed="' + D.explain + '"></button></div>' +
      '<div class="li"><span>Fehler wiederholen<small class="sub">Falsche Hände kommen später erneut</small></span><button class="toggle' + (D.retry ? ' on' : '') + '" data-a="toggleRetry" aria-label="Fehler wiederholen" aria-pressed="' + D.retry + '"></button></div>' +
      '<div class="li col-li"><div class="li-row"><span>Fehler kommen wieder nach</span><b id="retryVal">' + D.retryN + ' Händen</b></div>' +
      '<input type="range" class="range" min="3" max="10" step="1" value="' + D.retryN + '" data-in="retryN" aria-label="Fehler kommen wieder nach so vielen Händen"></div>' +
      '</div><h3 class="sect">Spielmodi</h3><div class="list">' +
      '<div class="li col-li"><div class="li-row"><span>Speed: Zeit bis Game Over<small class="sub">(gilt auch für den Rekord)</small></span><b id="speedVal">' + D.speedSec + ' s</b></div>' +
      '<input type="range" class="range" min="2" max="10" step="1" value="' + D.speedSec + '" data-in="speedSec" aria-label="Sekunden bis Game Over"></div>' +
      '</div></div></div>';
  }
  function nav() {
    return '<nav class="nav"><div class="nav-in">' + [['home', 'Start'], ['strategy', 'Strategie'], ['stats', 'Statistik'], ['settings', 'Einstellungen']].map(function (n) {
      return '<button class="' + (ui.screen === n[0] ? 'on' : '') + '" data-a="nav" data-x="' + n[0] + '">' + svg(ICON[n[0]]) + '<span>' + n[1] + '</span></button>';
    }).join('') + '</div></nav>';
  }

  /* ---------- Rendern ---------- */
  var lastScreen = null;
  function render() {
    var app = document.getElementById('app');
    var old = app.querySelector('.scroll'), top = old && lastScreen === ui.screen ? old.scrollTop : 0;
    var s = ui.screen, body, cls = 'screen';
    if (s === 'training') { body = training(); cls += ' train'; }
    else if (s === 'help') { body = help(); cls += ' help'; }
    else body = ({ home: home, strategy: strategy, stats: stats, settings: settings })[s]() + nav();
    if (ui.anim) cls += ' ' + ui.anim;
    app.innerHTML = '<div class="' + cls + '">' + body + '</div>';
    var sc = app.querySelector('.scroll'); if (sc && top) sc.scrollTop = top;
    lastScreen = s; ui.anim = ''; ui.flip = false;
  }

  /* Speed-Modus: einstellbare Sekunden pro Hand (plus 0,3 s für das Aufdecken) */
  var timer = null;
  function stopTimer() { if (timer) { clearTimeout(timer); timer = null; } }
  function startTimer() {
    stopTimer();
    timer = setTimeout(function () {
      timer = null;
      if (ui.screen === 'training' && ui.mode === 'speed' && ui.dealt && !ui.answer) { speedOver('time'); render(); }
    }, D.speedSec * 1000 + 300);
  }
  function speedOver(reason, right) {
    ui.answer = { over: true, reason: reason, right: right };
    if (ui.sc > sBest()) { D.speedBests[String(D.speedSec)] = ui.sc; save(); }
  }

  function newHand() {
    ui.answer = null; ui.flip = true; ui.retry = false;
    if (ui.mode === 'speed') { ui.hand = BJ.dealFor(BJ.pickCell('speed', D.stats)); startTimer(); return; }
    ui.count++;
    /* Fehler-Wiederholung: falsch gespielte Hände kommen 3 Hände später erneut */
    for (var i = 0; i < ui.queue.length; i++) {
      if (ui.queue[i].due <= ui.count) { ui.hand = ui.queue[i].hand; ui.queue.splice(i, 1); ui.retry = true; return; }
    }
    ui.hand = BJ.dealFor(BJ.pickCell(ui.mode, D.stats));
  }

  var handlers = {
    start: function (m) { stopTimer(); ui.queue = []; ui.count = 0; ui.sel = null; ui.editing = false; ui.mode = m; ui.sc = 0; ui.st = 0; ui.dealt = false; ui.answer = null; ui.hand = null; ui.screen = 'training'; ui.anim = 'anim-r'; },
    home: function () { stopTimer(); ui.queue = []; ui.count = 0; ui.screen = 'home'; ui.anim = 'anim-l'; ui.sc = 0; ui.st = 0; ui.dealt = false; },
    deal: function () { newHand(); ui.dealt = true; },
    next: function () { newHand(); },
    restart: function () { ui.sc = 0; ui.st = 0; newHand(); },
    act: function (a) {
      if (ui.mode === 'speed') {
        stopTimer();
        var sc = ui.hand.cell, sright = BJ.action(sc.cat, sc.row, sc.col, D.edits);
        if (D.franzi || a === sright) {
          ui.sc++; ui.answer = { ok: true, speed: true };
          setTimeout(function () {
            if (ui.screen === 'training' && ui.mode === 'speed' && ui.answer && ui.answer.speed) { newHand(); render(); }
          }, 350);
        } else speedOver('wrong', sright);
        return;
      }
      if (D.franzi) { ui.sc++; ui.st++; ui.answer = { ok: true, franzi: true }; return; }
      var c = ui.hand.cell, right = BJ.action(c.cat, c.row, c.col, D.edits), ok = a === right;
      var k = BJ.cellKey(c.cat, c.row, c.col), s = D.stats[k] || [0, 0];
      s[1]++; if (ok) s[0]++; D.stats[k] = s;
      D.hands++; if (ok) D.correct++;
      if (ui.mode === 'all') { if (ok) { D.streak++; if (D.streak > D.best) D.best = D.streak; } else D.streak = 0; }
      ui.st++; if (ok) ui.sc++;
      ui.answer = { ok: ok, right: right, why: BJ.explain(ui.hand, right, D.edits) };
      if (!ok && D.retry) ui.queue.push({ hand: ui.hand, due: ui.count + D.retryN });
      save();
    },
    help: function () { ui.screen = 'help'; ui.anim = 'anim-r'; },
    closeHelp: function () { ui.screen = 'training'; ui.anim = 'anim-l'; },
    nav: function (s) { ui.screen = s; ui.editing = false; ui.sel = null; ui.confirmReset = false; },
    tab: function (t) { ui.tab = t; ui.sel = null; },
    stab: function (t) { ui.statTab = t; },
    edit: function () { ui.editing = !ui.editing; ui.sel = null; ui.confirmTable = false; },
    cell: function (k) { ui.sel = ui.sel === k ? null : k; },
    set: function (a) {
      var p = ui.sel.split('|');
      if (a === BJ.action(p[0], p[1], p[2], {})) delete D.edits[ui.sel]; else D.edits[ui.sel] = a;
      save();
    },
    resetTable: function () {
      if (!ui.confirmTable) { ui.confirmTable = true; return; }
      D.edits = {}; ui.confirmTable = false; ui.sel = null; save();
    },
    reset: function () {
      if (!ui.confirmReset) { ui.confirmReset = true; return; }
      var keep = { edits: D.edits, explain: D.explain, franzi: D.franzi, family: D.family, retry: D.retry, retryN: D.retryN, speedBests: D.speedBests, speedSec: D.speedSec }; D = fresh(); D.edits = keep.edits; D.explain = keep.explain; D.franzi = keep.franzi; D.family = keep.family; D.retry = keep.retry; D.retryN = keep.retryN; D.speedBests = keep.speedBests; D.speedSec = keep.speedSec;
      ui.confirmReset = false; save();
    },
    toggleExplain: function () { D.explain = !D.explain; save(); },
    toggleFranzi: function () { D.franzi = !D.franzi; save(); },
    toggleFamily: function () { D.family = !D.family; save(); },
    toggleRetry: function () { D.retry = !D.retry; save(); }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a');
    if (a !== 'reset') ui.confirmReset = false;
    if (a !== 'resetTable') ui.confirmTable = false;
    handlers[a](b.getAttribute('data-x'));
    render();
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute('data-in') === 'speedSec') {
      D.speedSec = Math.min(10, Math.max(2, parseInt(t.value, 10) || 3)); save();
      var v = document.getElementById('speedVal'); if (v) v.textContent = D.speedSec + ' s';
    }
    if (t.getAttribute('data-in') === 'retryN') {
      D.retryN = Math.min(10, Math.max(3, parseInt(t.value, 10) || 3)); save();
      var w = document.getElementById('retryVal'); if (w) w.textContent = D.retryN + ' Händen';
    }
  });

  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
