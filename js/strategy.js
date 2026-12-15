/* Blackjack-Trainer: Strategie-Kern
   Regeln: Dealer zieht auf Soft 17 (H17), Verdoppeln nach Teilen erlaubt, kein Surrender.
   Bewertet wird ausschließlich gegen die Strategietabelle (inkl. eigener Änderungen). */
(function (root) {
  'use strict';

  var COLS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
  var ACTIONS = { H: 'Hit', ST: 'Stand', D: 'Double', SP: 'Split' };

  function rep(a, n) { var r = []; for (var i = 0; i < n; i++) r.push(a); return r; }
  function row(str) { return str.split(' '); }
  function cat(a, b) { return a.concat(b); }

  var DEFAULT = {
    hard: {
      rows: ['5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17+'],
      cells: {
        '5': rep('H', 10), '6': rep('H', 10), '7': rep('H', 10), '8': rep('H', 10),
        '9': row('H D D D D H H H H H'),
        '10': cat(rep('D', 8), rep('H', 2)),
        '11': rep('D', 10),
        '12': row('H H ST ST ST H H H H H'),
        '13': cat(rep('ST', 5), rep('H', 5)), '14': cat(rep('ST', 5), rep('H', 5)),
        '15': cat(rep('ST', 5), rep('H', 5)), '16': cat(rep('ST', 5), rep('H', 5)),
        '17+': rep('ST', 10)
      }
    },
    soft: {
      rows: ['A,2', 'A,3', 'A,4', 'A,5', 'A,6', 'A,7', 'A,8', 'A,9', 'A,T'],
      cells: {
        'A,2': row('H H H D D H H H H H'), 'A,3': row('H H H D D H H H H H'),
        'A,4': row('H H D D D H H H H H'), 'A,5': row('H H D D D H H H H H'),
        'A,6': row('H D D D D H H H H H'), 'A,7': row('D D D D D ST ST H H H'),
        'A,8': row('ST ST ST ST D ST ST ST ST ST'),
        'A,9': rep('ST', 10), 'A,T': rep('ST', 10)
      }
    },
    pairs: {
      rows: ['2,2', '3,3', '4,4', '5,5', '6,6', '7,7', '8,8', '9,9', 'T,T', 'A,A'],
      cells: {
        '2,2': cat(rep('SP', 6), rep('H', 4)), '3,3': cat(rep('SP', 6), rep('H', 4)),
        '4,4': row('H H H SP SP H H H H H'), '5,5': cat(rep('D', 8), rep('H', 2)),
        '6,6': cat(rep('SP', 5), rep('H', 5)), '7,7': cat(rep('SP', 6), rep('H', 4)),
        '8,8': rep('SP', 10), '9,9': row('SP SP SP SP SP ST SP SP ST ST'),
        'T,T': rep('ST', 10), 'A,A': rep('SP', 10)
      }
    }
  };

  /* Zellen ohne echte Entscheidung (Blackjack) werden nicht ausgeteilt. */
  var SKIP = { 'soft|A,T': true };

  function cellKey(c, r, col) { return c + '|' + r + '|' + col; }

  /* edits: { "hard|12|4": "ST", ... } – nur geänderte Felder */
  function action(c, r, col, edits) {
    var k = cellKey(c, r, col);
    if (edits && edits[k]) return edits[k];
    return DEFAULT[c].cells[r][COLS.indexOf(col)];
  }
  function isDefault(c, r, col, edits) {
    return !(edits && edits[cellKey(c, r, col)] && edits[cellKey(c, r, col)] !== DEFAULT[c].cells[r][COLS.indexOf(col)]);
  }

  function allCells(cats) {
    var out = [];
    cats.forEach(function (c) {
      DEFAULT[c].rows.forEach(function (r) {
        if (SKIP[c + '|' + r]) return;
        COLS.forEach(function (col) { out.push({ cat: c, row: r, col: col }); });
      });
    });
    return out;
  }

  var MODES = {
    all: { name: 'Alle Hände', cats: ['hard', 'soft', 'pairs'] },
    pairs: { name: 'Paare', cats: ['pairs'] },
    soft: { name: 'Soft Hands', cats: ['soft'] },
    hard: { name: 'Hard Hands', cats: ['hard'] },
    weak: { name: 'Schwächste Hände', cats: ['hard', 'soft', 'pairs'] },
    speed: { name: 'Speed-Modus', cats: ['hard', 'soft', 'pairs'] }
  };

  /* Gleichverteilt über alle Felder der Tabelle, damit keine Kombination selten ist.
     Im Modus "Schwächste Hände" werden Felder nach Fehlerquote gewichtet. */
  function pickCell(mode, stats, rnd) {
    rnd = rnd || Math.random;
    var cells = allCells(MODES[mode].cats);
    if (mode !== 'weak') return cells[Math.floor(rnd() * cells.length)];
    var weights = cells.map(function (x) {
      var s = stats && stats[cellKey(x.cat, x.row, x.col)];
      if (!s || !s[1]) return 0.4;
      var err = 1 - s[0] / s[1];
      return err * 6 + 0.05;
    });
    var sum = weights.reduce(function (a, b) { return a + b; }, 0);
    var t = rnd() * sum;
    for (var i = 0; i < cells.length; i++) { t -= weights[i]; if (t <= 0) return cells[i]; }
    return cells[cells.length - 1];
  }

  var SUITS = ['♠', '♥', '♦', '♣'];
  var TENS = ['10', 'J', 'Q', 'K'];
  function card(rank, rnd) {
    var r = rank === 'T' || rank === '10' ? TENS[Math.floor(rnd() * 4)] : rank;
    var suit = SUITS[Math.floor(rnd() * 4)];
    return { rank: r, suit: suit, red: suit === '♥' || suit === '♦' };
  }
  function rankName(v) { return v === 10 ? 'T' : String(v); }

  function dealFor(cell, rnd) {
    rnd = rnd || Math.random;
    var player;
    if (cell.cat === 'pairs') {
      var p = cell.row.split(',')[0];
      player = [card(p, rnd), card(p, rnd)];
    } else if (cell.cat === 'soft') {
      player = [card('A', rnd), card(cell.row.split(',')[1], rnd)];
    } else {
      var n = cell.row === '17+' ? 17 + Math.floor(rnd() * 3) : parseInt(cell.row, 10);
      var opts = [];
      for (var a = 2; a <= 10; a++) { var b = n - a; if (b >= 2 && b <= 10 && a < b) opts.push([a, b]); }
      var pick = opts[Math.floor(rnd() * opts.length)];
      if (rnd() < 0.5) pick = [pick[1], pick[0]];
      player = [card(rankName(pick[0]), rnd), card(rankName(pick[1]), rnd)];
    }
    var dealer = card(cell.col === '10' ? 'T' : cell.col, rnd);
    return { cell: cell, player: player, dealer: dealer, label: label(cell, player) };
  }

  function value(r) { return r === 'A' ? 11 : (TENS.indexOf(r) >= 0 ? 10 : parseInt(r, 10)); }
  function total(player) {
    var t = 0, aces = 0;
    player.forEach(function (c) { t += value(c.rank); if (c.rank === 'A') aces++; });
    while (t > 21 && aces) { t -= 10; aces--; }
    return t;
  }
  function dealerName(col) { return col === 'A' ? 'Ass' : col; }
  function label(cell, player) {
    var d = dealerName(cell.col);
    if (cell.cat === 'pairs') {
      var p = cell.row.split(',')[0];
      var names = { A: 'Asse', T: 'Zehner' };
      return 'Paar ' + (names[p] || p + 'er') + ' gegen ' + d;
    }
    if (cell.cat === 'soft') return 'Soft ' + total(player) + ' gegen ' + d;
    return 'Hard ' + total(player) + ' gegen ' + d;
  }

  var BUST = { '2': 35, '3': 37, '4': 40, '5': 42, '6': 44, '7': 26, '8': 24, '9': 23, '10': 21, 'A': 14 };
  function weak(col) { return ['2', '3', '4', '5', '6'].indexOf(col) >= 0; }

  /* Erklärung für die richtige Aktion laut Tabelle. Für selbst geänderte Felder
     gibt es nur einen Hinweis auf die eigene Tabelle. */
  function explain(hand, act, edits) {
    var c = hand.cell, col = c.col, d = dealerName(col), n = total(hand.player);
    var de = 'Der Dealer mit ' + d;
    var bust = 'überkauft sich in etwa ' + BUST[col] + ' % der Fälle';
    if (!isDefault(c.cat, c.row, col, edits)) {
      return 'Dieses Feld hast du in deiner Strategietabelle selbst festgelegt: ' + ACTIONS[act] + '.';
    }
    if (c.cat === 'hard') {
      if (n <= 8) return 'Mit ' + n + ' kannst du dich mit einer Karte nicht überkaufen. Ziehen verbessert deine Hand immer.';
      if (n === 9) return act === 'D'
        ? 'Mit 9 ziehst du oft eine starke 19 oder 20. ' + de + ' ist schwach und ' + bust + '. Deshalb lohnt sich das Verdoppeln.'
        : 'Mit 9 solltest du ziehen, aber gegen ' + d + ' ist der Dealer zu stark für ein Verdoppeln.';
      if (n === 10) return act === 'D'
        ? 'Mit 10 bringt dir jede Zehnerkarte 20. Gegen ' + d + ' bist du im Vorteil, also verdoppelst du den Einsatz.'
        : 'Gegen ' + d + ' kommt der Dealer selbst oft auf 20 oder 21. Darum nur ziehen, nicht verdoppeln.';
      if (n === 11) return 'Mit 11 ist jede Zehnerkarte eine 21. Das ist die stärkste Hand zum Verdoppeln, auch gegen ' + d + '.';
      if (n >= 17) return 'Mit ' + n + ' ist die Gefahr, dich zu überkaufen, viel zu groß. Stehen ist immer richtig.';
      if (act === 'ST') return de + ' muss ziehen und ' + bust + '. Mit ' + n + ' überkaufst du dich beim Ziehen leicht. Lass den Dealer das Risiko tragen.';
      if (n === 12 && weak(col)) return 'Gegen ' + d + ' überkauft sich der Dealer seltener. Mit 12 überkaufst du dich nur mit einer Zehnerkarte, deshalb ziehst du.';
      return (col === 'A' ? 'Mit einem Ass' : 'Mit einer ' + d) + ' kommt der Dealer oft auf 17 oder mehr. Mit ' + n + ' verlierst du beim Stehen meistens, also musst du ziehen, auch wenn du dich überkaufen kannst.';
    }
    if (c.cat === 'soft') {
      if (act === 'D') return 'Mit Soft ' + n + ' kannst du dich mit einer Karte nicht überkaufen. ' + de + ' ist schwach und ' + bust + ', also nutzt du die Chance und verdoppelst.';
      if (act === 'H') return 'Soft ' + n + ' ist gegen ' + d + ' nicht stark genug. Weil das Ass auch als 1 zählt, kannst du ohne Risiko ziehen.';
      if (n === 18) return 'Soft 18 ist gegen ' + d + ' bereits eine gute Hand. Der Dealer landet oft bei 17 oder 18, Stehen bringt hier am meisten.';
      return 'Soft ' + n + ' ist eine starke Hand. Ziehen oder Verdoppeln würde sie meistens nur verschlechtern.';
    }
    var p = c.row.split(',')[0];
    if (p === 'A') return 'Mit zwei Assen startest du zweimal mit 11. Als Paar hättest du nur eine weiche 12.';
    if (p === '8') return '16 ist die schlechteste Hand im Spiel. Geteilt startest du zweimal mit 8, das ist deutlich besser.';
    if (p === 'T') return '20 ist fast unschlagbar. Teilen würde eine sehr gute Hand zerstören.';
    if (p === '5') return act === 'D'
      ? 'Zwei Fünfen teilt man nie. Als 10 ist die Hand ideal zum Verdoppeln gegen ' + d + '.'
      : 'Zwei Fünfen teilt man nie. Gegen ' + d + ' ist der Dealer zu stark zum Verdoppeln, also ziehst du auf die 10.';
    if (p === '9') return act === 'ST'
      ? (col === '7' ? 'Mit 18 schlägst du die wahrscheinliche 17 des Dealers bei einer 7. Deshalb bleibst du stehen.'
                     : 'Gegen ' + d + ' ist Teilen zu riskant. 18 ist hier die bessere Hand zum Stehen.')
      : 'Zwei Neunen sind 18, aber gegen ' + d + ' holst du mit zwei Händen, die mit 9 starten, mehr heraus.';
    if (act === 'SP') return de + ' ist schwach und ' + bust + '. Geteilt hast du zwei Hände, die sich gut entwickeln können, statt einer schwachen ' + n + '.';
    return 'Gegen ' + d + ' ist der Dealer zu stark, um mit zwei schwachen Händen zu spielen. Du ziehst einfach auf die ' + n + '.';
  }

  var api = { COLS: COLS, ACTIONS: ACTIONS, DEFAULT: DEFAULT, MODES: MODES, SKIP: SKIP,
    cellKey: cellKey, action: action, isDefault: isDefault, allCells: allCells,
    pickCell: pickCell, dealFor: dealFor, total: total, explain: explain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BJ = api;
})(this);
