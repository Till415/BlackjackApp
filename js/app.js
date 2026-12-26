/* Blackjack-Trainer: Oberfläche. Keine Netzwerkzugriffe, alles lokal. */
(function () {
  'use strict';
  var BJ = window.BJ;

  // Sichtbare Höhe als CSS-Variable (für Karten- und Tabellengrößen).
  function fitHeight() {
    var h = window.innerHeight;
    var r = document.documentElement.style;
    r.setProperty('--appH', h + 'px');
    r.setProperty('--vh', (h / 100) + 'px');
  }
  fitHeight();
  window.addEventListener('resize', fitHeight);
  window.addEventListener('orientationchange', function () { setTimeout(fitHeight, 300); });
  var COLS = BJ.COLS, ACT = BJ.ACTIONS;
  var KEY = 'bjt.v1';

  /* ---------- Speicher: nur Zähler, kein Handverlauf -> feste Größe ---------- */
  function fresh() { return { v: 1, stats: {}, hands: 0, correct: 0, streak: 0, best: 0, edits: {}, explain: true, franzi: false, speedBests: {}, speedSec: 3, retry: true, retryN: 3, ccPace: 10, ccSpots: 1, ccVar: 'quick', ccQuickN: 20, ccRoundsN: 3, decks: 6, halfDecks: false, surr: false, rules: 'H17', bay: false, autoNext: true, editsS17: {}, fpHands: 20, ccRounds: 0, ccOk: 0, tcRounds: 0, tcOk: 0, dvN: 0, dvOk: 0, fpN: 0, fpOk: 0 }; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === 1) { if (!('ccQuickN' in d)) d.ccVar = 'quick'; var f = fresh(); for (var k in f) if (!(k in d)) d[k] = f[k]; return d; }
    } catch (e) {}
    return fresh();
  }
  var D = load();
  /* Europa (S17) heißt hier immer auch: keine verdeckte Karte (ENHC), USA (H17): Dealer mit Peek */
  function enhc() { return D.rules === 'S17'; }
  /* Bayerische Spielbanken: Europa-Regeln + Verdoppeln nur auf 9, 10, 11 */
  function applyRules() { if (D.rules !== 'S17') D.bay = false; BJ.setRules(D.rules, enhc(), D.bay); }
  applyRules();
  /* Eigene Tabellen-Änderungen getrennt je Regel (H17 / S17) */
  function E() { return D.rules === 'S17' ? D.editsS17 : D.edits; }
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
  /* Erklärtext je nach Regeln (Europa ohne verdeckte Karte, Bayern ohne Soft-Doubles) */
  function tabText(t) {
    if (t === 'soft' && D.bay) return 'Soft Hands haben ein Ass, das als 11 zählt und dich vor dem Überkaufen schützt. In Bayern darfst du sie nicht verdoppeln: Bis A,6 ziehst du, ab A,7 bleibst du meistens stehen.';
    if (t === 'pairs' && enhc()) return 'Bei zwei gleichen Karten darfst du teilen. Teile nie Zehner, denn 20 ist zu stark. Ohne verdeckte Karte teilst du Achten nicht gegen 10 und A und Asse nicht gegen A, weil ein Dealer-Blackjack sonst beide Einsätze nimmt.';
    return TEXT[t];
  }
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
          return '<span class="mc' + (c[1] === '♥' || c[1] === '♦' ? ' red' : '') + '">' + c[0] + '<i>' + c[1] + '</i></span>';
        }).join('') + '</span>' : '') + '<b>' + m[1] + '</b><small>' + m[2] + '</small></button>';
      }).join('') + '</div>' +
      '<div class="row-sp"><button class="tile-speed" data-a="start" data-x="speed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7.5"/><path d="M12 14V10.5M10 3h4M18.5 7.5l1.5-1.5"/></svg><b>Speed</b><small>Rekord</small><strong>' + sBest() + '</strong></button>' +
      '<button class="tile-speed tile-count" data-a="ccMenu"><span class="cc-ico" aria-hidden="true">+1</span><b>Card Counting</b><small>Hi-Lo</small><strong>' + ((D.ccRounds + D.tcRounds + D.dvN + D.fpN) ? Math.round(100 * (D.ccOk + D.tcOk + D.dvOk + D.fpOk) / (D.ccRounds + D.tcRounds + D.dvN + D.fpN)) + ' %' : '–') + '</strong></button></div>' +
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
      '<span class="rk">' + c.rank + '</span><span class="st">' + c.suit + '</span><span class="ct">' + c.suit + '</span><span class="bk"></span></div>';
  }
  /* Franzi-Modus: keine Beschreibung der Hand (z. B. "Soft 15 gegen 9") */
  function handLbl(h) { return D.franzi ? '' : h.label; }
  function training() {
    if (ui.viewLast && ui.last) return lastHandView();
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
        '<div class="act-row sm"><button class="act small" data-a="act" data-x="SP"' + (pair ? '' : ' disabled') + '>Split</button><button class="act small" data-a="act" data-x="D"' + (BJ.dblOk(h.cell.cat, h.cell.row) ? '' : ' disabled') + '>Double</button></div></div>';
    } else {
      var a = ui.answer;
      panel = '<div class="panel feedback ' + (a.ok ? 'ok' : 'bad') + '"><div class="fb-head"><b>' + (a.ok ? 'RICHTIG' : 'FALSCH') + '</b><span>' +
        (a.ok ? ACT[a.right] + ' ist laut Tabelle richtig.' : 'Richtig wäre: ' + ACT[a.right]) + '</span></div>' +
        (D.explain ? '<div class="why"><b>Warum?</b>' + esc(a.why) + '</div>' : '') +
        '<button class="btn-next' + (a.auto ? ' auto' : '') + '" data-a="next">Nächste Hand</button></div>';
    }
    return '<div class="felt"><div class="topbar">' +
      '<button class="round" data-a="home" aria-label="Zurück zur Startseite">' + svg(ICON.back) + '</button>' +
      '<div class="mode"><small>Modus</small><b>' + BJ.MODES[ui.mode].name + '</b></div>' +
      (speed ? '<div class="score"><b>Serie ' + ui.sc + '</b><span>Rekord ' + sBest() + '</span></div></div>'
             : '<div class="score"><b>' + ui.sc + ' / ' + ui.st + '</b><span>' + pct + '</span></div></div>') +
      '<div class="table-area"><div class="row-cards">' + dealerCard + '<div class="deck"></div></div>' +
      '<div class="dealer-lbl">Dealer</div>' +
      '<div class="row-cards player-row">' + pCards + '</div>' +
      '<div class="hand-lbl">' + (ui.dealt ? (ui.retry ? '<span class="pill">Wiederholung</span>' : '') + handLbl(h) : '') + '</div></div>' +
      (speed ? '' : '<button class="fab" data-a="help" aria-label="Strategie-Übersicht öffnen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="' + ICON.help + '"/></svg></button>') +
      (!speed && ui.last ? '<button class="fab fab-2" data-a="lastHand" aria-label="Letzte Hand ansehen">' + svg(ICON.back) + '</button>' : '') + '</div>' + panel;
  }

  /* Letzte Hand: nur ansehen, nichts ändern */
  function lastHandView() {
    var h = ui.last.hand, a = ui.last.answer, pct = ui.st ? Math.round(100 * ui.sc / ui.st) + ' %' : '–';
    var panel = '<div class="panel feedback ' + (a.ok ? 'ok' : 'bad') + '"><div class="fb-head"><b>' + (a.ok ? 'RICHTIG' : 'FALSCH') + '</b><span>' +
      (a.ok ? ACT[a.right] + ' ist laut Tabelle richtig.' : 'Richtig wäre: ' + ACT[a.right]) + '</span></div>' +
      (D.explain ? '<div class="why"><b>Warum?</b>' + esc(a.why) + '</div>' : '') +
      '<button class="btn-next" data-a="curHand">Zur aktuellen Hand</button></div>';
    return '<div class="felt"><div class="topbar">' +
      '<button class="round" data-a="home" aria-label="Zurück zur Startseite">' + svg(ICON.back) + '</button>' +
      '<div class="mode"><small>Letzte Hand</small><b>' + BJ.MODES[ui.mode].name + '</b></div>' +
      '<div class="score"><b>' + ui.sc + ' / ' + ui.st + '</b><span>' + pct + '</span></div></div>' +
      '<div class="table-area"><div class="row-cards">' + cardHTML(h.dealer, true) + '<div class="deck"></div></div>' +
      '<div class="dealer-lbl">Dealer</div>' +
      '<div class="row-cards player-row">' + h.player.map(function (c) { return cardHTML(c); }).join('') + '</div>' +
      '<div class="hand-lbl">' + handLbl(h) + '</div></div>' +
      '<button class="fab" data-a="curHand" aria-label="Zur aktuellen Hand">' + svg(ICON.chev) + '</button></div>' + panel;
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
        var a = BJ.action(cat, r, col, E()), k = BJ.cellKey(cat, r, col);
        var cls = 'cell ' + a + (BJ.isDefault(cat, r, col, E()) ? '' : ' edited') + (ui.sel === k ? ' sel' : '');
        return clickable ? '<button class="' + cls + '" data-a="cell" data-x="' + k + '" aria-label="' + r + ' gegen ' + col + ': ' + ACT[a] + '">' + a + '</button>'
                         : '<div class="' + cls + '">' + a + '</div>';
      }).join('') + '</div>';
    }).join('');
  }
  function legend(cls) {
    var items = [['H', 'Hit'], ['ST', 'Stand'], ['D', 'Double'], ['SP', 'Split']];
    if ((cls || '').indexOf('dv-leg') >= 0) items.push(['SUR', 'Surrender']);
    return '<div class="legend ' + (cls || '') + '">' + items.map(function (l) {
      return '<div><span class="cell ' + l[0] + '">' + l[0] + '</span>' + l[1] + '</div>';
    }).join('') + '</div>';
  }
  function strategy() {
    var t = ui.tab, info, edited = Object.keys(E()).length;
    if (!ui.editing) info = '<p class="desc">' + tabText(t) + '</p>';
    else if (ui.sel) {
      var p = ui.sel.split('|'), cur = BJ.action(p[0], p[1], p[2], E());
      info = '<div class="edit-box"><p>' + p[1] + ' gegen ' + p[2] + ' <span class="hint">(Standard: ' + ACT[BJ.action(p[0], p[1], p[2], {})] + ')</span></p><div class="pick">' +
        ['H', 'ST', 'D', 'SP'].map(function (a) {
          return '<button class="' + a + (a === cur ? ' cur' : '') + '" data-a="set" data-x="' + a + '"' + ((a === 'SP' && p[0] !== 'pairs') || (a === 'D' && !BJ.dblOk(p[0], p[1])) ? ' disabled' : '') + '>' + ACT[a] + '</button>';
        }).join('') + '</div></div>';
    } else {
      info = '<p class="desc">Tippe auf ein Feld, um Hit, Stand, Double oder Split festzulegen. Geänderte Felder sind weiß umrandet.</p>';
    }
    return '<div class="scroll fixed"><div class="col tight">' +
      '<div class="title-row"><h1>Strategie-Tabelle <small class="rule-tag">' + (D.bay ? 'Bayern' : enhc() ? 'Europa · S17' : 'USA · H17') + '</small></h1><button class="btn-outline" data-a="edit">' + (ui.editing ? 'Fertig' : 'Bearbeiten') + '</button></div>' +
      '<div class="bay-row"><span>Bayerische Spielbanken<small>Europa-Regeln, Verdoppeln nur auf 9, 10, 11</small></span><button class="toggle' + (D.bay ? ' on' : '') + '" data-a="toggleBay" aria-label="Bayerische Spielbanken" aria-pressed="' + D.bay + '"></button></div>' +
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
        return '<div class="cell ' + (p >= 80 ? 'good' : p >= 50 ? 'ST' : 'D') + '">' + p + '</div>';
      }).join('') + '</div>';
    }).join('');
    return '<div class="scroll"><div class="col"><h1>Stärken &amp; Schwächen</h1>' + seg(t, 'stab') +
      '<p class="desc">Trefferquote in Prozent für jede Kombination aus deiner Hand und der Dealerkarte. Rote Felder übst du gezielt im Modus „Schwächste Hände“.</p>' +
      '<div class="tbl"><div class="dl">Dealer</div>' + head('<div></div>') + rows + '</div>' +
      '<div class="legend"><div><span class="cell nd">%</span>Keine Daten</div><div><span class="cell good">%</span>Sehr gut</div>' +
      '<div><span class="cell ST">%</span>Okay</div><div><span class="cell D">%</span>Schwach</div></div></div></div>';
  }
  function help() {
    return '<div class="scroll"><div class="help-head"><button class="round" data-a="closeHelp" aria-label="Zurück zum Training">' + svg(ICON.back) + '</button><b>Übersicht</b></div>' +
      TABS.map(function (t) {
        return '<div class="mini">' + head('<div class="h name">' + t[1] + '</div>') + stratRows(t[0], false) + '</div>';
      }).join('') + legend('small') + '</div>';
  }
  function opts(key, list, cur) {
    return '<div class="opts n' + list.length + '">' + list.map(function (o) {
      return '<button class="' + (String(o[0]) === String(cur) ? 'on' : '') + '" data-a="opt" data-x="' + key + ':' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function settings() {
    return '<div class="scroll"><div class="col"><h1>Einstellungen</h1><h3 class="sect">Allgemein</h3><div class="list">' +
      '<div class="li col-li"><span>Regeln am Tisch</span>' + opts('rules', [['H17', 'H17 (USA)'], ['S17', 'S17 (Europa)']], D.rules) +
        '<small class="sub rules-sub">USA: Der Dealer zieht bei Soft 17 (z. B. Ass + 6) und schaut bei A oder 10 nach Blackjack. Europa: Er steht bei Soft 17 und hat keine verdeckte Karte.</small></div>' +
      '<div class="li"><span>Late Surrender<small class="sub">Für Deviations und Free Play</small></span><button class="toggle' + (D.surr ? ' on' : '') + '" data-a="toggleSurr" aria-label="Late Surrender" aria-pressed="' + D.surr + '"></button></div>' +
      '<div class="li"><span>Franzi-Modus<small class="sub">Ohne Beschreibung der Hand</small></span><button class="toggle' + (D.franzi ? ' on' : '') + '" data-a="toggleFranzi" aria-label="Franzi-Modus" aria-pressed="' + D.franzi + '"></button></div>' +
      '<div class="li"><span>Nächste Hand automatisch<small class="sub">Nach 1 Sekunde. Aus: weiter per Knopf</small></span><button class="toggle' + (D.autoNext ? ' on' : '') + '" data-a="toggleAuto" aria-label="Nächste Hand automatisch" aria-pressed="' + D.autoNext + '"></button></div>' +
      '<div class="li"><span>Erklärung nach jeder Hand</span><button class="toggle' + (D.explain ? ' on' : '') + '" data-a="toggleExplain" aria-label="Erklärung nach jeder Hand" aria-pressed="' + D.explain + '"></button></div>' +
      '<div class="li"><span>Fehler wiederholen<small class="sub">Falsche Hände kommen später erneut</small></span><button class="toggle' + (D.retry ? ' on' : '') + '" data-a="toggleRetry" aria-label="Fehler wiederholen" aria-pressed="' + D.retry + '"></button></div>' +
      '<div class="li col-li"><div class="li-row"><span>Fehler kommen wieder nach</span><b id="retryVal">' + D.retryN + ' Händen</b></div>' +
      '<input type="range" class="range" min="3" max="10" step="1" value="' + D.retryN + '" data-in="retryN" aria-label="Fehler kommen wieder nach so vielen Händen"></div>' +
      '</div><h3 class="sect">Spielmodi</h3><div class="list">' +
      '<div class="li col-li"><div class="li-row"><span>Speed: Zeit bis Game Over<small class="sub">(gilt auch für den Rekord)</small></span><b id="speedVal">' + D.speedSec + ' s</b></div>' +
      '<input type="range" class="range" min="2" max="10" step="1" value="' + D.speedSec + '" data-in="speedSec" aria-label="Sekunden bis Game Over"></div>' +
      '</div><h3 class="sect">Card Counting: Running Count</h3><div class="list">' +
      '<div class="li col-li"><div class="li-row"><span>Zeit pro Karte</span><b id="ccPaceVal">' + paceTxt() + '</b></div>' +
      '<input type="range" class="range" min="5" max="30" step="1" value="' + D.ccPace + '" data-in="ccPace" aria-label="Zeit pro Karte in Zehntelsekunden"></div>' +
      '<div class="li col-li"><span>Variante</span>' + opts('ccVar', [['quick', 'Schnell'], ['deck', 'Einzeldeck'], ['shoe', 'Am Tisch']], D.ccVar) + '</div>' +
      (D.ccVar === 'quick' ? '<div class="li col-li"><span>Karten pro Runde</span>' + opts('ccQuickN', [[10, '10'], [20, '20'], [30, '30']], D.ccQuickN) + '</div>' : '') +
      (D.ccVar === 'shoe' ? '<div class="li col-li"><span>Spots am Tisch</span>' + opts('ccSpots', [[1, '1'], [2, '2'], [3, '3']], D.ccSpots) + '</div>' +
        '<div class="li col-li"><div class="li-row"><span>Runden bis zur Abfrage</span><b id="ccRoundsVal">' + D.ccRoundsN + '</b></div>' +
        '<input type="range" class="range" min="1" max="10" step="1" value="' + D.ccRoundsN + '" data-in="ccRoundsN" aria-label="Runden bis zur Abfrage"></div>' : '') +
      '</div><h3 class="sect">Card Counting: True Count</h3><div class="list">' +
      '<div class="li col-li"><span>Decks im Schuh</span>' + opts('decks', [[1, '1'], [2, '2'], [4, '4'], [6, '6'], [8, '8']], D.decks) + '</div>' +
      '<div class="li"><span>Halbe Decks schätzen<small class="sub">Aus: nur ganze Decks (für Einsteiger)</small></span><button class="toggle' + (D.halfDecks ? ' on' : '') + '" data-a="toggleHalf" aria-label="Halbe Decks schätzen" aria-pressed="' + D.halfDecks + '"></button></div>' +
      '</div><h3 class="sect">Card Counting: Free Play</h3><div class="list">' +
      '<div class="li col-li"><span>Hände pro Spiel</span>' + opts('fpHands', [[10, '10'], [20, '20'], [30, '30']], D.fpHands) + '</div>' +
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
    else if (s === 'rc') { body = rcDrill(); cls += ' train'; }
    else if (s === 'tc') { body = tcDrill(); cls += ' train'; }
    else if (s === 'ccmenu') { body = ccMenu(); cls += ' help'; }
    else if (s === 'ccinfo') { body = ccInfo(); cls += ' help'; }
    else if (s === 'dv') { body = dvDrill(); cls += ' train'; }
    else if (s === 'fp') { body = fpPlay(); cls += ' train fp'; }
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
    if (ui.mode !== 'speed' && ui.hand && ui.answer) ui.last = { hand: ui.hand, answer: ui.answer };
    ui.viewLast = false; ui.answer = null; ui.flip = true; ui.retry = false;
    if (ui.mode === 'speed') { ui.hand = BJ.dealFor(BJ.pickCell('speed', D.stats)); startTimer(); return; }
    ui.count++;
    /* Fehler-Wiederholung: falsch gespielte Hände kommen 3 Hände später erneut */
    for (var i = 0; i < ui.queue.length; i++) {
      if (ui.queue[i].due <= ui.count) { ui.hand = ui.queue[i].hand; ui.queue.splice(i, 1); ui.retry = true; return; }
    }
    ui.hand = BJ.dealFor(BJ.pickCell(ui.mode, D.stats));
  }

  /* ---------- Card Counting (Hi-Lo) ---------- */
  var CC_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], CC_SUITS = ['♠', '♥', '♦', '♣'];
  function hilo(r) { return ['2', '3', '4', '5', '6'].indexOf(r) >= 0 ? 1 : ['7', '8', '9'].indexOf(r) >= 0 ? 0 : -1; }
  function cval(r) { return r === 'A' ? 11 : ['10', 'J', 'Q', 'K'].indexOf(r) >= 0 ? 10 : parseInt(r, 10); }
  function paceTxt() { return (D.ccPace / 10).toFixed(1).replace('.', ',') + ' s'; }
  function sign(n) { return n > 0 ? '+' + n : n < 0 ? '−' + (-n) : '0'; }
  function mkCard(r, su) { return { rank: r, suit: su, red: su === '♥' || su === '♦' }; }
  function newDeck(n) {
    var d = [];
    for (var k = 0; k < n; k++) for (var i = 0; i < 13; i++) for (var j = 0; j < 4; j++) d.push(mkCard(CC_RANKS[i], CC_SUITS[j]));
    for (var x = d.length - 1; x > 0; x--) { var y = Math.floor(Math.random() * (x + 1)), t = d[x]; d[x] = d[y]; d[y] = t; }
    return d;
  }
  function handTotal(cs) {
    var t = 0, a = 0;
    cs.forEach(function (c) { t += cval(c.rank); if (c.rank === 'A') a++; });
    while (t > 21 && a) { t -= 10; a--; }
    return { t: t, soft: a > 0 };
  }
  /* Dealer: H17 zieht auf Soft 17, S17 bleibt stehen */
  function dealerStands(dh) { return dh.t > 17 || (dh.t === 17 && (!dh.soft || D.rules === 'S17')); }
  var ccTimer = null;
  function stopCC() { if (ccTimer) { clearTimeout(ccTimer); ccTimer = null; } }

  /* Ereignisse einer Runde am Tisch: Austeilen, Spieler ziehen, Dealer deckt auf und zieht nach Regel (H17/S17) */
  function roundEvents(shoe, spots) {
    var ev = [], hands = [], dl = [], k;
    function draw() { return shoe.cards[shoe.pos++]; }
    for (k = 0; k < spots; k++) { hands.push([]); }
    for (k = 0; k < spots; k++) { var c1 = draw(); hands[k].push(c1); ev.push({ to: k, card: c1 }); }
    var up = draw(); dl.push(up); ev.push({ to: 'd', card: up });
    for (k = 0; k < spots; k++) { var c2 = draw(); hands[k].push(c2); ev.push({ to: k, card: c2 }); }
    var nh = enhc(), hole = null;
    if (!nh) { hole = draw(); dl.push(hole); ev.push({ to: 'd', card: hole, down: true }); }
    var upv = cval(up.rank);
    for (k = 0; k < spots; k++) {
      while (true) {
        var h = handTotal(hands[k]);
        var hit = h.soft ? h.t <= 17 : (h.t <= 11 || (h.t <= 16 && (upv >= 7 || h.t < 12)));
        if (!hit || h.t >= 21) break;
        var c = draw(); hands[k].push(c); ev.push({ to: k, card: c });
      }
    }
    if (nh) { hole = draw(); dl.push(hole); ev.push({ to: 'd', card: hole }); } /* Europa: zweite Dealerkarte erst jetzt, offen */
    else ev.push({ reveal: true, card: hole });
    while (true) {
      var dh = handTotal(dl);
      if (dealerStands(dh)) break;
      var dc = draw(); dl.push(dc); ev.push({ to: 'd', card: dc });
    }
    return { ev: ev, up: up, hole: hole };
  }

  function randCards(n) {
    var a = [];
    for (var i = 0, c = 0; i < n; i++) {
      var r = CC_RANKS[Math.floor(Math.random() * 13)], su = CC_SUITS[Math.floor(Math.random() * 4)];
      if (Math.abs(c + hilo(r)) > 10) { i--; continue; } /* Count bleibt immer zwischen −10 und +10 */
      c += hilo(r); a.push(mkCard(r, su));
    }
    return a;
  }
  /* 9 Antworten zur Auswahl, die richtige an zufälliger Stelle */
  function choices(v) { var k = Math.floor(Math.random() * 9), a = []; for (var i = 0; i < 9; i++) a.push(v - k + i); return a; }
  function rcStart() {
    stopCC();
    var deck = D.ccVar !== 'shoe';
    ui.cc = { phase: 'ready', deck: deck, quick: D.ccVar === 'quick', total: D.ccVar === 'quick' ? D.ccQuickN : 52, shoe: { cards: newDeck(deck ? 1 : 6), pos: 0 }, rc: 0, guess: 0, ok: null, table: null, single: null, roundsLeft: 0, upLast: null, holeLast: null, reshuffled: false };
  }
  function rcGo() {
    var c = ui.cc; stopCC();
    c.guess = 0; c.ok = null; c.hint = '';
    if (c.deck) {
      c.shoe = { cards: c.quick ? randCards(c.total) : newDeck(1), pos: 0 }; c.rc = 0;
      c.phase = 'run'; c.single = null;
      var stepD = function () {
        if (ui.screen !== 'rc' || c.phase !== 'run') return;
        if (c.shoe.pos >= c.total) { c.phase = 'ask'; c.single = null; c.choices = choices(c.rc); render(); return; }
        c.single = c.shoe.cards[c.shoe.pos++]; c.rc += hilo(c.single.rank); ui.flip = true; render();
        ccTimer = setTimeout(stepD, D.ccPace * 100);
      };
      stepD(); return;
    }
    /* Schuh: 6 Decks, neu mischen bei 75 % Penetration */
    c.reshuffled = false;
    if (c.shoe.pos > 6 * 52 * 0.75 || Math.abs(c.rc) > 10) { c.shoe = { cards: newDeck(6), pos: 0 }; c.rc = 0; c.reshuffled = true; }
    c.roundsLeft = D.ccRoundsN;
    c.phase = 'run';
    nextRound();
  }
  function nextRound() {
    var c = ui.cc;
    var r = roundEvents(c.shoe, D.ccSpots);
    c.table = { d: [], s: [] };
    for (var k = 0; k < D.ccSpots; k++) c.table.s.push([]);
    c.upLast = r.up; c.holeLast = r.hole;
    var i = 0;
    var step = function () {
      if (ui.screen !== 'rc' || c.phase !== 'run') return;
      if (i >= r.ev.length) {
        c.roundsLeft--;
        ccTimer = setTimeout(function () {
          if (ui.screen !== 'rc' || c.phase !== 'run') return;
          if (c.roundsLeft <= 0) { c.phase = 'ask'; c.table = null; c.choices = choices(c.rc); render(); }
          else nextRound();
        }, Math.max(500, D.ccPace * 100));
        return;
      }
      var e = r.ev[i++];
      c.tick = (c.tick || 0) + 1;
      if (e.reveal) { c.table.d[1] = { card: e.card, down: false, at: c.tick, fx: 'flip' }; c.rc += hilo(e.card.rank); }
      else if (e.to === 'd') { c.table.d.push({ card: e.card, down: !!e.down, at: c.tick, fx: 'new' }); if (!e.down) c.rc += hilo(e.card.rank); }
      else { c.table.s[e.to].push({ card: e.card, at: c.tick, fx: 'new' }); c.rc += hilo(e.card.rank); }
      render();
      ccTimer = setTimeout(step, D.ccPace * 100);
    };
    step();
  }
  function smallCard(x) {
    var fx = x.at === ui.cc.tick ? ' ' + x.fx : '';
    if (x.down) return '<div class="scard back' + fx + '"></div>';
    var c = x.card;
    return '<div class="scard' + (c.red ? ' red' : '') + fx + '"><span>' + c.rank + '</span><i>' + c.suit + '</i></div>';
  }
  function hud(title, sc, st) {
    var pct = st ? Math.round(100 * sc / st) + ' %' : '–';
    return '<div class="topbar"><button class="round" data-a="ccMenu" aria-label="Zurück zu Card Counting">' + svg(ICON.back) + '</button>' +
      '<div class="mode"><small>Card Counting</small><b>' + title + '</b></div>' +
      '<div class="score"><b>' + sc + ' / ' + st + '</b><span>' + pct + '</span></div></div>';
  }
  var RULES = '<p class="cc-rules"><span>2–6 <b>+1</b></span><span>7–9 <b>0</b></span><span>10–A <b>−1</b></span></p>';
  function stepper(val, act) {
    return '<div class="stepper"><button class="act small" data-a="' + act + '" data-x="-1" aria-label="minus eins">−</button><b>' + val + '</b><button class="act small" data-a="' + act + '" data-x="1" aria-label="plus eins">+</button></div>';
  }
  function rcDrill() {
    var c = ui.cc, mid, panel;
    if (c.deck) {
      mid = '<div class="row-cards cc-row">' + (c.single ? cardHTML(c.single) : '<div class="card back"></div>') + '</div>' +
        '<div class="hand-lbl">' + (c.phase === 'run' ? 'Karte ' + c.shoe.pos + ' / ' + c.total : c.phase === 'ready' ? (c.quick ? c.total + ' Karten' : 'Einzeldeck-Countdown') : c.total + ' Karten gezählt') + '</div>';
    } else if (c.table) {
      mid = '<div class="cc-table"><div class="cc-dealer"><div class="cc-lbl">Dealer</div><div class="cc-hand">' + c.table.d.map(smallCard).join('') + '</div></div>' +
        '<div class="cc-spots n' + c.table.s.length + '">' + c.table.s.map(function (h, k) {
          return '<div class="cc-spot"><div class="cc-hand">' + h.map(smallCard).join('') + '</div><div class="cc-lbl">Spot ' + (k + 1) + '</div></div>';
        }).join('') + '</div></div>';
    } else {
      mid = '<div class="row-cards cc-row"><div class="card back"></div></div><div class="hand-lbl">' +
        (c.phase === 'ready' ? 'Schuh: 6 Decks, ' + D.ccSpots + (D.ccSpots === 1 ? ' Spot' : ' Spots') : 'Karten im Ablagestapel: ' + c.shoe.pos) + '</div>';
    }
    if (c.phase === 'ready') {
      panel = '<div class="panel deal-panel">' + RULES + '<p>' + (c.quick ? c.total + ' Karten werden nacheinander aufgedeckt. Zähle mit und tippe am Ende den Count an.' : c.deck ? 'Zähle alle 52 Karten. Am Ende muss der Count 0 sein.' : 'Der Tisch spielt ein paar Runden, dann fragt die App deinen Running Count ab.') + '</p><button class="btn-big blue" data-a="rcGo">Start</button></div>';
    } else if (c.phase === 'run') {
      panel = '<div class="panel deal-panel">' + RULES + (c.reshuffled ? '<p class="cc-note">Neuer Schuh gemischt: Count startet bei 0</p>' : '<p>Zählen …</p>') + '<span></span></div>';
    } else if (c.phase === 'ask') {
      panel = '<div class="panel deal-panel ask"><p>Wie ist der Running Count?</p><div class="choices">' + c.choices.map(function (v) {
        return '<button class="choice" data-a="rcPick" data-x="' + v + '">' + sign(v) + '</button>';
      }).join('') + '</div></div>';
    } else {
      panel = '<div class="panel feedback ' + (c.ok ? 'ok' : 'bad') + '"><div class="fb-head"><b>' + (c.ok ? 'RICHTIG' : 'FALSCH') + '</b>' +
        '<span>' + (c.ok ? 'Running Count: ' + sign(c.rc) : 'Deine Antwort: ' + sign(c.guess) + ', richtig wäre ' + sign(c.rc)) + '</span></div>' +
        (c.hint ? '<div class="why">' + c.hint + '</div>' : '') +
        '<button class="btn-next" data-a="rcGo">' + (c.quick ? 'Nochmal' : c.deck ? 'Neues Deck' : 'Weiterzählen') + '</button></div>';
    }
    return '<div class="felt">' + hud('Running Count', ui.sc, ui.st) + '<div class="table-area">' + mid + '</div></div>' + panel;
  }

  /* True Count: abgeschnitten Richtung 0 */
  function tcNew() {
    var n = D.decks, unit = D.halfDecks ? 0.5 : 1, steps = [];
    for (var r = unit; r <= n; r += unit) if (r >= 0.5) steps.push(r);
    if (n > 1) steps = steps.filter(function (r) { return r >= 1 || D.halfDecks; });
    var rem = steps[Math.floor(Math.random() * steps.length)];
    var rc = Math.floor(Math.random() * 21) - 10; /* Running Count höchstens ±10 */
    ui.tc = { phase: 'ask', rem: rem, rc: rc, tc: Math.trunc(rc / rem), guess: 0, ok: null };
  }
  function trayHTML(n, rem) {
    var used = n - rem, pct = Math.round(100 * used / n), ticks = '';
    for (var i = 1; i < n; i++) ticks += '<i class="tk p' + Math.round(100 * i / n) + '"></i>';
    return '<div class="tray-wrap"><div class="tray">' + ticks + '<div class="fill f' + pct + '"></div></div><div class="tray-lbl">Ablagestapel<br><span>' + n + (n === 1 ? ' Deck' : ' Decks') + ' im Schuh</span></div></div>';
  }
  function tcDrill() {
    var t = ui.tc, panel;
    var mid = '<div class="tc-area">' + trayHTML(D.decks, t.rem) + '<div class="rc-big"><small>Running Count</small><b>' + sign(t.rc) + '</b></div></div>';
    if (t.phase === 'ask') {
      panel = '<div class="panel deal-panel"><p>Wie ist der True Count?</p>' + stepper(sign(t.guess), 'tcStep') + '<button class="btn-big blue" data-a="tcCheck">Prüfen</button></div>';
    } else {
      var ex = sign(t.rc) + ' ÷ ' + String(t.rem).replace('.', ',') + ' Restdecks = ' + (t.rc / t.rem).toFixed(2).replace(/\.?0+$/, '').replace('.', ',').replace('-', '−') + ' → abgeschnitten ' + sign(t.tc);
      panel = '<div class="panel feedback ' + (t.ok ? 'ok' : 'bad') + '"><div class="fb-head"><b>' + (t.ok ? 'RICHTIG' : 'FALSCH') + '</b>' +
        '<span>' + (t.ok ? 'True Count: ' + sign(t.tc) : 'Deine Antwort: ' + sign(t.guess) + ', richtig wäre ' + sign(t.tc)) + '</span></div>' +
        '<div class="why"><b>Rechnung</b>' + ex + '</div>' +
        '<button class="btn-next" data-a="tcNext">Nächste Aufgabe</button></div>';
    }
    return '<div class="felt">' + hud('True Count', ui.sc, ui.st) + '<div class="table-area">' + mid + '</div></div>' + panel;
  }

  function ccInfo() {
    function cs(list) { return '<div class="ex-cards">' + list.map(function (x) { return cardHTML(mkCard(x[0], x[1])); }).join('') + '</div>'; }
    var seq = [['5', '♥'], ['K', '♠'], ['3', '♣'], ['9', '♦'], ['6', '♠']], run = 0;
    var seqHTML = '<div class="ex-arrow" aria-hidden="true"><i></i></div><div class="ex-seq">' + seq.map(function (x) {
      run += hilo(x[0]);
      return '<div class="ex-step">' + cardHTML(mkCard(x[0], x[1])) + '<small>' + sign(hilo(x[0])) + '</small><b>' + sign(run) + '</b></div>';
    }).join('') + '</div>';
    var tab = ui.infoTab === 'dev' ? 'dev' : 'count';
    var top = '<div class="scroll"><div class="help-head"><button class="round" data-a="infoBack" aria-label="Zurück">' + svg(ICON.back) + '</button><b>' + (tab === 'dev' ? 'Deviations' : 'So funktioniert Zählen') + '</b></div>' +
      '<div class="seg seg2"><button class="' + (tab === 'count' ? 'on' : '') + '" data-a="infoTab" data-x="count">Zählen</button><button class="' + (tab === 'dev' ? 'on' : '') + '" data-a="infoTab" data-x="dev">Deviations</button></div>';
    if (tab === 'dev') return top + devOverview() + '</div>';
    return top +
      '<div class="ex"><h4>1. Jede Karte hat einen Wert</h4>' +
      '<div class="ex-row">' + cs([['2', '♣'], ['4', '♥'], ['6', '♠']]) + '<b class="pos">+1</b><span>Kleine Karten 2 bis 6</span></div>' +
      '<div class="ex-row">' + cs([['7', '♦'], ['8', '♠'], ['9', '♥']]) + '<b>0</b><span>Neutral: 7, 8, 9</span></div>' +
      '<div class="ex-row">' + cs([['10', '♠'], ['K', '♥'], ['A', '♣']]) + '<b class="neg">−1</b><span>Große Karten 10 bis Ass</span></div></div>' +
      '<div class="ex"><h4>2. Running Count</h4><p>Addiere jede Karte, die du siehst. Unter jeder Karte ihr Wert, darunter der laufende Stand.</p>' + seqHTML +
      '</div>' +
      '<div class="ex"><h4>3. True Count</h4><p>Teile den Running Count durch die Decks, die noch im Schuh sind. Die Restdecks schätzt du am Ablagestapel.</p>' +
      '<div class="ex-calc"><span>+7</span><i>÷</i><span>2 Decks</span><i>=</i><span>3,5</span><i>→</i><b>+3</b></div>' +
      '<div class="ex-calc"><span>−7</span><i>÷</i><span>2 Decks</span><i>=</i><span>−3,5</span><i>→</i><b>−3</b></div>' +
      '<p class="tip">Immer Richtung 0 abschneiden, nie aufrunden.</p></div>' +
      '<div class="ex"><h4>4. Wofür?</h4><p>Je höher der True Count, desto mehr große Karten sind noch im Schuh. Das ist gut für dich: höher setzen und in manchen Situationen von der Basic Strategy abweichen.</p></div>' +
      '</div>';
  }
  function ccMenu() {
    function pc(a, b) { return b ? Math.round(100 * a / b) + ' %' : '–'; }
    return '<div class="scroll"><div class="help-head"><button class="round" data-a="home" aria-label="Zurück zur Startseite">' + svg(ICON.back) + '</button><b>Card Counting</b><button class="round info" data-a="ccInfo" aria-label="Erklärung öffnen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="' + ICON.help + '"/></svg></button></div>' +
      '<p class="desc">Hi-Lo: 2–6 zählen +1, 7–9 zählen 0, 10 bis Ass zählen −1. Einstellungen für Tempo, Spots und Decks findest du unter Einstellungen → Card Counting.</p>' +
      '<div class="cc-modes">' +
      '<button class="cc-mode" data-a="rcOpen"><b>Running Count</b><small>' + (D.ccVar === 'quick' ? 'Schnell, ' + D.ccQuickN + ' Karten' : D.ccVar === 'deck' ? 'Einzeldeck-Countdown' : 'Am Tisch, ' + D.ccSpots + (D.ccSpots === 1 ? ' Spot' : ' Spots')) + '</small><strong>' + pc(D.ccOk, D.ccRounds) + '</strong></button>' +
      '<button class="cc-mode" data-a="tcOpen"><b>True Count</b><small>' + D.decks + (D.decks === 1 ? ' Deck' : ' Decks') + ', ' + (D.halfDecks ? 'halbe' : 'ganze') + ' Decks schätzen</small><strong>' + pc(D.tcOk, D.tcRounds) + '</strong></button>' +
      '<button class="cc-mode" data-a="dvOpen"><b>Deviations</b><small>Hand + True Count' + (D.surr ? ', mit Surrender' : '') + '</small><strong>' + pc(D.dvOk, D.dvN) + '</strong></button>' +
      '<button class="cc-mode" data-a="fpOpen"><b>Free Play</b><small>Mitten im Schuh, ' + D.fpHands + ' Hände</small><strong>' + pc(D.fpOk, D.fpN) + '</strong></button>' +
      '</div></div>';
  }


  /* ---------- Deviations (Hi-Lo, H17 oder S17, Darstellung wie BJA-Chart) ---------- */
  /* [Kategorie, Zeile, Dealer, Index, Richtung, Aktion, Basis (nur Surrender), 'ns' = nur ohne / 's' = nur mit Surrender]
     '+' = ab Index und höher, '-' = bei Index und tiefer */
  function devList() { return BJ.devList(D.surr); }
  function devFind(cat, r, col) { return BJ.devFind(cat, r, col, D.surr); }
  function devNum(i) { return i > 0 ? String(i) : i < 0 ? '−' + (-i) : '0'; }
  function devTag(d) { return devNum(d[3]) + (d[4] === '+' ? '+' : '−'); }
  function devAct(a) { return a === 'SUR' ? 'Surrender' : ACT[a]; }
  function devIns() { return D.decks === 1 ? '1,5+' : D.decks === 2 ? '2,5+' : '3+'; }
  function devTable(cat, title, rows) {
    return '<div class="tbl dv-tbl"><div class="dv-title">' + title + '</div>' + head('<div></div>') + rows.map(function (r) {
      return '<div class="g"><div class="rl">' + (r === 'T,T' ? '10,10' : r) + '</div>' + COLS.map(function (col) {
        var d = devFind(cat, r, col);
        if (d) return dvCell(d);
        if (D.surr && BJ.surBase(cat, r, col)) return '<div class="cell SUR">SUR</div>';
        var a = BJ.action(cat, r, col, E());
        return '<div class="cell ' + a + '">' + a + '</div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function dvCell(d) {
    return '<div class="cell dvx" aria-label="' + devTag(d) + ' ' + devAct(d[5]) + '"><b>' + devTag(d) + '</b><i class="a-' + d[5] + '">' + d[5] + '</i></div>';
  }
  /* Eigene Late-Surrender-Tabelle wie bei BJA: nur die Hände, bei denen Aufgeben in Frage kommt */
  function surTable() {
    var cols = ['8', '9', '10', 'A'], rows = [['hard', '17+', '17', 17], ['hard', '16', '16', 16], ['hard', '15', '15', 15], ['pairs', '8,8', '8,8']];
    var sur = BJ.devList(true).filter(function (x) { return x[7] === 's'; });
    return '<div class="tbl dv-tbl dv-sur"><div class="dv-title">Late Surrender' + (D.surr ? '' : ' <small>(aus)</small>') + '</div>' +
      '<div class="g g4"><div></div>' + cols.map(function (c) { return '<div class="h">' + c + '</div>'; }).join('') + '</div>' +
      rows.map(function (r) {
        return '<div class="g g4"><div class="rl">' + r[2] + '</div>' + cols.map(function (col) {
          var d = sur.filter(function (x) { return x[0] === r[0] && x[1] === r[1] && x[2] === col; })[0];
          if (d) return dvCell(d);
          if (BJ.surBase(r[0], r[1], col, r[3])) return '<div class="cell SUR">SUR</div>';
          var a = BJ.action(r[0], r[1], col, E());
          return '<div class="cell dim ' + a + '">' + a + '</div>';
        }).join('') + '</div>';
      }).join('') + '</div>' +
      '<p class="tip dv-tip">' + (D.surr
        ? 'Surrender prüfst du direkt nach Insurance, vor allem anderen. Blasse Felder: kein Surrender, du spielst normal laut Tabelle.' + (D.rules === 'H17' ? ' 17 heißt hier genau 17, ab 18 bleibst du stehen.' : '')
        : 'Gilt nur, wenn du Late Surrender unter Einstellungen einschaltest. Dann ändern sich auch die Hard-Tabelle und die Spiele.') +
      (D.rules === 'S17' ? ' Bei S17 gibst du 17 gegen A und 8,8 gegen A nicht auf.' : '') + '</p>';
  }
  function devOverview() {
    var groups = [['hard', 'Hard Hands'], ['soft', 'Soft Hands'], ['pairs', 'Paare']];
    function hand(d) { return d[0] === 'pairs' ? '10,10' : d[1]; }
    var list = groups.map(function (g) {
      return '<div class="dv-group"><h4>' + g[1] + '</h4>' + devList().filter(function (d) { return d[0] === g[0]; }).map(function (d) {
        var base = d[6] || BJ.action(d[0], d[1], d[2], E());
        return '<div class="dv-row"><span class="dv-hand">' + hand(d) + ' <i>vs</i> ' + d[2] + '</span>' +
          '<span class="dv-idx">' + devTag(d) + '</span>' +
          '<span class="dv-act"><b class="a-' + d[5] + '">' + devAct(d[5]) + '</b><small>statt ' + devAct(base) + '</small></span></div>';
      }).join('') + '</div>';
    }).join('');
    return '<div class="ex"><p>Deine Strategietabelle mit den Abweichungen. <span class="dv-red">Rote Zahlen</span> sind der Index: Ab diesem True Count spielst du anders. Darunter steht klein, was du dann spielst.</p>' +
      '<div class="dv-legend"><span class="dv-idx">3+</span><span>ab True Count +3 und höher</span></div>' +
      '<div class="dv-legend"><span class="dv-idx">−1−</span><span>bei True Count −1 und tiefer</span></div>' +
      '<div class="dv-legend"><span class="dv-idx">0+ / 0−</span><span>bei positivem bzw. negativem Running Count</span></div></div>' +
      '<div class="ex dv-ins"><div class="dv-row"><span class="dv-hand">Insurance <i>vs</i> A</span><span class="dv-idx">' + devIns() + '</span><span class="dv-act"><b class="a-ins">Nehmen</b><small>statt nicht</small></span></div>' +
      '<p class="tip">Zeigt der Dealer ein Ass, zuerst an Insurance denken. Der Index richtet sich nach den Decks unter Einstellungen.</p></div>' +
      devTable('hard', 'Hard Hands', BJ.DEFAULT.hard.rows) + surTable() +
      devTable('soft', 'Soft Hands', BJ.DEFAULT.soft.rows.filter(function (r) { return r !== 'A,T'; })) +
      devTable('pairs', 'Paare', BJ.DEFAULT.pairs.rows) +
      legend('small dv-leg') +
      '<p class="tip dv-tip">SUR heißt aufgeben: Du bekommst den halben Einsatz zurück.</p>' +
      '<h3 class="sect dv-sect">Alle Abweichungen im Detail</h3>' + list +
      '<p class="desc dv-foot">Hi-Lo, ' + (D.rules === 'S17' ? 'Dealer steht auf Soft 17 (S17)' : 'Dealer zieht auf Soft 17 (H17)') + ', ' + (enhc() ? 'ohne verdeckte Karte (ENHC), ' : '') + (D.bay ? 'Verdoppeln nur auf 9 bis 11 (Bayerische Spielbanken), ' : '') + 'Verdoppeln nach Teilen erlaubt, ' + (D.surr ? 'mit' : 'ohne') + ' Late Surrender. Werte nach dem ' + D.rules + '-Chart von Blackjack Apprenticeship.' +
        (enhc() ? ' Ohne verdeckte Karte gibt es für 10 gegen 10, 10 gegen A und 11 gegen 10 und A keine geprüften Indexwerte, deshalb stehen dort keine.' : '') + '</p>';
  }

  /* ---------- Gemeinsam: Aktionsknöpfe, Erklärung zu Deviations ---------- */
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function actPanel(handler, o) {
    var sur = !!o.surr;
    return '<div class="panel actions"><div class="act-row"><button class="act big" data-a="' + handler + '" data-x="H">Hit</button><button class="act big" data-a="' + handler + '" data-x="ST">Stand</button></div>' +
      '<div class="act-row sm' + (sur ? ' n3' : '') + '"><button class="act small" data-a="' + handler + '" data-x="SP"' + (o.split ? '' : ' disabled') + '>Split</button>' +
      '<button class="act small" data-a="' + handler + '" data-x="D"' + (o.dbl ? '' : ' disabled') + '>Double</button>' +
      (sur ? '<button class="act small" data-a="' + handler + '" data-x="SUR"' + (o.surOk ? '' : ' disabled') + '>Surr.</button>' : '') + '</div></div>';
  }
  function devRule(d) {
    if (d[3] === 0) return devAct(d[5]) + (d[4] === '+' ? ' bei positivem Count (0+)' : ' bei negativem Count (0−)');
    return devAct(d[5]) + (d[4] === '+' ? ' ab True Count ' + sign(d[3]) : ' bei True Count ' + sign(d[3]) + ' und tiefer');
  }
  function cellName(c) { return (c.cat === 'pairs' ? c.row.replace('T,T', '10,10') : c.cat === 'soft' && c.row === 'A,A' ? 'Soft 12' : c.row) + ' vs ' + c.col; }
  function dvWhy(res, tc, rc) {
    var h = cellName(res.cell), cnt = 'True Count ' + sign(tc) + (tc === 0 ? ', Running Count ' + sign(rc) : ''), out;
    var want = res.applied ? res.dev[5] : res.base;
    if (!res.dev) out = 'Bei ' + h + ' gibt es keine Abweichung: ' + devAct(want) + ' laut Tabelle.';
    else out = h + ': ' + devRule(res.dev) + '. ' + cnt + (res.applied ? ', also weichst du ab: ' + devAct(want) + '.' : ', also keine Abweichung: ' + devAct(want) + ' laut Tabelle.');
    if (want !== res.act) out += ' Verdoppeln geht hier nicht mehr, deshalb ' + devAct(res.act) + '.';
    return out;
  }
  function remTxt(r) { return String(r).replace('.', ','); }
  function insWhy(tc, right, decks) {
    var i = BJ.insIndex(decks);
    return 'Insurance lohnt sich ab True Count +' + String(i).replace('.', ',') + '. Hier ' + sign(tc) + (right ? ', also nehmen.' : ', also nicht nehmen.');
  }

  /* ---------- Deviations-Spiel: Hand + True Count, selten auch normale Hände ---------- */
  function dvTask() {
    ui.dvCount++;
    for (var i = 0; i < ui.dvQueue.length; i++) {
      if (ui.dvQueue[i].due <= ui.dvCount) { var t0 = ui.dvQueue.splice(i, 1)[0].task; return { hand: t0.hand, tc: t0.tc, rc: t0.rc, retry: true }; }
    }
    var list = devList(), r = Math.random(), cell, tc;
    if (r < 0.15) {
      cell = pick(BJ.allCells(['hard', 'soft', 'pairs']).filter(function (c) { return !devFind(c.cat, c.row, c.col); }));
      tc = Math.floor(Math.random() * 11) - 4;
    } else if (r < 0.15 + 0.85 / (list.length + 1)) {
      cell = pick(BJ.allCells(['hard', 'soft', 'pairs']).filter(function (c) { return c.col === 'A'; }));
      tc = Math.ceil(BJ.insIndex(D.decks)) + pick([-2, -1, 0, 1, 2]);
    } else {
      var d = pick(list); cell = { cat: d[0], row: d[1], col: d[2] };
      tc = d[3] + pick([-2, -1, 0, 1, 2]);
    }
    var rc = tc === 0 ? pick([-4, -3, -2, -1, 1, 2, 3, 4]) : tc * (2 + Math.floor(Math.random() * 3));
    return { hand: BJ.dealFor(cell), tc: tc, rc: rc, retry: false };
  }
  function dvNext() {
    var t = dvTask();
    ui.dv = { task: t, phase: t.hand.cell.col === 'A' ? 'ins' : 'play', fb: null };
    ui.flip = true;
  }
  function dvRecord(ok) {
    ui.st++; if (ok) ui.sc++;
    D.dvN++; if (ok) D.dvOk++; save();
  }
  function tcBadge(tc, rc) {
    return '<div class="mode dv-tc"><small>True Count</small><b>' + sign(tc) + (tc === 0 ? '<span>RC ' + sign(rc) + '</span>' : '') + '</b></div>';
  }
  function dvDrill() {
    var v = ui.dv, t = v.task, h = t.hand, panel;
    if (v.phase === 'ins') {
      panel = '<div class="panel actions"><p class="ins-q">Der Dealer zeigt ein Ass. Insurance?</p><div class="act-row"><button class="act big" data-a="dvIns" data-x="1">Ja</button><button class="act big" data-a="dvIns" data-x="0">Nein</button></div></div>';
    } else if (v.phase === 'play') {
      panel = actPanel('dvAct', { split: h.cell.cat === 'pairs', dbl: BJ.canDbl(h.player), surr: D.surr, surOk: true });
    } else {
      var f = v.fb;
      panel = '<div class="panel feedback ' + (f.ok ? 'ok' : 'bad') + '"><div class="fb-head"><b>' + (f.ok ? 'RICHTIG' : 'FALSCH') + '</b><span>' + f.head + '</span></div>' +
        '<div class="why">' + esc(f.why) + '</div><button class="btn-next" data-a="dvGo">' + (f.more ? 'Weiter zur Hand' : 'Nächste Hand') + '</button></div>';
    }
    var pct = ui.st ? Math.round(100 * ui.sc / ui.st) + ' %' : '–';
    return '<div class="felt"><div class="topbar"><button class="round" data-a="ccMenu" aria-label="Zurück zu Card Counting">' + svg(ICON.back) + '</button>' +
      tcBadge(t.tc, t.rc) + '<div class="score"><b>' + ui.sc + ' / ' + ui.st + '</b><span>' + pct + '</span></div></div>' +
      '<div class="table-area"><div class="row-cards">' + cardHTML(h.dealer, true) + '<div class="deck"></div></div>' +
      '<div class="dealer-lbl">Dealer</div>' +
      '<div class="row-cards player-row">' + h.player.map(function (c) { return cardHTML(c); }).join('') + '</div>' +
      '<div class="hand-lbl">' + (t.retry ? '<span class="pill">Wiederholung</span>' : '') + handLbl(h) + '</div></div>' +
      '<button class="fab" data-a="ccInfo" aria-label="Deviations-Übersicht öffnen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="' + ICON.help + '"/></svg></button></div>' + panel;
  }

  /* ---------- Free Play: kurze Spiele mitten im 6-Deck-Schuh ---------- */
  var FP_DECKS = 6, FP_CUT = Math.floor(FP_DECKS * 52 * 0.75);
  function fpStart() {
    var cards, b, rc, tries = 0, maxB = Math.max(26, FP_CUT - D.fpHands * 6);
    do {
      cards = newDeck(FP_DECKS);
      b = 26 + Math.floor(Math.random() * (maxB - 26 + 1));
      rc = 0; for (var i = 0; i < b; i++) rc += hilo(cards[i].rank);
      tries++;
    } while (Math.abs(rc) > 10 && tries < 60);
    ui.fp = { phase: 'start', shoe: { cards: cards, pos: b }, rc: rc, startRc: rc, hands: [], cur: 0, dealer: [], holeShown: false,
      n: 0, ok: 0, moves: 0, cOk: 0, cN: 0, nextAsk: 3 + Math.floor(Math.random() * 3), askTc: false, fb: null, tick: 0, shown: 0 };
  }
  function fpDraw(down) {
    var f = ui.fp, c = f.shoe.cards[f.shoe.pos++];
    if (!down) f.rc += hilo(c.rank);
    return { card: c, at: ++f.tick, down: !!down };
  }
  function fpUnseen() { var f = ui.fp; return f.shoe.cards.length - f.shoe.pos + (f.dealer.length > 1 && !f.holeShown ? 1 : 0); }
  function fpRem() { return Math.max(0.5, Math.round(fpUnseen() / 52 * 2) / 2); }
  function fpTc() { return Math.trunc(ui.fp.rc / fpRem()); }
  function cardsOf(h) { return h.cards.map(function (x) { return x.card; }); }
  function fpDeal() {
    var f = ui.fp;
    f.n++; f.cur = 0; f.holeShown = enhc(); f.fb = null;
    var p1 = fpDraw(), up = fpDraw(), p2 = fpDraw();
    f.hands = [{ cards: [p1, p2], done: false, fromSplit: false, splitAces: false, doubled: false, sur: false, res: '' }];
    f.dealer = enhc() ? [up] : [up, fpDraw(true)]; /* Europa: keine verdeckte Karte */
    if (up.card.rank === 'A') { f.phase = 'ins'; return; }
    fpPeek();
  }
  function fpDealNext() {
    var f = ui.fp;
    if (f.shoe.pos > FP_CUT) { f.shoe = { cards: newDeck(FP_DECKS), pos: 0 }; f.rc = 0; f.hands = []; f.dealer = []; f.holeShown = false; f.phase = 'shuffle'; return; }
    fpDeal();
  }
  function fpReveal() { var f = ui.fp; if (f.holeShown) return; f.holeShown = true; f.dealer[1].down = false; f.dealer[1].at = ++f.tick; f.dealer[1].fx = 'flip'; f.rc += hilo(f.dealer[1].card.rank); }
  function isBJ(cs) { return cs.length === 2 && handTotal(cs).t === 21; }
  function fpPeek() {
    var f = ui.fp, dl = f.dealer.map(function (x) { return x.card; }), h = f.hands[0], pbj = isBJ(cardsOf(h));
    if (enhc()) {
      /* Ohne verdeckte Karte: Nur bei eigenem Blackjack ist die Hand sofort vorbei. Zeigt der Dealer A oder 10, zieht er seine zweite Karte. */
      if (pbj) {
        h.done = true;
        if (cval(dl[0].rank) >= 10) { f.dealer.push(fpDraw()); h.res = isBJ(f.dealer.map(function (x) { return x.card; })) ? 'Push' : 'Blackjack!'; }
        else h.res = 'Blackjack!';
        h.win = h.res !== 'Push'; f.phase = 'result'; return;
      }
      f.phase = 'play'; return;
    }
    if (cval(dl[0].rank) >= 10 && isBJ(dl)) { fpReveal(); h.done = true; h.res = pbj ? 'Push' : 'Dealer hat Blackjack'; f.phase = 'result'; return; }
    if (pbj) { fpReveal(); h.done = true; h.res = 'Blackjack!'; h.win = true; f.phase = 'result'; return; }
    f.phase = 'play';
  }
  function fpOpts(h) {
    var f = ui.fp, cs = cardsOf(h), two = cs.length === 2;
    return { canSplit: two && BJ.value(cs[0].rank) === BJ.value(cs[1].rank) && f.hands.length < 4,
      canDouble: two && BJ.canDbl(cs), canSurr: D.surr && two && f.hands.length === 1 && !h.fromSplit };
  }
  function fpApply(a) {
    var f = ui.fp, h = f.hands[f.cur];
    if (a === 'H') { h.cards.push(fpDraw()); var t = handTotal(cardsOf(h)).t; if (t >= 21) { h.done = true; if (t > 21) h.bust = true; return fpNext(); } f.phase = 'play'; return; }
    if (a === 'ST') { h.done = true; return fpNext(); }
    if (a === 'D') { h.doubled = true; h.cards.push(fpDraw()); h.done = true; if (handTotal(cardsOf(h)).t > 21) h.bust = true; return fpNext(); }
    if (a === 'SUR') { h.sur = true; h.done = true; return fpNext(); }
    if (a === 'SP') {
      var c2 = h.cards.pop(), aces = c2.card.rank === 'A';
      var h2 = { cards: [c2], done: false, fromSplit: true, splitAces: aces, doubled: false, sur: false, res: '' };
      h.fromSplit = true; h.splitAces = aces;
      f.hands.splice(f.cur + 1, 0, h2);
      h.cards.push(fpDraw()); h2.cards.push(fpDraw());
      if (aces) { h.done = true; h2.done = true; return fpNext(); }
      if (handTotal(cardsOf(h)).t === 21) { h.done = true; return fpNext(); }
      f.phase = 'play';
    }
  }
  function fpNext() {
    var f = ui.fp;
    for (var i = 0; i < f.hands.length; i++) {
      var h = f.hands[i];
      if (h.done) continue;
      if (handTotal(cardsOf(h)).t === 21) { h.done = true; continue; }
      f.cur = i; f.phase = 'play'; return;
    }
    fpDealer();
  }
  function fpDealer() {
    var f = ui.fp; fpReveal();
    if (f.dealer.length === 1) f.dealer.push(fpDraw()); /* Europa: zweite Dealerkarte erst jetzt */
    var dbj = enhc() && isBJ(f.dealer.map(function (x) { return x.card; }));
    var live = f.hands.some(function (h) { return !h.bust && !h.sur; });
    if (live && !dbj) {
      while (true) {
        var dh = handTotal(f.dealer.map(function (x) { return x.card; }));
        if (dealerStands(dh)) break;
        f.dealer.push(fpDraw());
      }
    }
    var dt = handTotal(f.dealer.map(function (x) { return x.card; })).t;
    f.hands.forEach(function (h) {
      var t = handTotal(cardsOf(h)).t;
      if (dbj && !h.bust) h.res = 'Dealer hat Blackjack';
      else if (h.sur) h.res = 'Aufgegeben';
      else if (h.bust) h.res = 'Überkauft';
      else if (dt > 21) { h.res = 'Gewonnen'; h.win = true; }
      else if (t > dt) { h.res = 'Gewonnen'; h.win = true; }
      else if (t === dt) h.res = 'Push';
      else h.res = 'Verloren';
    });
    f.phase = 'result';
  }
  function fpRecord(ok) { var f = ui.fp; f.moves++; if (ok) f.ok++; D.fpN++; if (ok) D.fpOk++; save(); }
  function fpScard(x) {
    var f = ui.fp, fx = x.at > f.shown ? ' ' + (x.fx || 'new') : '';
    if (x.down) return '<div class="scard back' + fx + '"></div>';
    var c = x.card;
    return '<div class="scard' + (c.red ? ' red' : '') + fx + '"><span>' + c.rank + '</span><i>' + c.suit + '</i></div>';
  }
  function fpTotalTxt(cs, split) { var h = handTotal(cs); return cs.length === 2 && h.t === 21 && !split ? 'Blackjack' : (h.soft && h.t < 21 ? 'Soft ' : '') + h.t; }
  function fpPlay() {
    var f = ui.fp, panel, mid;
    var dealerCards = f.dealer.map(function (x) { return x.card; });
    var dLbl = f.dealer.length < 2 ? 'Dealer' : f.holeShown ? 'Dealer ' + (handTotal(dealerCards).t > 21 ? 'überkauft' : fpTotalTxt(dealerCards)) : 'Dealer';
    if (f.phase === 'start') {
      mid = '<div class="tc-area">' + trayHTML(FP_DECKS, fpRem()) + '<div class="rc-big"><small>Running Count</small><b>' + sign(f.startRc) + '</b></div></div>';
      panel = '<div class="panel deal-panel"><p>Du steigst mitten im Schuh ein. Merk dir den Running Count und zähl ab jetzt selbst weiter. ' + D.fpHands + ' Hände, Fehler siehst du sofort.</p><button class="btn-big blue" data-a="fpGo">Los</button></div>';
    } else {
      var spots = f.hands.length ? f.hands : [{ cards: [] }];
      mid = '<div class="fp-table"><div class="fp-tray">' + trayHTML(FP_DECKS, fpRem()) + '</div>' +
        '<div class="cc-dealer"><div class="cc-hand fp-hand">' + f.dealer.map(fpScard).join('') + '</div><div class="cc-lbl">' + dLbl + '</div></div>' +
        '<div class="fp-spots n' + spots.length + '">' + spots.map(function (h, k) {
          var act = (f.phase === 'play' || f.phase === 'fb') && k === f.cur && spots.length > 1;
          var cs = cardsOf(h);
          return '<div class="fp-spot' + (act ? ' on' : '') + '"><div class="cc-hand fp-hand">' + h.cards.map(fpScard).join('') + '</div>' +
            '<div class="cc-lbl">' + (cs.length ? fpTotalTxt(cs, h.fromSplit) + (h.doubled ? ' · x2' : '') : '') + '</div>' +
            (h.res && f.phase === 'result' ? '<div class="fp-res' + (h.win ? ' win' : h.res === 'Push' ? ' push' : '') + '">' + h.res + '</div>' : '') + '</div>';
        }).join('') + '</div></div>';
      if (f.phase === 'ins') {
        panel = '<div class="panel actions"><p class="ins-q">Der Dealer zeigt ein Ass. Insurance?</p><div class="act-row"><button class="act big" data-a="fpIns" data-x="1">Ja</button><button class="act big" data-a="fpIns" data-x="0">Nein</button></div></div>';
      } else if (f.phase === 'play') {
        var o = fpOpts(f.hands[f.cur]);
        panel = actPanel('fpAct', { split: o.canSplit, dbl: o.canDouble, surr: D.surr, surOk: o.canSurr });
      } else if (f.phase === 'fb' || f.phase === 'askfb') {
        var b = f.fb;
        panel = '<div class="panel feedback ' + (b.ok ? 'ok' : 'bad') + '"><div class="fb-head"><b>' + (b.ok ? 'RICHTIG' : 'FALSCH') + '</b><span>' + b.head + '</span></div>' +
          '<div class="why">' + esc(b.why) + '</div><button class="btn-next" data-a="fpCont">' + b.btn + '</button></div>';
      } else if (f.phase === 'ask') {
        panel = '<div class="panel deal-panel ask"><p>Wie ist der ' + (f.askTc ? 'True Count' : 'Running Count') + '?</p><div class="choices">' + f.choices.map(function (v) {
          return '<button class="choice" data-a="fpPick" data-x="' + v + '">' + sign(v) + '</button>';
        }).join('') + '</div></div>';
      } else if (f.phase === 'shuffle') {
        panel = '<div class="panel deal-panel"><p class="cc-note">Der Schuh ist durch. Neuer Schuh gemischt, der Count startet wieder bei 0.</p><button class="btn-big blue" data-a="fpGo">Weiter</button></div>';
      } else if (f.phase === 'result') {
        panel = '<div class="panel deal-panel"><p>Hand fertig. Hast du alle aufgedeckten Karten mitgezählt?</p>' +
          '<button class="btn-big blue" data-a="fpNextHand">' + (f.n >= D.fpHands ? 'Auswertung' : 'Nächste Hand') + '</button></div>';
      } else {
        var pm = f.moves ? Math.round(100 * f.ok / f.moves) : 0;
        panel = '<div class="panel deal-panel fp-end"><div class="over-score"><div><b>' + f.ok + ' / ' + f.moves + '</b><span>Spielzüge richtig (' + pm + ' %)</span></div><div><b>' + f.cOk + ' / ' + f.cN + '</b><span>Count richtig</span></div></div>' +
          '<button class="btn-big blue" data-a="fpOpen">Neues Spiel</button></div>';
      }
    }
    f.shown = f.tick;
    return '<div class="felt"><div class="topbar"><button class="round" data-a="ccMenu" aria-label="Zurück zu Card Counting">' + svg(ICON.back) + '</button>' +
      '<div class="mode"><small>Card Counting</small><b>Free Play</b></div>' +
      '<div class="score"><b>' + Math.min(f.n, D.fpHands) + ' / ' + D.fpHands + '</b><span>' + (f.moves ? f.ok + ' / ' + f.moves + ' richtig' : 'Hände') + '</span></div></div>' +
      '<div class="table-area">' + mid + '</div>' +
      (f.phase === 'start' ? '' : '<button class="fab" data-a="ccInfo" aria-label="Deviations-Übersicht öffnen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="' + ICON.help + '"/></svg></button>') + '</div>' + panel;
  }

  var handlers = {
    start: function (m) { stopTimer(); ui.queue = []; ui.count = 0; ui.sel = null; ui.editing = false; ui.mode = m; ui.sc = 0; ui.st = 0; ui.dealt = false; ui.answer = null; ui.hand = null; ui.last = null; ui.viewLast = false; ui.screen = 'training'; ui.anim = 'anim-r'; },
    home: function () { stopTimer(); stopCC(); ui.queue = []; ui.count = 0; ui.screen = 'home'; ui.anim = 'anim-l'; ui.sc = 0; ui.st = 0; ui.dealt = false; },
    deal: function () { newHand(); ui.dealt = true; },
    next: function () { newHand(); },
    restart: function () { ui.sc = 0; ui.st = 0; newHand(); },
    act: function (a) {
      if (ui.mode === 'speed') {
        stopTimer();
        var sc = ui.hand.cell, sright = BJ.action(sc.cat, sc.row, sc.col, E());
        if (a === sright) {
          ui.sc++; ui.answer = { ok: true, speed: true };
          setTimeout(function () {
            if (ui.screen === 'training' && ui.mode === 'speed' && ui.answer && ui.answer.speed) { newHand(); render(); }
          }, 350);
        } else speedOver('wrong', sright);
        return;
      }
      var c = ui.hand.cell, right = BJ.action(c.cat, c.row, c.col, E()), ok = a === right;
      var k = BJ.cellKey(c.cat, c.row, c.col), s = D.stats[k] || [0, 0];
      s[1]++; if (ok) s[0]++; D.stats[k] = s;
      D.hands++; if (ok) D.correct++;
      if (ui.mode === 'all') { if (ok) { D.streak++; if (D.streak > D.best) D.best = D.streak; } else D.streak = 0; }
      ui.st++; if (ok) ui.sc++;
      ui.answer = { ok: ok, right: right, why: BJ.explain(ui.hand, right, E()) };
      if (!ok && D.retry) ui.queue.push({ hand: ui.hand, due: ui.count + D.retryN });
      save();
      /* Standard: nach 1 Sekunde automatisch die nächste Hand (abschaltbar in den Einstellungen) */
      if (D.autoNext) {
        var ans = ui.answer; ans.auto = true;
        setTimeout(function () {
          if (ui.screen === 'training' && ui.answer === ans && !ui.viewLast) { newHand(); render(); }
        }, 1000);
      }
    },
    help: function () { ui.screen = 'help'; ui.anim = 'anim-r'; },
    lastHand: function () { if (ui.last) { ui.viewLast = true; ui.flip = false; } },
    curHand: function () { ui.viewLast = false; ui.flip = false; },
    ccInfo: function () {
      var game = ui.screen === 'dv' || ui.screen === 'fp';
      ui.infoFrom = game ? ui.screen : 'ccmenu'; if (game) ui.infoTab = 'dev';
      ui.screen = 'ccinfo'; ui.anim = 'anim-r';
    },
    infoBack: function () { ui.screen = ui.infoFrom || 'ccmenu'; ui.anim = 'anim-l'; },
    dvOpen: function () { stopCC(); ui.sc = 0; ui.st = 0; ui.dvQueue = []; ui.dvCount = 0; dvNext(); ui.screen = 'dv'; ui.anim = 'anim-r'; },
    dvIns: function (x) {
      var v = ui.dv, t = v.task; if (v.phase !== 'ins') return;
      var right = BJ.insure(t.tc, D.decks), ok = (x === '1') === right;
      dvRecord(ok);
      if (!ok && D.retry && !t.queued) { t.queued = true; ui.dvQueue.push({ task: t, due: ui.dvCount + D.retryN }); }
      v.fb = { ok: ok, head: ok ? (right ? 'Insurance nehmen.' : 'Keine Insurance.') : 'Richtig wäre: ' + (right ? 'Insurance nehmen' : 'keine Insurance'), why: insWhy(t.tc, right, D.decks), more: true };
      v.phase = 'fb';
    },
    dvAct: function (a) {
      var v = ui.dv, t = v.task, h = t.hand; if (v.phase !== 'play') return;
      if (a === 'SP' && h.cell.cat !== 'pairs') return;
      if (a === 'SUR' && !D.surr) return;
      if (a === 'D' && !BJ.canDbl(h.player)) return;
      var res = BJ.decide(h.player, h.dealer.rank, t.tc, t.rc, { canSplit: true, canDouble: true, canSurr: D.surr }, E());
      var ok = a === res.act; dvRecord(ok);
      if (!ok && D.retry && !t.queued) { t.queued = true; ui.dvQueue.push({ task: t, due: ui.dvCount + D.retryN }); }
      v.fb = { ok: ok, head: ok ? devAct(res.act) + ' ist richtig.' : 'Richtig wäre: ' + devAct(res.act), why: dvWhy(res, t.tc, t.rc), more: false };
      v.phase = 'fb';
    },
    dvGo: function () { var v = ui.dv; if (v.fb && v.fb.more) { v.phase = 'play'; v.fb = null; } else dvNext(); },
    fpOpen: function () { stopCC(); var again = ui.screen === 'fp'; fpStart(); ui.screen = 'fp'; ui.anim = again ? '' : 'anim-r'; },
    fpGo: function () { var f = ui.fp; if (f.phase === 'start' || f.phase === 'shuffle') fpDeal(); },
    fpIns: function (x) {
      var f = ui.fp; if (f.phase !== 'ins') return;
      var tc = fpTc(), right = BJ.insure(tc, FP_DECKS), ok = (x === '1') === right;
      fpRecord(ok);
      if (ok) return fpPeek();
      f.fb = { ok: false, head: 'Richtig wäre: ' + (right ? 'Insurance nehmen' : 'keine Insurance'),
        why: 'RC ' + sign(f.rc) + ' ÷ ' + remTxt(fpRem()) + ' Decks → TC ' + sign(tc) + '. ' + insWhy(tc, right, FP_DECKS), btn: 'Weiter', next: 'peek' };
      f.phase = 'fb';
    },
    fpAct: function (a) {
      var f = ui.fp; if (f.phase !== 'play') return;
      var h = f.hands[f.cur], o = fpOpts(h);
      if ((a === 'SP' && !o.canSplit) || (a === 'D' && !o.canDouble) || (a === 'SUR' && !o.canSurr)) return;
      var tc = fpTc(), res = BJ.decide(cardsOf(h), f.dealer[0].card.rank, tc, f.rc, o, E()), ok = a === res.act;
      fpRecord(ok);
      if (ok) return fpApply(a);
      f.fb = { ok: false, head: 'Richtig wäre: ' + devAct(res.act),
        why: 'RC ' + sign(f.rc) + ' ÷ ' + remTxt(fpRem()) + ' Decks → TC ' + sign(tc) + '. ' + dvWhy(res, tc, f.rc), btn: 'Weiter mit ' + devAct(res.act), next: res.act };
      f.phase = 'fb';
    },
    fpCont: function () {
      var f = ui.fp, b = f.fb;
      if (f.phase === 'askfb') { f.fb = null; return fpDealNext(); }
      if (f.phase !== 'fb') return;
      f.fb = null;
      if (b.next === 'peek') return fpPeek();
      fpApply(b.next);
    },
    fpNextHand: function () {
      var f = ui.fp; if (f.phase !== 'result') return;
      if (f.n >= D.fpHands) { f.phase = 'end'; return; }
      if (--f.nextAsk <= 0) {
        f.askVal = f.askTc ? fpTc() : f.rc; f.choices = choices(f.askVal); f.phase = 'ask';
        f.nextAsk = 3 + Math.floor(Math.random() * 3); return;
      }
      fpDealNext();
    },
    fpPick: function (v) {
      var f = ui.fp; if (f.phase !== 'ask') return;
      var g = parseInt(v, 10), ok = g === f.askVal, name = f.askTc ? 'True Count' : 'Running Count';
      f.cN++; if (ok) f.cOk++;
      var why = f.askTc ? 'Running Count ' + sign(f.rc) + ' ÷ ' + remTxt(fpRem()) + ' Restdecks, Richtung 0 abgeschnitten → True Count ' + sign(f.askVal) + '.'
                        : 'Startwert ' + sign(f.startRc) + ' plus alle Karten seitdem ergibt ' + sign(f.rc) + '.';
      f.fb = { ok: ok, head: ok ? name + ': ' + sign(f.askVal) : 'Deine Antwort: ' + sign(g) + ', richtig wäre ' + sign(f.askVal), why: why, btn: 'Nächste Hand' };
      f.askTc = !f.askTc; f.phase = 'askfb';
    },
    ccMenu: function () { stopCC(); var back = ui.screen === 'rc' || ui.screen === 'tc' || ui.screen === 'ccinfo' || ui.screen === 'dv' || ui.screen === 'fp'; ui.screen = 'ccmenu'; ui.anim = back ? 'anim-l' : 'anim-r'; },
    rcOpen: function () { stopCC(); ui.sc = 0; ui.st = 0; rcStart(); ui.screen = 'rc'; ui.anim = 'anim-r'; },
    rcGo: function () { rcGo(); },
    rcPick: function (v) { ui.cc.guess = parseInt(v, 10); handlers.rcCheck(); },
    rcStep: function (d) { ui.cc.guess = Math.max(-60, Math.min(60, ui.cc.guess + parseInt(d, 10))); },
    rcCheck: function () {
      var c = ui.cc, ok = c.guess === c.rc;
      c.ok = ok; c.phase = 'done'; c.hint = '';
      if (!ok && !c.deck) {
        var hu = hilo(c.upLast.rank), hh = hilo(c.holeLast.rank);
        if (hu && c.guess === c.rc + hu) c.hint = 'Du bist genau um die Dealer-Upcard (' + c.upLast.rank + ') daneben. Hast du sie doppelt gezählt, beim Austeilen und beim Aufdecken?';
        else if (hh && !enhc() && c.guess === c.rc - hh) c.hint = 'Du bist genau um die Hole Card (' + c.holeLast.rank + ') daneben. Die verdeckte Karte zählt erst, wenn der Dealer sie aufdeckt.';
      }
      ui.st++; if (ok) ui.sc++;
      D.ccRounds++; if (ok) D.ccOk++; save();
      if (!ok) c.rc = c.rc; /* weiter mit dem echten Count */
    },
    tcOpen: function () { stopCC(); ui.sc = 0; ui.st = 0; tcNew(); ui.screen = 'tc'; ui.anim = 'anim-r'; },
    tcNext: function () { tcNew(); },
    tcStep: function (d) { ui.tc.guess = Math.max(-30, Math.min(30, ui.tc.guess + parseInt(d, 10))); },
    tcCheck: function () {
      var t = ui.tc, ok = t.guess === t.tc;
      t.ok = ok; t.phase = 'done'; ui.st++; if (ok) ui.sc++;
      D.tcRounds++; if (ok) D.tcOk++; save();
    },
    opt: function (v) {
      var kv = v.split(':'), k = kv[0], x = kv[1];
      if (k === 'ccSpots' || k === 'decks' || k === 'ccQuickN' || k === 'fpHands') D[k] = parseInt(x, 10);
      else if (k === 'ccVar') D.ccVar = x;
      else if (k === 'rules') { D.rules = x === 'S17' ? 'S17' : 'H17'; applyRules(); }
      save();
    },
    toggleHalf: function () { D.halfDecks = !D.halfDecks; save(); },
    toggleSurr: function () { D.surr = !D.surr; save(); },
    toggleBay: function () { D.bay = !D.bay; if (D.bay) D.rules = 'S17'; applyRules(); ui.sel = null; save(); },
    infoTab: function (t) { ui.infoTab = t; },
    closeHelp: function () { ui.screen = 'training'; ui.anim = 'anim-l'; },
    nav: function (s) { ui.screen = s; ui.editing = false; ui.sel = null; ui.confirmReset = false; },
    tab: function (t) { ui.tab = t; ui.sel = null; },
    stab: function (t) { ui.statTab = t; },
    edit: function () { ui.editing = !ui.editing; ui.sel = null; ui.confirmTable = false; },
    cell: function (k) { ui.sel = ui.sel === k ? null : k; },
    set: function (a) {
      var p = ui.sel.split('|');
      var ed = E(); if (a === BJ.action(p[0], p[1], p[2], {})) delete ed[ui.sel]; else ed[ui.sel] = a;
      save();
    },
    resetTable: function () {
      if (!ui.confirmTable) { ui.confirmTable = true; return; }
      if (D.rules === 'S17') D.editsS17 = {}; else D.edits = {}; ui.confirmTable = false; ui.sel = null; save();
    },
    reset: function () {
      if (!ui.confirmReset) { ui.confirmReset = true; return; }
      var keep = { edits: D.edits, editsS17: D.editsS17, rules: D.rules, bay: D.bay, autoNext: D.autoNext, explain: D.explain, franzi: D.franzi, retry: D.retry, retryN: D.retryN, ccPace: D.ccPace, ccSpots: D.ccSpots, ccVar: D.ccVar, ccQuickN: D.ccQuickN, ccRoundsN: D.ccRoundsN, decks: D.decks, halfDecks: D.halfDecks, surr: D.surr, fpHands: D.fpHands, speedBests: D.speedBests, speedSec: D.speedSec }; D = fresh(); D.edits = keep.edits; D.editsS17 = keep.editsS17; D.rules = keep.rules; D.bay = keep.bay; D.autoNext = keep.autoNext; D.explain = keep.explain; D.franzi = keep.franzi; D.retry = keep.retry; D.retryN = keep.retryN; D.ccPace = keep.ccPace; D.ccSpots = keep.ccSpots; D.ccVar = keep.ccVar; D.ccQuickN = keep.ccQuickN; D.ccRoundsN = keep.ccRoundsN; D.decks = keep.decks; D.halfDecks = keep.halfDecks; D.surr = keep.surr; D.fpHands = keep.fpHands; D.speedBests = keep.speedBests; D.speedSec = keep.speedSec;
      ui.confirmReset = false; save();
    },
    toggleExplain: function () { D.explain = !D.explain; save(); },
    toggleFranzi: function () { D.franzi = !D.franzi; save(); },
    toggleRetry: function () { D.retry = !D.retry; save(); },
    toggleAuto: function () { D.autoNext = !D.autoNext; save(); }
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
    if (t.getAttribute('data-in') === 'ccRoundsN') {
      D.ccRoundsN = Math.min(10, Math.max(1, parseInt(t.value, 10) || 3)); save();
      var z = document.getElementById('ccRoundsVal'); if (z) z.textContent = D.ccRoundsN;
    }
    if (t.getAttribute('data-in') === 'ccPace') {
      D.ccPace = Math.min(30, Math.max(5, parseInt(t.value, 10) || 10)); save();
      var y = document.getElementById('ccPaceVal'); if (y) y.textContent = paceTxt();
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
