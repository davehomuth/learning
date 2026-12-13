/* spellingBee.js — "Spelling Bee" flash cards for Cole's Grade 2 word list.
   Pure logic: no DOM, no app globals. The UI asks for cards and renders what
   it is given; nothing about words, masks or scheduling lives in the UI.
   Classic script to match learning-core.js; also require()-able for the
   self-test. */
(function (root) {
  'use strict';

  // ── the word list, as written on Cole's sheet (3 columns of 19) ──
  var WORDS = [
    'lash', 'cube', 'cone', 'many', 'most', 'slip', 'crab', 'take', 'fact', 'wind',
    'toot', 'says', 'skid', 'busy', 'size', 'pink', 'stop', 'lips', 'core',
    'sent', 'germ', 'fine', 'find', 'path', 'hoop', 'lace', 'news', 'dump', 'wave',
    'ages', 'fuss', 'glue', 'open', 'cost', 'whom', 'hold', 'vest', 'doze',
    'pill', 'rock', 'doll', 'lean', 'iron', 'kids', 'fold', 'shoe', 'dark', 'acid',
    'bike', 'wasp', 'item', 'city', 'town', 'yard', 'huge', 'yell', 'snip'
  ];

  // ── pictures ──
  // Deliberately partial. A picture only earns a place here if the emoji can
  // realistically be read back as THIS word and nothing else. 🏀 reads
  // "basketball", not "hoop"; 🍎 reads "apple", not "core"; 🐝 is a bee, not a
  // wasp. In a spelling app a near-miss picture teaches the wrong word, so the
  // abstract words (many, most, whom, fact, item, ages, fuss, lean …) simply
  // have no picture and are left out of picture mode.
  var PICTURES = {
    crab: '\uD83E\uDD80',
    germ: '\uD83E\uDDA0',
    stop: '\uD83D\uDED1',
    bike: '\uD83D\uDEB2',
    shoe: '\uD83D\uDC5F',
    rock: '\uD83E\uDEA8',
    pill: '\uD83D\uDC8A',
    city: '\uD83C\uDFD9\uFE0F',
    vest: '\uD83E\uDDBA',
    wave: '\uD83C\uDF0A',
    doll: '\uD83E\uDE86',
    kids: '\uD83E\uDDD2',
    news: '\uD83D\uDCF0',
    cube: '\uD83E\uDDCA',
    lips: '\uD83D\uDC44',
    pink: '\uD83E\uDE77',
    wind: '\uD83D\uDCA8'
  };

  // ── the letters that are easy to mix up ──
  // Highest priority first: whichever tier matches first owns the card. Masks
  // are derived from these patterns, never hand-written per word, so a new
  // word list works without touching this table.
  //   hide: 'all'   — blank every letter of the match
  //        'first'  — blank only the first letter (soft c/g: the vowel after it
  //                   is the clue, so leaving it visible is the whole point)
  //        'last'   — blank only the last letter (silent e)
  var TRAPS = [
    { id: 'digraph',    label: 'two letters, one sound',
      res: [/sh/, /ch/, /th/, /wh/, /ck/, /ph/, /ng/], hide: 'all' },
    { id: 'vowel-team', label: 'two vowels working together',
      res: [/ea/, /ee/, /oo/, /oa/, /ai/, /ay/, /ow/, /ou/, /ue/, /ew/, /oe/, /oi/, /oy/], hide: 'all' },
    { id: 'soft',       label: 'c or g making its soft sound',
      res: [/c[eiy]/, /g[eiy]/], hide: 'first' },
    { id: 'silent-e',   label: 'the e on the end you do not say',
      res: [/[^aeiou]e$/], hide: 'last' },
    { id: 'double',     label: 'a letter written twice',
      res: [/ll/, /ss/, /ff/, /zz/, /tt/, /dd/, /pp/, /nn/, /mm/, /rr/, /bb/, /gg/], hide: 'all' },
    { id: 'y-vowel',    label: 'y doing a vowel\u2019s job',
      res: [/y$/], hide: 'all' },
    { id: 'vowel',      label: 'the vowel sound',
      res: [/[aeiou]/], hide: 'all' }
  ];

  var MODES = [
    { id: 'picture', name: 'Pictures',      icon: '\uD83D\uDDBC\uFE0F', desc: 'See a picture, spell the word' },
    { id: 'word',    name: 'Just Words',    icon: '\uD83D\uDD24',       desc: 'Read it, then spell it out' },
    { id: 'missing', name: 'Missing Letters', icon: '\u2753',           desc: 'Fill in the tricky letters' }
  ];

  // 5 is "very easy", not "done" — mastering is the separate button, so the
  // two never mean the same thing.
  var EASE_LABELS = ['Really hard', 'Hard', 'Okay', 'Easy', 'Very easy'];

  // How far ahead a card comes back, by how easy it felt. Harder = sooner.
  var GAPS = { 1: 2, 2: 4, 3: 7, 4: 12, 5: 20 };
  function nextGap(ease) { return GAPS[ease] || GAPS[3]; }

  var DEFAULT_EASE = 3;

  // ── seeded RNG (mulberry32), same approach as mathFacts.js ──
  function makeRng(seed) {
    if (seed === undefined || seed === null || seed === '') return Math.random;
    var s;
    if (typeof seed === 'number') { s = seed >>> 0; }
    else {
      var str = String(seed); s = 0;
      for (var i = 0; i < str.length; i++) s = (Math.imul(s, 31) + str.charCodeAt(i)) >>> 0;
    }
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(rng, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // Which letters of this word are the ones worth blanking out.
  function findTrap(word) {
    for (var t = 0; t < TRAPS.length; t++) {
      var tier = TRAPS[t];
      for (var r = 0; r < tier.res.length; r++) {
        var m = tier.res[r].exec(word);
        if (!m) continue;
        var start = m.index, len = m[0].length, at = [];
        if (tier.hide === 'first') at = [start];
        else if (tier.hide === 'last') at = [start + len - 1];
        else for (var i = 0; i < len; i++) at.push(start + i);
        // Never blank the whole word — there has to be something to work from.
        if (at.length >= word.length) continue;
        return { id: tier.id, label: tier.label, at: at, text: m[0] };
      }
    }
    return null;
  }

  function wordsWithPictures() {
    return WORDS.filter(function (w) { return !!PICTURES[w]; });
  }

  // A card carries everything the UI needs to draw both sides.
  function makeCard(word, mode) {
    var w = String(word).toLowerCase();
    var card = {
      word: w,
      mode: mode,
      spelled: w.toUpperCase().split('').join(' \u00B7 '),   // C · R · A · B
      picture: PICTURES[w] || null,
      trap: null,
      letters: w.split('').map(function (ch) { return { ch: ch, hidden: false }; })
    };
    if (mode === 'missing') {
      var t = findTrap(w);
      card.trap = t;
      if (t) for (var i = 0; i < t.at.length; i++) card.letters[t.at[i]].hidden = true;
    }
    return card;
  }

  // Order: the words that felt hardest lead, untried words sit where an
  // "okay" rating would. Mastered words drop out entirely.
  function buildSession(opts) {
    opts = opts || {};
    var mode = opts.mode || 'word';
    if (!MODES.some(function (m) { return m.id === mode; })) {
      throw new Error('spellingBee: unknown mode "' + mode + '"');
    }
    var count = opts.count || 15;
    var ease = opts.ease || {};
    var mastered = opts.mastered || {};
    var rng = makeRng(opts.seed);

    var pool = (mode === 'picture' ? wordsWithPictures() : WORDS.slice())
      .filter(function (w) { return !mastered[w]; });

    var buckets = {};
    for (var i = 0; i < pool.length; i++) {
      var e = ease[pool[i]] || DEFAULT_EASE;
      (buckets[e] || (buckets[e] = [])).push(pool[i]);
    }
    var ordered = [];
    for (var lvl = 1; lvl <= 5; lvl++) {
      if (buckets[lvl]) ordered = ordered.concat(shuffle(rng, buckets[lvl]));
    }

    return ordered.slice(0, count).map(function (w) { return makeCard(w, mode); });
  }

  // Put a rated card back into the queue, far enough ahead that it is not the
  // very next thing seen. Append-only past the end so nothing already queued
  // gets reordered; if it lands past the end it simply does not come back
  // this session (only ever the easy ratings, which is the point).
  function reinsert(queue, idx, ease) {
    var card = queue[idx];
    var target = idx + nextGap(ease);
    if (target >= queue.length) return false;
    queue.splice(target, 0, card);
    return true;
  }

  // ── self-test ──
  function runSelfTest() {
    var checked = 0;
    function bad(why) { throw new Error('spellingBee self-test failed: ' + why); }

    // 1. the list itself
    var seenWord = {};
    for (var i = 0; i < WORDS.length; i++) {
      var w = WORDS[i];
      if (typeof w !== 'string' || !/^[a-z]+$/.test(w)) bad('word not plain lowercase letters: ' + w);
      if (w.length < 3 || w.length > 8) bad('word length out of range: ' + w);
      if (seenWord[w]) bad('duplicate word: ' + w);
      seenWord[w] = true;
    }

    // 2. pictures only point at real words
    for (var p in PICTURES) {
      if (!Object.prototype.hasOwnProperty.call(PICTURES, p)) continue;
      if (!seenWord[p]) bad('picture for a word not in the list: ' + p);
    }
    if (wordsWithPictures().length < 1) bad('no words have pictures');

    // 3. every card rebuilds its word exactly, and masks leave something visible
    for (var m = 0; m < MODES.length; m++) {
      var mode = MODES[m].id;
      var list = mode === 'picture' ? wordsWithPictures() : WORDS;
      for (var j = 0; j < list.length; j++) {
        var card = makeCard(list[j], mode);
        var rebuilt = card.letters.map(function (L) { return L.ch; }).join('');
        if (rebuilt !== card.word) bad('letters do not rebuild "' + card.word + '" (got "' + rebuilt + '")');
        if (mode === 'picture' && !card.picture) bad('picture card without a picture: ' + card.word);
        var hidden = card.letters.filter(function (L) { return L.hidden; }).length;
        if (mode === 'missing') {
          if (!card.trap) bad('no tricky letters found for "' + card.word + '"');
          if (hidden < 1) bad('missing-letter card hides nothing: ' + card.word);
          if (hidden >= card.word.length) bad('missing-letter card hides the whole word: ' + card.word);
          for (var k = 0; k < card.trap.at.length; k++) {
            if (!card.letters[card.trap.at[k]].hidden) bad('trap index not hidden for ' + card.word);
          }
        } else if (hidden !== 0) {
          bad(mode + ' card should hide nothing: ' + card.word);
        }
        if (card.spelled.replace(/ \u00B7 /g, '').toLowerCase() !== card.word) bad('spelled-out form wrong: ' + card.word);
        checked++;
      }
    }

    // 4. gaps rise with ease and never bring a card straight back
    var prevGap = 0;
    for (var e = 1; e <= 5; e++) {
      var g = nextGap(e);
      if (!(g >= 2)) bad('ease ' + e + ' would repeat a card immediately');
      if (g <= prevGap) bad('gap for ease ' + e + ' is not larger than ease ' + (e - 1));
      prevGap = g;
    }

    // 5. sessions: no mastered words, no repeats, respects count, picture-safe
    var masteredFix = { crab: true, stop: true, many: true };
    for (var mm = 0; mm < MODES.length; mm++) {
      var md = MODES[mm].id;
      var s = buildSession({ count: 12, mode: md, mastered: masteredFix, seed: 'test-' + md });
      if (s.length > 12) bad(md + ' session longer than count');
      if (s.length === 0) bad(md + ' session came back empty');
      var seenCard = {};
      for (var n = 0; n < s.length; n++) {
        if (masteredFix[s[n].word]) bad(md + ' session includes mastered word ' + s[n].word);
        if (seenCard[s[n].word]) bad(md + ' session repeats ' + s[n].word);
        seenCard[s[n].word] = true;
        if (md === 'picture' && !PICTURES[s[n].word]) bad('picture session includes a word with no picture: ' + s[n].word);
      }
    }

    // 6. hardest-first ordering
    var hard = buildSession({ count: 5, mode: 'word', ease: { whom: 1, fuss: 1 }, seed: 'order' })
      .map(function (c) { return c.word; });
    if (hard.indexOf('whom') > 1 || hard.indexOf('fuss') > 1) bad('low-ease words did not lead the session: ' + hard.join(','));

    // 7. seeded sessions reproduce
    var a = JSON.stringify(buildSession({ count: 20, mode: 'word', seed: 'abc' }));
    var b = JSON.stringify(buildSession({ count: 20, mode: 'word', seed: 'abc' }));
    if (a !== b) bad('seeded session not reproducible');

    // 8. reinsert keeps the queue intact and only ever adds the one card
    var q = buildSession({ count: 20, mode: 'word', seed: 'q' });
    var before = q.map(function (c) { return c.word; });
    reinsert(q, 0, 1);
    if (q.length !== before.length + 1) bad('reinsert changed queue length by ' + (q.length - before.length));
    var after = q.map(function (c) { return c.word; });
    after.splice(nextGap(1), 1);
    if (after.join(',') !== before.join(',')) bad('reinsert reordered the existing queue');

    return { ok: true, checked: checked, words: WORDS.length, pictures: wordsWithPictures().length };
  }

  var api = {
    WORDS: WORDS,
    MODES: MODES,
    EASE_LABELS: EASE_LABELS,
    DEFAULT_EASE: DEFAULT_EASE,
    wordsWithPictures: wordsWithPictures,
    makeCard: makeCard,
    buildSession: buildSession,
    nextGap: nextGap,
    reinsert: reinsert,
    runSelfTest: runSelfTest
  };
  root.SpellingBee = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
