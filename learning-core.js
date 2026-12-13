// ═══════════════════════════════════════════
//  LEARNING HUB — SHARED CORE
//  Loaded by index.html (family) and generic.html.
//  All variant differences come from window.APP_CONFIG.
// ═══════════════════════════════════════════

const CFG = window.APP_CONFIG || {};
const APP_VERSION = CFG.version || '0.0';
const PREFIX = CFG.storagePrefix || 'homuth_';
const IS_GENERIC = !CFG.children;

(function showVersion() {
  const el = document.getElementById('versionLabel');
  if (el) el.textContent = 'v' + APP_VERSION;
})();

// ═══════════════════════════════════════════
//  AUTO-UPDATE CHECK
// ═══════════════════════════════════════════

(function checkForUpdate() {
  // Only check on GitHub Pages (not local file://)
  if (location.protocol === 'file:') return;
  // Prevent infinite reload loop: if we already tried updating, don't try again
  const params = new URLSearchParams(location.search);
  if (params.get('updated') === '1') return;
  const baseUrl = location.href.split('?')[0].split('#')[0];
  const versionUrl = baseUrl.replace(/[^\/]*\.html$/, '').replace(/\/$/, '') + '/' + (CFG.versionFile || 'version.txt');
  fetch(versionUrl + '?_=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.text() : null)
    .then(remote => {
      if (!remote) return;
      const remoteVersion = remote.trim();
      if (remoteVersion !== APP_VERSION) {
        console.log('Update available: ' + APP_VERSION + ' → ' + remoteVersion);
        // Force reload bypassing cache, with updated=1 to prevent loop
        location.replace(location.pathname + '?v=' + remoteVersion + '&t=' + Date.now() + '&updated=1');
      }
    })
    .catch(() => {}); // silently fail if offline
})();

// ═══════════════════════════════════════════
//  DATA & STATE — CHILDREN
//  Family variant: preset from APP_CONFIG.children.
//  Generic variant: dynamic, stored in localStorage.
// ═══════════════════════════════════════════

const CHILD_COLOR_HEX = ['#4fc3f7','#81c784','#f48fb1','#ffa726','#ce93d8','#4dd0e1','#aed581','#ff8a65'];
const CHILD_EMOJIS = ['🌟','🚀','🎨','🏆','🌈','🦊','🐬','🌻','🎯','🦁','🐢','🎪','🐼','🐧','🦄','🐙'];
const GRADE_LABELS = ['JK/SK','Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','Grade 6','Grade 7','Grade 8'];

let CHILDREN = CFG.children ? JSON.parse(JSON.stringify(CFG.children)) : {};

function childColor(child) { return CHILD_COLOR_HEX[(child && child.colorIndex) || 0]; }
function childGrade(childId) { const c = CHILDREN[childId]; return c ? (c.grade || 0) : 0; }
function isAdultChild(childId) { const c = CHILDREN[childId]; return !!(c && c.adult); }

function loadChildren() {
  if (!IS_GENERIC) return; // preset children come from config
  try {
    const data = localStorage.getItem(PREFIX + 'children');
    if (data) CHILDREN = JSON.parse(data);
  } catch(e) { CHILDREN = {}; }
}

function saveChildren() {
  if (!IS_GENERIC) return;
  try { localStorage.setItem(PREFIX + 'children', JSON.stringify(CHILDREN)); } catch(e) {}
}

function generateChildId(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  let id = base || 'child';
  let counter = 1;
  while (CHILDREN[id]) { id = base + counter; counter++; }
  return id;
}

function addChild() {
  const nameInput = document.getElementById('childNameInput');
  const name = nameInput.value.trim();
  if (!name) { alert('Please enter a name.'); return; }

  const grade = parseInt(document.getElementById('childGradeInput').value);
  const levelChoice = document.getElementById('childLevelInput').value;

  let startDecileValue;
  if (levelChoice === 'beginning') startDecileValue = grade * 10;
  else if (levelChoice === 'average') startDecileValue = grade * 10 + 5;
  else startDecileValue = grade < 9 ? (grade + 1) * 10 : 99;

  const childCount = Object.keys(CHILDREN).length;
  const id = generateChildId(name);
  CHILDREN[id] = {
    name: name,
    grade: grade,
    emoji: CHILD_EMOJIS[childCount % CHILD_EMOJIS.length],
    colorIndex: childCount % CHILD_COLOR_HEX.length,
    info: GRADE_LABELS[grade] || ('Grade ' + grade),
    wordFlashcards: grade <= 2,
    startDecile: { math: startDecileValue, english: startDecileValue, science: startDecileValue }
  };

  saveChildren();
  nameInput.value = '';
  selectChild(id);
}

function cancelAddChild() {
  if (Object.keys(CHILDREN).length > 0) showScreen('home');
  else alert('Add at least one learner to get started!');
}

function deleteChild(id) {
  const child = CHILDREN[id];
  if (!child) return;
  if (!confirm('Delete ' + child.name + ' and all their data? This cannot be undone.')) return;

  delete CHILDREN[id];
  saveChildren();

  try {
    localStorage.removeItem(PREFIX + 'words_' + id);
    localStorage.removeItem(PREFIX + 'spelling_' + id);
    localStorage.removeItem(PREFIX + 'flashcards_' + id);
    localStorage.removeItem(PREFIX + 'archive_' + id);
    localStorage.removeItem(PREFIX + 'wf_mastered_' + id);
    localStorage.removeItem(PREFIX + 'plog_' + id);
    localStorage.removeItem(PREFIX + 'sb_' + id);
  } catch(e) {}

  if (state.sessions && state.sessions[id]) {
    delete state.sessions[id];
    saveState();
  }
  if (state.activeChild === id) state.activeChild = null;

  renderHome();
  renderChildTabs();
  showScreen('home');
}

const SUBJECTS = [
  { id: 'all',     name: 'All Subjects', icon: '🎯' },
  { id: 'math',    name: 'Math',    icon: '🔢' },
  { id: 'makeTen', name: 'Add/Subtract Helper', icon: '➕' },
  { id: 'mathFacts', name: 'Back to Basics Math', icon: '🔟' },
  { id: 'english', name: 'English', icon: '📖' },
  { id: 'science', name: 'Science', icon: '🔬' },
  { id: 'gradeWords', name: 'Grade Words', icon: '🎓' },
  { id: 'writing',   name: 'Writing',    icon: '✍️' },
  { id: 'spellingBee', name: 'Spelling Bee', icon: '🐝' },
  { id: 'wordStudy', name: 'Word Study', icon: '✏️' },
  { id: 'spelling',  name: 'Spelling',   icon: '🔤' },
  { id: 'newWords',  name: 'New Words',  icon: '📚' },
  { id: 'wordFlashcards', name: 'Word Flashcards', icon: '📇' },
  { id: 'custom',    name: 'Custom Flashcards', icon: '🃏' }
];

// ── Cole's Word Flashcards (fixed list with mastery tracking) ──
const WORD_FLASHCARDS_BANK = [
  'air','almost','always','animal','around','bear','began','being','bring','called',
  'chair','chicken','children','circle','clean','close','dark',"don't",'drink','during',
  'early','easy','eye','family','farm','farmer','feel','few','field','fire',
  'floor','follow','garden','ground','grow','hard','high','hurt','its','keep',
  'knew','land','large','laugh','learn','left',"let's",'letter','light','line',
  'mean','milk','money','month','most','move','myself','nest','next','north',
  'oil','own','page','pick','picture','piece','point','rabbit','rain','robin',
  'rock','sea','second','seed','shall','sheep','shoe','should','sign','size',
  'snow','sound','stand','start','stick','street','such','sure','table','today',
  'true','until','warm','watch','week','wind','woman','women','wood','world'
];

function getWordFlashcardsMastered(childId) {
  try {
    const data = localStorage.getItem(PREFIX + 'wf_mastered_' + childId);
    return data ? JSON.parse(data) : [];
  } catch(e) { return []; }
}

function saveWordFlashcardsMastered(childId, words) {
  try { localStorage.setItem(PREFIX + 'wf_mastered_' + childId, JSON.stringify(words)); } catch(e) {}
}

function getActiveWordFlashcards(childId) {
  const mastered = getWordFlashcardsMastered(childId);
  return WORD_FLASHCARDS_BANK.filter(w => !mastered.includes(w));
}

const WORD_FLASHCARD_SENTENCES = {
  'air':'We need fresh air to breathe.','almost':'I almost caught the ball.','always':'She always eats breakfast.',
  'animal':'My favorite animal is a dog.','around':'We walked around the park.','bear':'The bear caught a fish in the river.',
  'began':'The movie began at seven.','being':'Being kind makes people happy.','bring':'Please bring your lunch to school.',
  'called':'Mom called me for dinner.','chair':'Please sit in the chair.','chicken':'We had chicken for dinner.',
  'children':'The children played in the yard.','circle':'Draw a circle on the paper.','clean':'Please clean your room.',
  'close':'Close the door behind you.','dark':'It gets dark at night.','don\'t':'I don\'t want to be late.',
  'drink':'I like to drink water.','during':'We read during class.','early':'We woke up early today.',
  'easy':'The test was easy.','eye':'She has a blue eye.','family':'My family went camping.',
  'farm':'The farm has cows and chickens.','farmer':'The farmer planted seeds.','feel':'I feel happy today.',
  'few':'There are a few apples left.','field':'We played soccer in the field.','fire':'The fire kept us warm.',
  'floor':'The ball rolled across the floor.','follow':'Follow the leader.','garden':'We grew tomatoes in the garden.',
  'ground':'The leaves fell to the ground.','grow':'Plants grow in the sun.','hard':'The math test was hard.',
  'high':'The bird flew high in the sky.','hurt':'I hurt my knee when I fell.','its':'The dog wagged its tail.',
  'keep':'You can keep the book.','knew':'I knew the answer.','land':'The plane will land soon.',
  'large':'That is a large pizza.','laugh':'The joke made me laugh.','learn':'I want to learn to swim.',
  'left':'Turn left at the corner.','let\'s':'Let\'s go to the park.','letter':'I wrote a letter to Grandma.',
  'light':'Turn on the light please.','line':'Stand in a straight line.','mean':'What does that word mean?',
  'milk':'I drink milk every morning.','money':'He saved his money.','month':'January is the first month.',
  'most':'Most kids like pizza.','move':'Please move your chair.','myself':'I did it all by myself.',
  'nest':'The bird built a nest.','next':'You are next in line.','north':'Canada is north of the United States.',
  'oil':'We cook with oil.','own':'I have my own room.','page':'Turn to page ten.',
  'pick':'Pick a card from the deck.','picture':'She drew a pretty picture.','piece':'Can I have a piece of cake?',
  'point':'Point to the answer.','rabbit':'The rabbit hopped away.','rain':'We played inside because of the rain.',
  'robin':'A robin is a bird with a red chest.','rock':'He threw the rock into the lake.','sea':'The sea was calm and blue.',
  'second':'Wait just one second.','seed':'We planted a seed in the garden.','shall':'Shall we go outside?',
  'sheep':'The sheep are in the field.','shoe':'I lost my shoe at the park.','should':'You should brush your teeth.',
  'sign':'Read the sign on the door.','size':'What size shoe do you wear?','snow':'The snow covered the ground.',
  'sound':'What sound does a cat make?','stand':'Please stand up.','start':'Let\'s start the game.',
  'stick':'He found a stick in the yard.','street':'Look both ways before crossing the street.','such':'It was such a nice day.',
  'sure':'Are you sure about that?','table':'Put your plate on the table.','today':'Today is a great day.',
  'true':'Is that story true?','until':'Wait until I get there.','warm':'The sun feels warm.',
  'watch':'Watch me do a trick.','week':'There are seven days in a week.','wind':'The wind blew the leaves.',
  'woman':'The woman waved hello.','women':'The women went for a walk.','wood':'The table is made of wood.',
  'world':'The world is a big place.'
};

function genWordFlashcard(childId) {
  const active = getActiveWordFlashcards(childId);
  if (active.length === 0) return null;
  const w = pickWord('wf_' + childId, active);
  const sentence = WORD_FLASHCARD_SENTENCES[w] || `I can read the word "${w}".`;
  return { q: w, a: w, _wordFlashcardBigWord: true, _wordFlashcardSentence: sentence, _wordFlashcard: w };
}

function masterWordFlashcard(word) {
  const childId = quizState.childId;
  const mastered = getWordFlashcardsMastered(childId);
  if (!mastered.includes(word)) {
    mastered.push(word);
    saveWordFlashcardsMastered(childId, mastered);
  }
  // Check if any words remain
  const remaining = getActiveWordFlashcards(childId);
  if (remaining.length === 0) {
    alert('Amazing! All words mastered! 🎉');
    showScreen('subject');
    return;
  }
  nextQuestion();
}

// ═══════════════════════════════════════════
//  GRADE WORDS — leveled per-child word banks with mastery + spaced re-check
//  Mackenzie (JK) & Cole (Grade 2): read the word aloud.
//  Logan (Grade 5): give the meaning (uses the AI/dictionary definitions).
//  10 levels each. Mastered words are re-tested after 3 sessions to confirm.
// ═══════════════════════════════════════════

const GRADE_WORD_BANKS = {
  jk: [
    ['a','b','c','d','e','f','g'],
    ['h','i','j','k','l','m','n'],
    ['o','p','q','r','s','t','u'],
    ['v','w','x','y','z'],
    ['I','a','is','it','the','to'],
    ['and','my','me','we','see','go'],
    ['no','up','at','in','on','can'],
    ['cat','dog','sun','hat','bed','pig'],
    ['cup','red','big','run','top','mom'],
    ['dad','bus','map','net','jam','win']
  ],
  grade2: [
    ['cat','map','sad','fan','pin','big','sit','him','lip','tan','bat','dig'],
    ['bed','pen','red','hot','dog','box','mud','cup','run','sun','jet','log'],
    ['stop','frog','clap','spin','glad','trip','plum','skip','drum','flag','grin','swim'],
    ['ship','chin','that','when','fish','chip','bath','whip','shop','much','then','wish'],
    ['cake','bike','home','cute','name','ride','note','tube','gate','time','rope','mule'],
    ['rain','feet','boat','read','tail','seed','road','leaf','wait','tree','soap','meat'],
    ['star','corn','bird','turn','farm','fork','girl','hurt','hard','born','dirt','curl'],
    ['because','friend','people','could','would','school','said','does','been','again','every','other'],
    ['rabbit','basket','sunset','magnet','picnic','kitten','muffin','napkin','ribbon','button','happen','tennis'],
    ['enough','thought','laugh','through','favorite','beautiful','different','together','important','remember','question','surprise']
  ],
  grade5: [
    ['abundant','brisk','cautious','dwell','feeble','humble','idle','keen'],
    ['jagged','luminous','meager','nimble','obscure','placid','quaint','rugged'],
    ['sturdy','timid','uneasy','vivid','weary','zealous','anguish','bewilder'],
    ['cascade','dedicate','elaborate','feasible','gigantic','hearty','immense','jubilant'],
    ['kindle','linger','mimic','notorious','oblige','ponder','quiver','relentless'],
    ['scarce','tedious','unravel','versatile','wary','yield','adhere','benevolent'],
    ['coincide','diminish','eloquent','fluctuate','gregarious','hinder','illuminate','intricate'],
    ['jeopardize','lavish','meticulous','novice','obsolete','plausible','quench','reluctant'],
    ['scrupulous','tangible','unanimous','vindicate','whimsical','arduous','brevity','candid'],
    ['deft','formidable','haphazard','impeccable','laconic','magnanimous','prudent','tenacious']
  ]
};

const GRADE_WORD_MODE = { jk: 'read', grade2: 'read', grade5: 'meaning' };
const GW_REVIEW_AFTER = 3; // sessions before a mastered word is re-checked

// JK letter phonics keywords for the read-aloud answer prompt
const JK_LETTER_KEYWORD = { a:'apple',b:'ball',c:'cat',d:'dog',e:'egg',f:'fish',g:'goat',h:'hat',i:'igloo',j:'jam',k:'kite',l:'lion',m:'moon',n:'nest',o:'octopus',p:'pig',q:'queen',r:'ring',s:'sun',t:'top',u:'umbrella',v:'van',w:'web',x:'fox',y:'yarn',z:'zebra' };

// Example sentences for the trickier grade-2 words (phonetic words use a simple fallback)
const GRADE_WORD_SENTENCES = {
  because:'I stayed inside because it was raining.', friend:'My best friend sits beside me.',
  people:'Many people came to the fair.', could:'I could hear the birds singing.',
  would:'She said she would help me.', school:'We walk to school every morning.',
  said:'He said hello to the new student.', does:'She does her homework after dinner.',
  been:'I have been to the zoo before.', again:'Let us play that game again.',
  every:'I brush my teeth every night.', other:'The other team played very well.',
  rabbit:'The rabbit hopped across the yard.', basket:'We filled the basket with apples.',
  sunset:'The sunset turned the sky orange.', magnet:'The magnet stuck to the fridge.',
  picnic:'We had a picnic in the park.', kitten:'The tiny kitten chased the yarn.',
  muffin:'I ate a warm blueberry muffin.', napkin:'Please put the napkin on your lap.',
  ribbon:'She tied a red ribbon in her hair.', button:'I pushed the button to start it.',
  happen:'What will happen at the show?', tennis:'We played tennis after school.',
  enough:'I have had enough to eat.', thought:'I thought about the answer.',
  laugh:'The funny joke made me laugh.', through:'We walked through the tunnel.',
  favorite:'Blue is my favorite color.', beautiful:'The garden looked beautiful.',
  different:'These two shoes are different.', together:'We built the fort together.',
  important:'It is important to be kind.', remember:'I remember your birthday.',
  question:'I raised my hand to ask a question.', surprise:'The party was a big surprise.'
};

function gwBankKeyFor(childId) { const c = CHILDREN[childId]; return c && c.gradeWords ? c.gradeWords : null; }
function gwBankFor(childId) { const k = gwBankKeyFor(childId); return k ? GRADE_WORD_BANKS[k] : null; }
function gwMode(childId) { const k = gwBankKeyFor(childId); return (k && GRADE_WORD_MODE[k]) || 'read'; }

function gwGetLevel(childId) { try { return parseInt(localStorage.getItem(PREFIX + 'gw_level_' + childId) || '0', 10) || 0; } catch(e) { return 0; } }
function gwSetLevel(childId, l) { try { localStorage.setItem(PREFIX + 'gw_level_' + childId, String(l)); } catch(e) {} }

function gwGetMastered(childId) { try { return JSON.parse(localStorage.getItem(PREFIX + 'gw_mastered_' + childId) || '{}'); } catch(e) { return {}; } }
function gwSaveMastered(childId, m) { try { localStorage.setItem(PREFIX + 'gw_mastered_' + childId, JSON.stringify(m)); } catch(e) {} }

function gwGetSession(childId) { try { return parseInt(localStorage.getItem(PREFIX + 'gw_session_' + childId) || '0', 10) || 0; } catch(e) { return 0; } }
function gwBumpSession(childId) { const n = gwGetSession(childId) + 1; try { localStorage.setItem(PREFIX + 'gw_session_' + childId, String(n)); } catch(e) {} return n; }

function gwReviewDue(childId) {
  const m = gwGetMastered(childId); const s = gwGetSession(childId); const due = [];
  for (const w in m) { if (m[w] && !m[w].c && (s - (m[w].s || 0)) >= GW_REVIEW_AFTER) due.push(w); }
  return due;
}

function gradeWordsStats(childId) {
  const bank = gwBankFor(childId); if (!bank) return null;
  const m = gwGetMastered(childId);
  return {
    level: Math.min(gwGetLevel(childId), bank.length - 1),
    levels: bank.length,
    mastered: Object.keys(m).length,
    total: bank.reduce((n, lv) => n + lv.length, 0),
    reviewDue: gwReviewDue(childId).length
  };
}

function gwBuildQuestion(childId, word, isReview) {
  if (gwMode(childId) === 'meaning') {
    const def = lookupDefinition(word);
    if (def) return { q: `What does "${word}" mean?`, a: def.d, _sentence: def.s, _gwWord: word, _gwReview: isReview };
    if (CFG.aiEndpoint) {
      const q = { q: `What does "${word}" mean?`, a: '(Looking up definition…)', _gwWord: word, _gwReview: isReview, _aiPending: true };
      requestAIDefinition(word, q);
      return q;
    }
    return { q: `What does "${word}" mean?`, a: `(Check the meaning of "${word}")`, _gwWord: word, _gwReview: isReview };
  }
  // read-aloud mode
  const isLetter = word.length === 1 && /[a-z]/i.test(word);
  let sentence;
  if (isLetter) { const kw = JK_LETTER_KEYWORD[word.toLowerCase()]; sentence = kw ? `${word.toUpperCase()} is for ${kw}.` : `This is the letter ${word.toUpperCase()}.`; }
  else sentence = GRADE_WORD_SENTENCES[word] || `I can read the word "${word}".`;
  return { q: word, a: word, _gwBigWord: word.toUpperCase(), _gwSentence: sentence, _gwWord: word, _gwReview: isReview };
}

function genGradeWord(childId) {
  const bank = gwBankFor(childId); if (!bank) return null;
  const mastered = gwGetMastered(childId);
  // Sometimes re-check a mastered word that is due for confirmation
  const due = gwReviewDue(childId);
  if (due.length && Math.random() < 0.35) return gwBuildQuestion(childId, due[randInt(0, due.length - 1)], true);
  // Find a level with unmastered words, advancing through levels as needed
  let level = Math.min(gwGetLevel(childId), bank.length - 1);
  for (let i = 0; i < bank.length; i++) {
    const active = bank[level].filter(w => !mastered[w]);
    if (active.length) {
      gwSetLevel(childId, level);
      return gwBuildQuestion(childId, pickWord('gw_' + childId + '_' + level, active), false);
    }
    if (level < bank.length - 1) level++; else break;
  }
  // Whole bank mastered — serve any due review, else signal completion
  if (due.length) return gwBuildQuestion(childId, due[randInt(0, due.length - 1)], true);
  return null;
}

function masterGradeWord(word) {
  const childId = quizState.childId;
  const m = gwGetMastered(childId);
  m[word] = { s: gwGetSession(childId), c: false };
  gwSaveMastered(childId, m);
  playSound('streak');
  if (typeof syncPushDebounced === 'function') syncPushDebounced();
  nextQuestion();
}

function gwConfirmMastery(word) {
  const childId = quizState.childId;
  const m = gwGetMastered(childId);
  if (m[word]) { m[word].c = true; gwSaveMastered(childId, m); }
  playSound('correct');
  nextQuestion();
}

function gwNeedsPractice(word) {
  const childId = quizState.childId;
  const m = gwGetMastered(childId);
  if (m[word]) { delete m[word]; gwSaveMastered(childId, m); }
  nextQuestion();
}

// ═══════════════════════════════════════════
//  WRITING — grade-2 sentence & writing practice (Cole)
//  Read the prompt aloud; child writes the answer (scratchpad available).
//  Answer screen shows a model answer to compare against.
// ═══════════════════════════════════════════

const WRITING_BANK = [
  { q: 'Fix this sentence: "my dog is brown"', a: 'My dog is brown.' },
  { q: 'Fix this sentence: "we went to the park"', a: 'We went to the park.' },
  { q: 'Add the right ending mark: "Are you coming with us"', a: 'Are you coming with us?' },
  { q: 'Add the right ending mark: "Look out"', a: 'Look out!' },
  { q: 'Fix this sentence: "i like pizza and juice"', a: 'I like pizza and juice.' },
  { q: 'Capitalize the name: "my friend sam is here"', a: 'My friend Sam is here.' },
  { q: 'Fix this sentence: "the cat ran fast"', a: 'The cat ran fast.' },
  { q: 'Add the commas: "I have a dog a cat and a fish"', a: 'I have a dog, a cat, and a fish.' },
  { q: 'Put these words in order: park / to / the / went / We', a: 'We went to the park.' },
  { q: 'Put these words in order: red / is / apple / The', a: 'The apple is red.' },
  { q: 'Put these words in order: like / dogs / I / big', a: 'I like big dogs.' },
  { q: 'Put these words in order: sky / blue / is / The', a: 'The sky is blue.' },
  { q: 'Write a sentence about your favorite animal.', a: 'Example: My favorite animal is a dolphin because it is smart.' },
  { q: 'Write a sentence that tells what you did today.', a: 'Example: Today I played soccer with my brothers.' },
  { q: 'Write a sentence using the word "because".', a: 'Example: I was happy because we went swimming.' },
  { q: 'Write a question you could ask a friend.', a: 'Example: What is your favorite game to play?' },
  { q: 'Write a sentence that starts with "When".', a: 'Example: When it snows, we build a fort.' },
  { q: 'Write a sentence about the weather today.', a: 'Example: It is sunny and warm outside today.' },
  { q: 'Describe your favorite food using two describing words.', a: 'Example: I love warm, cheesy pizza.' },
  { q: 'Write a sentence with "and" that joins two ideas.', a: 'Example: I ran fast and I jumped high.' },
  { q: 'Make this sentence longer: "The dog ran."', a: 'Example: The big brown dog ran quickly across the yard.' },
  { q: 'Make this sentence longer: "I ate lunch."', a: 'Example: I ate a yummy cheese sandwich for lunch.' },
  { q: 'Add a describing word: "The ___ car was fast."', a: 'Example: The shiny red car was fast.' },
  { q: 'Add a describing word: "We saw a ___ dog."', a: 'Example: We saw a fluffy white dog.' },
  { q: 'Finish the story: "One morning I woke up and..."', a: 'Example: ...I found a puppy sleeping on my bed!' },
  { q: 'Finish the story: "The best day ever was when..."', a: 'Example: ...we went to the beach and built a huge sandcastle.' },
  { q: 'Write a sentence using the word "friend".', a: 'Example: My friend and I like to ride bikes.' },
  { q: 'Write a sentence using the word "school".', a: 'Example: I learn new things at school every day.' }
];

function genWriting(level, distracted) {
  const q = pickWord('writing', WRITING_BANK.map(x => x.q));
  const item = WRITING_BANK.find(x => x.q === q) || WRITING_BANK[0];
  return { q: item.q, a: item.a, _writing: true };
}

// Difficulty level: 0-59 where level = grade*10 + decile
// Grade 0 = JK/SK, Grade 1-5

let state = {
  activeChild: null,
  distracted: false,
  tts: false,
  voice: false,
  timer: false,
  multiplayerActive: false,
  sessions: {} // keyed by childId, stores per-child progress
};

let quizState = null; // current quiz session
let streak = 0;
let bestStreak = 0;
let timerInterval = null;
let timerSeconds = 0;
const TIMER_DURATION = { focused: 30, distracted: 45 }; // seconds per question

function getSession(childId) {
  const child = CHILDREN[childId];
  const adult = isAdultChild(childId);
  if (!state.sessions[childId]) {
    if (!child) {
      state.sessions[childId] = { levels: {}, history: {} };
      return state.sessions[childId];
    }
    const sd = child.startDecile || {};
    if (adult) {
      const levels = {};
      for (const subj of (child.subjects || [])) levels[subj] = sd[subj] || 30;
      state.sessions[childId] = { levels, history: {} };
    } else {
      const m = sd.math !== undefined ? sd.math : (child.grade || 0) * 10 + 5;
      const e = sd.english !== undefined ? sd.english : (child.grade || 0) * 10 + 5;
      const s = sd.science !== undefined ? sd.science : (child.grade || 0) * 10 + 5;
      state.sessions[childId] = {
        levels: {
          math: m, english: e, science: s, newWords: e,
          math_focused: m, math_distracted: m,
          english_focused: e, english_distracted: e,
          science_focused: s, science_distracted: s,
          newWords_focused: e, newWords_distracted: e
        },
        history: {}
      };
    }
  }
  // Ensure adult sessions have their subject levels on older saves
  if (adult && child) {
    for (const subj of (child.subjects || [])) {
      if (!state.sessions[childId].levels[subj]) state.sessions[childId].levels[subj] = 30;
    }
  }
  // Ensure focused/distracted level keys exist (migrate old saves)
  if (!adult) {
    const lvls = state.sessions[childId].levels;
    for (const subj of ['math','english','science','newWords']) {
      if (lvls[subj] !== undefined) {
        if (lvls[subj + '_focused'] === undefined) lvls[subj + '_focused'] = lvls[subj];
        if (lvls[subj + '_distracted'] === undefined) lvls[subj + '_distracted'] = lvls[subj];
      }
    }
  }
  return state.sessions[childId];
}

// Get the level key for a subject based on current mode (focused/distracted)
function getLevelKey(subject, distracted) {
  const mode = distracted ? '_distracted' : '_focused';
  if (['math','english','science','newWords'].includes(subject)) {
    return subject + mode;
  }
  return subject; // for ER, research, etc. no mode split
}

function saveState() {
  try {
    const data = JSON.stringify(state);
    localStorage.setItem(PREFIX + 'learning', data);
    // Auto-backup: save a second copy with timestamp
    localStorage.setItem(PREFIX + 'learning_backup', data);
    localStorage.setItem(PREFIX + 'learning_backup_time', new Date().toISOString());
  } catch(e) {}
  // Push to cloud sync if enabled (debounced; no-op when not configured)
  if (typeof syncPushDebounced === 'function') syncPushDebounced();
}

function loadState() {
  try {
    let s = localStorage.getItem(PREFIX + 'learning');
    // Fall back to backup if primary is missing
    if (!s) s = localStorage.getItem(PREFIX + 'learning_backup');
    if (s) {
      const parsed = JSON.parse(s);
      state.sessions = parsed.sessions || {};
      if (parsed.tts !== undefined) state.tts = parsed.tts;
      if (parsed.voice !== undefined) state.voice = parsed.voice;
      if (parsed.timer !== undefined) state.timer = parsed.timer;
      if (parsed.distracted !== undefined) state.distracted = parsed.distracted;
    }
  } catch(e) {}
}

// ═══════════════════════════════════════════
//  QUESTION GENERATORS
// ═══════════════════════════════════════════

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

// Anti-repeat pick: tracks recently used indices per array to avoid repeats
// Uses a WeakMap so each array object gets its own history
// pickWord: anti-repeat for localStorage-backed word lists.
// pick()'s WeakMap keys on array identity, but getStudyWords/getSpellingWords
// return a FRESH array every call (JSON.parse), so its history never matched and
// custom lists were pure random-with-replacement. This keys history on a stable
// string (child + list name) and tracks the words themselves, surviving list edits.
const _pickWordHistory = {};
function pickWord(listKey, arr) {
  if (!arr || arr.length === 0) return undefined;
  if (arr.length === 1) return arr[0];
  let history = _pickWordHistory[listKey];
  if (!history) { history = []; _pickWordHistory[listKey] = history; }

  // Block repeats until 75% of the list has been used
  const blockCount = Math.min(history.length, Math.floor(arr.length * 0.75));
  const blocked = new Set(history.slice(-blockCount));
  const available = arr.filter(w => !blocked.has(w));
  const pool = available.length > 0 ? available : arr;
  const w = pool[randInt(0, pool.length - 1)];
  history.push(w);
  if (history.length > arr.length * 2) history.splice(0, history.length - arr.length);
  return w;
}

const _pickHistory = new WeakMap();
function pick(arr) {
  if (arr.length === 0) return undefined;
  if (arr.length === 1) return arr[0];

  let history = _pickHistory.get(arr);
  if (!history) { history = []; _pickHistory.set(arr, history); }

  // Build pool of indices not recently used
  // Block repeats until 75% of the array has been used
  const blockCount = Math.min(history.length, Math.floor(arr.length * 0.75));
  const blocked = new Set(history.slice(-blockCount));
  const available = [];
  for (let i = 0; i < arr.length; i++) {
    if (!blocked.has(i)) available.push(i);
  }

  // If somehow all blocked (shouldn't happen), reset and allow all
  const pool = available.length > 0 ? available : Array.from({length: arr.length}, (_, i) => i);
  const idx = pool[randInt(0, pool.length - 1)];
  history.push(idx);

  // Trim history to prevent memory growth
  if (history.length > arr.length * 2) {
    history.splice(0, history.length - arr.length);
  }

  return arr[idx];
}

function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ── MATH ──

function _genMathRaw(level, distracted) {
  const grade = Math.floor(level / 10);
  const decile = level % 10;

  if (grade <= 0) return genMathK(decile, distracted);
  if (grade === 1) return genMath1(decile, distracted);
  if (grade === 2) return genMath2(decile, distracted);
  if (grade === 3) return genMath3(decile, distracted);
  if (grade === 4) return genMath4(decile, distracted);
  if (grade === 5) return genMath5(decile, distracted);
  if (grade === 6) return genMath6(decile, distracted);
  return genMath7(decile, distracted);
}

// Answer-size cap: focused ≤ 100,000, distracted ≤ 5,000.
// Re-rolls up to 25 times if the answer's leading numeric magnitude exceeds cap.
function genMath(level, distracted) {
  const cap = distracted ? 5000 : 100000;
  let q;
  for (let i = 0; i < 25; i++) {
    q = _genMathRaw(level, distracted);
    const m = String(q.a).match(/-?\d+(?:\.\d+)?/);
    if (!m) return q; // non-numeric answer (e.g. "x = 5", "C-A-T") — accept
    const n = Math.abs(parseFloat(m[0]));
    if (n <= cap) return q;
  }
  return q; // fallback: return last roll even if over cap
}

// Distracted math = mental math only: small numbers, single-step, no need for paper
function genMathK(d, dist) {
  if (d < 3) {
    const n = randInt(1, 5);
    return { q: `What comes after ${n}?`, a: `${n + 1}` };
  }
  if (d < 6) {
    const a = randInt(1, 3), b = randInt(1, 3);
    return { q: `What is ${a} plus ${b}?`, a: `${a + b}` };
  }
  const a = randInt(1, 5), b = randInt(1, 5);
  return { q: `What is ${a} plus ${b}?`, a: `${a + b}` };
}

function genMath1(d, dist) {
  // All mental math — no writing needed
  if (d < 3) {
    const a = randInt(1, 8), b = randInt(1, 8);
    return { q: `What is ${a} plus ${b}?`, a: `${a + b}` };
  }
  if (d < 6) {
    const a = randInt(5, 15), b = randInt(1, a);
    return pick([
      { q: `What is ${a} minus ${b}?`, a: `${a - b}` },
      { q: `What is ${a} plus ${b}?`, a: `${a + b}` }
    ]);
  }
  return pick([
    (() => { const a=randInt(8,18),b=randInt(1,a); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
    (() => { const x=randInt(2,9),y=randInt(2,9),z=randInt(1,5); return { q:`What is ${x} plus ${y} plus ${z}?`, a:`${x+y+z}` }; })(),
    (() => { const n=randInt(2,10); return { q:`What is double ${n}?`, a:`${n*2}` }; })()
  ]);
}

function genMath2(d, dist) {
  // All mental math — no writing needed
  if (d < 3) {
    return pick([
      (() => { const a=randInt(10,30),b=randInt(1,10); return { q:`What is ${a} plus ${b}?`, a:`${a+b}` }; })(),
      (() => { const a=randInt(10,25),b=randInt(1,a); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
      (() => { const n=randInt(5,15); return { q:`What is double ${n}?`, a:`${n*2}` }; })()
    ]);
  }
  if (d < 6) {
    return pick([
      (() => { const a=randInt(10,40),b=randInt(5,20); return { q:`What is ${a} plus ${b}?`, a:`${a+b}` }; })(),
      (() => { const a=randInt(15,40),b=randInt(1,15); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
      (() => { const a=randInt(2,5),b=randInt(2,5); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })()
    ]);
  }
  return pick([
    (() => { const a=randInt(20,50),b=randInt(10,30); return { q:`What is ${a} plus ${b}?`, a:`${a+b}` }; })(),
    (() => { const a=randInt(2,6),b=randInt(2,6); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
    (() => { const a=randInt(30,60),b=randInt(10,25); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
    (() => { const n=randInt(10,25); return { q:`What is double ${n}?`, a:`${n*2}` }; })()
  ]);
}

function genMath3(d, dist) {
  // All mental math — no writing needed
  if (d < 3) {
    return pick([
      (() => { const a=randInt(2,9),b=randInt(2,9); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(10,50),b=randInt(10,30); return { q:`What is ${a} plus ${b}?`, a:`${a+b}` }; })(),
      (() => { const n=randInt(10,50); return { q:`What is double ${n}?`, a:`${n*2}` }; })()
    ]);
  }
  if (d < 6) {
    return pick([
      (() => { const a=randInt(3,9),b=randInt(2,9); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(2,9),b=randInt(2,9); const p=a*b; return { q:`What is ${p} divided by ${a}?`, a:`${b}` }; })(),
      (() => { const a=randInt(20,60),b=randInt(10,30); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
      (() => { const n=pick([10,20,30,40,50,100]); return { q:`What is half of ${n}?`, a:`${n/2}` }; })()
    ]);
  }
  return pick([
    (() => { const a=randInt(6,12),b=randInt(4,12); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
    (() => { const a=randInt(2,12),b=randInt(2,12); const p=a*b; return { q:`What is ${p} divided by ${a}?`, a:`${b}` }; })(),
    (() => { const n=randInt(2,8),d2=pick([2,4,8]); return { q:`What fraction is ${n} out of ${n*d2}?`, a:`1/${d2}` }; })(),
    (() => { const n=pick([12,18,24,36,50,100]); return { q:`What is half of ${n}?`, a:`${n/2}` }; })()
  ]);
}

function genMath4(d, dist) {
  // All mental math — no writing needed
  if (d < 3) {
    return pick([
      (() => { const a=randInt(3,12),b=randInt(3,12); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(25,75),b=randInt(10,25); return { q:`What is ${a} plus ${b}?`, a:`${a+b}` }; })(),
      (() => { const a=randInt(50,100),b=randInt(10,40); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })()
    ]);
  }
  if (d < 6) {
    return pick([
      (() => { const a=randInt(6,12),b=randInt(6,12); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=pick([2,3,4,5,6,8,10,12]),b=randInt(2,10); const p=a*b; return { q:`What is ${p} divided by ${a}?`, a:`${b}` }; })(),
      (() => { const p=pick([10,25,50]); const n=pick([20,40,60,80,100,200]); return { q:`What is ${p} percent of ${n}?`, a:`${p*n/100}` }; })(),
      (() => { const n=pick([12,15,18,24,36,48,50]); return { q:`What is half of ${n}?`, a:`${n/2}` }; })()
    ]);
  }
  return pick([
    (() => { const a=randInt(7,12),b=randInt(7,12); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
    (() => { const p=pick([10,25,50]); const n=pick([40,60,80,100,200,400]); return { q:`What is ${p} percent of ${n}?`, a:`${p*n/100}` }; })(),
    (() => { const a=pick([3,4,5,6,8,10,12]),b=randInt(3,12); const p=a*b; return { q:`What is ${p} divided by ${a}?`, a:`${b}` }; })(),
    (() => { const n=pick([15,24,36,48,64,90,100,150]); return { q:`What is half of ${n}?`, a:`${n/2}` }; })(),
    (() => { const a=randInt(50,100),b=randInt(20,50); return { q:`What is ${a} plus ${b}?`, a:`${a+b}` }; })(),
    (() => { const a=randInt(50,150),b=randInt(10,50); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
    (() => { const a=randInt(2,9); return { q:`What is ${a} squared?`, a:`${a*a}` }; })()
  ]);
}

function genMath5(d, dist) {
  // All mental math — no writing needed
  if (d < 3) {
    return pick([
      (() => { const a=randInt(6,12),b=randInt(6,12); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const p=pick([10,25,50]); const n=pick([40,60,80,100,200]); return { q:`What is ${p} percent of ${n}?`, a:`${p*n/100}` }; })(),
      (() => { const n=randInt(15,50); return { q:`What is double ${n}?`, a:`${n*2}` }; })(),
      (() => { const a=randInt(2,9); return { q:`What is ${a} squared?`, a:`${a*a}` }; })()
    ]);
  }
  if (d < 6) {
    return pick([
      (() => { const a=randInt(6,12),b=randInt(6,15); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const p=pick([10,20,25,50,75]); const n=pick([40,60,80,100,200,400]); return { q:`What is ${p} percent of ${n}?`, a:`${p*n/100}` }; })(),
      (() => { const a=pick([3,4,5,6,7,8,9,12]),b=randInt(3,12); const p=a*b; return { q:`What is ${p} divided by ${a}?`, a:`${b}` }; })(),
      (() => { const n=pick([24,36,48,64,90,100,150,200]); return { q:`What is half of ${n}?`, a:`${n/2}` }; })(),
      (() => { const a=randInt(50,200),b=randInt(25,100); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })()
    ]);
  }
  return pick([
    (() => { const a=randInt(8,15),b=randInt(8,15); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
    (() => { const p=pick([5,10,15,20,25,30,50,75]); const n=pick([40,60,80,100,200,300,400]); return { q:`What is ${p} percent of ${n}?`, a:`${p*n/100}` }; })(),
    (() => { const a=pick([3,4,5,6,7,8,9,11,12]),b=randInt(3,12); const p=a*b; return { q:`What is ${p} divided by ${a}?`, a:`${b}` }; })(),
    (() => { const a=randInt(2,12); return { q:`What is ${a} squared?`, a:`${a*a}` }; })(),
    (() => { const n=randInt(25,99); return { q:`What is double ${n}?`, a:`${n*2}` }; })(),
    (() => { const a=randInt(100,200),b=randInt(25,75); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })()
  ]);
}

function genMath6(d, dist) {
  if (d < 3) {
    return pick([
      (() => { const a=randInt(10,20),b=randInt(10,20); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(2,12); return { q:`What is ${a} cubed?`, a:`${a*a*a}` }; })(),
      (() => { const a=randInt(-10,-1),b=randInt(1,10); return { q:`What is ${a} + ${b}?`, a:`${a+b}` }; })(),
      (() => { const a=randInt(-10,-1),b=randInt(-10,-1); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const p=pick([5,10,15,20,25,33,50]); const n=pick([60,90,120,150,200,300,450]); return { q:`What is ${p}% of ${n}?`, a:`${p*n/100}` }; })()
    ]);
  }
  if (d < 6) {
    return pick([
      (() => { const a=randInt(12,25),b=randInt(12,25); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(-15,-1),b=randInt(-15,-1); return { q:`What is ${a} minus ${b}?`, a:`${a-b}` }; })(),
      (() => { const n=pick([36,49,64,81,100,121,144,169,196,225]); return { q:`What is the square root of ${n}?`, a:`${Math.sqrt(n)}` }; })(),
      (() => { const a=randInt(2,9),b=randInt(2,5); return { q:`What is ${a} to the power of ${b}?`, a:`${Math.pow(a,b)}` }; })(),
      (() => { const a=randInt(100,500),b=randInt(50,200); return { q:`What is ${a} + ${b}?`, a:`${a+b}` }; })()
    ]);
  }
  return pick([
    (() => { const a=randInt(15,30),b=randInt(15,30); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
    (() => { const a=randInt(-20,-1),b=randInt(-20,-1); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
    (() => { const n=pick([64,125,216,343,512,729,1000]); const r=Math.round(Math.pow(n,1/3)); return { q:`What is the cube root of ${n}?`, a:`${r}` }; })(),
    (() => { const a=randInt(3,12),b=randInt(3,12); const p=a*b; const c=randInt(2,5); return { q:`${p} ÷ ${a} × ${c} = ?`, a:`${b*c}` }; })(),
    (() => { const a=randInt(2,9); return { q:`What is ${a} squared plus ${a}?`, a:`${a*a+a}` }; })()
  ]);
}

function genMath7(d, dist) {
  if (d < 3) {
    return pick([
      (() => { const a=randInt(20,50),b=randInt(20,50); return { q:`What is ${a} times ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(-20,20),b=randInt(-20,20); return { q:`What is ${a} × ${b}?`, a:`${a*b}` }; })(),
      (() => { const a=randInt(2,10); return { q:`What is ${a} to the power of 3?`, a:`${a*a*a}` }; })(),
      (() => { const a=randInt(100,999),b=randInt(100,999); const sum=a+b; const lo=Math.floor(sum/100)*100; const hi=lo+100; const closer=(sum-lo)<=(hi-sum)?lo:hi; return { q:`Estimate: is ${a} + ${b} closer to ${lo} or ${hi}?`, a:`${closer} (actual: ${sum})` }; })(),
      (() => { const r=randInt(3,15); return { q:`What is the area of a circle with radius ${r}? (use π ≈ 3.14)`, a:`${(3.14*r*r).toFixed(2)}` }; })()
    ]);
  }
  if (d < 6) {
    return pick([
      (() => { const a=randInt(2,15),b=randInt(2,6); return { q:`What is ${a} to the power of ${b}?`, a:`${Math.pow(a,b)}` }; })(),
      (() => { const a=randInt(-30,30),b=randInt(-30,30); const c=randInt(-20,20); return { q:`What is ${a} + ${b} + ${c}?`, a:`${a+b+c}` }; })(),
      (() => { const a=randInt(2,12),b=randInt(2,12),c=randInt(2,12); return { q:`What is ${a} × ${b} + ${c}?`, a:`${a*b+c}` }; })(),
      (() => { const n=pick([144,169,196,225,256,289,324,361,400,441,484,529,576,625]); return { q:`What is the square root of ${n}?`, a:`${Math.sqrt(n)}` }; })(),
      (() => { const p=randInt(5,40); const n=randInt(50,500); return { q:`What is ${p}% of ${n}?`, a:`${(p*n/100)}` }; })()
    ]);
  }
  return pick([
    (() => { const a=randInt(3,15),b=randInt(3,4); return { q:`What is ${a} to the power of ${b}?`, a:`${Math.pow(a,b)}` }; })(),
    (() => { const a=randInt(-50,50),b=randInt(-50,50); return { q:`What is ${a} × ${b}?`, a:`${a*b}` }; })(),
    (() => { const a=randInt(10,30),b=randInt(10,30); return { q:`What is ${a}² - ${b}²?`, a:`${a*a-b*b}` }; })(),
    (() => { const a=randInt(2,9),b=randInt(2,9); return { q:`Simplify: ${a}x + ${b}x`, a:`${a+b}x` }; })(),
    (() => { const a=randInt(2,8),b=randInt(1,10); return { q:`Solve for x: ${a}x = ${a*b}`, a:`x = ${b}` }; })()
  ]);
}

function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }
function lcm(a, b) { return (a * b) / gcd(a, b); }

// ── ENGLISH ──

const SIGHT_WORDS_K = ['the','and','a','to','in','is','it','my','we','he','she','go','no','so','do','up','am','at','on','an','if','or','be','me','us'];
const SIGHT_WORDS_1 = ['was','are','his','her','has','had','but','not','you','all','can','will','one','two','said','what','when','them','from','just','been','your','each','make','like','long','look','many','some','time','very','after','could','other','into','more','than','come','they','were','with','have','this','that','word','their','there'];
const SPELLING_2 = ['because','friend','school','people','great','thought','through','before','enough','together','different','important','between','another','something','everyone','animal','beautiful','children','family'];
const SPELLING_3 = ['separate','necessary','probably','beginning','business','calendar','describe','favorite','library','sentence','surprise','tomorrow','weather','February','Wednesday','interesting','experiment','paragraph','knowledge','especially'];
const SPELLING_4 = ['accommodate','occasionally','immediately','unfortunately','independent','environment','temperature','government','particular','restaurant','embarrass','disappoint','exaggerate','guarantee','privilege','conscience','discipline','maintenance','occurrence','professional'];
const SPELLING_5 = ['abbreviation','acknowledgement','circumstances','correspondence','encyclopedia','extraordinary','miscellaneous','simultaneously','sophisticated','controversial','discrimination','characteristic','approximately','communication','investigation','philosophical','pronunciation','representative','transformation','vulnerability'];
const SPELLING_6 = ['accommodate','acquiesce','belligerent','bureaucracy','camaraderie','conscientious','disappearance','disastrous','exhilarate','harassment','independent','liaison','maintenance','millennium','noticeable','occurrence','possession','precedent','privilege','questionnaire','rendezvous','reservoir','restaurant','rhythm','silhouette','souvenir','threshold','tournament','vacuum','weird'];
const SPELLING_7 = ['acquaintance','annihilate','apocalypse','beleaguered','bourgeois','catastrophe','connoisseur','conscientiousness','consensus','definitely','exaggerate','exhilaration','fluorescent','genealogy','hierarchical','idiosyncratic','inoculate','irresistible','jeopardize','manoeuvre','minuscule','perseverance','perspicacious','recommendation','reminiscence','sacrilegious','supersede','surreptitious','unconscionable','vacillate'];
const SPELLING_8 = ['acquiescence','anachronistic','antediluvian','bureaucratic','chiaroscuro','conscientiously','disproportionate','effervescence','exacerbation','indefatigable','inconsequential','indistinguishable','interrogative','irreconcilable','metamorphosis','onomatopoeia','perspicaciousness','phenomenological','pneumonoultramicroscopicsilicovolcanoconiosis','pseudonymous','quintessentially','renaissance','restaurateur','serendipitous','sesquipedalian','sociolinguistic','transcendental','unequivocally','vainglorious','xenophobic'];

const VOCAB_3 = [
  {w:'enormous',d:'very large',s:'The enormous elephant blocked the path.'},
  {w:'courage',d:'bravery',s:'It took courage to speak up.'},
  {w:'ancient',d:'very old',s:'The ancient ruins were fascinating.'},
  {w:'peculiar',d:'strange or odd',s:'There was a peculiar smell in the air.'},
  {w:'brief',d:'short in time',s:'He gave a brief speech.'},
  {w:'generous',d:'willing to give',s:'She was generous with her time.'},
  {w:'observe',d:'to watch carefully',s:'We observe the birds every morning.'},
  {w:'gradually',d:'slowly over time',s:'The sky gradually turned orange.'},
  {w:'curious',d:'wanting to know things',s:'The curious boy asked many questions.'},
  {w:'fierce',d:'wild and aggressive',s:'The fierce lion roared loudly.'},
  {w:'miserable',d:'very unhappy',s:'She felt miserable in the cold rain.'},
  {w:'delicate',d:'easily broken or damaged',s:'Be careful with the delicate glass vase.'},
  {w:'triumph',d:'a great victory',s:'Winning the game was a real triumph.'},
  {w:'disguise',d:'to change appearance to hide identity',s:'The spy wore a clever disguise.'},
  {w:'legend',d:'an old well-known story',s:'The legend of King Arthur is famous.'},
  {w:'scarce',d:'hard to find, not enough',s:'Water was scarce in the desert.'},
];
const VOCAB_4 = [
  {w:'persistent',d:'not giving up',s:'Her persistent effort paid off.'},
  {w:'consequence',d:'result of an action',s:'The consequence of not studying was a low grade.'},
  {w:'elaborate',d:'detailed and complex',s:'He gave an elaborate explanation.'},
  {w:'reluctant',d:'unwilling or hesitant',s:'She was reluctant to try the new food.'},
  {w:'significant',d:'important or meaningful',s:'It was a significant discovery.'},
  {w:'absurd',d:'ridiculous',s:'The idea was completely absurd.'},
  {w:'flexible',d:'able to bend or adapt',s:'A flexible schedule is helpful.'},
  {w:'abundant',d:'more than enough',s:'There was an abundant supply of water.'},
  {w:'cautious',d:'being very careful',s:'The cautious driver slowed down at the intersection.'},
  {w:'demonstrate',d:'to show how something works',s:'The teacher will demonstrate the experiment.'},
  {w:'distract',d:'to take attention away',s:'The noise outside will distract the students.'},
  {w:'imitate',d:'to copy or mimic',s:'The parrot could imitate human speech.'},
  {w:'investigate',d:'to look into carefully',s:'The detective will investigate the mystery.'},
  {w:'navigate',d:'to find your way',s:'We used a compass to navigate through the forest.'},
  {w:'temporary',d:'lasting only a short time',s:'The road closure is only temporary.'},
  {w:'valuable',d:'worth a lot',s:'The valuable painting was kept in a safe.'},
];
const VOCAB_5 = [
  {w:'ambiguous',d:'having more than one meaning',s:'The instructions were ambiguous.'},
  {w:'inevitable',d:'certain to happen',s:'Change is inevitable.'},
  {w:'meticulous',d:'very careful and precise',s:'She was meticulous in her work.'},
  {w:'plausible',d:'seeming reasonable',s:'His excuse was barely plausible.'},
  {w:'tentative',d:'not certain or fixed',s:'We made tentative plans for Saturday.'},
  {w:'unanimous',d:'fully in agreement',s:'The vote was unanimous.'},
  {w:'vivid',d:'very clear and bright',s:'She had vivid memories of the trip.'},
  {w:'subtle',d:'not obvious',s:'There was a subtle difference in color.'},
  {w:'contemplate',d:'to think deeply about',s:'She sat by the lake to contemplate her decision.'},
  {w:'diligent',d:'hardworking and careful',s:'The diligent student finished all her homework early.'},
  {w:'futile',d:'pointless, having no chance of success',s:'It was futile to argue with someone so stubborn.'},
  {w:'hinder',d:'to get in the way of',s:'The heavy rain will hinder our progress.'},
  {w:'versatile',d:'able to do many different things',s:'A Swiss army knife is a versatile tool.'},
  {w:'compromise',d:'an agreement where both sides give something up',s:'They reached a compromise about bedtime.'},
  {w:'gratitude',d:'the feeling of being thankful',s:'She expressed her gratitude with a thank-you card.'},
  {w:'obstacle',d:'something in the way that must be overcome',s:'The fallen tree was an obstacle on the trail.'},
];

const VOCAB_6 = [
  {w:'benevolent',d:'well-meaning and kindly',s:'The benevolent stranger paid for our dinner.'},
  {w:'arduous',d:'difficult and tiring',s:'The arduous climb left us exhausted.'},
  {w:'candid',d:'truthful and straightforward',s:'She gave a candid review of the film.'},
  {w:'clandestine',d:'kept secret',s:'They had a clandestine meeting at midnight.'},
  {w:'copious',d:'abundant in supply',s:'He took copious notes during the lecture.'},
  {w:'eloquent',d:'fluent or persuasive in speaking',s:'Her eloquent speech moved the audience.'},
  {w:'ephemeral',d:'lasting a very short time',s:'The beauty of the sunset was ephemeral.'},
  {w:'fastidious',d:'very attentive to detail',s:'He is fastidious about his appearance.'},
  {w:'frugal',d:'sparing with money',s:'Her frugal habits helped her save money.'},
  {w:'gregarious',d:'fond of company; sociable',s:'The gregarious puppy loved meeting new people.'},
  {w:'impeccable',d:'in accordance with the highest standards',s:'His manners were impeccable.'},
  {w:'lucid',d:'expressed clearly; easy to understand',s:'She gave a lucid explanation of the problem.'},
  {w:'mundane',d:'lacking interest or excitement',s:'He longed to escape his mundane routine.'},
  {w:'obstinate',d:'stubbornly refusing to change',s:'The obstinate child refused to eat his vegetables.'},
  {w:'pragmatic',d:'dealing with things sensibly and realistically',s:'We need a pragmatic approach to this problem.'},
  {w:'resilient',d:'able to recover quickly from difficulties',s:'Children are remarkably resilient.'},
];

const VOCAB_7 = [
  {w:'acrimonious',d:'angry and bitter',s:'The debate became acrimonious.'},
  {w:'anomaly',d:'something that deviates from what is standard',s:'The data showed a strange anomaly.'},
  {w:'austere',d:'severe or strict in manner',s:'The monk lived an austere life.'},
  {w:'capricious',d:'given to sudden changes of mood',s:'The capricious weather ruined our picnic.'},
  {w:'conundrum',d:'a confusing and difficult problem',s:'The detective faced a real conundrum.'},
  {w:'enigmatic',d:'difficult to interpret; mysterious',s:'She gave an enigmatic smile.'},
  {w:'exacerbate',d:'to make a problem worse',s:'Yelling will only exacerbate the situation.'},
  {w:'indignant',d:'feeling angry at unfair treatment',s:'She was indignant at the false accusation.'},
  {w:'magnanimous',d:'very generous or forgiving',s:'In victory, he was magnanimous.'},
  {w:'nefarious',d:'wicked or criminal',s:'The villain had nefarious plans.'},
  {w:'ostentatious',d:'designed to attract attention',s:'His ostentatious display of wealth was off-putting.'},
  {w:'paradigm',d:'a typical example or pattern',s:'The discovery shifted the scientific paradigm.'},
  {w:'quintessential',d:'representing the most perfect example',s:'She is the quintessential New Yorker.'},
  {w:'vehement',d:'showing strong feeling',s:'He made a vehement denial of the charges.'},
  {w:'laconic',d:'using very few words',s:'His laconic reply was just "no."'},
];

const VOCAB_8 = [
  {w:'antithesis',d:'the direct opposite',s:'Cowardice is the antithesis of courage.'},
  {w:'cacophony',d:'a harsh, discordant mixture of sounds',s:'The orchestra warmup was pure cacophony.'},
  {w:'dichotomy',d:'a division between two opposed groups',s:'There is a dichotomy between theory and practice.'},
  {w:'ebullient',d:'cheerful and full of energy',s:'She was ebullient after winning the prize.'},
  {w:'equanimity',d:'mental calmness in difficult situations',s:'He accepted the news with equanimity.'},
  {w:'fortuitous',d:'happening by chance, often luckily',s:'It was a fortuitous meeting.'},
  {w:'idiosyncrasy',d:'a peculiar habit or quirk',s:'Every writer has their own idiosyncrasies.'},
  {w:'juxtapose',d:'to place close together for contrast',s:'The artist juxtaposed light and dark images.'},
  {w:'mellifluous',d:'sweet or musical sounding',s:'She had a mellifluous singing voice.'},
  {w:'obfuscate',d:'to make obscure or unclear',s:'The lawyer tried to obfuscate the facts.'},
  {w:'perfunctory',d:'done routinely with little care',s:'He gave a perfunctory nod and walked on.'},
  {w:'ubiquitous',d:'present everywhere',s:'Smartphones have become ubiquitous.'},
  {w:'vicissitude',d:'a change of circumstances, typically unwelcome',s:'The vicissitudes of life can be unpredictable.'},
  {w:'recondite',d:'little known; obscure',s:'The professor discussed recondite topics.'},
  {w:'sycophant',d:'a person who flatters to gain advantage',s:'The king was surrounded by sycophants.'},
];

// ── NEW WORDS BANK (organized by grade level, ~20+ per grade for adaptive decile spread) ──
const NEW_WORDS = {
  0: [
    {w:'happy',d:'feeling good or glad',s:'The happy puppy wagged its tail.'},
    {w:'big',d:'large in size',s:'The big truck drove down the road.'},
    {w:'fast',d:'moving quickly',s:'The fast bunny hopped away.'},
    {w:'cold',d:'not warm, low temperature',s:'The ice cream is very cold.'},
    {w:'soft',d:'not hard, gentle to touch',s:'The soft blanket kept me warm.'},
    {w:'loud',d:'making a lot of noise',s:'The loud thunder scared the cat.'},
    {w:'kind',d:'nice and caring',s:'The kind girl shared her snack.'},
    {w:'brave',d:'not afraid, courageous',s:'The brave firefighter went into the building.'},
    {w:'tiny',d:'very very small',s:'The tiny ant carried a crumb.'},
    {w:'shiny',d:'bright and reflecting light',s:'The shiny star twinkled at night.'},
  ],
  1: [
    {w:'curious',d:'wanting to know or learn',s:'The curious kitten explored the garden.'},
    {w:'gentle',d:'soft and careful',s:'Be gentle with the baby bird.'},
    {w:'proud',d:'feeling good about something you did',s:'She was proud of her drawing.'},
    {w:'calm',d:'quiet and peaceful',s:'The calm lake had no waves.'},
    {w:'tricky',d:'hard to do or understand',s:'The tricky puzzle took a long time.'},
    {w:'enormous',d:'very very big',s:'The enormous whale swam in the ocean.'},
    {w:'excited',d:'very happy about something coming',s:'He was excited about his birthday.'},
    {w:'clever',d:'smart and quick-thinking',s:'The clever fox found the food.'},
    {w:'grumpy',d:'feeling cranky or annoyed',s:'The grumpy troll guarded the bridge.'},
    {w:'fragile',d:'easy to break',s:'The fragile egg cracked when it fell.'},
    {w:'fierce',d:'strong and powerful',s:'The fierce lion roared loudly.'},
    {w:'cozy',d:'warm and comfortable',s:'The cozy bed made her sleepy.'},
  ],
  2: [
    {w:'patient',d:'able to wait without getting upset',s:'She was patient while waiting in line.'},
    {w:'confident',d:'believing in yourself',s:'The confident speaker stood up tall.'},
    {w:'gorgeous',d:'very beautiful',s:'The gorgeous sunset turned the sky orange.'},
    {w:'ancient',d:'very very old',s:'The ancient castle was hundreds of years old.'},
    {w:'dangerous',d:'could hurt you, not safe',s:'Swimming in the deep river is dangerous.'},
    {w:'brilliant',d:'very smart or very bright',s:'She had a brilliant idea to solve the problem.'},
    {w:'mysterious',d:'hard to explain or understand',s:'The mysterious noise came from the attic.'},
    {w:'delicious',d:'tasting really good',s:'The delicious cake disappeared quickly.'},
    {w:'exhausted',d:'very very tired',s:'After running all day, he was exhausted.'},
    {w:'incredible',d:'hard to believe, amazing',s:'The magician did an incredible trick.'},
    {w:'determined',d:'not giving up no matter what',s:'The determined climber reached the top.'},
    {w:'ordinary',d:'normal, not special',s:'It was just an ordinary Tuesday.'},
  ],
  3: [
    {w:'anxious',d:'feeling worried or nervous',s:'She felt anxious before the big test.'},
    {w:'magnificent',d:'extremely beautiful or impressive',s:'The magnificent palace had golden walls.'},
    {w:'ridiculous',d:'very silly or unreasonable',s:'Wearing a swimsuit in winter is ridiculous.'},
    {w:'investigate',d:'to look into something carefully',s:'The detective will investigate the crime.'},
    {w:'essential',d:'absolutely necessary',s:'Water is essential for life.'},
    {w:'hesitant',d:'unsure, pausing before doing something',s:'He was hesitant to jump into the cold pool.'},
    {w:'precise',d:'exact and accurate',s:'The scientist made precise measurements.'},
    {w:'tremendous',d:'extremely large or great',s:'There was a tremendous explosion of fireworks.'},
    {w:'commotion',d:'a lot of noise and confusion',s:'The dog caused a commotion in the park.'},
    {w:'gloomy',d:'dark and sad-looking',s:'The gloomy weather made everyone stay inside.'},
    {w:'accomplish',d:'to complete or achieve something',s:'She worked hard to accomplish her goal.'},
    {w:'peculiar',d:'strange or unusual',s:'There was a peculiar smell coming from the kitchen.'},
    {w:'catastrophe',d:'a terrible disaster',s:'The flood was a catastrophe for the town.'},
    {w:'obvious',d:'easy to see or understand',s:'It was obvious that the dog ate the cookies.'},
  ],
  4: [
    {w:'consequence',d:'what happens as a result of something',s:'The consequence of not studying was a poor grade.'},
    {w:'persistent',d:'keeping going and not giving up',s:'Her persistent practice made her a great pianist.'},
    {w:'elaborate',d:'very detailed and complex',s:'He gave an elaborate explanation of his invention.'},
    {w:'reluctant',d:'not wanting to do something',s:'She was reluctant to try the strange food.'},
    {w:'significant',d:'important or meaningful',s:'The discovery was significant for science.'},
    {w:'absurd',d:'completely ridiculous or unreasonable',s:'The idea of a flying car seemed absurd.'},
    {w:'inevitable',d:'certain to happen, unavoidable',s:'Winter snow in Canada is inevitable.'},
    {w:'bewildered',d:'completely confused and puzzled',s:'The bewildered tourist was lost in the city.'},
    {w:'compromise',d:'both sides giving up something to agree',s:'They reached a compromise about bedtime.'},
    {w:'exaggerate',d:'to make something sound bigger than it is',s:'He tends to exaggerate how far he can throw.'},
    {w:'skeptical',d:'not easily convinced, doubtful',s:'She was skeptical about the magic trick.'},
    {w:'versatile',d:'able to do many different things',s:'A versatile player can play any position.'},
    {w:'legitimate',d:'real, genuine, allowed by rules',s:'He had a legitimate reason for being late.'},
    {w:'dilemma',d:'a difficult choice between two options',s:'She faced a dilemma: study or help her friend.'},
    {w:'contemplate',d:'to think deeply about something',s:'He sat quietly to contemplate the problem.'},
    {w:'distinguish',d:'to tell the difference between things',s:'Can you distinguish between the two sounds?'},
  ],
  5: [
    {w:'ambiguous',d:'having more than one possible meaning',s:'The ambiguous instructions confused everyone.'},
    {w:'meticulous',d:'extremely careful about details',s:'The meticulous artist painted every tiny leaf.'},
    {w:'plausible',d:'seeming reasonable or likely true',s:'His excuse was barely plausible.'},
    {w:'tentative',d:'not certain or definite',s:'We made tentative plans for the weekend.'},
    {w:'unanimous',d:'everyone fully agrees',s:'The vote to cancel homework was unanimous.'},
    {w:'subtle',d:'not obvious, hard to notice',s:'There was a subtle change in her expression.'},
    {w:'contradict',d:'to say the opposite of what someone said',s:'The evidence seemed to contradict his story.'},
    {w:'scrutinize',d:'to examine very closely and carefully',s:'The teacher will scrutinize every answer.'},
    {w:'procrastinate',d:'to keep putting off what you should do',s:'He tends to procrastinate on his homework.'},
    {w:'articulate',d:'able to express ideas clearly',s:'The articulate speaker captivated the audience.'},
    {w:'perseverance',d:'continuing despite difficulty',s:'Her perseverance through injuries was inspiring.'},
    {w:'hypothesis',d:'an educated guess that can be tested',s:'The scientist formed a hypothesis about plant growth.'},
    {w:'comprehensive',d:'including everything, thorough',s:'The book provides a comprehensive guide to birds.'},
    {w:'undermine',d:'to weaken or damage gradually',s:'Lies can undermine trust between friends.'},
    {w:'innovative',d:'introducing new ideas or methods',s:'The innovative design won the science fair.'},
    {w:'resilient',d:'able to recover quickly from difficulty',s:'The resilient team bounced back after the loss.'},
  ]
};

// ═══════════════════════════════════════════
//  ER QUESTIONS (Daddy)
//  Levels: 0-19 Intern, 20-39 Resident, 40-49 Attending, 50-59 Expert
// ═══════════════════════════════════════════

const ER_QUESTIONS = {
  // Intern level (0-19): Core fundamentals
  0: [
    {q:'What is the first-line treatment for anaphylaxis?', a:'Epinephrine 0.3-0.5mg IM (1:1000) in the anterolateral thigh'},
    {q:'What are the classic ECG findings in STEMI?', a:'ST elevation ≥1mm in 2+ contiguous leads (≥2mm in V1-V3)'},
    {q:'What is the GCS score for a patient who opens eyes to pain, has incomprehensible speech, and withdraws from pain?', a:'E2 + V2 + M4 = 8'},
    {q:'Name the 5 H\'s and 5 T\'s of cardiac arrest.', a:'H: Hypovolemia, Hypoxia, H+ (acidosis), Hypo/Hyperkalemia, Hypothermia. T: Tension pneumo, Tamponade, Toxins, Thrombosis (PE), Thrombosis (MI)'},
    {q:'What is the Ottawa Ankle Rule?', a:'X-ray if: bone tenderness at posterior 6cm or tip of malleoli, OR inability to weight-bear 4 steps immediately and in ED'},
    {q:'What is the CURB-65 score used for?', a:'Pneumonia severity. Confusion, Urea>7, RR≥30, BP<90/60, Age≥65. Score ≥2 consider admission.'},
    {q:'What is the Wells score for PE?', a:'Clinical signs DVT (3), PE most likely dx (3), HR>100 (1.5), immobilization/surgery (1.5), prior DVT/PE (1.5), hemoptysis (1), malignancy (1)'},
    {q:'What are the classic signs of cardiac tamponade?', a:'Beck\'s Triad: hypotension, muffled heart sounds, JVD'},
    {q:'Normal adult vital signs ranges?', a:'HR 60-100, RR 12-20, BP 90-140/60-90, SpO2 ≥95%, Temp 36.5-37.5°C'},
    {q:'What is the NEXUS criteria for C-spine imaging?', a:'No imaging if: no midline tenderness, no focal deficit, normal alertness, no intoxication, no distracting injury'},
  ],
  1: [
    {q:'What is the dose of adenosine for SVT?', a:'6mg rapid IV push, then 12mg, then 12mg if needed. Follow with rapid 20mL NS flush.'},
    {q:'What defines SIRS?', a:'≥2 of: Temp >38 or <36°C, HR >90, RR >20 or PaCO2 <32, WBC >12k or <4k or >10% bands'},
    {q:'What is the Canadian C-Spine Rule?', a:'High risk (age≥65, dangerous mechanism, paresthesias)→image. Low risk (simple MVC, sitting in ED, ambulatory, delayed neck pain, no midline tenderness)→assess ROM. If can rotate 45° L&R→no imaging needed.'},
    {q:'Treatment for tension pneumothorax?', a:'Needle decompression: 2nd ICS midclavicular line or 4th/5th ICS anterior axillary line, followed by chest tube'},
    {q:'What is the Canadian CT Head Rule?', a:'CT if GCS<15 at 2h, suspected open/depressed skull fracture, ≥2 episodes vomiting, age≥65, amnesia before impact >30min, dangerous mechanism'},
    {q:'What are the HEART score components?', a:'History (0-2), ECG (0-2), Age (0-2), Risk factors (0-2), Troponin (0-2). Low risk 0-3, moderate 4-6, high 7-10'},
    {q:'Name the Centor criteria for strep pharyngitis.', a:'Tonsillar exudates, tender anterior cervical LAD, fever >38°C, absence of cough. Score ≥3 treat empirically or rapid strep test.'},
    {q:'What is the PECARN rule for pediatric head trauma?', a:'Low risk if: normal mental status, no scalp hematoma (if <2yo), no LOC, no severe mechanism, no palpable skull fracture, acting normally per parents'},
    {q:'Dose of tPA for acute ischemic stroke?', a:'0.9mg/kg (max 90mg). 10% as IV bolus over 1 min, remaining 90% infused over 60 min. Window: within 4.5 hours.'},
    {q:'What electrolyte abnormality causes peaked T waves, widened QRS, and sine wave pattern?', a:'Hyperkalemia'},
  ],
  2: [
    {q:'What is the treatment algorithm for hyperkalemia?', a:'1) Calcium gluconate (membrane stabilizer) 2) Insulin 10U + D50 (shift K intracellular) 3) Salbutamol nebs 4) Kayexalate/Patiromer (elimination) 5) Dialysis if refractory'},
    {q:'What is the Sgarbossa criteria?', a:'Diagnose STEMI in presence of LBBB: concordant ST elevation ≥1mm (5pts), concordant ST depression ≥1mm in V1-V3 (3pts), discordant ST elevation ≥5mm (2pts). ≥3pts = STEMI'},
    {q:'Canadian criteria for imaging in suspected subarachnoid hemorrhage?', a:'Ottawa SAH Rule: Age≥40, neck pain/stiffness, witnessed LOC, onset during exertion, thunderclap headache, limited neck flexion. Any positive → CT then LP if CT negative.'},
    {q:'What is the BI-RADS classification for breast imaging?', a:'0-incomplete, 1-negative, 2-benign, 3-probably benign(<2% malignancy), 4-suspicious(2-95%), 5-highly suggestive(>95%), 6-known malignancy'},
    {q:'Dose and route of naloxone for opioid overdose?', a:'0.04-0.4mg IV/IM/SC titrated to respiratory effort. Can give 2mg IN. Repeat q2-3min. Duration shorter than most opioids—observe for re-sedation.'},
    {q:'What defines DKA?', a:'Blood glucose >14 mmol/L (>250 mg/dL), pH <7.3 or bicarb <18, ketonemia or ketonuria. Treatment: IV fluids, insulin infusion, potassium replacement.'},
    {q:'What is the PERC rule for PE?', a:'If ALL negative, no further workup: age<50, HR<100, SpO2>94%, no prior DVT/PE, no recent surgery/trauma, no hemoptysis, no exogenous estrogen, no unilateral leg swelling'},
    {q:'What are the indications for intubation?', a:'Failure to maintain/protect airway, failure of oxygenation/ventilation, anticipated clinical course (burns, angioedema, declining GCS)'},
    {q:'What is the Parkland formula for burns?', a:'4mL × %TBSA × weight(kg) of crystalloid in first 24h. Half in first 8h, half in next 16h. Only count 2nd and 3rd degree burns.'},
    {q:'What are the contraindications to tPA in stroke?', a:'BP>185/110, glucose<50, platelets<100k, INR>1.7, recent surgery/trauma (14d), GI/GU bleed (21d), prior ICH, current anticoagulation'},
  ],
  3: [
    {q:'What is the management of status epilepticus?', a:'1st line: Benzo (lorazepam 4mg IV or midazolam 10mg IM). 2nd line: levetiracetam 60mg/kg, fosphenytoin 20mg PE/kg, or valproate 40mg/kg. 3rd line: propofol/midazolam/ketamine infusion + intubation.'},
    {q:'What is the Wellens syndrome?', a:'Deep symmetric T-wave inversions or biphasic T waves in V2-V3, suggesting critical LAD stenosis. These patients need angiography, NOT stress testing.'},
    {q:'What are the components of the ABCDE trauma assessment?', a:'A-Airway+C-spine, B-Breathing, C-Circulation+hemorrhage control, D-Disability(GCS, pupils), E-Exposure+environment(prevent hypothermia)'},
    {q:'Criteria for massive transfusion protocol activation?', a:'Anticipated need for ≥10 units pRBC in 24h, or ≥4 units in 1h, or hemodynamic instability with active hemorrhage. Give 1:1:1 ratio (pRBC:FFP:platelets).'},
    {q:'What is the treatment for symptomatic bradycardia?', a:'Atropine 1mg IV q3-5min (max 3mg). If refractory: transcutaneous pacing, dopamine 5-20mcg/kg/min, or epinephrine 2-10mcg/min.'},
    {q:'What are the Jones criteria for rheumatic fever?', a:'Major: polyarthritis, carditis, chorea, erythema marginatum, subcutaneous nodules. Minor: fever, arthralgia, elevated ESR/CRP, prolonged PR. Need 2 major OR 1 major + 2 minor + evidence of prior strep.'},
    {q:'Management of acute upper GI bleed?', a:'Resuscitate, PPI infusion (pantoprazole 80mg bolus + 8mg/h), transfuse if Hb<70(or<90 if cardiac), octreotide if variceal suspected, GI consult for endoscopy within 24h (12h if high risk).'},
    {q:'What is the Brugada pattern on ECG?', a:'Type 1 (diagnostic): coved ST elevation ≥2mm in ≥1 of V1-V3 followed by negative T wave. Associated with sudden cardiac death. Definitive treatment is ICD.'},
    {q:'What is the CANADIAN Syncope Risk Score?', a:'Predisposition to vasovagal (-1), heart disease (+1), any SBP<90 (+2), elevated troponin (+2), abnormal QRS axis (+1), QRS>130ms (+1), ED diagnosis of cardiac syncope (+2)'},
    {q:'What is the treatment for acute angle-closure glaucoma?', a:'Topical timolol, brimonidine, pilocarpine. Systemic acetazolamide 500mg IV. Mannitol if IOP remains high. Definitive: laser peripheral iridotomy.'},
  ],
  4: [
    {q:'What are the Berlin criteria for ARDS?', a:'Acute onset (within 1 week), bilateral opacities on CXR/CT not fully explained by effusions/atelectasis, not fully explained by cardiac failure/fluid overload, PaO2/FiO2 ≤300 (mild), ≤200 (moderate), ≤100 (severe)'},
    {q:'What is the management of acute aortic dissection?', a:'Type A (ascending): emergent surgery. Type B (descending): medical management with HR<60 and SBP<120. IV esmolol or labetalol first (reduce shear force), then nitroprusside if needed. Surgery only if complicated (malperfusion, rupture).'},
    {q:'What is the RUSH exam?', a:'Rapid Ultrasound in Shock. Pump (cardiac contractility, pericardial effusion), Tank (IVC, FAST, pleural), Pipes (aorta, DVT). Differentiates cardiogenic, obstructive, hypovolemic, distributive shock.'},
    {q:'What is the reversal agent for dabigatran?', a:'Idarucizumab (Praxbind) 5g IV. For rivaroxaban/apixaban: andexanet alfa or 4-factor PCC 50U/kg if andexanet unavailable.'},
    {q:'What is the Light\'s criteria for pleural effusion?', a:'Exudative if ANY: pleural protein/serum protein >0.5, pleural LDH/serum LDH >0.6, pleural LDH > 2/3 upper limit of normal serum LDH'},
    {q:'Management of malignant hyperthermia?', a:'Stop triggering agent, dantrolene 2.5mg/kg IV (repeat up to 10mg/kg), active cooling, treat hyperkalemia, monitor for DIC/rhabdomyolysis/renal failure'},
    {q:'What is the HINTS exam for acute vestibular syndrome?', a:'Head Impulse test (normal=central), Nystagmus (direction-changing=central), Test of Skew (positive=central). A "dangerous" HINTS is more sensitive than MRI for posterior stroke in first 48h.'},
    {q:'What are the Ranson criteria for pancreatitis?', a:'At admission: Age>55, WBC>16k, glucose>11, LDH>350, AST>250. At 48h: Hct drop>10%, BUN rise>1.8, Ca<2, PaO2<60, base deficit>4, fluid sequestration>6L. ≥3 = severe.'},
    {q:'What is the toxic dose of acetaminophen and treatment protocol?', a:'Toxic: >150mg/kg or >7.5g in adults. Rumack-Matthew nomogram at 4h post-ingestion. NAC protocol: 150mg/kg over 1h, then 50mg/kg over 4h, then 100mg/kg over 16h (21h total).'},
    {q:'What are the Duke criteria for infective endocarditis?', a:'Major: positive blood cultures (typical organisms), endocardial involvement on echo. Minor: predisposition, fever, vascular phenomena, immunologic phenomena, suggestive micro. Definite: 2 major, 1 major+3 minor, or 5 minor.'},
  ],
  5: [
    {q:'What is the ED management of thyroid storm?', a:'PTU 200mg PO/PR q4h (blocks synthesis + conversion), propranolol (blocks symptoms + T4→T3), hydrocortisone 100mg IV q8h (blocks conversion + treats adrenal insufficiency), iodine (AFTER PTU, blocks release). Thyroxicity index: Burch-Wartofsky >45 = storm.'},
    {q:'Describe the EM approach to wide complex tachycardia.', a:'Assume VT until proven otherwise. Brugada criteria: absence of RS in all precordial leads, RS interval >100ms, AV dissociation, morphology criteria in V1/V6. Treatment: stable→amiodarone 150mg IV over 10min. Unstable→synchronized cardioversion.'},
    {q:'What is the evidence for ketamine in RSI vs other agents?', a:'Ketamine 1-2mg/kg IV is hemodynamically stable, bronchodilatory. No longer believed to raise ICP in ventilated patients. Comparable to propofol/etomidate for most indications. Etomidate concern: transient adrenal suppression in sepsis.'},
    {q:'What is the evidence for TXA in trauma?', a:'CRASH-2: 1g IV over 10min + 1g over 8h within 3h of injury reduces mortality. WOMAN trial: reduces death from PPH. MATTERs study: benefit in combat casualties. Should NOT be given >3h post-injury (may increase mortality).'},
    {q:'What is the approach to the crashing asthmatic?', a:'Continuous salbutamol nebs, ipratropium q20min×3, methylprednisolone 125mg IV, MgSO4 2g IV over 20min, consider epinephrine 0.3mg IM/SC, BiPAP. If intubating: ketamine induction, low RR (8-10), long expiratory time, permissive hypercapnia, watch for auto-PEEP.'},
    {q:'What is the Surviving Sepsis Campaign 1-hour bundle?', a:'Measure lactate, obtain blood cultures before antibiotics, administer broad-spectrum antibiotics, begin 30mL/kg crystalloid for hypotension or lactate≥4, vasopressors (norepinephrine first-line) if MAP<65 after fluids.'},
    {q:'What are the ACEP clinical policy recommendations for t-PA in stroke?', a:'Level A: offer within 3h of onset. Level B: offer 3-4.5h. Consider: age, severity (NIHSS), glucose, BP management. NNT ~10 for good outcome at 3 months. Risk of sICH ~6%.'},
    {q:'Describe the approach to pediatric septic shock.', a:'Aggressive fluid resuscitation 20mL/kg boluses (up to 60mL/kg in first hour). If fluid refractory: epinephrine for cold shock, norepinephrine for warm shock. Early antibiotics. Hydrocortisone if catecholamine-resistant. Monitor for adrenal insufficiency.'},
    {q:'What is the current evidence on permissive hypotension in trauma?', a:'Target SBP 80-90 in penetrating trauma without TBI. MAP≥80 if TBI present. Concept: aggressive crystalloid → hemodilution, coagulopathy, hypothermia (lethal triad). Damage control resuscitation: minimal crystalloid, early blood products, permissive hypotension.'},
    {q:'What is the YEARS algorithm for PE in pregnancy?', a:'YEARS items: clinical signs of DVT, hemoptysis, PE most likely diagnosis. If no YEARS items AND D-dimer <1000→PE excluded. If ≥1 YEARS item AND D-dimer <500→PE excluded. Otherwise→CTPA. Reduces CT use by ~30-40% in pregnancy.'},
  ]
};

const ER_RESEARCH = {
  0: [
    {q:'What did the PARAMEDIC-2 trial show about epinephrine in cardiac arrest?', a:'Epinephrine improved 30-day survival (3.2% vs 2.4%) but survivors had worse neurological outcomes. More patients survived to hospital but in vegetative states.', _article:'Perkins GD et al. "A Randomized Trial of Epinephrine in Out-of-Hospital Cardiac Arrest." NEJM 2018;379:711-721.', _context:'The longstanding debate about epinephrine in OHCA. This landmark RCT of 8014 patients in the UK finally showed epi helps ROSC but the trade-off is more patients surviving with severe neurological disability. Led to renewed focus on quality of survival, not just survival.'},
    {q:'What did the WOMAN trial demonstrate about TXA in postpartum hemorrhage?', a:'TXA 1g IV within 3h of birth reduced death due to bleeding by 19%. No increase in thromboembolic events. Now WHO-recommended.', _article:'WOMAN Trial Collaborators. "Effect of early tranexamic acid administration on mortality, hysterectomy, and other morbidities in women with post-partum haemorrhage." Lancet 2017;389:2105-2116.', _context:'PPH is a leading cause of maternal death globally. This RCT of 20,060 women in 21 countries showed TXA is safe and effective when given early. The 3-hour window is critical—no benefit after 3h. Changed WHO guidelines and global practice.'},
    {q:'What does the HEART Pathway study show for low-risk chest pain?', a:'HEART score 0-3 with negative serial troponins identifies patients safe for early discharge. 30-day MACE rate <1%. Reduces admissions by ~20%.', _article:'Mahler SA et al. "The HEART Pathway randomized trial: identifying emergency department patients with acute chest pain for early discharge." Circ Cardiovasc Qual Outcomes 2015;8:195-203.', _context:'Chest pain is one of the most common ED presentations. Traditional workup with observation units and stress testing is costly and low-yield. The HEART Pathway validated a simple scoring system that safely identifies low-risk patients, dramatically reducing unnecessary admissions and testing.'},
    {q:'What did the TTM2 trial show about targeted temperature management after cardiac arrest?', a:'No benefit of hypothermia (33°C) over normothermia (≤37.5°C) in OHCA. Fever prevention is the key intervention, not active cooling to 33°C.', _article:'Dankiewicz J et al. "Hypothermia versus Normothermia after Out-of-Hospital Cardiac Arrest." NEJM 2021;384:2283-2294.', _context:'Since 2002, therapeutic hypothermia (33°C) was standard post-cardiac arrest care based on two landmark trials. TTM2 enrolled 1900 patients and found no benefit of cooling to 33°C vs simply preventing fever. This fundamentally changed post-arrest protocols—aggressive fever prevention is what matters.'},
    {q:'What is the current evidence on balanced crystalloids vs normal saline?', a:'SMART/SALT-ED trials: balanced crystalloids reduced composite of death, new renal replacement, and persistent renal dysfunction vs NS. Benefit most pronounced in sepsis. BaSICS (2021): no significant difference.', _article:'Semler MW et al. "Balanced Crystalloids versus Saline in Critically Ill Adults." NEJM 2018;378:829-839 (SMART). Zampieri FG et al. "Effect of Intravenous Fluid Treatment With a Balanced Solution vs 0.9% Saline Solution on Mortality in Critically Ill Patients." JAMA 2021;326:818-829 (BaSICS).', _context:'NS causes hyperchloremic metabolic acidosis and may worsen renal function. SMART (15,802 ICU patients) showed benefit for balanced crystalloids, especially in sepsis. But BaSICS (11,052 ICU patients) from Brazil found no difference. The debate continues—most EDs now favor balanced crystalloids for large-volume resuscitation.'},
    {q:'What did the PATCH trial show about prehospital TXA in trauma?', a:'Prehospital TXA in major trauma did NOT improve 6-month functional outcomes. However, some subgroups (coagulopathic patients) may still benefit. Does not contradict CRASH-2 which focused on mortality.', _article:'Mitra B et al. "Tranexamic Acid for Trauma: A Pragmatic Randomized Clinical Trial (PATCH)." Lancet 2023;402:P1369-1378.', _context:'CRASH-2 (2010) showed TXA reduces mortality in trauma. PATCH asked a different question: does PREHOSPITAL TXA improve functional outcomes? In 1310 Australian/NZ patients, functional outcomes at 6 months were no different. Key distinction: mortality vs functional outcome are different endpoints. TXA may save lives but not necessarily improve quality of survival.'},
    {q:'What does the ACORN trial demonstrate about antibiotics in appendicitis?', a:'Antibiotics-first approach non-inferior to surgery for uncomplicated appendicitis at 4 years. ~30% eventually needed appendectomy. Patient preference and shared decision-making are key.', _article:'Flum DR et al. "A Randomized Trial Comparing Antibiotics with Appendectomy for Appendicitis." NEJM 2020;383:1907-1919 (CODA). Long-term follow-up published NEJM 2024.', _context:'Appendectomy has been the standard for over a century. The CODA/ACORN trial challenged this paradigm in 1552 patients. Antibiotics work for most uncomplicated appendicitis, but ~30% eventually need surgery. Important for ED disposition: not every appendicitis needs emergent surgery. Shared decision-making with patients is now recommended.'},
    {q:'What is the evidence from the STOP-IT trial on antibiotic duration for intra-abdominal infections?', a:'4 days of antibiotics post source control was non-inferior to a longer course guided by clinical resolution. Shorter is better once source is controlled.', _article:'Sawyer RG et al. "Trial of Short-Course Antimicrobial Therapy for Intraperitoneal Infection." NEJM 2015;372:1996-2005.', _context:'Antibiotic stewardship is critical in the era of resistance. This RCT of 518 patients with complicated intra-abdominal infections showed that once the source is controlled (surgery/drainage), 4 days of antibiotics is enough. No need to wait for WBC normalization or fever resolution. Changed surgical infection guidelines.'},
    {q:'What did the ATHOS-3 trial show about angiotensin II in vasodilatory shock?', a:'Angiotensin II (Giapreza) significantly improved MAP in catecholamine-resistant vasodilatory shock vs placebo. Now available as third-line vasopressor. May particularly benefit patients on RRT.', _article:'Khanna A et al. "Angiotensin II for the Treatment of Vasodilatory Shock." NEJM 2017;377:419-430.', _context:'When norepinephrine and vasopressin fail in septic shock, options are limited. ATHOS-3 enrolled 344 patients with refractory vasodilatory shock. Angiotensin II raised MAP more effectively than placebo. Subgroup analysis suggested particular benefit in patients on renal replacement therapy, possibly due to reduced angiotensin metabolism. Added a new tool for refractory shock.'},
    {q:'What does the iSPOT study show about ketamine for procedural sedation?', a:'Ketamine for procedural sedation in the ED is safe and effective. Lower rate of respiratory adverse events compared to propofol in children. Vomiting rate ~15%. Recovery time longer but safety profile favorable.', _article:'Grunwell JR et al. "Ketamine Safety in Pediatric Procedural Sedation: A Systematic Review and Meta-Analysis (iSPOT)." Ann Emerg Med 2021;77:622-637.', _context:'Ketamine has been the workhorse of pediatric procedural sedation for decades but concerns about vomiting, laryngospasm, and emergence reactions persisted. This meta-analysis of 9400+ pediatric patients confirmed ketamine is remarkably safe. Serious adverse events (laryngospasm requiring intervention) occur in <1%. Validated its continued central role in pediatric EM.'},
  ],
  1: [
    {q:'What did the CITRIS-ALI trial show about vitamin C in sepsis?', a:'High-dose IV vitamin C did NOT significantly reduce organ failure scores or inflammatory markers in sepsis/ARDS. The vitamin C-thiamine-hydrocortisone cocktail (Marik protocol) is not recommended.', _article:'Fowler AA et al. "Effect of Vitamin C Infusion on Organ Failure and Biomarkers of Inflammation and Vascular Injury in Patients with Sepsis and Severe Acute Respiratory Failure." JAMA 2019;322:1261-1270.', _context:'Paul Marik\'s 2017 before-after study claimed vitamin C, thiamine, and hydrocortisone dramatically reduced sepsis mortality. CITRIS-ALI was one of several RCTs that failed to confirm benefit. Along with VITAMINS and ACTS trials, this effectively ended the vitamin C for sepsis movement. A cautionary tale about before-after studies vs RCTs.'},
    {q:'What is the current evidence on push-dose epinephrine in the ED?', a:'Push-dose epi (5-20mcg boluses of 10mcg/mL concentration) is increasingly used as bridge to vasopressor infusion. No large RCTs but observational data supports safety. Main risk is dosing errors from concentration confusion.', _article:'Schwartz MB et al. "Push-Dose Pressor Use in the Emergency Department: A Systematic Review." Ann Emerg Med 2020;76:S148. Weingart S. "Push-dose pressors for immediate blood pressure control." Clin Exp Emerg Med 2015.', _context:'When a patient is crashing and you need a vasopressor NOW but don\'t have a drip ready, push-dose epi fills the gap. Scott Weingart popularized this via EMCrit. Mix 1mL of 1:10,000 epi in 9mL NS = 10mcg/mL, give 0.5-2mL pushes. Increasingly standard ED practice, though medication safety concerns about concentration errors remain.'},
    {q:'What did the BRUISE CONTROL-2 trial show?', a:'Continued anticoagulation during cardiac device procedures did NOT significantly reduce clinically significant hematoma vs interrupted anticoagulation with heparin bridging. Individual risk assessment recommended.', _article:'Birnie DH et al. "Continued vs Interrupted Direct Oral Anticoagulants at the Time of Device Surgery." NEJM 2018;378:2019-2028 (BRUISE CONTROL-2).', _context:'BRUISE CONTROL-1 showed continuing warfarin during pacemaker/ICD surgery was better than bridging with heparin. BRUISE CONTROL-2 asked the same question for DOACs. In 662 patients, continuing DOACs was non-inferior. This simplified periprocedural DOAC management and reduced the need for bridging anticoagulation.'},
    {q:'What is the evidence for point-of-care ultrasound (POCUS) in cardiac arrest?', a:'Routine early POCUS in non-traumatic cardiac arrest did not improve survival. However, focused assessment of organized cardiac activity may guide resuscitation decisions. PEA with cardiac standstill has very poor prognosis.', _article:'Beckett N et al. "Sonography in Hypotension and Cardiac Arrest (SHoC-ED): Real-time observation study." Resuscitation 2020;154:85-91. Gaspari R et al. "Emergency department point-of-care ultrasound in out-of-hospital and in-ED cardiac arrest." Resuscitation 2016;109:33-39.', _context:'POCUS during cardiac arrest is widespread but evidence is mixed. SHoC-ED found no survival benefit from routine use, partly because it may cause pauses in CPR. However, identifying organized cardiac activity vs standstill in PEA has strong prognostic value—standstill predicts near-zero survival. The key is using POCUS judiciously without prolonging CPR pauses.'},
    {q:'What did the CLOVERS trial show about restrictive vs liberal fluids in sepsis?', a:'Restrictive fluid strategy (vasopressors first) vs liberal (fluids first) showed no significant difference in 90-day mortality in sepsis-induced hypotension. Supports clinician judgment over a one-size-fits-all approach.', _article:'National Heart, Lung, and Blood Institute. "Early Restrictive or Liberal Fluid Management for Sepsis-Induced Hypotension (CLOVERS)." NEJM 2023;388:499-510.', _context:'The Surviving Sepsis Campaign recommends 30mL/kg crystalloid bolus, but many experts questioned this one-size-fits-all approach. CLOVERS randomized 1563 patients to restrictive (vasopressors first, fluids only if needed) vs liberal (fluids first) strategy. No mortality difference. This validates clinical judgment and challenges rigid fluid protocols.'},
    {q:'What is the evidence for low-dose ketamine as analgesic in the ED?', a:'0.1-0.3mg/kg IV ketamine is effective for acute pain, opioid-sparing. Subdissociative ketamine is non-inferior to morphine. Side effects: dysphoria, dizziness, nausea. Best as adjunct, not replacement.', _article:'Motov S et al. "Comparison of Intravenous Subdissociative Dose Ketamine to Morphine for Analgesia in the ED (PRIME)." Am J Emerg Med 2019;37:661-667. Sin B et al. "Subdissociative ketamine for acute pain in the ED: A systematic review." Am J Emerg Med 2020;38:2604-2613.', _context:'The opioid crisis drove demand for non-opioid analgesics in the ED. Subdissociative ketamine (SDK) at 0.1-0.3mg/kg IV emerged as a viable option. PRIME trial (2019) and multiple RCTs confirmed non-inferiority to morphine for acute pain. Side effects (dysphoria, dizziness) are common but short-lived. Now standard practice in many EDs, especially for renal colic, fractures, and opioid-tolerant patients.'},
    {q:'What did the CRASH-3 trial demonstrate about TXA in TBI?', a:'TXA within 3h of mild-to-moderate TBI (GCS 9-15) reduced head injury death. No benefit in severe TBI (GCS 3-8) or beyond 3h.', _article:'CRASH-3 Trial Collaborators. "Effects of tranexamic acid on death, disability, vascular occlusive events and other morbidities in patients with acute traumatic brain injury." Lancet 2019;394:1713-1723.', _context:'Following CRASH-2\'s success in trauma hemorrhage, CRASH-3 tested TXA specifically for TBI in 12,737 patients across 29 countries. The benefit was concentrated in mild-to-moderate TBI given within 3h. Severe TBI (GCS≤8) and late administration showed no benefit. This nuanced finding emphasizes early treatment and appropriate patient selection.'},
    {q:'What is the current evidence on apneic oxygenation during RSI?', a:'FELLOW and PreVent trials showed no significant benefit of nasal cannula O2 during apneic period. However, physiologically sound and low risk. NODESAT trial showed benefit in obese patients.', _article:'Caputo N et al. "Nasal cannula during RSI (NODESAT)." Ann Emerg Med 2019;74:S89. Semler MW et al. "Oxygen Supply During RSI (FELLOW)." Ann Am Thorac Soc 2016;13:813-817. Casey JD et al. "Bag-Mask Ventilation during Tracheal Intubation (PreVent)." NEJM 2019;380:811-821.', _context:'Apneic oxygenation (leaving nasal cannula at 15L/min during RSI) is physiologically logical—passive oxygen flow extends safe apnea time. But RCTs have been mixed. FELLOW and PreVent showed no clear benefit in general populations, while NODESAT showed benefit in obese patients. Despite equivocal evidence, most experts recommend continuing the practice given its low risk and potential benefit in high-risk patients.'},
    {q:'What did the OPTIMISE-2 trial show about oxygen targets in sepsis?', a:'Conservative oxygen therapy (SpO2 88-92%) did NOT reduce organ dysfunction vs liberal (SpO2 ≥96%) in sepsis. Target SpO2 92-96% remains reasonable.', _article:'Mackle D et al. "Conservative Oxygen Therapy during Mechanical Ventilation in the ICU." NEJM 2020;382:989-998 (ICU-ROX). Young P et al. "Liberal or Conservative Oxygen Therapy in Adults after Cardiac Surgery (OPTIMISE-2)." NEJM 2024.', _context:'Hyperoxia may cause harm through oxidative stress, but how low is safe? ICU-ROX and OPTIMISE-2 explored conservative oxygen targets. Results showed that very conservative targets (SpO2 88-92%) offered no benefit and may increase mortality risk. The sweet spot appears to be SpO2 92-96%—avoid both hyperoxia and overly aggressive restriction.'},
    {q:'What is the evidence on whole blood resuscitation in trauma?', a:'Observational data suggests low-titer O whole blood may be superior to component therapy for massive transfusion. STORHM pilot trial showed feasibility and safety. Multiple large RCTs ongoing.', _article:'Spinella PC et al. "Whole blood for hemostatic resuscitation of major bleeding." Transfusion 2023. Leeper CM et al. "Whole Blood for Resuscitation of Hemorrhagic Shock in Trauma (STORHM)." JAMA Surg 2023;158:532-540.', _context:'Modern blood banking separates whole blood into components (pRBC, FFP, platelets), but military experience in Iraq/Afghanistan showed whole blood may be superior for massive hemorrhage. Whole blood provides all components in physiologic ratios with less citrate and dilution. STORHM proved feasibility in civilian trauma. Multiple large RCTs are now underway—this could fundamentally change trauma resuscitation.'},
  ],
  2: [
    {q:'What did the RECOVERY trial show about dexamethasone in COVID-19?', a:'Dexamethasone 6mg daily for 10 days reduced 28-day mortality in patients requiring oxygen (NNT=25 for supplemental O2, NNT=8 for mechanical ventilation). No benefit if not hypoxic.', _article:'RECOVERY Collaborative Group. "Dexamethasone in Hospitalized Patients with Covid-19." NEJM 2021;384:693-704.', _context:'RECOVERY was the most impactful COVID-19 therapeutic trial—a massive adaptive platform trial in the UK. Among 6425 patients, dexamethasone reduced mortality by one-third in ventilated patients and one-fifth in those on supplemental O2. Crucially, NO benefit in patients not requiring oxygen. This finding shaped global COVID treatment protocols and demonstrated the power of large pragmatic trials.'},
    {q:'What is the evidence for bougie-first intubation?', a:'Bougie-first approach improved first-pass success in ED intubation (98% vs 87%) compared to stylet. Benefit most pronounced with difficult airway features. Increasingly adopted as default technique.', _article:'Driver BE et al. "Effect of Use of a Bougie vs Endotracheal Tube and Stylet on First-Attempt Intubation Success Among Patients With Difficult Airways Undergoing Emergency Intubation (BEAM)." JAMA 2018;319:2179-2189.', _context:'First-pass intubation success is the most important airway management metric—multiple attempts increase complications exponentially. BEAM randomized 757 ED intubations to bougie-first vs stylet-ETT. The 11% absolute improvement in first-pass success was dramatic. Benefit was greatest in difficult airways (Cormack-Lehane 3-4). Many EDs now use bougie as default rather than rescue device.'},
    {q:'What did the ARISE, ProCESS, and ProMISe trials collectively show about EGDT?', a:'Protocolized early goal-directed therapy (Rivers protocol) was NOT superior to usual care for sepsis. CVP targets, ScvO2 monitoring, and routine central lines are not necessary.', _article:'ProCESS Investigators. NEJM 2014;370:1683-1693. ARISE Investigators. NEJM 2014;371:1496-1506. Mouncey PR et al. NEJM 2015;372:1301-1311 (ProMISe).', _context:'Rivers\' 2001 EGDT trial revolutionized sepsis management with protocolized CVP, MAP, and ScvO2 targets. But three large RCTs (ProCESS, ARISE, ProMISe) involving 4200+ patients found no benefit of this rigid protocol over good clinical care. The key insight: the original EGDT trial\'s control group received substandard care. When the standard of care improved, the protocol added nothing. Central lines and ScvO2 catheters were unnecessary.'},
    {q:'What is the latest evidence on calcium in cardiac arrest?', a:'Routine calcium in cardiac arrest did not improve survival. May be harmful. Reserve for documented hypocalcemia, hyperkalemia, or calcium channel blocker toxicity.', _article:'Penketh J et al. "Calcium Chloride during Adult Non-Traumatic Cardiac Arrest: A Pragmatic Randomized Trial (PARAMEDIC-3)." Resuscitation 2023.', _context:'Calcium has been used empirically in cardiac arrest for decades despite no evidence. PARAMEDIC-3 was the first large RCT to address this, randomizing patients in the UK to calcium vs placebo during OHCA. No survival benefit, with a trend toward harm. This supports restricting calcium to specific indications (hyperkalemia, hypocalcemia, calcium channel blocker overdose) rather than routine use.'},
    {q:'What does current evidence say about door-to-antibiotic time in sepsis?', a:'Hour-1 bundle is recommended but evidence is mostly observational. Each hour delay associated with ~4% increase in mortality. However, overtriage and inappropriate antibiotics carry their own harms.', _article:'Kumar A et al. "Duration of hypotension before initiation of effective antimicrobial therapy is the critical determinant of survival in human septic shock." Crit Care Med 2006;34:1589-1596. Levy MM et al. "Surviving Sepsis Campaign 2021 Update." Crit Care Med 2021;49:e1063-e1143.', _context:'Kumar\'s landmark 2006 retrospective study of 2731 septic shock patients showed each hour of antibiotic delay increased mortality by ~7.6%. This drove the "hour-1 bundle." However, subsequent studies showed the relationship is less clear in less-sick patients, and overtriage leads to unnecessary broad-spectrum antibiotics contributing to resistance. The balance between speed and accuracy remains an active debate.'},
    {q:'What is the REBEL EM summary on troponin-only pathway for chest pain?', a:'0/1h and 0/2h high-sensitivity troponin algorithms can safely rule out MI with single or two draws. ESC 0/1h algorithm has NPV >99%. Reduces ED length of stay.', _article:'Twerenbold R et al. "0/1-Hour Triage Algorithm for Myocardial Infarction." Circulation 2019;140:1220-1228. Chew DP et al. "A Randomized Trial of a 1-Hour Troponin T Protocol in Suspected ACS (RAPID-TnT)." Circulation 2019;140:1543-1556.', _context:'Traditional ACS rule-out required serial troponins over 3-6 hours plus stress testing. High-sensitivity troponin assays enabled rapid rule-out protocols. The ESC 0/1h algorithm uses hs-cTn at presentation and 1 hour—if both below threshold with low delta, NPV >99.5%. RAPID-TnT randomized patients to 1h vs standard pathway and showed safe, faster discharge. This is transforming ED chest pain management globally.'},
    {q:'What did the ACCOAST trial show about pre-treatment with prasugrel?', a:'Pre-treatment with prasugrel in NSTEMI ACS increased bleeding without reducing ischemic events. Wait for coronary anatomy before giving prasugrel.', _article:'Montalescot G et al. "Pretreatment with Prasugrel in Non-ST-Segment Elevation Acute Coronary Syndromes (ACCOAST)." NEJM 2013;369:999-1010.', _context:'In STEMI, early P2Y12 inhibitor loading is standard. ACCOAST tested whether the same applies to NSTEMI with prasugrel. In 4033 patients, pre-treatment increased major bleeding (HR 1.90) with no reduction in ischemic events. This differs from clopidogrel where pre-treatment has some benefit, highlighting that newer, more potent antiplatelet agents require more cautious timing.'},
    {q:'What is the evidence for esmolol in refractory cardiac arrest?', a:'Observational studies suggest esmolol bolus 500mcg/kg during refractory VF may improve ROSC and survival. Proposed mechanism: reduced myocardial oxygen demand. RCTs needed.', _article:'Driver BE et al. "Use of esmolol after failure of standard cardiopulmonary resuscitation to treat patients with refractory ventricular fibrillation." Resuscitation 2014;85:1337-1341. Lee YH et al. "Comparison of esmolol and epinephrine in refractory VF." Resuscitation 2016;105:150-155.', _context:'Refractory VF (persisting despite 3+ shocks) carries dismal outcomes. The paradox: epinephrine increases myocardial oxygen demand and may perpetuate VF. Esmolol (ultra-short-acting beta-blocker) reduces myocardial O2 demand and may break the VF cycle. Small observational studies showed remarkable ROSC rates. This counterintuitive approach—giving a negative inotrope during arrest—challenges conventional thinking. RCTs are underway.'},
    {q:'What did the EINSTEIN-Jr study show about rivaroxaban in pediatric VTE?', a:'Rivaroxaban body-weight-adjusted dosing was effective and safe in children with acute VTE. Expanding DOAC use from adult to pediatric populations.', _article:'Brandao LR et al. "Safety of Rivaroxaban in Children with Venous Thromboembolism (EINSTEIN-Jr)." NEJM 2020;382:1981-1992.', _context:'DOACs revolutionized adult VTE management but pediatric data lagged. EINSTEIN-Jr studied rivaroxaban in 500 children (0-17 years) with VTE. Body-weight-adjusted dosing achieved similar drug exposure to adults. Low recurrence rate (1%) and low major bleeding (3%). This paved the way for DOAC use in children, reducing the need for LMWH injections and warfarin monitoring.'},
    {q:'What is the current Canadian perspective on ketamine for agitation?', a:'IM ketamine 4-5mg/kg is increasingly used for severe undifferentiated agitation. Faster onset than haloperidol or midazolam. ACEP supports use. Concern: variable intubation rates (0-40% in studies).', _article:'Riddell J et al. "Ketamine as a First-Line Treatment for Severely Agitated ED Patients." Am J Emerg Med 2017;35:1000-1004. Cole JB et al. "A Prospective Study of Ketamine versus Haloperidol for Severe Prehospital Agitation." Clin Toxicol 2016;54:556-562.', _context:'Severe agitation (excited delirium, substance intoxication, psychiatric crisis) is dangerous for patients and staff. Traditional agents (haloperidol, midazolam) have slow IM onset. Ketamine 4-5mg/kg IM works in 2-5 minutes. The controversy: widely variable intubation rates in studies (0-40%), likely reflecting different patient populations and monitoring protocols. Canadian EDs increasingly use it with appropriate monitoring and airway readiness.'},
  ],
  3: [
    {q:'What did the BOX and MOST trials show about post-cardiac arrest care targets?', a:'Higher MAP targets (≥80) did not improve neurological outcomes vs standard targets (≥65). Higher oxygen targets also showed no benefit. Fever prevention remains the key intervention.', _article:'Kjaergaard J et al. "Blood-Pressure Targets in Comatose Survivors of Cardiac Arrest (BOX)." NEJM 2022;387:1456-1466. Eastwood GM et al. "MAP Optimization after Shockable cardiac arrest in the ICU (MOST)." Intensive Care Med 2025.', _context:'Post-cardiac arrest care has evolved rapidly. After TTM2 changed temperature targets, BOX and MOST addressed blood pressure targets. Both large RCTs found that targeting MAP≥80 (vs MAP≥65) did not improve 90-day neurological outcomes. This challenges the assumption that higher blood pressure means better cerebral perfusion in brain-injured patients. Standard MAP≥65 appears sufficient.'},
    {q:'What is the evidence for high-flow nasal cannula vs BiPAP in acute respiratory failure?', a:'HFNC reduced 90-day mortality vs NIV/standard O2 in acute hypoxemic respiratory failure. ROX index >4.88 at 12h predicts HFNC success. May delay intubation if not monitored.', _article:'Frat JP et al. "High-Flow Oxygen through Nasal Cannula in Acute Hypoxemic Respiratory Failure (FLORALI)." NEJM 2015;372:2185-2196.', _context:'HFNC delivers heated, humidified O2 at 30-60 L/min with low-level PEEP (3-5 cmH2O). FLORALI randomized 310 patients with acute hypoxemic respiratory failure. HFNC reduced 90-day mortality vs NIV (especially in PaO2/FiO2 ≤200). The ROX index (SpO2/FiO2/RR) at 2, 6, and 12h helps predict success. Concern: HFNC comfort may mask deterioration and delay necessary intubation.'},
    {q:'What does current evidence say about ED-initiated buprenorphine?', a:'ED-initiated buprenorphine for OUD doubles engagement in addiction treatment at 30 days. Canadian Opioid Guidelines support ED initiation. Micro-dosing protocols allow initiation without full withdrawal.', _article:'D\'Onofrio G et al. "Emergency Department-Initiated Buprenorphine/Naloxone Treatment for Opioid Dependence." JAMA 2015;313:1636-1644. Herring AA et al. "Rapid Buprenorphine Micro-Dosing Protocol." J Addict Med 2021.', _context:'The opioid crisis demands ED involvement in treatment. D\'Onofrio\'s landmark RCT showed ED-initiated buprenorphine with referral doubled engagement in addiction treatment at 30 days (78% vs 37%). Micro-dosing protocols (small escalating doses overlapping with opioid use) eliminate the need for full withdrawal before induction. This is a paradigm shift: the ED as a critical touchpoint for OUD treatment, not just overdose reversal.'},
    {q:'What is the ENLS approach to neurocritical emergencies?', a:'Emergency Neurological Life Support protocols provide time-sensitive interventions for status epilepticus, stroke, ICH, SAH, TBI, spinal cord injury, and meningitis. Focus on preventing secondary brain injury.', _article:'Neurocritical Care Society. "Emergency Neurological Life Support (ENLS) Protocols." Neurocrit Care 2019;31(Suppl 1):S1-S206.', _context:'ENLS is the neurocritical care equivalent of ACLS—standardized protocols for neurological emergencies. Developed by the Neurocritical Care Society, it covers the first critical hours of management. Key principles: time-sensitive interventions (tPA window, SE treatment), aggressive prevention of secondary injury (avoid hypotension, hypoxia, hyperthermia, hyperglycemia), and early goal-directed protocols. Increasingly integrated into EM residency training.'},
    {q:'What is the evidence on POCUS for aortic dissection?', a:'Bedside echo can detect proximal dissection findings: intimal flap, AI, pericardial effusion. Sensitivity ~80-90% for Type A. Cannot rule out dissection alone. D-dimer <500 has high NPV. CTA remains gold standard.', _article:'Taylor RA et al. "Point-of-Care Focused Cardiac Ultrasound for Assessment of Thoracic Aortic Dimensions." Acad Emerg Med 2012. Bossone E et al. "Aortic dissection: Diagnosis and management." Lancet 2015.', _context:'Aortic dissection is a time-critical diagnosis. POCUS can show indirect signs (aortic root dilation, intimal flap in proximal aorta, pericardial effusion, AI) with ~80-90% sensitivity for Type A. However, a negative POCUS cannot rule out dissection. The ADD-RS score combined with D-dimer <500 ng/mL has emerging evidence for ruling out dissection in low-risk patients. CTA remains definitive.'},
    {q:'What are the highlights of the 2023 AHA cardiac arrest guidelines update?', a:'Double sequential defibrillation lacks sufficient evidence. IV/IO epinephrine within first 5 min for non-shockable rhythms. Early cath lab for STEMI + arrest. Avoid hyperoxia post-ROSC. Prognosticate at ≥72h.', _article:'Panchal AR et al. "2023 American Heart Association Focused Update on Adult Advanced Cardiovascular Life Support." Circulation 2024;149:e254-e273.', _context:'AHA updates ACLS guidelines based on ILCOR evidence reviews. Key 2023 changes: double sequential defibrillation (using 2 defibrillators simultaneously for refractory VF) was NOT recommended due to insufficient evidence despite growing anecdotal use. Early epi (<5min) emphasized for non-shockable rhythms based on PARAMEDIC-2 subanalysis. Post-arrest: avoid hyperoxia (target SpO2 92-98%), maintain normothermia, delay prognostication until ≥72h to avoid premature withdrawal.'},
    {q:'What did the REDUCE trial show about prophylactic IVC filters in trauma?', a:'Prophylactic IVC filters in high-risk trauma patients did NOT reduce PE or mortality compared to pharmacologic prophylaxis alone.', _article:'Ho KM et al. "A Randomized Trial of Prophylactic IVC Filters for Major Trauma (REDUCE)." Annals of Surgery 2019.', _context:'IVC filters were widely placed prophylactically in trauma patients who couldn\'t receive anticoagulation. REDUCE randomized high-risk trauma patients to prophylactic IVC filter + pharmacologic prophylaxis vs pharmacologic prophylaxis alone. No reduction in PE or mortality with filters. Combined with concerns about filter complications (migration, IVC penetration, retrieval difficulties), this supports avoiding routine prophylactic filters.'},
    {q:'What is the latest on point-of-care coagulation testing in trauma?', a:'Viscoelastic testing (TEG/ROTEM) enables goal-directed transfusion. ITACTIC trial showed VHA-guided resuscitation did not reduce mortality but reduced blood product waste.', _article:'Baksaas-Aasen K et al. "Viscoelastic haemostatic assay augmented protocols for major trauma haemorrhage (ITACTIC)." Intensive Care Med 2021;47:49-59.', _context:'Standard coagulation tests (PT/INR, PTT, fibrinogen) take 30-60 minutes and poorly reflect acute coagulopathy of trauma. Viscoelastic hemostatic assays (TEG/ROTEM) provide results in 5-10 minutes and show the full coagulation cascade. ITACTIC (396 patients) showed VHA-guided transfusion didn\'t reduce mortality but used fewer blood products. VHA is increasingly standard in major trauma centers for targeted component therapy.'},
    {q:'What is the evidence for IV lidocaine as an ED analgesic?', a:'1.5mg/kg IV lidocaine is effective for renal colic and other acute pain. Non-inferior to morphine in some studies. Opioid-sparing. Contraindicated in heart block, liver disease. Duration ~45min.', _article:'Soleimanpour H et al. "Effectiveness of IV lidocaine versus IV morphine for patients with renal colic." BMC Urol 2012;12:13. Motov S et al. "Intravenous Lidocaine for Acute Pain in the Emergency Department." Ann Emerg Med 2018;71:e80.', _context:'IV lidocaine as an analgesic is well-established in anesthesia but emerging in EM. Multiple RCTs show 1.5mg/kg IV over 10 minutes is effective for renal colic, acute abdominal pain, and other conditions. Non-inferior to morphine in several studies. Mechanism: sodium channel blockade reducing peripheral and central sensitization. Growing adoption in Canadian EDs as part of opioid-sparing multimodal analgesia. Duration is short (~45min) so may need repeat dosing.'},
    {q:'What did the PREPAREICU trial show about stress ulcer prophylaxis?', a:'PPI reduced clinically important GI bleeding but no mortality benefit. Risk of C. difficile. Supports targeted prophylaxis in high-risk patients rather than universal use.', _article:'Granholm A et al. "Pantoprazole or Placebo for Stress Ulcer Prophylaxis (PREPAREICU)." Lancet 2024.', _context:'Stress ulcer prophylaxis with PPIs has been routine in ICU patients despite evolving evidence. SUP-ICU (2018) showed no mortality benefit. PREPAREICU confirmed: PPIs reduce GI bleeding but don\'t improve survival, and increase C. difficile risk. The field is moving toward targeted prophylaxis (coagulopathy, mechanical ventilation >48h, high-dose steroids) rather than universal PPI use.'},
  ],
  4: [
    {q:'What is the Canadian approach to safe opioid prescribing from the ED?', a:'CAEP 2022 guidelines: ≤3-day supply for acute pain, avoid ER formulations, co-prescribe naloxone if risk factors, check PMP, avoid prescribing for chronic pain from ED.', _article:'Dong K et al. "CAEP Position Statement on Opioid Prescribing." CJEM 2022;24:S47-S58.', _context:'Canada has one of the highest per-capita opioid prescription rates globally. CAEP developed evidence-based guidelines to reduce ED contribution to opioid harms. Key principles: ≤3-day supply for acute pain, avoid long-acting formulations, always check the prescription monitoring program, co-prescribe naloxone for at-risk patients, never initiate chronic opioid therapy from the ED. Coupled with NSAID/acetaminophen first-line and multimodal approaches.'},
    {q:'What is the evidence for delayed sequence intubation (DSI)?', a:'Ketamine 1-1.5mg/kg to achieve dissociation, then preoxygenate for 3 minutes, then paralytic for intubation. Improves pre-oxygenation in patients who cannot tolerate standard preoxygenation.', _article:'Weingart SD et al. "Delayed Sequence Intubation: A Prospective Observational Study." Ann Emerg Med 2015;65:349-355.', _context:'Some patients (agitated, delirious, hypoxic) cannot tolerate preoxygenation attempts—they fight the mask/HFNC. DSI uses ketamine\'s dissociative properties to make the patient cooperative for 3 minutes of preoxygenation BEFORE giving the paralytic. Weingart\'s prospective study showed median SpO2 improved from 89% to 99% pre-intubation. It\'s not a new technique per se—it\'s a strategic reordering of the RSI sequence for specific patients.'},
    {q:'What did the COACT trial show about immediate angiography post-cardiac arrest without STEMI?', a:'No benefit of immediate coronary angiography vs delayed in comatose OHCA survivors without STEMI. Reserve immediate cath lab for obvious STEMI or high suspicion.', _article:'Lemkes JJ et al. "Coronary Angiography after Cardiac Arrest without ST-Segment Elevation (COACT)." NEJM 2019;380:1397-1407.', _context:'Post-arrest STEMI patients clearly benefit from immediate cath lab activation. But many OHCA patients have no ST changes on ECG—should they also get immediate angiography? COACT randomized 552 patients and found no benefit of immediate vs delayed angiography. This was practice-changing: it allows focus on post-arrest ICU care (temperature management, neuroprognostication) without rushing to the cath lab for non-STEMI patients.'},
    {q:'What is the latest evidence on geriatric-specific resuscitation considerations?', a:'Frailty assessment (CFS) is more predictive than age alone. Higher complication rates with intubation. Lower thresholds for CT imaging. Polypharmacy review essential. Rib fractures carry 5-10% mortality.', _article:'Ibitoye SE et al. "Geriatric Emergency Medicine: Key Principles." Emerg Med J 2021;38:301-307. Ringer T et al. "Frailty in the Emergency Department." Can Geriatr J 2020;23:271-278.', _context:'Geriatric patients represent an increasing proportion of ED visits with unique physiology and complexity. Key insights from recent evidence: frailty (measured by Clinical Frailty Scale) predicts outcomes better than chronological age; intubation carries higher complication rates (consider NIV first); CT thresholds should be lower (occult injuries common); polypharmacy causes 10-15% of ED visits in elderly; rib fractures that seem minor can cause respiratory failure and death (5-10% mortality in elderly).'},
    {q:'What is the STONE study about in terms of kidney stone management?', a:'Medical expulsive therapy (tamsulosin) benefit is limited to stones 5-10mm distal ureteral. SUSPEND trial showed no overall benefit. NSAIDs are first-line for pain. CT low-dose protocol reduces radiation.', _article:'Furyk JS et al. "Distal Ureteric Stones and Tamsulosin (STONE)." Ann Emerg Med 2016;67:86-95. Pickard R et al. "Medical Expulsive Therapy in Adults with Ureteric Colic (SUSPEND)." Lancet 2015;386:341-349.', _context:'MET with tamsulosin for kidney stones has been debated for years. SUSPEND (1167 patients) found no overall benefit for tamsulosin. STONE found benefit limited to distal ureteral stones 5-10mm. Most stones <5mm pass spontaneously. For pain: NSAIDs (ketorolac) are first-line, superior to opioids. Low-dose CT protocols reduce radiation by ~75% with maintained diagnostic accuracy. The shift is toward less intervention and better pain management.'},
    {q:'What is the evidence for mechanical CPR devices?', a:'PARAMEDIC (LUCAS) and CIRC (AutoPulse) trials showed no survival benefit over manual CPR. Useful for prolonged CPR, transport, cath lab, limited personnel.', _article:'Perkins GD et al. "Mechanical versus manual chest compression for out-of-hospital cardiac arrest (PARAMEDIC)." Lancet 2015;385:947-955. Wik L et al. "Manual vs. Integrated Automatic Load-Distributing Band CPR (CIRC)." Resuscitation 2014;85:741-748.', _context:'Mechanical CPR devices (LUCAS, AutoPulse) deliver consistent compressions without fatigue. Despite theoretical advantages, two large RCTs showed no survival benefit over quality manual CPR. PARAMEDIC (4471 patients, LUCAS) and CIRC (4753 patients, AutoPulse) both found equivalent outcomes. Key takeaway: technology cannot replace quality. Devices are useful when manual CPR is impractical (transport, cath lab, prolonged resuscitation, limited personnel) but are not superior.'},
    {q:'What is the latest on ECPR (extracorporeal CPR)?', a:'ARREST trial: ECPR improved survival to discharge in refractory shockable OHCA (43% vs 7%). Requires specialized centers and rapid deployment. Patient selection is critical.', _article:'Yannopoulos D et al. "Advanced Reperfusion Strategies for Patients with Out-of-Hospital Cardiac Arrest and Refractory Ventricular Fibrillation (ARREST)." Lancet 2020;396:1807-1816.', _context:'ECPR places patients in cardiac arrest on ECMO to restore perfusion while the underlying cause is treated. ARREST was a landmark RCT showing dramatic survival benefit (43% vs 7%) in refractory shockable OHCA. However: this requires massive infrastructure (perfusionists, ECMO equipment, cath lab), rapid deployment (<60min from arrest), and strict patient selection (witnessed arrest, initial shockable rhythm, age <70, minimal no-flow time). Not generalizable to all centers.'},
    {q:'What does the evidence say about DOAC reversal in ICH?', a:'Andexanet alfa for anti-Xa agents showed improved hemostasis in ANNEXA-4. 4-factor PCC 50U/kg is alternative. Idarucizumab for dabigatran. Activated charcoal within 2h of ingestion.', _article:'Connolly SJ et al. "Full Study Report of Andexanet Alfa for Bleeding Associated with Factor Xa Inhibitors (ANNEXA-4)." NEJM 2019;380:1326-1335. Pollack CV et al. "Idarucizumab for Dabigatran Reversal (RE-VERSE AD)." NEJM 2017;377:431-441.', _context:'DOACs now outnumber warfarin prescriptions, making DOAC-associated bleeding a growing ED challenge. For dabigatran: idarucizumab (Praxbind) 5g IV provides complete reversal in minutes (RE-VERSE AD). For anti-Xa agents (rivaroxaban, apixaban): andexanet alfa (ANNEXA-4) showed 82% hemostatic efficacy but carries thrombotic risk and costs ~$25,000/dose. 4-factor PCC 50U/kg is a practical alternative at ~$5,000. Activated charcoal if within 2h of last dose.'},
    {q:'What is the evidence for phenylephrine vs norepinephrine in septic shock?', a:'Norepinephrine is first-line (alpha + beta). Phenylephrine (pure alpha) may worsen cardiac output. Dopamine increases arrhythmias vs norepi. Vasopressin 0.03U/min as second line.', _article:'De Backer D et al. "Comparison of Dopamine and Norepinephrine in the Treatment of Shock (SOAP-II)." NEJM 2010;362:779-789. Russell JA et al. "Vasopressin versus Norepinephrine Infusion in Patients with Septic Shock (VASST)." NEJM 2008;358:877-887.', _context:'Vasopressor selection in septic shock has been refined over decades. SOAP-II (1679 patients) showed dopamine increased arrhythmias with no survival benefit vs norepinephrine, establishing norepi as first-line. VASST showed low-dose vasopressin (0.03 U/min) reduces catecholamine requirements and may benefit less-severe septic shock. Phenylephrine (pure alpha) lacks beta-1 effects and may reduce cardiac output. Current evidence strongly supports norepinephrine first, vasopressin second.'},
    {q:'What is the current approach to acute atrial fibrillation in the ED?', a:'Canadian CAEP: rate control first if >48h or unknown. Rhythm control if <48h. Procainamide + cardioversion = 96% conversion (RAFF-2). Ottawa Aggressive Protocol is safe. DOAC for stroke prophylaxis per CHADS-VASc.', _article:'Stiell IG et al. "Electrical versus Pharmacological Cardioversion for ED Patients with Acute Atrial Fibrillation (RAFF-2)." CJEM 2020;22:S1-S2. Scheuermeyer FX et al. "Safety and efficiency of a chest pain-atrial fibrillation protocol." CJEM 2019.', _context:'Acute AF is one of the most common ED presentations. Canada leads in aggressive ED-based rhythm control. RAFF-2 showed procainamide 15mg/kg IV + electrical cardioversion achieves 96% conversion rate. The Ottawa Aggressive Protocol (OAP) demonstrated safety of ED cardioversion with same-day discharge. Key: patients with AF <48h can be safely cardioverted without TEE. DOACs have simplified stroke prophylaxis—apply CHADS₂-VASc score and prescribe from ED if indicated.'},
  ],
  5: [
    {q:'What is the evidence on peripheral norepinephrine safety in the ED?', a:'Peripheral norepinephrine is safe via proximal IV for short-duration use (<24h). Extravasation rates are low and complications rare. VITA trial supports early vasopressor initiation without waiting for central access.', _article:'Tian DH et al. "Safety of Peripheral Administration of Vasopressor Medications: A Systematic Review." Emerg Med Australas 2020;32:220-227. Hylands M et al. "Vasopressin in Septic Shock Trial (VITA)." JAMA 2024.', _context:'Traditional teaching mandated central lines for vasopressors. But central line placement takes time, delays treatment, and carries risks (pneumothorax, infection). Multiple systematic reviews show peripheral norepinephrine via antecubital or proximal IV is safe for <24h with dilute solutions. Extravasation is rare and manageable with phentolamine. This evidence supports early peripheral vasopressor use in the ED while arranging central access. VITA trial results further support early vasopressor initiation.'},
    {q:'What is the current evidence on damage control resuscitation?', a:'Permissive hypotension (SBP 80-90 unless TBI), minimize crystalloid, early balanced blood products (1:1:1), TXA within 3h, calcium supplementation, point-of-care VHA-guided resuscitation.', _article:'Holcomb JB et al. "Transfusion of Plasma, Platelets, and Red Blood Cells in a 1:1:1 vs a 1:1:2 Ratio (PROPPR)." JAMA 2015;313:471-482. CRASH-2 Collaborators. "Effects of tranexamic acid on death and thromboembolic events." Lancet 2010;376:23-32.', _context:'Damage control resuscitation (DCR) evolved from military trauma experience. Traditional resuscitation (aggressive crystalloid, delayed blood products) worsened the "lethal triad" of hypothermia, acidosis, and coagulopathy. DCR reverses this: permissive hypotension (SBP 80-90), minimal crystalloid, early 1:1:1 blood products (PROPPR), TXA within 3h (CRASH-2), and calcium to counter citrate toxicity from transfusion. Point-of-care VHA guides targeted component therapy. This paradigm fundamentally changed trauma resuscitation.'},
    {q:'What is the evidence for the HEART score vs traditional workup for chest pain?', a:'HEART score 0-3 with 2 negative troponins has <1% 30-day MACE. HEART Pathway reduced LOS by 12h and cardiac testing by 12%. Outperforms TIMI and GRACE in ED population.', _article:'Mahler SA et al. "The HEART Pathway randomized trial." Circ Cardiovasc Qual Outcomes 2015;8:195-203. Poldervaart JM et al. "A Clinical Decision Rule for ED Patients With Chest Pain (HEART)." Int J Cardiol 2017;227:865-871.', _context:'The HEART score (History, ECG, Age, Risk factors, Troponin) was specifically designed for ED chest pain, unlike TIMI and GRACE which were derived from ACS-confirmed populations. Validation in 10,000+ ED patients showed HEART 0-3 identifies truly low-risk patients with <1% MACE at 30 days. The HEART Pathway RCT showed it reduces hospital LOS by 12 hours and objective cardiac testing by 12% compared to usual care. Now the most widely used ED chest pain decision tool.'},
    {q:'What is the latest on awake intubation techniques in the ED?', a:'Video laryngoscopy with topicalized airway is feasible in ED. Indications: predicted difficult airway, cervical immobility, airway edema. Ketamine sedation aids tolerance.', _article:'Weingart SD. "Awake Intubation in the ED." EMCrit 2021. Alhomary M et al. "Awake Intubation Techniques: A Systematic Review." Anaesthesia 2018;73:1151-1162.', _context:'Awake intubation is standard in anesthesia for predicted difficult airways but underutilized in EM. Technique: topicalize with atomized lidocaine 4% (supraglottic), lidocaine 2% via nebulizer (infraglottic), oxymetazoline for nasal vasconstriction if nasal route. Ketamine 0.5-1mg/kg provides sedation/analgesia while maintaining respiratory drive and airway reflexes. Video laryngoscopy makes the procedure more feasible for emergency physicians. Growing recognition that RSI is not always the safest choice.'},
    {q:'What does current evidence say about lactate clearance as resuscitation target?', a:'Lactate clearance ≥10-20% over 2-6h associated with improved outcomes in sepsis. ANDROMEDA-SHOCK found peripheral perfusion-guided (CRT) resuscitation non-inferior to lactate-guided.', _article:'Hernandez G et al. "Effect of a Resuscitation Strategy Targeting Peripheral Perfusion Status vs Serum Lactate Levels on 28-Day Mortality Among Patients with Septic Shock (ANDROMEDA-SHOCK)." JAMA 2019;321:654-664.', _context:'Lactate has been the standard resuscitation target in sepsis for decades. But ANDROMEDA-SHOCK (424 patients) showed that targeting peripheral perfusion (capillary refill time <3 seconds) was non-inferior to targeting lactate normalization, with a trend toward less organ dysfunction. CRT is free, instant, and requires no lab. This supports a multimodal approach: lactate trends are useful but should not be the sole target. Clinical assessment (CRT, skin mottling, mental status) is equally valid.'},
    {q:'What is the evidence for IV subdissociative ketamine vs opioids in the ED?', a:'Ketamine 0.3mg/kg IV non-inferior to morphine 0.1mg/kg for acute pain. Higher dysphoria rates but shorter duration. Intranasal ketamine 1mg/kg also effective. No respiratory depression.', _article:'Motov S et al. "Comparison of Intravenous Subdissociative Dose Ketamine to Morphine for Analgesia in the ED (PRIME)." Am J Emerg Med 2019;37:661-667. Shimonovich S et al. "Intranasal ketamine for acute traumatic pain." Clin Ther 2016;38:2008-2018.', _context:'The opioid-sparing movement drove research into alternative analgesics. PRIME (2019) showed SDK 0.3mg/kg IV was non-inferior to morphine 0.1mg/kg for acute pain (renal colic, fractures, abdominal pain). Side effects (dysphoria, dizziness, nausea) are common but resolve in 15-30min. Intranasal route (1mg/kg) is useful when IV access is difficult. Major advantage: no respiratory depression. Ideal for elderly, COPD, and opioid-tolerant patients. Now standard in many Canadian EDs as part of multimodal analgesia.'},
    {q:'What are the key findings from the HALT-IT trial?', a:'TXA did NOT reduce mortality in GI bleeding. Increased VTE events. TXA benefit is limited to traumatic/surgical bleeding, NOT medical GI hemorrhage.', _article:'HALT-IT Trial Collaborators. "Effects of a high-dose 24-h infusion of tranexamic acid on death and thromboembolic events in patients with acute gastrointestinal bleeding." Lancet 2020;395:1927-1936.', _context:'After TXA\'s success in trauma (CRASH-2) and PPH (WOMAN), HALT-IT tested it in GI bleeding—12,009 patients across 15 countries. TXA did NOT reduce mortality but INCREASED venous thromboembolic events. This was a surprising and practice-changing negative result. The mechanism may differ: trauma bleeding involves systemic hyperfibrinolysis, while GI bleeding is primarily from local vascular pathology. TXA\'s benefit appears limited to hyperfibrinolytic states (trauma, surgery, PPH).'},
    {q:'What is the latest on post-intubation hemodynamic collapse?', a:'Common causes: auto-PEEP, loss of sympathetic tone from sedation, tension pneumothorax, reduced preload from positive pressure in hypovolemic patients. Prevention: fluid bolus pre-intubation, push-dose pressors, ketamine induction.', _article:'Heffner AC et al. "Incidence and factors associated with cardiac arrest complicating emergency airway management." Resuscitation 2013;84:1500-1504. Mosier JM et al. "Hemodynamic complications of emergency airway management." Ann Am Thorac Soc 2015;12:467-476.', _context:'Post-intubation cardiovascular collapse occurs in 10-25% of critically ill intubations. Mechanisms: (1) sedatives remove sympathetic compensation in shocked patients; (2) positive pressure ventilation reduces preload in hypovolemic patients; (3) auto-PEEP in asthma/COPD causes dynamic hyperinflation; (4) occult tension pneumothorax. Prevention: volume-load pre-intubation, prepare push-dose vasopressors, use hemodynamically stable induction agents (ketamine), start with low tidal volumes and rates, watch for auto-PEEP (disconnect and observe for passive expiratory flow).'},
    {q:'What is the evidence on clinical decision support tools in the ED?', a:'PECARN, HEART, and Canadian Head CT rules remain gold standard for their domains. AI/ML models show promise but validation gaps. Implementation science shows decision rules are underutilized.', _article:'Kuppermann N et al. "Identification of children at very low risk of clinically-important brain injuries (PECARN)." Lancet 2009;374:1160-1170. Various implementation science studies.', _context:'Clinical decision rules (CDRs) are one of EM\'s greatest contributions to medicine. PECARN (pediatric head CT), Ottawa Ankle, Canadian C-spine, Canadian CT Head, HEART score—all validated to safely reduce unnecessary testing. Yet implementation remains suboptimal (40-60% adoption). AI/ML models show promise for improving prediction but face challenges: black-box nature, dataset bias, validation across populations, regulatory hurdles. The future likely combines validated CDRs with AI augmentation, integrated into EHR workflows.'},
    {q:'What is the current evidence for prehospital plasma in trauma?', a:'Prehospital thawed plasma reduced 30-day mortality in air-transported trauma (23.2% vs 33%). No benefit in ground transport (short transport times). Benefit requires sufficient transport time for intervention.', _article:'Sperry JL et al. "Prehospital Plasma during Air Medical Transport in Trauma Patients at Risk for Hemorrhagic Shock (PAMPer)." NEJM 2018;379:315-326. Moore HB et al. "Plasma-first Resuscitation to Treat Haemorrhagic Shock during Emergency Ground Transportation (COMBAT)." Lancet Haematol 2018;5:e386-e394.', _context:'Starting blood product resuscitation before hospital arrival could save lives by addressing coagulopathy earlier. PAMPer (501 air-transported patients) showed striking mortality benefit with prehospital thawed plasma (23.2% vs 33%). But COMBAT (65 ground-transported patients) showed no benefit. The difference: air transport is longer, giving plasma time to work. This has implications for rural/remote trauma care where transport times are prolonged. Prehospital plasma programs are expanding, especially in rural Canada and air medical systems.'},
  ]
};

function genERQuestion(level) {
  const tier = Math.min(5, Math.max(0, Math.floor(level / 10)));
  const questions = ER_QUESTIONS[tier] || ER_QUESTIONS[0];
  return pick(questions);
}

function genERResearch(level) {
  const tier = Math.min(5, Math.max(0, Math.floor(level / 10)));
  const questions = ER_RESEARCH[tier] || ER_RESEARCH[0];
  const q = pick(questions);
  return { q: q.q, a: q.a, _article: q._article, _context: q._context };
}

function genNewWord(level) {
  const grade = Math.min(5, Math.max(0, Math.floor(level / 10)));
  const words = NEW_WORDS[grade] || NEW_WORDS[0];
  const w = pick(words);
  return { q: `What does "${w.w}" mean?`, a: w.d, _sentence: w.s, _word: w.w, _newWord: w.w };
}

// Definitions and example sentences for the seeded study words.
// Used by genWordStudy so the answer screen shows the meaning instead of "Check with Dad".
// Keyed by lowercase word. Free to add to over time.
const STUDY_WORD_DEFS = {
  accomplish:{d:'to successfully do something',s:'I worked hard to accomplish my goal of reading 20 books.'},
  combination:{d:'two or more things put together',s:'Peanut butter and jelly is a great combination.'},
  crucial:{d:'extremely important',s:'Wearing a helmet is crucial when riding a bike.'},
  duplicate:{d:'an exact copy',s:'I made a duplicate of my house key in case I lost mine.'},
  emerge:{d:'to come out into view',s:'The sun began to emerge from behind the clouds.'},
  independent:{d:'not needing help from others',s:'She is independent and can tie her own shoes.'},
  overcome:{d:'to deal with and beat a problem',s:'He overcame his fear of swimming.'},
  peculiar:{d:'strange or unusual',s:'There was a peculiar smell coming from the fridge.'},
  perplex:{d:'to confuse someone',s:'The tricky puzzle began to perplex me.'},
  sparse:{d:'not much; thinly spread out',s:'The garden had only sparse patches of grass.'},

  beckon:{d:'to signal someone to come closer',s:'She beckoned me with a wave of her hand.'},
  bestow:{d:'to give something as a gift or honor',s:'The king will bestow a medal on the brave knight.'},
  challenge:{d:'a difficult task that tests you',s:'Climbing the mountain was a real challenge.'},
  decrease:{d:'to become smaller or less',s:'The temperature began to decrease after sunset.'},
  essential:{d:'completely necessary',s:'Water is essential for life.'},
  gigantic:{d:'extremely large',s:'The dinosaur footprint was gigantic.'},
  intently:{d:'with very focused attention',s:'He listened intently to the directions.'},
  modest:{d:'not showing off; humble',s:'Even after winning, she stayed modest.'},
  resemble:{d:'to look like something else',s:'Puppies often resemble their parents.'},
  solemn:{d:'very serious',s:'The ceremony had a solemn mood.'},

  accurate:{d:'exactly right; correct',s:'The clock keeps accurate time.'},
  culture:{d:'the customs and beliefs of a group of people',s:'We learned about Japanese culture in school.'},
  distract:{d:'to take attention away from something',s:'Loud noises distract me from reading.'},
  frequent:{d:'happening often',s:'He is a frequent visitor to the library.'},
  hesitate:{d:'to pause before doing something',s:"Don't hesitate to ask for help."},
  infuriate:{d:'to make someone very angry',s:'It would infuriate Dad if we tracked mud inside.'},
  population:{d:'the number of people or animals living somewhere',s:'The population of our town is small.'},
  realistic:{d:'showing things as they really are; sensible',s:'Set a realistic goal you can actually reach.'},
  resource:{d:'something useful that you can use',s:'Books are a great resource for learning.'},
  thrive:{d:'to grow strong and do well',s:'Plants thrive in warm sunshine.'},

  assure:{d:'to tell someone something is definitely true',s:'I assure you everything will be okay.'},
  comprehend:{d:'to understand something fully',s:'It is hard to comprehend how far away stars are.'},
  establish:{d:'to set up or start something firmly',s:'They will establish a new soccer team this fall.'},
  exaggerate:{d:'to describe something as bigger than it really is',s:"Don't exaggerate — it was only a small puddle."},
  ignorant:{d:'not knowing about something',s:'I was ignorant of the rules until she explained them.'},
  immense:{d:'very, very large',s:'The ocean is immense.'},
  ordeal:{d:'a very difficult or painful experience',s:'Waiting in line for hours was an ordeal.'},
  strategy:{d:'a plan for reaching a goal',s:"Our team's strategy was to pass the ball quickly."},
  summon:{d:'to call or send for someone',s:"The teacher will summon us when it's time."},
  taunt:{d:'to tease someone in a mean way',s:"It's not kind to taunt your little brother."},

  achievement:{d:'something important you have done',s:'Winning the spelling bee was a great achievement.'},
  compose:{d:'to put together or create something',s:'She will compose a new song.'},
  extraordinary:{d:'very unusual and impressive',s:'The magician did an extraordinary trick.'},
  gape:{d:'to stare with your mouth open in surprise',s:'We could only gape at the giant rocket.'},
  gleeful:{d:'full of joy; very happy',s:'The gleeful puppy ran in circles.'},
  identify:{d:'to recognize what something is',s:'Can you identify this bird?'},
  persuade:{d:'to convince someone to do something',s:'I tried to persuade my parents to get a dog.'},
  predict:{d:'to say what will happen next',s:'Can you predict the weather tomorrow?'},
  tolerate:{d:'to put up with something',s:'I can tolerate the cold for a short time.'},
  vague:{d:'not clear or detailed',s:'His directions were too vague to follow.'},

  blurt:{d:'to say something suddenly without thinking',s:"Don't blurt out the answer — let others guess."},
  criticize:{d:'to say what is wrong about something',s:"It's easy to criticize, but harder to fix things yourself."},
  flimsy:{d:'thin and easily broken; weak',s:'The flimsy paper umbrella tore in the wind.'},
  fortunate:{d:'lucky',s:'We were fortunate to find shelter before the rain.'},
  illuminate:{d:'to light something up',s:'The lamp will illuminate the dark hallway.'},
  intend:{d:'to plan to do something',s:'I intend to finish my homework tonight.'},
  mimic:{d:'to copy someone or something',s:'Parrots can mimic human voices.'},
  ridicule:{d:'to make fun of someone in a mean way',s:"Don't ridicule others for being different."},
  trait:{d:'a feature or quality someone has',s:'Kindness is one of her best traits.'},
  utter:{d:'to say something out loud',s:"He didn't utter a single word."},

  adjust:{d:'to change something so it fits better',s:'Please adjust the seat before driving.'},
  approve:{d:'to agree that something is okay',s:'My teacher will approve our project idea.'},
  conduct:{d:'to lead or carry out something',s:'The scientist will conduct an experiment.'},
  conflict:{d:'a fight or strong disagreement',s:'There was a conflict between the two teams.'},
  equivalent:{d:'equal in value or amount',s:'A dime is equivalent to ten pennies.'},
  likely:{d:'probably going to happen',s:'It is likely to rain this afternoon.'},
  neglect:{d:'to fail to take care of something',s:"Don't neglect to water the plants."},
  seldom:{d:'not often; rarely',s:'We seldom eat dessert before dinner.'},
  significant:{d:'very important or large',s:'There was a significant difference in their scores.'},
  vital:{d:'extremely important',s:'Sleep is vital for your health.'},

  claim:{d:'to say something is true, or to take ownership',s:'She did not claim to know the answer.'},
  context:{d:'the situation around something that helps you understand it',s:'The context of the story made the joke funny.'},
  debris:{d:'scattered pieces left after something is broken',s:'After the storm, debris covered the yard.'},
  eerie:{d:'strange in a scary way',s:'The eerie silence in the empty house gave me chills.'},
  graphic:{d:'a clear visual; or showing strong detail',s:'The graphic novel had bright illustrations.'},
  investigate:{d:'to look into something carefully to find the truth',s:'The detective will investigate the case.'},
  irregular:{d:'not normal or even',s:'The path was bumpy and irregular.'},
  rustle:{d:'a soft crackling sound',s:'We heard a rustle of leaves in the wind.'},
  scrawny:{d:'very thin and weak-looking',s:'The scrawny kitten needed food.'},
  wage:{d:'pay for work, or to carry on a battle',s:'Knights wage war for their kingdoms.'},

  affect:{d:'to cause a change in something',s:'Cold weather can affect your mood.'},
  despair:{d:'complete loss of hope',s:'He felt despair after failing the test.'},
  detect:{d:'to notice or discover something',s:'Dogs can detect smells we cannot.'},
  external:{d:'outside; on the outer side',s:'The external walls of the house need paint.'},
  gleam:{d:'a soft glow of light',s:'I saw a gleam of moonlight on the water.'},
  internal:{d:'inside; on the inner side',s:'Internal organs are inside your body.'},
  peril:{d:'serious danger',s:'The ship was in peril during the storm.'},
  restrict:{d:'to limit something',s:'Please restrict your screen time to one hour.'},
  secure:{d:'safe and protected; or to fasten tightly',s:'Make sure the door is secure before bed.'},
  summary:{d:'a short version of something',s:'Give me a summary of the story in two sentences.'},

  coax:{d:'to gently persuade someone',s:'She had to coax the cat out from under the bed.'},
  enhance:{d:'to make better',s:'Adding spices can enhance the flavor of the soup.'},
  exhibit:{d:'to show something publicly',s:'The museum will exhibit dinosaur bones.'},
  familiar:{d:'well-known or easily recognized',s:'Her face looked familiar to me.'},
  ferocious:{d:'fierce and dangerous',s:'The ferocious tiger growled in the jungle.'},
  murky:{d:'dark and cloudy, hard to see through',s:'The pond water was too murky to see the bottom.'},
  outcome:{d:'the final result of something',s:'We waited for the outcome of the game.'},
  restrain:{d:'to hold back or control',s:'Please restrain the dog while guests come in.'},
  sorrowful:{d:'very sad',s:'She gave a sorrowful smile after losing the race.'},
  sympathy:{d:"caring about someone's troubles",s:'I felt sympathy for my friend when she was sick.'},

  appropriate:{d:'right for the situation',s:'Wear appropriate clothes for the cold weather.'},
  approximate:{d:'close to but not exact',s:'The approximate time is around three o’clock.'},
  conclude:{d:'to bring something to an end, or to decide based on facts',s:'She will conclude the story tomorrow.'},
  erupt:{d:'to burst out suddenly',s:'The volcano could erupt at any moment.'},
  grim:{d:'very serious or gloomy',s:'He had a grim look on his face after the bad news.'},
  imitate:{d:'to copy how someone acts or speaks',s:'Little kids often imitate their older siblings.'},
  insist:{d:'to demand strongly',s:'I insist that you wear a coat today.'},
  sneer:{d:'to show scorn with your face or voice',s:'He sneered at the silly idea.'},
  tuft:{d:'a small bunch of hair or grass sticking up',s:"A tuft of feathers stood on the bird's head."},
  unravel:{d:'to come apart, like a knot or sweater',s:'Her scarf began to unravel at the edge.'},

  aggressive:{d:'ready to attack or argue',s:'The aggressive dog growled at us.'},
  anxious:{d:'worried or nervous',s:'She was anxious about the big test.'},
  bewildered:{d:'confused and unsure',s:'I was bewildered by the strange map.'},
  generosity:{d:'the quality of giving freely',s:'Her generosity made everyone feel welcome.'},
  insight:{d:'a clear understanding of something',s:'His insight helped solve the puzzle.'},
  pitiful:{d:'causing a feeling of pity; sad-looking',s:'The pitiful puppy whined in the rain.'},
  primary:{d:'most important; first',s:'Our primary goal is to be safe.'},
  sincere:{d:'honest and truly meant',s:'She gave a sincere apology.'},
  sluggish:{d:'slow-moving and tired',s:'I feel sluggish after a big lunch.'},
  yearn:{d:'to want something very much',s:'He yearned to see his grandparents again.'},

  cringe:{d:'to shrink back in fear or embarrassment',s:'I cringed at the bad joke.'},
  dismay:{d:'a feeling of shock and disappointment',s:'To my dismay, the cookies were burnt.'},
  evidence:{d:'facts that show something is true',s:'The wet umbrella was evidence that it had rained.'},
  express:{d:'to show your thoughts or feelings',s:'She used art to express her ideas.'},
  hoist:{d:'to lift something heavy',s:'Two people had to hoist the flag up the pole.'},
  humiliate:{d:'to embarrass someone badly',s:"Please don't humiliate me in front of my friends."},
  practical:{d:'useful and sensible',s:'Boots are practical for snowy days.'},
  puny:{d:'small and weak',s:'The puny seedling barely poked out of the dirt.'},
  seep:{d:'to leak slowly',s:'Water can seep through tiny cracks.'},
  wistful:{d:'thinking with a touch of sadness',s:'She gave a wistful look at her old toys.'},

  analyze:{d:'to study carefully to understand',s:'Scientists analyze data to find answers.'},
  assume:{d:'to believe something is true without proof',s:"Don't assume you know the answer before reading the question."},
  devour:{d:'to eat very hungrily',s:"He'll devour the pizza in seconds."},
  envious:{d:'wanting what someone else has; jealous',s:'I was envious of his new bike.'},
  influence:{d:'the power to affect others',s:'Friends can have a big influence on your choices.'},
  prohibit:{d:'to forbid; not allow',s:'The signs prohibit running near the pool.'},
  pry:{d:'to use force to lift or pull apart, or to be nosy',s:'We had to pry the lid off the jar.'},
  recall:{d:'to remember something',s:'Can you recall what you ate for breakfast?'},
  regret:{d:'to feel sorry about something you did',s:'I regret not studying for the quiz.'},
  wring:{d:'to twist tightly to squeeze out water',s:'Please wring out the wet towel.'},

  confide:{d:'to share a secret with someone you trust',s:'I confide my worries to my best friend.'},
  dread:{d:'to feel great fear about something coming',s:'I dread the long car ride.'},
  glimpse:{d:'a quick look',s:'I caught a glimpse of the deer before it ran away.'},
  glisten:{d:'to shine with reflected light',s:"Raindrops glisten on the spider's web."},
  isolate:{d:'to keep apart from others',s:'The sick patient was isolated so others would not get sick.'},
  option:{d:'a choice',s:'You have the option to play outside or read.'},
  passage:{d:'a short part of a book, or a hallway',s:'Read the passage carefully before answering.'},
  smirk:{d:'a smug little smile',s:'He had a smirk after winning the argument.'},
  vast:{d:'extremely large; huge',s:'The vast ocean stretched as far as I could see.'},
  visual:{d:'relating to sight; what you can see',s:'A map is a visual tool for finding places.'}
};

function genWordStudy(childId) {
  const words = getStudyWords(childId);
  if (words.length === 0) return null;
  const w = pickWord('study_' + childId, words);
  if (childGrade(childId) <= 2) {
    // Beginning readers: show word in big letters, they read it aloud
    return { q: w, a: w, _displayWord: w.toUpperCase(), _wordStudyBigWord: true, _customWord: w };
  }
  // Older kids: word study is about meaning. Definition sources, in order:
  // built-in STUDY_WORD_DEFS, cached/live AI lookup, fallback prompt.
  const def = lookupDefinition(w);
  if (def) {
    return { q: `What does "${w}" mean?`, a: def.d, _sentence: def.s, _customWord: w };
  }
  if (CFG.aiEndpoint) {
    const q = { q: `What does "${w}" mean?`, a: '(Looking up definition…)', _customWord: w, _aiPending: true };
    requestAIDefinition(w, q);
    return q;
  }
  return { q: `What does "${w}" mean?`, a: `(Check with a grown-up for the meaning of "${w}")`, _customWord: w };
}

function genSpelling(childId) {
  const words = getSpellingWords(childId);
  if (words.length === 0) return null;
  const w = pickWord('spelling_' + childId, words);
  return { q: `Spell the word: "${w}"`, a: w.toUpperCase().split('').join(' - '), _customWord: w, _isSpelling: true };
}

// Sentence starters for grammar
const GRAMMAR_FIX = {
  1: [
    {q:'Fix: "i like dogs"', a:'I like dogs.'},
    {q:'Fix: "she run fast"', a:'She runs fast.'},
    {q:'Fix: "the cat is big it is black"', a:'The cat is big. It is black.'},
    {q:'What punctuation ends a question?', a:'A question mark (?)'},
    {q:'Fix: "him went to school"', a:'He went to school.'},
    {q:'Fix: "we has two cats"', a:'We have two cats.'},
    {q:'Fix: "her is my friend"', a:'She is my friend.'},
    {q:'Fix: "the dog runned away"', a:'The dog ran away.'},
    {q:'Fix: "i goed to the store"', a:'I went to the store.'},
    {q:'Fix: "them are playing"', a:'They are playing.'},
    {q:'Fix: "he dont like it"', a:'He doesn\'t like it.'},
    {q:'What punctuation ends a sentence?', a:'A period (.)'},
  ],
  2: [
    {q:'Fix: "their going to the park"', a:'They\'re going to the park.'},
    {q:'Fix: "me and him went outside"', a:'He and I went outside.'},
    {q:'What is a noun?', a:'A person, place, or thing'},
    {q:'What is a verb?', a:'An action word (something you do)'},
    {q:'Fix: "the dogs bone was big"', a:'The dog\'s bone was big.'},
    {q:'Fix: "yesterday i go to school"', a:'Yesterday I went to school.'},
    {q:'Fix: "she dont want none"', a:'She doesn\'t want any.'},
    {q:'Fix: "him and her is friends"', a:'He and she are friends.'},
    {q:'Fix: "i seen a bird"', a:'I saw a bird.'},
    {q:'Fix: "we was playing outside"', a:'We were playing outside.'},
    {q:'Fix: "the cat it is sleeping"', a:'The cat is sleeping.'},
    {q:'What does a comma do?', a:'It separates parts of a sentence or items in a list'},
  ],
  3: [
    {q:'Fix: "their are too many people hear"', a:'There are too many people here.'},
    {q:'What is an adjective?', a:'A word that describes a noun'},
    {q:'Fix: "the boys hat is red"', a:'The boy\'s hat is red.'},
    {q:'Name the two parts of a sentence', a:'Subject and predicate'},
    {q:'Fix: "him and me went to the store its far away"', a:'He and I went to the store. It\'s far away.'},
    {q:'What is the past tense of "run"?', a:'Ran'},
    {q:'Fix: "we dont got no homework"', a:'We don\'t have any homework.'},
    {q:'Fix: "the mouses ran away quick"', a:'The mice ran away quickly.'},
    {q:'Fix: "i could of went to the park"', a:'I could have gone to the park.'},
    {q:'Fix: "she readed the book last night"', a:'She read the book last night.'},
    {q:'What are quotation marks used for?', a:'To show someone is speaking or to highlight a word'},
    {q:'Fix: "there dog is more bigger then ours"', a:'Their dog is bigger than ours.'},
  ],
  4: [
    {q:'Fix: "the childrens toys was everywhere"', a:'The children\'s toys were everywhere.'},
    {q:'What is an adverb?', a:'A word that describes a verb, adjective, or other adverb'},
    {q:'Fix: "accept for me everyone went"', a:'Except for me, everyone went.'},
    {q:'What is a compound sentence?', a:'Two independent clauses joined by a conjunction'},
    {q:'Fix: "its to late too go their"', a:'It\'s too late to go there.'},
    {q:'What is the difference between "affect" and "effect"?', a:'Affect is a verb (to influence), effect is a noun (a result)'},
    {q:'Fix: "the team played good yesterday"', a:'The team played well yesterday.'},
    {q:'Fix: "each of the students need to bring there books"', a:'Each of the students needs to bring their books.'},
    {q:'Fix: "me and my friends builded a fort"', a:'My friends and I built a fort.'},
    {q:'Fix: "he runs more faster then her"', a:'He runs faster than her.'},
    {q:'What is a possessive noun?', a:'A noun that shows ownership, using an apostrophe (e.g. dog\'s bone)'},
    {q:'Fix: "alot of peoples was they\'re"', a:'A lot of people were there.'},
  ],
  5: [
    {q:'Fix: "neither the boys or the girl were ready"', a:'Neither the boys nor the girl was ready.'},
    {q:'What is a metaphor?', a:'A comparison without using "like" or "as"'},
    {q:'What is a simile?', a:'A comparison using "like" or "as"'},
    {q:'Fix: "who\'s book is this that your reading"', a:'Whose book is this that you\'re reading?'},
    {q:'What is the difference between "than" and "then"?', a:'Than is for comparison, then is for time/sequence'},
    {q:'What is an independent clause?', a:'A group of words with a subject and verb that can stand alone as a sentence'},
    {q:'Fix: "the data shows that less people attended then expected"', a:'The data show that fewer people attended than expected.'},
    {q:'Fix: "laying on the couch she readed her book"', a:'Lying on the couch, she read her book.'},
    {q:'What is a dependent clause?', a:'A clause that cannot stand alone and needs an independent clause'},
    {q:'Fix: "between you and I this is a real good idea"', a:'Between you and me, this is a really good idea.'},
    {q:'What is a run-on sentence?', a:'Two or more sentences joined without proper punctuation or conjunction'},
    {q:'Fix: "the principle of the school complemented the students on they\'re behavior"', a:'The principal of the school complimented the students on their behavior.'},
  ]
};

// Audio-friendly English questions for distracted mode
// Must be fully understandable when read aloud & answerable without seeing a screen
const AUDIO_ENGLISH_K = [
  {q:'What letter comes after B?', a:'C'},
  {q:'What letter comes after F?', a:'G'},
  {q:'What letter comes after M?', a:'N'},
  {q:'What letter comes after R?', a:'S'},
  {q:'What letter comes after T?', a:'U'},
  {q:'What letter comes after H?', a:'I'},
  {q:'What letter comes after W?', a:'X'},
  {q:'What letter comes before D?', a:'C'},
  {q:'What letter comes before G?', a:'F'},
  {q:'What letter comes before P?', a:'O'},
  {q:'What letter comes before J?', a:'I'},
  {q:'What sound does "cat" start with?', a:'The "C" sound'},
  {q:'What sound does "dog" start with?', a:'The "D" sound'},
  {q:'What sound does "fish" start with?', a:'The "F" sound'},
  {q:'What sound does "sun" start with?', a:'The "S" sound'},
  {q:'What sound does "moon" start with?', a:'The "M" sound'},
  {q:'What sound does "ball" start with?', a:'The "B" sound'},
  {q:'What sound does "hat" start with?', a:'The "H" sound'},
  {q:'What sound does "tree" start with?', a:'The "T" sound'},
  {q:'What sound does "lamp" start with?', a:'The "L" sound'},
  {q:'What rhymes with "cat"?', a:'Hat, bat, mat, sat'},
  {q:'What rhymes with "dog"?', a:'Log, fog, hog'},
  {q:'What rhymes with "sun"?', a:'Fun, run, bun'},
  {q:'What rhymes with "red"?', a:'Bed, fed, led, said'},
  {q:'What rhymes with "hop"?', a:'Stop, top, pop, mop'},
  {q:'What rhymes with "man"?', a:'Can, fan, pan, ran'},
  {q:'What rhymes with "big"?', a:'Pig, dig, wig, fig'},
  {q:'Spell the word "go"', a:'G - O'},
  {q:'Spell the word "me"', a:'M - E'},
  {q:'Spell the word "up"', a:'U - P'},
  {q:'Spell the word "no"', a:'N - O'},
  {q:'Spell the word "at"', a:'A - T'},
  {q:'Spell the word "it"', a:'I - T'},
  {q:'Spell the word "in"', a:'I - N'},
  {q:'Spell the word "on"', a:'O - N'},
  {q:'What is the first letter of the alphabet?', a:'A'},
  {q:'What is the last letter of the alphabet?', a:'Z'},
  {q:'How many letters are in the alphabet?', a:'26'},
  {q:'What is the opposite of "up"?', a:'Down'},
  {q:'What is the opposite of "yes"?', a:'No'},
  {q:'What is the opposite of "big"?', a:'Small'},
];
const AUDIO_ENGLISH_1 = [
  {q:'Spell the word "was"', a:'W - A - S'},
  {q:'Spell the word "said"', a:'S - A - I - D'},
  {q:'Spell the word "come"', a:'C - O - M - E'},
  {q:'Spell the word "have"', a:'H - A - V - E'},
  {q:'Spell the word "they"', a:'T - H - E - Y'},
  {q:'Spell the word "like"', a:'L - I - K - E'},
  {q:'Spell the word "from"', a:'F - R - O - M'},
  {q:'Spell the word "make"', a:'M - A - K - E'},
  {q:'Spell the word "that"', a:'T - H - A - T'},
  {q:'Spell the word "this"', a:'T - H - I - S'},
  {q:'Spell the word "with"', a:'W - I - T - H'},
  {q:'Spell the word "what"', a:'W - H - A - T'},
  {q:'Spell the word "some"', a:'S - O - M - E'},
  {q:'Spell the word "time"', a:'T - I - M - E'},
  {q:'Spell the word "look"', a:'L - O - O - K'},
  {q:'Spell the word "each"', a:'E - A - C - H'},
  {q:'Spell the word "your"', a:'Y - O - U - R'},
  {q:'Spell the word "been"', a:'B - E - E - N'},
  {q:'Spell the word "into"', a:'I - N - T - O'},
  {q:'Spell the word "just"', a:'J - U - S - T'},
  {q:'What rhymes with "cake"?', a:'Make, lake, bake, take'},
  {q:'What rhymes with "night"?', a:'Light, right, fight, sight'},
  {q:'What rhymes with "ball"?', a:'Tall, call, wall, fall'},
  {q:'What rhymes with "ring"?', a:'Sing, king, thing, bring'},
  {q:'What rhymes with "rock"?', a:'Sock, lock, clock, knock'},
  {q:'What rhymes with "tree"?', a:'Free, bee, see, three'},
  {q:'What rhymes with "boat"?', a:'Coat, goat, float, note'},
  {q:'What rhymes with "nice"?', a:'Rice, mice, dice, ice'},
  {q:'What is the opposite of "hot"?', a:'Cold'},
  {q:'What is the opposite of "big"?', a:'Small'},
  {q:'What is the opposite of "fast"?', a:'Slow'},
  {q:'What is the opposite of "happy"?', a:'Sad'},
  {q:'What is the opposite of "up"?', a:'Down'},
  {q:'What is the opposite of "day"?', a:'Night'},
  {q:'What is the opposite of "open"?', a:'Close or shut'},
  {q:'What is the opposite of "new"?', a:'Old'},
  {q:'What is the opposite of "full"?', a:'Empty'},
  {q:'What is the opposite of "dark"?', a:'Light'},
  {q:'What is the opposite of "clean"?', a:'Dirty'},
  {q:'What is the opposite of "push"?', a:'Pull'},
  {q:'If I have one mouse, two are called what?', a:'Mice'},
  {q:'If I have one tooth, many are called what?', a:'Teeth'},
  {q:'If I have one foot, two are called what?', a:'Feet'},
  {q:'If I have one child, many are called what?', a:'Children'},
  {q:'What word means "not tall"?', a:'Short'},
  {q:'What word means "not heavy"?', a:'Light'},
];
const AUDIO_ENGLISH_2 = [
  {q:'Spell the word "friend"', a:'F - R - I - E - N - D'},
  {q:'Spell the word "school"', a:'S - C - H - O - O - L'},
  {q:'Spell the word "people"', a:'P - E - O - P - L - E'},
  {q:'Spell the word "great"', a:'G - R - E - A - T'},
  {q:'Spell the word "before"', a:'B - E - F - O - R - E'},
  {q:'Spell the word "because"', a:'B - E - C - A - U - S - E'},
  {q:'Spell the word "thought"', a:'T - H - O - U - G - H - T'},
  {q:'Spell the word "through"', a:'T - H - R - O - U - G - H'},
  {q:'Spell the word "enough"', a:'E - N - O - U - G - H'},
  {q:'Spell the word "together"', a:'T - O - G - E - T - H - E - R'},
  {q:'Spell the word "different"', a:'D - I - F - F - E - R - E - N - T'},
  {q:'Spell the word "animal"', a:'A - N - I - M - A - L'},
  {q:'Spell the word "family"', a:'F - A - M - I - L - Y'},
  {q:'Spell the word "children"', a:'C - H - I - L - D - R - E - N'},
  {q:'What is the opposite of "quiet"?', a:'Loud'},
  {q:'What is the opposite of "light"?', a:'Heavy or dark'},
  {q:'What is the opposite of "difficult"?', a:'Easy'},
  {q:'What is the opposite of "early"?', a:'Late'},
  {q:'What is the opposite of "soft"?', a:'Hard'},
  {q:'What is the opposite of "weak"?', a:'Strong'},
  {q:'What is the opposite of "kind"?', a:'Mean or cruel'},
  {q:'What is the opposite of "rough"?', a:'Smooth'},
  {q:'What is a noun?', a:'A person, place, or thing'},
  {q:'What is a verb?', a:'An action word — something you do'},
  {q:'Give me a word that means the same as "happy"', a:'Glad, joyful, cheerful'},
  {q:'Give me a word that means the same as "big"', a:'Large, huge, enormous'},
  {q:'Give me a word that means the same as "scary"', a:'Frightening, terrifying, spooky'},
  {q:'Give me a word that means the same as "funny"', a:'Hilarious, humorous, silly'},
  {q:'Give me a word that means the same as "small"', a:'Tiny, little, miniature'},
  {q:'What rhymes with "train"?', a:'Rain, brain, main, plain'},
  {q:'What rhymes with "bright"?', a:'Light, night, right, sight'},
  {q:'What rhymes with "make"?', a:'Cake, lake, bake, take'},
  {q:'What rhymes with "door"?', a:'Floor, more, store, four'},
  {q:'What rhymes with "round"?', a:'Sound, found, ground, pound'},
  {q:'Is "run" a noun or a verb?', a:'A verb (an action word)'},
  {q:'Is "table" a noun or a verb?', a:'A noun (a thing)'},
  {q:'Is "jump" a noun or a verb?', a:'A verb (an action word)'},
  {q:'Is "city" a noun or a verb?', a:'A noun (a place)'},
  {q:'What is the plural of "box"?', a:'Boxes'},
  {q:'What is the plural of "baby"?', a:'Babies'},
  {q:'What is the plural of "leaf"?', a:'Leaves'},
];
const AUDIO_ENGLISH_34 = [
  // Vocabulary definitions
  {q:'What does "enormous" mean?', a:'Very large'},
  {q:'What does "courage" mean?', a:'Bravery'},
  {q:'What does "ancient" mean?', a:'Very old'},
  {q:'What does "peculiar" mean?', a:'Strange or odd'},
  {q:'What does "generous" mean?', a:'Willing to give'},
  {q:'What does "observe" mean?', a:'To watch carefully'},
  {q:'What does "persistent" mean?', a:'Not giving up'},
  {q:'What does "consequence" mean?', a:'The result of an action'},
  {q:'What does "reluctant" mean?', a:'Unwilling or hesitant'},
  {q:'What does "absurd" mean?', a:'Ridiculous or silly'},
  {q:'What does "abundant" mean?', a:'More than enough, plentiful'},
  {q:'What does "cautious" mean?', a:'Being very careful'},
  {q:'What does "fragile" mean?', a:'Easy to break'},
  {q:'What does "imitate" mean?', a:'To copy someone'},
  {q:'What does "occupy" mean?', a:'To take up space or live in a place'},
  {q:'What does "predict" mean?', a:'To say what will happen before it does'},
  {q:'What does "frequently" mean?', a:'Often, many times'},
  {q:'What does "brilliant" mean?', a:'Very bright or very smart'},
  {q:'What does "demonstrate" mean?', a:'To show how something works'},
  {q:'What does "hesitate" mean?', a:'To pause before doing something'},
  {q:'What does "miniature" mean?', a:'A very small version of something'},
  {q:'What does "preserve" mean?', a:'To keep safe or protect'},
  {q:'What does "thrive" mean?', a:'To grow strong and do well'},
  {q:'What does "vanish" mean?', a:'To disappear'},
  {q:'What does "summit" mean?', a:'The top of a mountain'},
  {q:'What does "furious" mean?', a:'Extremely angry'},
  // Past tense
  {q:'What is the past tense of "run"?', a:'Ran'},
  {q:'What is the past tense of "go"?', a:'Went'},
  {q:'What is the past tense of "eat"?', a:'Ate'},
  {q:'What is the past tense of "swim"?', a:'Swam'},
  {q:'What is the past tense of "think"?', a:'Thought'},
  {q:'What is the past tense of "catch"?', a:'Caught'},
  {q:'What is the past tense of "buy"?', a:'Bought'},
  {q:'What is the past tense of "write"?', a:'Wrote'},
  {q:'What is the past tense of "break"?', a:'Broke'},
  {q:'What is the past tense of "fly"?', a:'Flew'},
  {q:'What is the past tense of "give"?', a:'Gave'},
  {q:'What is the past tense of "hide"?', a:'Hid'},
  {q:'What is the past tense of "grow"?', a:'Grew'},
  {q:'What is the past tense of "know"?', a:'Knew'},
  {q:'What is the past tense of "speak"?', a:'Spoke'},
  {q:'What is the past tense of "choose"?', a:'Chose'},
  // Grammar
  {q:'What is an adjective?', a:'A word that describes a noun'},
  {q:'What is an adverb?', a:'A word that describes a verb, adjective, or other adverb'},
  {q:'What is a pronoun?', a:'A word that takes the place of a noun, like he, she, it, they'},
  {q:'What is a preposition?', a:'A word that shows position or direction, like in, on, under, between'},
  {q:'What is a conjunction?', a:'A word that joins words or sentences, like and, but, or'},
  {q:'Name the three articles in English', a:'A, an, the'},
  {q:'When do you use "an" instead of "a"?', a:'Before a word that starts with a vowel sound'},
  // Synonyms
  {q:'What is a synonym for "quick"?', a:'Fast, rapid, speedy'},
  {q:'What is a synonym for "angry"?', a:'Mad, furious, upset'},
  {q:'What is a synonym for "smart"?', a:'Intelligent, clever, bright'},
  {q:'What is a synonym for "beautiful"?', a:'Gorgeous, lovely, stunning'},
  {q:'What is a synonym for "tired"?', a:'Exhausted, weary, fatigued'},
  {q:'What is a synonym for "brave"?', a:'Courageous, fearless, bold'},
  {q:'What is a synonym for "quiet"?', a:'Silent, hushed, still'},
  {q:'What is a synonym for "strange"?', a:'Odd, weird, unusual, peculiar'},
  {q:'What is a synonym for "simple"?', a:'Easy, basic, plain'},
  {q:'What is a synonym for "start"?', a:'Begin, commence, launch'},
  // Antonyms
  {q:'What is the opposite of "brave"?', a:'Cowardly'},
  {q:'What is the opposite of "generous"?', a:'Selfish or greedy'},
  {q:'What is the opposite of "ancient"?', a:'Modern or new'},
  {q:'What is the opposite of "temporary"?', a:'Permanent'},
  {q:'What is the opposite of "victory"?', a:'Defeat'},
  {q:'What is the opposite of "flexible"?', a:'Rigid or stiff'},
  {q:'What is the opposite of "create"?', a:'Destroy'},
  {q:'What is the opposite of "increase"?', a:'Decrease'},
  {q:'What is the opposite of "reward"?', a:'Punishment'},
  {q:'What is the opposite of "expand"?', a:'Shrink or contract'},
  // Homophones
  {q:'What is the difference between "there", "their", and "they\'re"?', a:'There = a place, their = belonging to them, they\'re = they are'},
  {q:'What is the difference between "to", "too", and "two"?', a:'To = direction, too = also or too much, two = the number 2'},
  {q:'What is the difference between "your" and "you\'re"?', a:'Your = belonging to you, you\'re = you are'},
  {q:'What is the difference between "its" and "it\'s"?', a:'Its = belonging to it, it\'s = it is'},
  {q:'What is the difference between "hear" and "here"?', a:'Hear = to listen, here = this place'},
  {q:'What is the difference between "wear" and "where"?', a:'Wear = to put on clothes, where = asking about a place'},
  // Rhymes
  {q:'Give me a word that rhymes with "space"', a:'Race, face, place, trace'},
  {q:'Give me a word that rhymes with "light"', a:'Night, right, bright, sight'},
  {q:'Give me a word that rhymes with "dream"', a:'Stream, team, cream, beam'},
  {q:'Give me a word that rhymes with "cold"', a:'Gold, bold, told, hold'},
  // Plurals
  {q:'What is the plural of "wolf"?', a:'Wolves'},
  {q:'What is the plural of "knife"?', a:'Knives'},
  {q:'What is the plural of "goose"?', a:'Geese'},
  {q:'What is the plural of "cactus"?', a:'Cacti or cactuses'},
  {q:'What is the plural of "deer"?', a:'Deer (it stays the same!)'},
  {q:'What is the plural of "sheep"?', a:'Sheep (it stays the same!)'},
];
const AUDIO_ENGLISH_5 = [
  // Vocabulary
  {q:'What does "ambiguous" mean?', a:'Having more than one meaning'},
  {q:'What does "inevitable" mean?', a:'Certain to happen'},
  {q:'What does "meticulous" mean?', a:'Very careful and precise'},
  {q:'What does "plausible" mean?', a:'Seeming reasonable'},
  {q:'What does "unanimous" mean?', a:'Fully in agreement'},
  {q:'What does "subtle" mean?', a:'Not obvious'},
  {q:'What does "elaborate" mean?', a:'Detailed and complex'},
  {q:'What does "contemplate" mean?', a:'To think deeply about something'},
  {q:'What does "conspicuous" mean?', a:'Easy to notice, standing out'},
  {q:'What does "diligent" mean?', a:'Hardworking and careful'},
  {q:'What does "exquisite" mean?', a:'Extremely beautiful or finely made'},
  {q:'What does "futile" mean?', a:'Pointless, having no chance of success'},
  {q:'What does "gratitude" mean?', a:'The feeling of being thankful'},
  {q:'What does "hinder" mean?', a:'To get in the way of, to slow down'},
  {q:'What does "navigate" mean?', a:'To find your way or plan a route'},
  {q:'What does "obstacle" mean?', a:'Something in the way'},
  {q:'What does "versatile" mean?', a:'Able to do many different things'},
  {q:'What does "compromise" mean?', a:'When each side gives up something to agree'},
  {q:'What does "peculiar" mean?', a:'Strange, unusual'},
  {q:'What does "precise" mean?', a:'Exact and accurate'},
  // Literary terms
  {q:'What is a metaphor?', a:'A comparison without using like or as'},
  {q:'What is a simile?', a:'A comparison using like or as'},
  {q:'What is alliteration?', a:'When words close together start with the same sound'},
  {q:'What is onomatopoeia?', a:'A word that sounds like what it describes, like buzz or splash'},
  {q:'What is personification?', a:'Giving human qualities to non-human things'},
  {q:'What is hyperbole?', a:'An extreme exaggeration used for effect'},
  {q:'What is the setting of a story?', a:'Where and when the story takes place'},
  {q:'What is the climax of a story?', a:'The most exciting or turning point'},
  {q:'What is a protagonist?', a:'The main character of a story'},
  {q:'What is an antagonist?', a:'The character who opposes the main character'},
  // Grammar
  {q:'What is the difference between "than" and "then"?', a:'Than is for comparison, then is for time or sequence'},
  {q:'What is the difference between "affect" and "effect"?', a:'Affect is usually a verb (to influence), effect is usually a noun (a result)'},
  {q:'What is the difference between "accept" and "except"?', a:'Accept means to receive, except means to leave out'},
  {q:'What is a compound sentence?', a:'Two independent clauses joined by a conjunction like and, but, or'},
  // Past tense
  {q:'What is the past tense of "teach"?', a:'Taught'},
  {q:'What is the past tense of "bring"?', a:'Brought'},
  {q:'What is the past tense of "seek"?', a:'Sought'},
  {q:'What is the past tense of "freeze"?', a:'Froze'},
  {q:'What is the past tense of "tear"?', a:'Tore'},
  {q:'What is the past tense of "shake"?', a:'Shook'},
  // Synonyms & antonyms
  {q:'What is a synonym for "complicated"?', a:'Complex, intricate, difficult'},
  {q:'What is a synonym for "determined"?', a:'Resolute, persistent, driven'},
  {q:'What is a synonym for "magnificent"?', a:'Splendid, grand, glorious'},
  {q:'What is a synonym for "ordinary"?', a:'Common, typical, average'},
  {q:'What is the opposite of "temporary"?', a:'Permanent'},
  {q:'What is the opposite of "complex"?', a:'Simple'},
  {q:'What is the opposite of "confident"?', a:'Insecure, uncertain'},
  {q:'What is the opposite of "abundant"?', a:'Scarce, rare'},
  {q:'What is the opposite of "transparent"?', a:'Opaque'},
  // Prefixes & suffixes
  {q:'What does the prefix "un-" mean?', a:'Not (undo = not done, unhappy = not happy)'},
  {q:'What does the prefix "re-" mean?', a:'Again (redo = do again, rewrite = write again)'},
  {q:'What does the prefix "pre-" mean?', a:'Before (preview = see before, preheat = heat before)'},
  {q:'What does the prefix "mis-" mean?', a:'Wrong or badly (mistake, misunderstand)'},
  {q:'What does the suffix "-less" mean?', a:'Without (hopeless = without hope)'},
  {q:'What does the suffix "-ful" mean?', a:'Full of (hopeful = full of hope)'},
];

// ── PROCEDURAL ENGLISH WORD BANKS (for infinite question generation) ──

const PROC_SYNONYMS = {
  0: [['big','large'],['small','little'],['happy','glad'],['sad','unhappy'],['fast','quick'],['nice','kind'],['pretty','beautiful'],['scary','frightening'],['funny','silly'],['mad','angry']],
  1: [['big','large'],['small','tiny'],['happy','joyful'],['sad','gloomy'],['fast','speedy'],['nice','pleasant'],['smart','clever'],['scary','terrifying'],['funny','hilarious'],['mad','furious'],['begin','start'],['end','finish'],['shut','close'],['yell','shout'],['gift','present'],['stone','rock'],['grin','smile'],['leap','jump'],['road','path'],['ill','sick']],
  2: [['beautiful','gorgeous'],['angry','furious'],['tired','exhausted'],['brave','courageous'],['quiet','silent'],['strange','unusual'],['simple','easy'],['skinny','thin'],['wealthy','rich'],['reply','answer'],['destroy','wreck'],['fix','repair'],['discover','find'],['create','make'],['enormous','huge'],['frighten','scare'],['wonderful','amazing'],['correct','right'],['difficult','hard'],['powerful','strong']],
  3: [['enormous','immense'],['courage','bravery'],['peculiar','odd'],['generous','charitable'],['observe','watch'],['brilliant','dazzling'],['ancient','prehistoric'],['cautious','careful'],['fragile','delicate'],['triumph','victory'],['fierce','ferocious'],['miserable','wretched'],['scarce','rare'],['disguise','camouflage'],['eager','enthusiastic'],['vanish','disappear'],['preserve','protect'],['frequently','often'],['miniature','tiny'],['predict','forecast']],
  4: [['persistent','determined'],['reluctant','hesitant'],['significant','important'],['elaborate','detailed'],['abundant','plentiful'],['demonstrate','exhibit'],['investigate','examine'],['navigate','steer'],['flexible','adaptable'],['temporary','brief'],['valuable','precious'],['absurd','ridiculous'],['consequence','result'],['distract','divert'],['imitate','mimic'],['cautious','wary'],['thrive','flourish'],['summit','peak'],['furious','enraged'],['occupy','inhabit']],
  5: [['ambiguous','vague'],['inevitable','unavoidable'],['meticulous','thorough'],['plausible','believable'],['unanimous','agreed'],['subtle','understated'],['contemplate','ponder'],['diligent','industrious'],['futile','pointless'],['hinder','obstruct'],['versatile','adaptable'],['compromise','negotiate'],['gratitude','thankfulness'],['obstacle','barrier'],['exquisite','magnificent'],['conspicuous','obvious'],['precise','exact'],['navigate','maneuver'],['peculiar','eccentric'],['vivid','striking']],
  6: [['benevolent','kindhearted'],['arduous','strenuous'],['candid','frank'],['clandestine','secretive'],['copious','abundant'],['eloquent','articulate'],['emulate','imitate'],['ephemeral','fleeting'],['fastidious','meticulous'],['frugal','thrifty'],['gregarious','sociable'],['impeccable','flawless'],['indifferent','apathetic'],['lucid','clear'],['mundane','ordinary'],['nostalgic','sentimental'],['obstinate','stubborn'],['pragmatic','practical'],['resilient','tough'],['scrutinize','inspect']],
  7: [['acrimonious','bitter'],['anomaly','irregularity'],['austere','severe'],['capricious','impulsive'],['conundrum','dilemma'],['demure','reserved'],['eccentric','unconventional'],['enigmatic','mysterious'],['equivocate','evade'],['exacerbate','worsen'],['gregarious','outgoing'],['immutable','unchangeable'],['indignant','outraged'],['laconic','terse'],['magnanimous','generous'],['nefarious','wicked'],['ostentatious','flashy'],['paradigm','model'],['quintessential','typical'],['vehement','passionate']],
  8: [['abnegate','renounce'],['anachronism','outdated'],['antithesis','opposite'],['cacophony','dissonance'],['demagogue','agitator'],['dichotomy','division'],['ebullient','exuberant'],['effervescent','bubbly'],['equanimity','composure'],['fortuitous','accidental'],['hegemony','dominance'],['idiosyncrasy','peculiarity'],['ignominious','disgraceful'],['inscrutable','impenetrable'],['juxtapose','contrast'],['mellifluous','melodious'],['obfuscate','confuse'],['perfunctory','careless'],['pulchritude','beauty'],['vicissitude','change']]
};

const PROC_ANTONYMS = {
  0: [['big','small'],['hot','cold'],['fast','slow'],['happy','sad'],['up','down'],['yes','no'],['day','night'],['new','old'],['good','bad'],['tall','short'],['wet','dry'],['open','close']],
  1: [['hot','cold'],['big','small'],['fast','slow'],['happy','sad'],['up','down'],['day','night'],['open','close'],['new','old'],['full','empty'],['dark','light'],['clean','dirty'],['push','pull'],['hard','soft'],['loud','quiet'],['long','short'],['deep','shallow'],['awake','asleep'],['before','after'],['inside','outside'],['above','below']],
  2: [['quiet','loud'],['difficult','easy'],['early','late'],['soft','hard'],['weak','strong'],['kind','cruel'],['rough','smooth'],['brave','scared'],['empty','full'],['straight','curved'],['narrow','wide'],['thick','thin'],['polite','rude'],['accept','refuse'],['remember','forget'],['borrow','lend'],['arrive','depart'],['attack','defend'],['generous','stingy'],['ancient','modern']],
  3: [['enormous','tiny'],['ancient','modern'],['brave','cowardly'],['generous','selfish'],['gentle','rough'],['proud','humble'],['curious','indifferent'],['victory','defeat'],['create','destroy'],['increase','decrease'],['reward','punish'],['expand','shrink'],['appear','vanish'],['permanent','temporary'],['flexible','rigid'],['natural','artificial'],['simple','complex'],['public','private'],['common','rare'],['include','exclude']],
  4: [['persistent','quitting'],['reluctant','eager'],['significant','trivial'],['abundant','scarce'],['temporary','permanent'],['valuable','worthless'],['flexible','rigid'],['create','destroy'],['increase','decrease'],['reward','punishment'],['expand','contract'],['visible','invisible'],['maximum','minimum'],['interior','exterior'],['voluntary','mandatory'],['majority','minority'],['success','failure'],['wisdom','foolishness'],['loyalty','betrayal'],['admire','despise']],
  5: [['ambiguous','clear'],['inevitable','avoidable'],['subtle','obvious'],['temporary','permanent'],['complex','simple'],['confident','insecure'],['abundant','scarce'],['transparent','opaque'],['constructive','destructive'],['optimistic','pessimistic'],['concrete','abstract'],['genuine','fake'],['beneficial','harmful'],['significant','insignificant'],['voluntary','compulsory'],['superior','inferior'],['prosperity','poverty'],['innovation','tradition'],['tolerance','intolerance'],['courage','cowardice']],
  6: [['benevolent','malevolent'],['candid','deceitful'],['frugal','wasteful'],['humble','arrogant'],['lucid','confusing'],['mundane','extraordinary'],['obstinate','flexible'],['pragmatic','idealistic'],['resilient','fragile'],['gregarious','reclusive'],['indifferent','enthusiastic'],['impeccable','flawed'],['nostalgic','forward-looking'],['scrutinize','overlook'],['cautious','reckless'],['enhance','diminish'],['endorse','oppose'],['fluctuate','stabilize'],['liberate','enslave'],['preserve','destroy']],
  7: [['austere','luxurious'],['capricious','steady'],['demure','bold'],['eccentric','conventional'],['enigmatic','obvious'],['exacerbate','alleviate'],['immutable','changeable'],['laconic','verbose'],['magnanimous','petty'],['nefarious','virtuous'],['ostentatious','modest'],['vehement','indifferent'],['provincial','cosmopolitan'],['vindicate','accuse'],['expedite','delay'],['ratify','reject'],['lavish','meager'],['benign','malignant'],['orthodox','heretical'],['placid','turbulent']],
  8: [['abate','intensify'],['acrimony','goodwill'],['ascetic','indulgent'],['banal','original'],['cogent','unconvincing'],['didactic','entertaining'],['ebullient','despondent'],['fortuitous','planned'],['ignominious','honorable'],['indolent','industrious'],['mendacious','truthful'],['obdurate','yielding'],['pernicious','beneficial'],['profligate','frugal'],['quixotic','realistic'],['recondite','obvious'],['sycophant','critic'],['taciturn','talkative'],['ubiquitous','rare'],['volatile','stable']]
};

const PROC_PAST_TENSE = {
  1: [['run','ran'],['go','went'],['eat','ate'],['see','saw'],['come','came'],['give','gave'],['take','took'],['sit','sat'],['get','got'],['make','made'],['say','said'],['tell','told'],['find','found'],['know','knew'],['put','put'],['read','read'],['cut','cut'],['let','let'],['hit','hit'],['hold','held']],
  2: [['run','ran'],['go','went'],['eat','ate'],['swim','swam'],['think','thought'],['catch','caught'],['buy','bought'],['write','wrote'],['break','broke'],['fly','flew'],['give','gave'],['hide','hid'],['grow','grew'],['know','knew'],['speak','spoke'],['choose','chose'],['draw','drew'],['drink','drank'],['fall','fell'],['feel','felt']],
  3: [['run','ran'],['swim','swam'],['think','thought'],['catch','caught'],['buy','bought'],['write','wrote'],['break','broke'],['fly','flew'],['grow','grew'],['speak','spoke'],['choose','chose'],['teach','taught'],['bring','brought'],['seek','sought'],['freeze','froze'],['tear','tore'],['shake','shook'],['steal','stole'],['forgive','forgave'],['rise','rose'],['drive','drove'],['begin','began'],['sing','sang'],['wear','wore'],['throw','threw']]
};

const PROC_RHYME_SETS = [
  ['cat','hat','bat','mat','sat','flat','rat'],
  ['dog','log','fog','hog','jog','blog','frog'],
  ['sun','fun','run','bun','done','won','gun'],
  ['cake','make','lake','bake','take','shake','wake'],
  ['night','light','right','fight','sight','bright','flight'],
  ['ball','tall','call','wall','fall','small','hall'],
  ['ring','sing','king','thing','bring','spring','wing'],
  ['rock','sock','lock','clock','knock','block','dock'],
  ['tree','free','bee','see','three','knee','key'],
  ['boat','coat','goat','float','note','vote','wrote'],
  ['train','rain','brain','main','plain','chain','drain'],
  ['cold','gold','bold','told','hold','fold','old'],
  ['dream','stream','team','cream','beam','steam','gleam'],
  ['space','race','face','place','trace','grace','pace'],
  ['door','floor','more','store','four','pour','score'],
  ['round','sound','found','ground','pound','bound','mound'],
  ['slide','ride','hide','side','wide','guide','pride'],
  ['star','car','far','bar','jar','guitar','scar'],
  ['bed','red','fed','led','said','head','bread'],
  ['plate','gate','late','mate','state','great','wait']
];

const PROC_PLURALS = [
  ['mouse','mice'],['tooth','teeth'],['foot','feet'],['child','children'],['goose','geese'],
  ['wolf','wolves'],['knife','knives'],['leaf','leaves'],['life','lives'],['wife','wives'],
  ['box','boxes'],['baby','babies'],['city','cities'],['story','stories'],['cherry','cherries'],
  ['deer','deer'],['sheep','sheep'],['fish','fish'],['moose','moose'],['cactus','cacti'],
  ['tomato','tomatoes'],['potato','potatoes'],['hero','heroes'],['shelf','shelves'],['half','halves'],
  ['man','men'],['woman','women'],['person','people'],['ox','oxen'],['crisis','crises']
];

const PROC_HOMOPHONES = [
  ['there','a place','their','belonging to them','they\'re','they are'],
  ['to','direction/purpose','too','also or too much','two','the number 2'],
  ['your','belonging to you','you\'re','you are'],
  ['its','belonging to it','it\'s','it is'],
  ['hear','to listen','here','this place'],
  ['wear','put on clothes','where','asking about a place'],
  ['write','to put words on paper','right','correct or opposite of left'],
  ['know','to understand','no','the opposite of yes'],
  ['ate','past tense of eat','eight','the number 8'],
  ['flower','a plant bloom','flour','used for baking'],
  ['peace','calm, no war','piece','a part of something'],
  ['tail','animal body part','tale','a story'],
  ['sea','the ocean','see','to look at'],
  ['one','the number 1','won','past tense of win'],
  ['sun','the star','son','a male child'],
  ['knight','medieval warrior','night','when it is dark'],
  ['bare','naked/uncovered','bear','a large animal'],
  ['pair','two of something','pear','a fruit'],
  ['brake','to slow down','break','to damage'],
  ['steal','to take illegally','steel','a type of metal']
];

// Procedural question generators by type
function genProceduralEnglish(grade, distracted) {
  const g = Math.min(8, Math.max(0, grade));
  const types = [];

  // Available question types based on grade
  if (PROC_SYNONYMS[g]) types.push('synonym');
  if (PROC_ANTONYMS[g]) types.push('antonym','antonym'); // weight antonyms more
  types.push('rhyme');
  if (g >= 1) types.push('plural');
  if (g >= 1 && PROC_PAST_TENSE[Math.min(g,3)]) types.push('pastTense');
  if (g >= 2) types.push('homophone');

  const type = types[randInt(0, types.length - 1)];

  switch(type) {
    case 'synonym': {
      const pair = PROC_SYNONYMS[g][randInt(0, PROC_SYNONYMS[g].length - 1)];
      if (Math.random() < 0.5) {
        return {q:`What is a synonym for "${pair[0]}"?`, a:pair[1]};
      } else {
        return {q:`What is another word for "${pair[0]}"?`, a:pair[1]};
      }
    }
    case 'antonym': {
      const pair = PROC_ANTONYMS[g][randInt(0, PROC_ANTONYMS[g].length - 1)];
      return {q:`What is the opposite of "${pair[0]}"?`, a:pair[1]};
    }
    case 'rhyme': {
      const set = PROC_RHYME_SETS[randInt(0, PROC_RHYME_SETS.length - 1)];
      const word = set[randInt(0, set.length - 1)];
      const others = set.filter(w => w !== word).slice(0, 4).join(', ');
      return {q:`Give me a word that rhymes with "${word}"`, a:others};
    }
    case 'plural': {
      const pair = PROC_PLURALS[randInt(0, PROC_PLURALS.length - 1)];
      return {q:`What is the plural of "${pair[0]}"?`, a:pair[1]};
    }
    case 'pastTense': {
      const gKey = Math.min(g, 3);
      const verbs = PROC_PAST_TENSE[gKey];
      const pair = verbs[randInt(0, verbs.length - 1)];
      return {q:`What is the past tense of "${pair[0]}"?`, a:pair[1]};
    }
    case 'homophone': {
      const h = PROC_HOMOPHONES[randInt(0, PROC_HOMOPHONES.length - 1)];
      if (h.length === 6) {
        return {q:`What is the difference between "${h[0]}", "${h[2]}", and "${h[4]}"?`, a:`${h[0]} = ${h[1]}, ${h[2]} = ${h[3]}, ${h[4]} = ${h[5]}`};
      } else {
        return {q:`What is the difference between "${h[0]}" and "${h[2]}"?`, a:`${h[0]} = ${h[1]}, ${h[2]} = ${h[3]}`};
      }
    }
    default:
      return {q:`What is the opposite of "${PROC_ANTONYMS[g][0][0]}"?`, a:PROC_ANTONYMS[g][0][1]};
  }
}

function genEnglish(level, distracted) {
  const grade = Math.floor(level / 10);
  const decile = level % 10;

  // Mix in personal spelling-list words (~10% chance if any exist).
  // Pulls from the Spelling list (not Word Study) — the question is "spell this", so the source list should match.
  const spellingMix = state.activeChild ? getSpellingWords(state.activeChild) : [];
  if (spellingMix.length > 0 && Math.random() < 0.10) {
    const w = pickWord('spelling_' + state.activeChild, spellingMix);
    if (distracted) {
      return { q: `Spell the word "${w}"`, a: w.toUpperCase() };
    } else {
      return { q: `Spell the word: "${w}"`, a: w.toUpperCase() };
    }
  }

  // DISTRACTED MODE: audio-friendly + occasional "look at screen" reading words
  if (distracted) {
    // ~20% chance of a "read this word" question (requires brief screen glance)
    if (Math.random() < 0.2) {
      let wordPool;
      if (grade <= 0) wordPool = SIGHT_WORDS_K;
      else if (grade === 1) wordPool = SIGHT_WORDS_1;
      else if (grade === 2) wordPool = SPELLING_2;
      else if (grade <= 4) wordPool = SPELLING_3;
      else if (grade === 5) wordPool = SPELLING_4;
      else if (grade === 6) wordPool = SPELLING_5;
      else if (grade === 7) wordPool = SPELLING_6;
      else wordPool = SPELLING_7;
      const w = pick(wordPool);
      return { q: `Look at the screen — read this word: ${w.toUpperCase()}`, a: w };
    }
    // 50% from fixed pool, 50% procedurally generated (ensures variety even after fixed pool exhausted)
    if (Math.random() < 0.5) {
      return genProceduralEnglish(grade, true);
    }
    if (grade <= 0) return pick(AUDIO_ENGLISH_K);
    if (grade === 1) return pick(AUDIO_ENGLISH_1);
    if (grade === 2) return pick(AUDIO_ENGLISH_2);
    if (grade <= 4) return pick(AUDIO_ENGLISH_34);
    return pick(AUDIO_ENGLISH_5);
  }

  // FOCUSED MODE: mix fixed and procedural (40% procedural for variety)
  if (Math.random() < 0.4) {
    return genProceduralEnglish(grade, false);
  }

  if (grade <= 0) {
    return pick([
      (() => { const l = String.fromCharCode(65 + randInt(0,25)); return { q:`What letter comes after ${l}?`, a: l==='Z' ? 'A (back to start!)' : String.fromCharCode(l.charCodeAt(0)+1) }; })(),
      (() => { const w = pick(SIGHT_WORDS_K); return { q:`Spell the word: "${w}"`, a: w.split('').join(' - ').toUpperCase() }; })(),
      (() => { const w = pick(SIGHT_WORDS_K); return { q:`What sound does "${w}" start with?`, a: `The "${w[0].toUpperCase()}" sound` }; })()
    ]);
  }

  let pool = [];

  if (grade === 1) {
    const w = pick(SIGHT_WORDS_1);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    pool.push(...GRAMMAR_FIX[1]);
  } else if (grade === 2) {
    const w = pick(decile < 5 ? SIGHT_WORDS_1 : SPELLING_2);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    pool.push(...(GRAMMAR_FIX[2] || GRAMMAR_FIX[1]));
  } else if (grade === 3) {
    const w = pick(decile < 5 ? SPELLING_2 : SPELLING_3);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    const v = pick(VOCAB_3);
    pool.push({ q:`What does "${v.w}" mean?`, a: v.d });
    pool.push({ q:`Use "${v.w}" in a sentence`, a: v.s });
    pool.push(...GRAMMAR_FIX[3]);
  } else if (grade === 4) {
    const w = pick(decile < 5 ? SPELLING_3 : SPELLING_4);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    const v = pick(VOCAB_4);
    pool.push({ q:`What does "${v.w}" mean?`, a: v.d });
    pool.push({ q:`Use "${v.w}" in a sentence`, a: v.s });
    pool.push(...GRAMMAR_FIX[4]);
  } else if (grade === 5) {
    const w = pick(decile < 5 ? SPELLING_4 : SPELLING_5);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    const v = pick(VOCAB_5);
    pool.push({ q:`What does "${v.w}" mean?`, a: v.d });
    pool.push({ q:`Use "${v.w}" in a sentence`, a: v.s });
    pool.push(...(GRAMMAR_FIX[5] || GRAMMAR_FIX[4]));
  } else if (grade === 6) {
    const w = pick(decile < 5 ? SPELLING_5 : SPELLING_6);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    const v = pick(VOCAB_6);
    pool.push({ q:`What does "${v.w}" mean?`, a: v.d });
    pool.push({ q:`Use "${v.w}" in a sentence`, a: v.s });
    pool.push(...(GRAMMAR_FIX[5] || GRAMMAR_FIX[4]));
  } else if (grade === 7) {
    const w = pick(decile < 5 ? SPELLING_6 : SPELLING_7);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    const v = pick(VOCAB_7);
    pool.push({ q:`What does "${v.w}" mean?`, a: v.d });
    pool.push({ q:`Use "${v.w}" in a sentence`, a: v.s });
    pool.push(...(GRAMMAR_FIX[5] || GRAMMAR_FIX[4]));
  } else {
    const w = pick(decile < 5 ? SPELLING_7 : SPELLING_8);
    pool.push({ q:`Spell the word: "${w}"`, a: w.toUpperCase() });
    const v = pick(VOCAB_8);
    pool.push({ q:`What does "${v.w}" mean?`, a: v.d });
    pool.push({ q:`Use "${v.w}" in a sentence`, a: v.s });
    pool.push(...(GRAMMAR_FIX[5] || GRAMMAR_FIX[4]));
  }

  return pool.length > 0 ? pick(pool) : { q: 'Spell "cat"', a: 'C-A-T' };
}

// ── SCIENCE ──

const SCIENCE_Q = {
  0: [
    {q:'What do plants need to grow?', a:'Water, sunlight, and soil'},
    {q:'How many legs does a spider have?', a:'8'},
    {q:'What season comes after winter?', a:'Spring'},
    {q:'Is the sun a star or a planet?', a:'A star'},
    {q:'What do you use your nose for?', a:'Smelling'},
    {q:'Name an animal that lives in water', a:'Fish (or whale, dolphin, etc.)'},
    {q:'What color is the sky on a clear day?', a:'Blue'},
    {q:'Does ice feel hot or cold?', a:'Cold'},
  ],
  1: [
    {q:'What are the 3 states of matter?', a:'Solid, liquid, and gas'},
    {q:'What planet do we live on?', a:'Earth'},
    {q:'What do magnets do?', a:'Attract or repel certain metals'},
    {q:'What does a thermometer measure?', a:'Temperature'},
    {q:'Where does rain come from?', a:'Clouds'},
    {q:'What happens to water when it freezes?', a:'It turns into ice (solid)'},
    {q:'What do lungs do?', a:'Help you breathe'},
    {q:'Name the closest star to Earth', a:'The Sun'},
    {q:'What kind of animal is a frog?', a:'An amphibian'},
    {q:'What season do leaves fall?', a:'Autumn/Fall'},
  ],
  2: [
    {q:'What is the water cycle?', a:'Evaporation, condensation, precipitation'},
    {q:'What is Earth\'s natural satellite?', a:'The Moon'},
    {q:'What do herbivores eat?', a:'Plants'},
    {q:'What do carnivores eat?', a:'Meat/other animals'},
    {q:'What force pulls things toward Earth?', a:'Gravity'},
    {q:'How many planets are in our solar system?', a:'8'},
    {q:'What is the largest planet?', a:'Jupiter'},
    {q:'What part of the plant makes food?', a:'Leaves (photosynthesis)'},
    {q:'What do we call an animal that eats both plants and animals?', a:'Omnivore'},
    {q:'Is sound faster in air or water?', a:'Water'},
  ],
  3: [
    {q:'What are the inner planets?', a:'Mercury, Venus, Earth, Mars'},
    {q:'What is photosynthesis?', a:'How plants use sunlight to make food from CO2 and water'},
    {q:'What is the food chain?', a:'The path of energy from one organism to another'},
    {q:'What are the 3 types of rock?', a:'Igneous, sedimentary, metamorphic'},
    {q:'What causes day and night?', a:'Earth rotating on its axis'},
    {q:'What is an ecosystem?', a:'A community of living things and their environment'},
    {q:'What type of energy does the sun give us?', a:'Light and heat energy'},
    {q:'What is friction?', a:'A force that slows things down when surfaces rub together'},
    {q:'Name the 4 oceans', a:'Pacific, Atlantic, Indian, Arctic (+ Southern)'},
    {q:'What is condensation?', a:'When gas turns into liquid (e.g., water vapor to water)'},
  ],
  4: [
    // Energy
    {q:'What is energy?', a:'The ability to do work or cause change'},
    {q:'Name the two main categories of energy', a:'Kinetic (moving) and potential (stored)'},
    {q:'What is kinetic energy?', a:'Energy of motion'},
    {q:'What is potential energy?', a:'Stored energy due to position or condition'},
    {q:'What is gravitational potential energy?', a:'Stored energy from being up high — the higher, the more energy'},
    {q:'Give an example of energy transfer', a:'A ball rolling downhill — potential energy becomes kinetic energy'},
    {q:'What is the law of conservation of energy?', a:'Energy cannot be created or destroyed, only changed from one form to another'},
    {q:'What is electrical energy?', a:'Energy from the flow of electric charges'},
    {q:'What is thermal energy?', a:'Heat energy — the energy of moving particles in matter'},
    {q:'What happens to energy when you rub your hands together?', a:'Kinetic energy is converted to thermal energy (heat)'},
    {q:'What type of energy does food contain?', a:'Chemical energy'},
    {q:'What is the energy transformation in a flashlight?', a:'Chemical energy in battery becomes electrical energy becomes light and heat'},
    {q:'What is the speed of an object that travels 100 meters in 10 seconds?', a:'10 meters per second'},
    {q:'What is the formula for speed?', a:'Speed equals distance divided by time'},
    {q:'If a car goes faster, does its kinetic energy increase or decrease?', a:'Increase'},
    // Waves
    {q:'What is a wave?', a:'A disturbance that transfers energy from one place to another'},
    {q:'Name 2 types of waves', a:'Transverse and longitudinal'},
    {q:'What is amplitude?', a:'The height of a wave — bigger amplitude means more energy'},
    {q:'What is wavelength?', a:'The distance from one wave peak to the next'},
    {q:'What is frequency?', a:'How many waves pass a point per second, measured in Hertz'},
    {q:'Does light need a medium to travel?', a:'No — light can travel through empty space'},
    {q:'Does sound need a medium to travel?', a:'Yes — sound cannot travel through a vacuum'},
    {q:'Does sound travel faster in air or water?', a:'Water — sound travels faster in denser materials'},
    {q:'What determines the pitch of a sound?', a:'Frequency — higher frequency means higher pitch'},
    {q:'What determines how loud a sound is?', a:'Amplitude — bigger amplitude means louder sound'},
    {q:'How do we see objects?', a:'Light bounces off objects and enters our eyes'},
    {q:'What is reflection?', a:'When light bounces off a surface'},
    {q:'What is refraction?', a:'When light bends as it passes from one material to another'},
    {q:'Why do objects appear different colors?', a:'They reflect certain wavelengths of light and absorb others'},
    // Plant and Animal Structure
    {q:'What is the function of a plant\'s roots?', a:'Absorb water and nutrients and anchor the plant'},
    {q:'What is the function of a plant\'s stem?', a:'Transport water and nutrients between roots and leaves, and support the plant'},
    {q:'What is photosynthesis?', a:'The process where plants use sunlight, water, and CO2 to make sugar and oxygen'},
    {q:'What do plants need for photosynthesis?', a:'Sunlight, water, and carbon dioxide'},
    {q:'What does photosynthesis produce?', a:'Glucose (sugar) and oxygen'},
    {q:'What is the function of a flower?', a:'Reproduction — attracts pollinators and produces seeds'},
    {q:'How do plants reproduce?', a:'By making seeds, often with help from pollinators'},
    {q:'What is an internal structure animals have that plants do not?', a:'A skeleton (or brain, heart, lungs, etc.)'},
    {q:'What is the function of an animal\'s skeleton?', a:'Support, protection, and movement'},
    {q:'What body system lets you move your body?', a:'The muscular system working with the skeletal system'},
    {q:'How do animals\' senses help them survive?', a:'They detect food, predators, and changes in the environment'},
    // Earth Processes
    {q:'What causes earthquakes?', a:'Movement of tectonic plates'},
    {q:'What is weathering?', a:'The breaking down of rock by wind, water, ice, or living things'},
    {q:'What is erosion?', a:'The moving of weathered rock and soil by wind, water, or ice'},
    {q:'What is deposition?', a:'When eroded materials are dropped in a new location'},
    {q:'How do fossils form?', a:'Remains of organisms get buried in sediment that hardens into rock over millions of years'},
    {q:'What can fossils tell us?', a:'What organisms lived long ago and what the environment was like'},
    {q:'What causes volcanoes?', a:'Magma from inside the Earth pushes up through cracks in the crust'},
    {q:'What is the difference between weathering and erosion?', a:'Weathering breaks rock apart; erosion moves the pieces away'},
    // Earth Features and Natural Resources
    {q:'What are the main layers of the Earth?', a:'Crust, mantle, outer core, inner core'},
    {q:'What are renewable resources?', a:'Resources that can be replaced naturally — solar, wind, water'},
    {q:'What are nonrenewable resources?', a:'Resources that take millions of years to form — oil, coal, natural gas'},
    {q:'Is soil renewable or nonrenewable?', a:'Renewable, but it takes a very long time to form'},
    {q:'What is a natural hazard?', a:'A natural event that can cause harm — earthquakes, floods, hurricanes'},
    {q:'How can humans reduce the impact of natural hazards?', a:'Warnings systems, strong buildings, levees, and emergency planning'},
    {q:'What are the causes of the seasons?', a:'Earth\'s tilted axis as it orbits the Sun'},
    {q:'Why is one hemisphere warmer in summer?', a:'It is tilted toward the Sun and gets more direct sunlight'},
    // Ontario Gr4: Pulleys and Gears
    {q:'What is a pulley?', a:'A wheel with a rope or chain around it used to lift or move loads'},
    {q:'How does a pulley make work easier?', a:'It changes the direction of the force — you pull down to lift up'},
    {q:'What is a fixed pulley?', a:'A pulley attached to one spot — it changes direction but not the amount of force'},
    {q:'What is a movable pulley?', a:'A pulley that moves with the load — it reduces the force needed'},
    {q:'What is a gear?', a:'A wheel with teeth that fits into another gear to transfer motion'},
    {q:'If a big gear turns a small gear, does the small gear turn faster or slower?', a:'Faster'},
    {q:'If a small gear turns a big gear, does the big gear turn faster or slower?', a:'Slower, but with more force'},
    {q:'Do gears that are meshed together turn in the same or opposite directions?', a:'Opposite directions'},
    {q:'Name something that uses gears', a:'Bicycle, clock, hand mixer, car transmission'},
    {q:'Name something that uses pulleys', a:'Flagpole, crane, elevator, clothesline, blinds'},
    // Ontario Gr4: Light and Sound
    {q:'What is a source of light called?', a:'A luminous object — like the Sun, a light bulb, or fire'},
    {q:'What is a non-luminous object?', a:'An object that does not produce its own light — we see it because light reflects off it'},
    {q:'Does light travel in straight lines or curved lines?', a:'Straight lines'},
    {q:'What is a transparent material?', a:'A material light passes through clearly — like glass or clear water'},
    {q:'What is a translucent material?', a:'A material that lets some light through but scatters it — like frosted glass'},
    {q:'What is an opaque material?', a:'A material that blocks all light — like wood or metal'},
    {q:'What causes a shadow?', a:'An opaque object blocking light'},
    {q:'What is sound caused by?', a:'Vibrations'},
    {q:'What is pitch?', a:'How high or low a sound is — determined by frequency of vibration'},
    {q:'How can you make a higher pitch on a guitar string?', a:'Make it shorter, tighter, or thinner'},
    {q:'What is volume in sound?', a:'How loud or soft a sound is'},
    // Ontario Gr4: Habitats and Communities
    {q:'What is a habitat?', a:'The place where an organism lives that provides what it needs to survive'},
    {q:'What 4 things do animals need from their habitat?', a:'Food, water, shelter, and space'},
    {q:'What is a community in science?', a:'All the different populations of organisms living in the same area'},
    {q:'What is a population?', a:'All the members of one species in an area'},
    {q:'What happens when a habitat is destroyed?', a:'The organisms that depend on it may die or have to move'},
    {q:'What is a food chain?', a:'A path showing how energy flows from one living thing to another'},
    {q:'What is an invasive species?', a:'A species brought to a new area where it harms the existing ecosystem'},
    // Ontario Gr4: Rocks and Minerals
    {q:'What are the 3 types of rocks?', a:'Igneous, sedimentary, and metamorphic'},
    {q:'How are igneous rocks formed?', a:'From cooled magma or lava'},
    {q:'How are sedimentary rocks formed?', a:'From layers of sediment pressed together over time'},
    {q:'How are metamorphic rocks formed?', a:'From existing rocks changed by heat and pressure'},
    {q:'What is a mineral?', a:'A naturally occurring solid with a specific chemical composition and crystal structure'},
    {q:'Name 3 properties used to identify minerals', a:'Hardness, colour, streak, lustre, crystal shape'},
    {q:'What is the Mohs hardness scale?', a:'A scale from 1 to 10 that ranks how hard minerals are — 1 is softest, 10 is hardest'},
    {q:'What is the hardest mineral on the Mohs scale?', a:'Diamond — rated 10'},
    {q:'What is the softest mineral on the Mohs scale?', a:'Talc — rated 1'},
    {q:'What is the rock cycle?', a:'The process where rocks change from one type to another over time through heat, pressure, weathering, and melting'},
  ],
  5: [
    // Properties of Matter
    {q:'What is matter?', a:'Anything that has mass and takes up space'},
    {q:'What are the three common states of matter?', a:'Solid, liquid, and gas'},
    {q:'How are particles arranged in a solid?', a:'Tightly packed in a fixed pattern — they vibrate but don\'t move around'},
    {q:'How are particles arranged in a liquid?', a:'Close together but can slide past each other'},
    {q:'How are particles arranged in a gas?', a:'Spread far apart and move freely in all directions'},
    {q:'What is mass?', a:'The amount of matter in an object'},
    {q:'What is volume?', a:'The amount of space an object takes up'},
    {q:'What is density?', a:'Mass divided by volume — how much matter is packed into a space'},
    {q:'If an object is denser than water, does it sink or float?', a:'Sink'},
    {q:'What is a physical property?', a:'A property you can observe without changing what the substance is — like color, shape, size'},
    {q:'Name 3 physical properties of matter', a:'Color, hardness, density (also: texture, melting point, boiling point)'},
    {q:'What happens to particles when matter is heated?', a:'They move faster and spread farther apart'},
    {q:'What is a mixture?', a:'Two or more substances combined but not chemically joined — can be separated'},
    {q:'What is a solution?', a:'A mixture where one substance dissolves completely in another'},
    {q:'How can you separate a mixture of sand and water?', a:'Filter it — sand stays in the filter, water passes through'},
    {q:'How can you separate salt from water?', a:'Evaporate the water and the salt is left behind'},
    // Chemical Reactions
    {q:'What is a chemical change?', a:'A change that produces one or more new substances with different properties'},
    {q:'What is a physical change?', a:'A change in form or appearance but no new substance is made'},
    {q:'Is melting ice a physical or chemical change?', a:'Physical — it\'s still water, just in liquid form'},
    {q:'Is burning wood a physical or chemical change?', a:'Chemical — it produces ash, smoke, and gases (new substances)'},
    {q:'Is dissolving sugar in water physical or chemical?', a:'Physical — the sugar can be recovered by evaporating the water'},
    {q:'What are signs a chemical reaction has occurred?', a:'Color change, gas produced, temperature change, new substance formed'},
    {q:'Is rusting iron a chemical change?', a:'Yes — iron combines with oxygen to form a new substance (iron oxide)'},
    {q:'What is the law of conservation of matter?', a:'Matter is not created or destroyed in a chemical reaction — the total mass stays the same'},
    {q:'Is cooking an egg a chemical or physical change?', a:'Chemical — the proteins change and you can\'t un-cook it'},
    {q:'Is cutting paper a physical or chemical change?', a:'Physical — it\'s still paper, just smaller pieces'},
    // Earth and Space
    {q:'What is a star?', a:'A massive ball of hot gas that produces light and heat through nuclear fusion'},
    {q:'Why do stars appear to move across the night sky?', a:'Because the Earth is rotating'},
    {q:'What determines how bright a star looks from Earth?', a:'Its actual brightness and its distance from Earth'},
    {q:'What is the Sun?', a:'A medium-sized star closest to Earth'},
    {q:'What causes day and night?', a:'Earth rotating on its axis once every 24 hours'},
    {q:'What causes the phases of the Moon?', a:'As the Moon orbits Earth, we see different amounts of its sunlit side'},
    {q:'How long does it take the Moon to orbit Earth?', a:'About 29.5 days'},
    {q:'How long does it take Earth to orbit the Sun?', a:'About 365.25 days (one year)'},
    {q:'What is gravity?', a:'A force that pulls objects toward each other — depends on mass and distance'},
    {q:'Why do planets orbit the Sun?', a:'The Sun\'s gravity pulls on them'},
    {q:'Name the 8 planets in order from the Sun', a:'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune'},
    {q:'What are the inner (rocky) planets?', a:'Mercury, Venus, Earth, Mars'},
    {q:'What are the outer (gas giant) planets?', a:'Jupiter, Saturn, Uranus, Neptune'},
    // Ecosystems
    {q:'What is an ecosystem?', a:'All the living and nonliving things in an area and how they interact'},
    {q:'What is a food chain?', a:'A path showing how energy flows from one organism to another'},
    {q:'What is a food web?', a:'Many connected food chains in an ecosystem'},
    {q:'What is a producer?', a:'An organism that makes its own food — usually a plant using photosynthesis'},
    {q:'What is a consumer?', a:'An organism that eats other organisms for energy'},
    {q:'What is a decomposer?', a:'An organism that breaks down dead material and returns nutrients to the soil'},
    {q:'Give an example of a decomposer', a:'Mushrooms, bacteria, or worms'},
    {q:'What is the difference between a habitat and a niche?', a:'Habitat is where an organism lives; niche is its role in the ecosystem'},
    {q:'What happens to an ecosystem if a species is removed?', a:'Other populations are affected — the whole food web can be disrupted'},
    {q:'Where does the energy in a food chain start?', a:'The Sun — plants capture it through photosynthesis'},
    {q:'What is an adaptation?', a:'A trait that helps an organism survive in its environment'},
    {q:'Give an example of an animal adaptation', a:'Camouflage, thick fur, sharp claws, migration, hibernation'},
    {q:'What is the difference between weather and climate?', a:'Weather is short-term daily conditions; climate is long-term patterns over decades'},
    {q:'What is the water cycle?', a:'Evaporation, condensation, precipitation, and collection — water moving through the environment'},
    {q:'What is the greenhouse effect?', a:'Gases in the atmosphere trap heat from the Sun, warming the Earth'},
    // Ontario Gr5: Forces Acting on Structures
    {q:'What is a structure?', a:'Something that has a definite size and shape and serves a purpose'},
    {q:'What is an external force?', a:'A force applied to a structure from outside — like wind, gravity, or a person pushing'},
    {q:'What is an internal force?', a:'A force acting within a structure — like tension, compression, or shear'},
    {q:'What is tension?', a:'A pulling force that stretches a material'},
    {q:'What is compression?', a:'A pushing force that squeezes a material together'},
    {q:'What is shear?', a:'Forces pushing in opposite directions on different parts of a material'},
    {q:'What makes a structure stable?', a:'A wide base, low centre of gravity, and strong materials'},
    {q:'What is the centre of gravity?', a:'The point where an object\'s weight is balanced'},
    {q:'Name the 3 types of structures', a:'Solid (like a dam), frame (like a house frame), and shell (like an egg)'},
    {q:'What is a beam bridge?', a:'A flat structure resting on supports at each end'},
    {q:'Why are triangles strong shapes in structures?', a:'They distribute force evenly and don\'t collapse like rectangles can'},
    // Ontario Gr5: Human Organ Systems
    {q:'What is an organ system?', a:'A group of organs that work together to do a job in the body'},
    {q:'What does the digestive system do?', a:'Breaks down food into nutrients the body can use'},
    {q:'Name the main organs of the digestive system', a:'Mouth, esophagus, stomach, small intestine, large intestine'},
    {q:'What does the circulatory system do?', a:'Carries blood, oxygen, and nutrients throughout the body'},
    {q:'What are the main parts of the circulatory system?', a:'Heart, blood vessels (arteries, veins, capillaries), and blood'},
    {q:'What does the respiratory system do?', a:'Brings oxygen into the body and removes carbon dioxide'},
    {q:'What are the main organs of the respiratory system?', a:'Nose, trachea (windpipe), bronchi, and lungs'},
    {q:'What does the musculoskeletal system do?', a:'Supports the body and allows movement'},
    {q:'What does the nervous system do?', a:'Sends messages between the brain and the rest of the body'},
    {q:'What is the brain\'s job?', a:'Controls all body functions, thinking, and senses'},
    {q:'How do the respiratory and circulatory systems work together?', a:'Lungs put oxygen in the blood; the heart pumps it to the body'},
    // Ontario Gr5: Conservation of Energy and Resources
    {q:'What is a renewable resource?', a:'A resource that can be replaced naturally in a short time — solar, wind, water'},
    {q:'What is a non-renewable resource?', a:'A resource that takes millions of years to form — oil, coal, natural gas'},
    {q:'What is conservation?', a:'Using resources wisely so they last longer'},
    {q:'Name 3 ways to conserve energy at home', a:'Turn off lights, use LED bulbs, lower the thermostat, unplug devices'},
    {q:'What are fossil fuels?', a:'Coal, oil, and natural gas — formed from ancient organisms over millions of years'},
    {q:'Why should we reduce fossil fuel use?', a:'They are non-renewable and burning them causes air pollution and climate change'},
    {q:'What does the 3 R\'s stand for?', a:'Reduce, Reuse, Recycle'},
  ]
};

function genScience(level, distracted) {
  const grade = Math.min(5, Math.max(0, Math.floor(level / 10)));
  const questions = SCIENCE_Q[grade] || SCIENCE_Q[0];
  let q = pick(questions);
  if (distracted && q.a.length > 60) {
    // Try to find a shorter answer for distracted mode
    const shorter = questions.filter(x => x.a.length < 40);
    if (shorter.length > 0) q = pick(shorter);
  }
  return q;
}

// ── MASTER GENERATOR ──

function generateQuestion(subject, level, distracted) {
  switch (subject) {
    case 'math': return genMath(level, distracted);
    case 'english': return genEnglish(level, distracted);
    case 'science': return genScience(level, distracted);
    case 'writing': return genWriting(level, distracted);
    default: return genMath(level, distracted);
  }
}

// ═══════════════════════════════════════════
//  UI LOGIC
// ═══════════════════════════════════════════

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  switch(name) {
    case 'home':
      document.getElementById('homeScreen').classList.add('active');
      break;
    case 'addChild':
      document.getElementById('addChildScreen').classList.add('active');
      setTimeout(() => { const el = document.getElementById('childNameInput'); if (el) el.focus(); }, 50);
      break;
    case 'dashboard':
      document.getElementById('dashboardScreen').classList.add('active');
      renderDashboard();
      break;
    case 'subject':
      document.getElementById('subjectScreen').classList.add('active');
      renderSubjectScreen();
      break;
    case 'quiz':
      document.getElementById('quizScreen').classList.add('active');
      break;
    case 'report':
      document.getElementById('reportScreen').classList.add('active');
      break;
    case 'wordEntry':
      document.getElementById('wordEntryScreen').classList.add('active');
      renderWordEntry();
      break;
    case 'flashcardEntry':
      document.getElementById('flashcardEntryScreen').classList.add('active');
      renderFlashcardEntry();
      break;
    case 'multiplayerSetup':
      document.getElementById('multiplayerSetupScreen').classList.add('active');
      renderMultiplayerSetup();
      break;
    case 'quizMe':
      document.getElementById('quizMeScreen').classList.add('active');
      break;
    case 'makeTen':
      document.getElementById('makeTenScreen').classList.add('active');
      break;
    case 'mathFacts':
      document.getElementById('mathFactsScreen').classList.add('active');
      if (!(mathFacts && mathFacts.mp)) renderMathFactsSections(); // mp mode renders its own turns
      break;
    case 'spellingBee':
      document.getElementById('spellingBeeScreen').classList.add('active');
      renderSpellingBeeModes();
      break;
  }
}

function selectChild(id) {
  try {
    state.activeChild = id;
    saveState();
    renderChildTabs();
    showScreen('subject');
  } catch(e) {
    console.error('selectChild error:', e);
    alert('Error: ' + e.message);
  }
}

function renderHome() {
  const container = document.getElementById('homeCards');
  container.innerHTML = '';
  const childIds = Object.keys(CHILDREN);

  // Generic variant with no children yet: jump straight to the add form
  if (IS_GENERIC && childIds.length === 0) {
    showScreen('addChild');
    return;
  }

  for (const id of childIds) {
    const child = CHILDREN[id];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'home-card';
    card.style.borderColor = childColor(child);
    card.innerHTML =
      (IS_GENERIC ? '<button class="delete-btn" onclick="event.stopPropagation(); deleteChild(\'' + id + '\');">🗑️</button>' : '') +
      '<div class="emoji">' + child.emoji + '</div>' +
      '<div class="name">' + escapeHTML(child.name) + '</div>' +
      '<div class="info">' + escapeHTML(child.info) + '</div>';
    card.addEventListener('click', () => selectChild(id));
    container.appendChild(card);
  }

  // Add Child card (generic variant only)
  if (IS_GENERIC) {
    const addCard = document.createElement('button');
    addCard.type = 'button';
    addCard.className = 'home-card add-card';
    addCard.innerHTML = '<div class="emoji">➕</div><div class="name">Add Child</div><div class="info">Add a new learner</div>';
    addCard.addEventListener('click', () => showScreen('addChild'));
    container.appendChild(addCard);
  }

  // Multiplayer card (needs 2+ non-adult kids)
  const mpEligible = childIds.filter(id => !isAdultChild(id));
  if (mpEligible.length >= 2) {
    const mpCard = document.createElement('button');
    mpCard.type = 'button';
    mpCard.className = 'home-card multiplayer';
    mpCard.addEventListener('click', () => showScreen('multiplayerSetup'));
    mpCard.innerHTML = '<div class="emoji">🎮</div><div class="name">Multiplayer</div><div class="info">Multiple kids at once</div>';
    container.appendChild(mpCard);
  }

  // UFLI Spelling card (family variant only) — opens the standalone Grade 2 / JK UFLI app
  if (!IS_GENERIC) {
    const ufliCard = document.createElement('button');
    ufliCard.type = 'button';
    ufliCard.className = 'home-card';
    ufliCard.style.borderColor = 'var(--green)';
    ufliCard.addEventListener('click', () => { window.location.href = 'ufli.html'; });
    ufliCard.innerHTML = '<div class="emoji">🔤</div><div class="name">UFLI Spelling</div><div class="info">Grade 2 & Junior K phonics</div>';
    container.appendChild(ufliCard);

    // Word Roots card — standalone Grade 4-5 roots/affixes app (Logan)
    const rootsCard = document.createElement('button');
    rootsCard.type = 'button';
    rootsCard.className = 'home-card';
    rootsCard.style.borderColor = 'var(--logan)';
    rootsCard.addEventListener('click', () => { window.location.href = 'spelling5.html'; });
    rootsCard.innerHTML = '<div class="emoji">🌱</div><div class="name">Word Roots</div><div class="info">Grade 4–5 roots & affixes</div>';
    container.appendChild(rootsCard);
  }
}

function renderChildTabs() {
  const container = document.getElementById('childTabs');
  if (!container) return;
  container.innerHTML = '';
  for (const [id, child] of Object.entries(CHILDREN)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.activeChild === id && !state.multiplayerActive;
    btn.className = 'child-tab' + (isActive ? ' active' : '');
    btn.style.borderColor = isActive ? childColor(child) : '';
    btn.textContent = child.name;
    btn.addEventListener('click', () => {
      state.multiplayerActive = false;
      if (quizState) saveQuizState();
      selectChild(id);
    });
    container.appendChild(btn);
  }
  // Multiplayer tab
  const mpBtn = document.createElement('button');
  mpBtn.type = 'button';
  mpBtn.className = `child-tab ${state.multiplayerActive ? 'active-multiplayer' : ''}`;
  mpBtn.style.color = state.multiplayerActive ? 'var(--yellow)' : '';
  mpBtn.textContent = '🎮 Multi';
  mpBtn.addEventListener('click', () => {
    if (quizState) saveQuizState();
    showScreen('multiplayerSetup');
  });
  container.appendChild(mpBtn);
  // UFLI spelling tab (family only)
  if (!IS_GENERIC) {
    const ufliBtn = document.createElement('button');
    ufliBtn.type = 'button';
    ufliBtn.className = 'child-tab';
    ufliBtn.style.color = 'var(--green)';
    ufliBtn.textContent = '🔤 UFLI';
    ufliBtn.addEventListener('click', () => {
      if (quizState) saveQuizState();
      window.location.href = 'ufli.html';
    });
    container.appendChild(ufliBtn);
  }
}

const ADULT_SUBJECTS = [
  { id: 'erQuestions', name: 'ER Questions', icon: '🏥' },
  { id: 'newResearch', name: 'New Research', icon: '🔬' }
];

function renderSubjectScreen() {
  const child = CHILDREN[state.activeChild];
  document.getElementById('subjectWho').textContent = `${child.emoji} ${child.name} — ${child.info}`;
  const grid = document.getElementById('subjectGrid');
  grid.innerHTML = '';
  const session = getSession(state.activeChild);

  // Adult learners (e.g. Daddy) get their own subject list only
  if (isAdultChild(state.activeChild)) {
    const adultSubjIds = child.subjects || [];
    for (const subj of ADULT_SUBJECTS.filter(s => adultSubjIds.includes(s.id))) {
      const lvl = session.levels[subj.id] || 30;
      const tier = lvl < 20 ? 'Intern' : lvl < 40 ? 'Resident' : lvl < 50 ? 'Attending' : 'Expert';
      const btn = document.createElement('div');
      btn.className = 'subject-btn';
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Level: ${tier} (${lvl})</div>
      `;
      btn.onclick = () => startQuiz(subj.id);
      grid.appendChild(btn);
    }
    // Hide word entry button for adult learners
    const weBtn = document.querySelector('#subjectScreen .mt-20 .btn-primary');
    if (weBtn) weBtn.style.display = 'none';
    return;
  } else {
    // Show word entry button for kids
    const weBtn2 = document.querySelector('#subjectScreen .mt-20 .btn-primary');
    if (weBtn2) weBtn2.style.display = '';
  }

  // No science for very young kids (JK/SK + Grade 1) or kids flagged noScience
  const noScience = childGrade(state.activeChild) <= 1 || !!(child && child.noScience);
  const availableSubjects = noScience ? SUBJECTS.filter(s => s.id !== 'science') : SUBJECTS;

  for (const subj of availableSubjects) {
    const btn = document.createElement('div');
    btn.className = 'subject-btn';
    if (subj.id === 'all') {
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Rotates through all subjects</div>
      `;
    } else if (subj.id === 'wordStudy') {
      const wordCount = getStudyWords(state.activeChild).length;
      const modeDesc = 'Meaning of words from your list';
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">${modeDesc}</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">${wordCount} word${wordCount !== 1 ? 's' : ''} in list</div>
      `;
      if (wordCount === 0) {
        btn.style.opacity = '0.5';
        btn.onclick = () => { alert('Add words to Word Study list in Word Entry first!'); setWordCategory('study'); showScreen('wordEntry'); };
        grid.appendChild(btn);
        continue;
      }
    } else if (subj.id === 'spelling') {
      const wordCount = getSpellingWords(state.activeChild).length;
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Spell words from your list</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">${wordCount} word${wordCount !== 1 ? 's' : ''} in list</div>
      `;
      if (wordCount === 0) {
        btn.style.opacity = '0.5';
        btn.onclick = () => { alert('Add words to Spelling list in Word Entry first!'); setWordCategory('spelling'); showScreen('wordEntry'); };
        grid.appendChild(btn);
        continue;
      }
    } else if (subj.id === 'wordFlashcards') {
      // Sight-word flashcards: per-child flag (family preset) or beginning readers (generic)
      const c = CHILDREN[state.activeChild];
      if (!(c && (c.wordFlashcards || (IS_GENERIC && (c.grade || 0) <= 2)))) { continue; }
      const active = getActiveWordFlashcards(state.activeChild);
      const mastered = getWordFlashcardsMastered(state.activeChild);
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Read words aloud</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">${active.length} remaining · ${mastered.length} mastered</div>
      `;
      if (active.length === 0) {
        btn.style.opacity = '0.5';
        btn.innerHTML += '<div style="font-size:0.75rem;color:var(--green);margin-top:4px;">🎉 All mastered!</div>';
        btn.onclick = () => { alert('All words mastered! Amazing work! 🎉'); };
        grid.appendChild(btn);
        continue;
      }
    } else if (subj.id === 'makeTen') {
      // Make-a-ten add/subtract helper: per-child flag (family preset) or young grades (JK–Grade 1)
      const c = CHILDREN[state.activeChild];
      if (!(c && (c.makeTenHelper || (childGrade(state.activeChild) <= 1)))) { continue; }
      const lvl = makeTenLevel(state.activeChild);
      const phase = lvl >= MAKETEN_ANSWERFIRST_LEVEL ? 'Try it, then see how' : 'Watch how it works';
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Adding &amp; subtracting by making a ten</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">${phase}</div>
      `;
      btn.onclick = () => startMakeTen();
      grid.appendChild(btn);
      continue;
    } else if (subj.id === 'mathFacts') {
      const c = CHILDREN[state.activeChild];
      if (!(c && (c.mathFacts || childGrade(state.activeChild) === 2))) { continue; }
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Number facts to 14</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">Doubles · Make ten · Missing numbers</div>
      `;
      btn.onclick = () => startMathFacts();
      grid.appendChild(btn);
      continue;
    } else if (subj.id === 'gradeWords') {
      const c = CHILDREN[state.activeChild];
      if (!(c && c.gradeWords)) { continue; }
      const stats = gradeWordsStats(state.activeChild);
      const label = { jk: 'JK Words', grade2: 'Grade 2 Words', grade5: 'Grade 5 Words' }[c.gradeWords] || 'Grade Words';
      const modeDesc = gwMode(state.activeChild) === 'meaning' ? 'Meanings of harder words' : 'Read the word aloud';
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${label}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">${modeDesc}</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">Level ${stats.level + 1}/${stats.levels} · ⭐ ${stats.mastered} mastered${stats.reviewDue ? (' · 🔁 ' + stats.reviewDue + ' to review') : ''}</div>
      `;
      btn.onclick = () => startQuiz('gradeWords');
      grid.appendChild(btn);
      continue;
    } else if (subj.id === 'writing') {
      const c = CHILDREN[state.activeChild];
      if (!(c && c.writing)) { continue; }
      const lvl = session.levels.writing !== undefined ? session.levels.writing : session.levels.english;
      const g = Math.floor(lvl / 10); const d = lvl % 10;
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Sentences, punctuation &amp; writing prompts</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">Grade ${g}.${d}</div>
      `;
      btn.onclick = () => startQuiz('writing');
      grid.appendChild(btn);
      continue;
    } else if (subj.id === 'spellingBee') {
      const c = CHILDREN[state.activeChild];
      if (!(c && c.spellingBee) || !window.SpellingBee) { continue; }
      const st = sbStats(state.activeChild);
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Spelling flash cards</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">${st.left} to practise · ⭐ ${st.mastered} mastered</div>
      `;
      btn.onclick = () => startSpellingBee();
      grid.appendChild(btn);
      continue;
    } else if (subj.id === 'newWords') {
      const fLvl = session.levels.newWords_focused || session.levels.newWords || session.levels.english;
      const dLvl = session.levels.newWords_distracted || session.levels.newWords || session.levels.english;
      const fG = Math.floor(fLvl / 10); const fD = fLvl % 10;
      const dG = Math.floor(dLvl / 10); const dD = dLvl % 10;
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Learn new vocabulary</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">🎯 Focused: Grade ${fG}.${fD}</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">🏃 Distracted: Grade ${dG}.${dD}</div>
      `;
    } else if (subj.id === 'custom') {
      const cardCount = getCustomFlashcards(state.activeChild).length;
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:4px;">Your own Q&A cards</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">${cardCount} card${cardCount !== 1 ? 's' : ''}</div>
      `;
      if (cardCount === 0) {
        btn.style.opacity = '0.5';
        btn.onclick = () => { alert('Add flashcards first!'); showScreen('flashcardEntry'); };
        grid.appendChild(btn);
        continue;
      }
    } else {
      const fKey = subj.id + '_focused';
      const dKey = subj.id + '_distracted';
      const fLvl = session.levels[fKey] !== undefined ? session.levels[fKey] : session.levels[subj.id];
      const dLvl = session.levels[dKey] !== undefined ? session.levels[dKey] : session.levels[subj.id];
      const fG = Math.floor(fLvl / 10); const fD = fLvl % 10;
      const dG = Math.floor(dLvl / 10); const dD = dLvl % 10;
      btn.innerHTML = `
        <span class="subj-icon">${subj.icon}</span>
        ${subj.name}
        <div style="font-size:0.7rem;color:var(--text-dim);margin-top:4px;">🎯 Focused: Grade ${fG}.${fD}</div>
        <div style="font-size:0.7rem;color:var(--text-dim);">🏃 Distracted: Grade ${dG}.${dD}</div>
      `;
    }
    btn.onclick = () => startQuiz(subj.id);
    grid.appendChild(btn);
  }
}

// ═══════════════════════════════════════════
//  WORD ENTRY (two lists: study + spelling)
// ═══════════════════════════════════════════

let wordEntryCategory = 'study'; // 'study' or 'spelling'

function getCustomWords(childId) {
  // Legacy: returns study words (for backward compat)
  return getStudyWords(childId);
}

function getStudyWords(childId) {
  try {
    const data = localStorage.getItem(PREFIX + 'words_' + childId);
    return data ? JSON.parse(data) : [];
  } catch(e) { return []; }
}

function saveStudyWords(childId, words) {
  try { localStorage.setItem(PREFIX + 'words_' + childId, JSON.stringify(words)); } catch(e) {}
}

function getSpellingWords(childId) {
  try {
    const data = localStorage.getItem(PREFIX + 'spelling_' + childId);
    return data ? JSON.parse(data) : [];
  } catch(e) { return []; }
}

function saveSpellingWords(childId, words) {
  try { localStorage.setItem(PREFIX + 'spelling_' + childId, JSON.stringify(words)); } catch(e) {}
}

function saveCustomWords(childId, words) {
  // Legacy: saves to study list
  saveStudyWords(childId, words);
}

function setWordCategory(cat) {
  wordEntryCategory = cat;
  renderWordEntry();
}

function renderWordEntry() {
  const child = CHILDREN[state.activeChild];
  document.getElementById('wordEntryWho').textContent = `${child.emoji} ${child.name} — ${child.info}`;

  // Highlight active category button
  const studyBtn = document.getElementById('wordCatStudy');
  const spellBtn = document.getElementById('wordCatSpelling');
  if (wordEntryCategory === 'study') {
    studyBtn.style.background = 'var(--highlight)';
    spellBtn.style.background = 'var(--accent)';
    document.getElementById('wordCatDesc').textContent = 'Word Study: meaning & pronunciation practice';
  } else {
    studyBtn.style.background = 'var(--accent)';
    spellBtn.style.background = 'var(--highlight)';
    document.getElementById('wordCatDesc').textContent = 'Spelling: words to practice spelling';
  }

  const words = wordEntryCategory === 'study' ? getStudyWords(state.activeChild) : getSpellingWords(state.activeChild);
  const container = document.getElementById('wordList');
  const label = wordEntryCategory === 'study' ? 'Word Study' : 'Spelling';
  if (words.length === 0) {
    container.innerHTML = '<p style="color:var(--text-dim);margin-top:12px;">No ' + label.toLowerCase() + ' words yet. Add some above!</p>';
  } else {
    container.innerHTML = '<p style="color:var(--text-dim);margin-bottom:8px;">' + label + ' — ' + words.length + ' word' + (words.length !== 1 ? 's' : '') + ':</p>' +
      words.map((w, i) => `<span class="word-chip">${w} <span class="remove-word" onclick="removeWord(${i})">×</span></span>`).join('');
  }
  document.getElementById('wordInput').focus();
}

function addWord() {
  const input = document.getElementById('wordInput');
  const word = input.value.trim().toLowerCase();
  if (!word) return;
  if (wordEntryCategory === 'study') {
    const words = getStudyWords(state.activeChild);
    if (!words.includes(word)) { words.push(word); saveStudyWords(state.activeChild, words); }
  } else {
    const words = getSpellingWords(state.activeChild);
    if (!words.includes(word)) { words.push(word); saveSpellingWords(state.activeChild, words); }
  }
  input.value = '';
  input.focus();
  renderWordEntry();
}

function removeWord(index) {
  if (wordEntryCategory === 'study') {
    const words = getStudyWords(state.activeChild);
    words.splice(index, 1);
    saveStudyWords(state.activeChild, words);
  } else {
    const words = getSpellingWords(state.activeChild);
    words.splice(index, 1);
    saveSpellingWords(state.activeChild, words);
  }
  renderWordEntry();
}

// ── Archive (Mastered Words) ──

function getArchivedWords(childId) {
  try {
    const data = localStorage.getItem(PREFIX + 'archive_' + childId);
    return data ? JSON.parse(data) : [];
  } catch(e) { return []; }
}

function saveArchivedWords(childId, words) {
  try { localStorage.setItem(PREFIX + 'archive_' + childId, JSON.stringify(words)); } catch(e) {}
}

function masterWord(word) {
  const childId = quizState.childId;
  // Remove from custom words list
  const words = getCustomWords(childId);
  const idx = words.indexOf(word);
  if (idx !== -1) {
    words.splice(idx, 1);
    saveCustomWords(childId, words);
  }
  // Add to archive
  const archive = getArchivedWords(childId);
  if (!archive.includes(word)) {
    archive.push(word);
    saveArchivedWords(childId, archive);
  }
  // Move to next question
  nextQuestion();
}

function addNewWordToList(word) {
  const childId = quizState ? quizState.childId : state.activeChild;
  const words = getCustomWords(childId);
  if (!words.includes(word)) {
    words.push(word);
    saveCustomWords(childId, words);
  }
  // Visual feedback — briefly change button text
  event.target.textContent = '✓ Added!';
  event.target.disabled = true;
  setTimeout(() => { if (event.target) { event.target.textContent = '📝 Add to Word Study'; event.target.disabled = false; } }, 1500);
}

function removeWordFromQuiz(word) {
  const childId = quizState.childId;
  const words = getCustomWords(childId);
  const idx = words.indexOf(word);
  if (idx !== -1) {
    words.splice(idx, 1);
    saveCustomWords(childId, words);
  }
  nextQuestion();
}

function removeSpellingWord(word) {
  const childId = quizState.childId;
  const words = getSpellingWords(childId);
  const idx = words.indexOf(word);
  if (idx !== -1) {
    words.splice(idx, 1);
    saveSpellingWords(childId, words);
  }
  nextQuestion();
}

function toggleArchiveView() {
  const archiveDiv = document.getElementById('archiveSection');
  if (archiveDiv.style.display === 'none') {
    archiveDiv.style.display = 'block';
    renderArchive();
  } else {
    archiveDiv.style.display = 'none';
  }
}

function renderArchive() {
  const archive = getArchivedWords(state.activeChild);
  const container = document.getElementById('archiveList');
  if (archive.length === 0) {
    container.innerHTML = '<p style="color:var(--text-dim);margin-top:8px;">No mastered words yet.</p>';
  } else {
    container.innerHTML = '<p style="color:var(--text-dim);margin-bottom:8px;">' + archive.length + ' mastered word' + (archive.length !== 1 ? 's' : '') + ':</p>' +
      archive.map((w, i) => `<span class="word-chip" style="border-color:var(--green);background:rgba(78,204,163,0.1);">${w} <span class="remove-word" onclick="unarchiveWord(${i})" title="Move back to active list">↩</span></span>`).join('');
  }
}

function unarchiveWord(index) {
  const archive = getArchivedWords(state.activeChild);
  const word = archive[index];
  archive.splice(index, 1);
  saveArchivedWords(state.activeChild, archive);
  // Put back in custom words
  const words = getCustomWords(state.activeChild);
  if (!words.includes(word)) {
    words.push(word);
    saveCustomWords(state.activeChild, words);
  }
  renderArchive();
  renderWordEntry();
}

// Enter key to add word
document.getElementById('wordInput').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') { e.preventDefault(); addWord(); }
});

// ═══════════════════════════════════════════
//  CUSTOM FLASHCARDS
// ═══════════════════════════════════════════

function getCustomFlashcards(childId) {
  try {
    const data = localStorage.getItem(PREFIX + 'flashcards_' + childId);
    return data ? JSON.parse(data) : [];
  } catch(e) { return []; }
}

function saveCustomFlashcards(childId, cards) {
  try { localStorage.setItem(PREFIX + 'flashcards_' + childId, JSON.stringify(cards)); } catch(e) {}
}

function addFlashcard() {
  const qInput = document.getElementById('flashcardQ');
  const aInput = document.getElementById('flashcardA');
  const q = qInput.value.trim();
  const a = aInput.value.trim();
  if (!q || !a) { alert('Please enter both a question and an answer.'); return; }
  const cards = getCustomFlashcards(state.activeChild);
  cards.push({ q: q, a: a });
  saveCustomFlashcards(state.activeChild, cards);
  qInput.value = '';
  aInput.value = '';
  qInput.focus();
  renderFlashcardEntry();
}

function bulkAddFlashcards() {
  const textarea = document.getElementById('bulkFlashcards');
  const text = textarea.value.trim();
  if (!text) { alert('Paste some Q&A pairs first.'); return; }
  const lines = text.split('\n').map(l => l.trim()).filter(l => l);
  const cards = getCustomFlashcards(state.activeChild);
  let added = 0;
  let currentQ = null;
  for (const line of lines) {
    if (line.match(/^Q:\s*/i)) {
      currentQ = line.replace(/^Q:\s*/i, '').trim();
    } else if (line.match(/^A:\s*/i) && currentQ) {
      const a = line.replace(/^A:\s*/i, '').trim();
      if (currentQ && a) {
        cards.push({ q: currentQ, a: a });
        added++;
      }
      currentQ = null;
    }
  }
  if (added === 0) {
    alert('No valid Q&A pairs found. Use format:\nQ: question\nA: answer');
    return;
  }
  saveCustomFlashcards(state.activeChild, cards);
  textarea.value = '';
  alert(added + ' flashcard' + (added !== 1 ? 's' : '') + ' added!');
  renderFlashcardEntry();
}

function removeFlashcard(index) {
  const cards = getCustomFlashcards(state.activeChild);
  cards.splice(index, 1);
  saveCustomFlashcards(state.activeChild, cards);
  renderFlashcardEntry();
}

function clearAllFlashcards() {
  if (!confirm('Delete ALL custom flashcards for ' + CHILDREN[state.activeChild].name + '?')) return;
  saveCustomFlashcards(state.activeChild, []);
  renderFlashcardEntry();
}

function renderFlashcardEntry() {
  const child = CHILDREN[state.activeChild];
  document.getElementById('flashcardEntryWho').textContent = child.emoji + ' ' + child.name + ' — ' + child.info;
  const cards = getCustomFlashcards(state.activeChild);
  const label = document.getElementById('flashcardCountLabel');
  label.textContent = 'Your Flashcards (' + cards.length + '):';
  const container = document.getElementById('flashcardList');
  if (cards.length === 0) {
    container.innerHTML = '<p style="color:var(--text-dim);margin-top:8px;">No custom flashcards yet. Add some above!</p>';
  } else {
    container.innerHTML = cards.map((c, i) =>
      '<div style="background:var(--accent);border-radius:8px;padding:10px 12px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:0.85rem;font-weight:600;color:var(--text);">Q: ' + escapeHTML(c.q) + '</div>' +
          '<div style="font-size:0.8rem;color:var(--green);margin-top:2px;">A: ' + escapeHTML(c.a) + '</div>' +
        '</div>' +
        '<button onclick="removeFlashcard(' + i + ')" style="background:none;border:none;color:var(--highlight);font-size:1.2rem;cursor:pointer;padding:0 4px;flex-shrink:0;">×</button>' +
      '</div>'
    ).join('');
  }
  // Hide clear button if empty
  document.getElementById('clearAllFlashcardsBtn').style.display = cards.length > 0 ? '' : 'none';
}

function escapeHTML(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function genCustomFlashcard(childId) {
  const cards = getCustomFlashcards(childId);
  if (cards.length === 0) return null;
  // Cards are objects; anti-repeat by question text via a temp word list
  const qTexts = cards.map(c => c.q);
  const qPicked = pickWord('flashcards_' + childId, qTexts);
  const c = cards.find(card => card.q === qPicked) || cards[0];
  return { q: c.q, a: c.a, _isCustomFlashcard: true };
}

// Enter key on flashcard question input moves to answer input
document.getElementById('flashcardQ').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') { e.preventDefault(); document.getElementById('flashcardA').focus(); }
});
// Enter key on flashcard answer input submits
document.getElementById('flashcardA').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') { e.preventDefault(); addFlashcard(); }
});

// ═══════════════════════════════════════════
//  MULTIPLAYER MODE
// ═══════════════════════════════════════════

let multiplayerState = {
  players: [],       // [{id, lite}] — selected players
  currentPlayerIdx: 0,
  subject: null,
  active: false,
  quizStates: {}     // keyed by childId — stores each player's quizState
};

function renderMultiplayerSetup() {
  const container = document.getElementById('mpPlayerList');
  const kids = Object.keys(CHILDREN).filter(id => !isAdultChild(id)); // adults sit out multiplayer
  if (kids.length < 2) {
    container.innerHTML = '<p style="text-align:center;color:var(--text-dim);">Add at least 2 children to use multiplayer.</p>';
    document.getElementById('mpSubjectButtons').innerHTML = '';
    return;
  }
  container.innerHTML = kids.map(id => {
    const child = CHILDREN[id];
    const colorHex = childColor(child);
    const checked = multiplayerState.players.some(p => p.id === id);
    const isLite = multiplayerState.players.find(p => p.id === id)?.lite || false;
    const liteEligible = (child.grade || 0) <= 1; // easier mode toggle for the littles
    return `
      <div style="display:flex;align-items:center;gap:12px;padding:14px;margin-bottom:10px;background:var(--card);border-radius:12px;border:2px solid ${colorHex};">
        <input type="checkbox" id="mp_${id}" ${checked ? 'checked' : ''} onchange="toggleMPPlayer('${id}')"
          style="width:24px;height:24px;cursor:pointer;accent-color:${colorHex};">
        <label for="mp_${id}" style="flex:1;cursor:pointer;font-size:1.2rem;font-weight:600;">
          ${child.emoji} ${escapeHTML(child.name)}
          <span style="font-size:0.8rem;color:var(--text-dim);font-weight:400;margin-left:6px;">${escapeHTML(child.info)}</span>
        </label>
        ${liteEligible ? `
          <label style="font-size:0.75rem;color:var(--yellow);cursor:pointer;display:flex;align-items:center;gap:4px;">
            <input type="checkbox" id="mp_lite_${id}" ${isLite ? 'checked' : ''} onchange="toggleMPLite('${id}')"
              style="width:18px;height:18px;cursor:pointer;accent-color:var(--yellow);">
            Lite
          </label>
        ` : ''}
      </div>
    `;
  }).join('');

  // Subject buttons
  const subjectContainer = document.getElementById('mpSubjectButtons');
  const subjects = [
    { id: 'all', name: 'All Subjects', icon: '🎯' },
    { id: 'math', name: 'Math', icon: '🔢' },
    { id: 'english', name: 'English', icon: '📖' },
    { id: 'spelling', name: 'Spelling', icon: '🔤' }
  ];
  if (Object.values(CHILDREN).some(c => c.gradeWords)) subjects.push({ id: 'gradeWords', name: 'Grade Words', icon: '🎓' });
  subjectContainer.innerHTML = subjects.map(s =>
    `<button class="btn btn-primary" style="min-width:120px;" onclick="startMultiplayer('${s.id}')">${s.icon} ${s.name}</button>`
  ).join('') +
  `<button class="btn btn-primary" style="min-width:120px;" onclick="startMultiplayerBasics()">🔟 Back to Basics</button>`;
}

function toggleMPPlayer(id) {
  const idx = multiplayerState.players.findIndex(p => p.id === id);
  if (idx !== -1) {
    multiplayerState.players.splice(idx, 1);
  } else {
    multiplayerState.players.push({ id, lite: false });
  }
  renderMultiplayerSetup();
}

function toggleMPLite(id) {
  const player = multiplayerState.players.find(p => p.id === id);
  if (player) player.lite = !player.lite;
}

// Spelling is only right for kids who can spell. Littles (grade ≤1) and anyone
// without a personal spelling list get an age-appropriate stand-in instead:
// grade-0 English is letters & sounds, which never dead-ends the game.
function mpEffectiveSubject(subject, childId) {
  if (subject !== 'spelling') return subject;
  if (childGrade(childId) <= 1) return 'english';
  if (getSpellingWords(childId).length > 0) return 'spelling';
  return 'english';
}

function startMultiplayer(subject) {
  if (multiplayerState.players.length < 2) {
    alert('Select at least 2 players for multiplayer!');
    return;
  }
  multiplayerState.subject = subject;
  multiplayerState.currentPlayerIdx = 0;
  multiplayerState.active = true;
  multiplayerState.quizStates = {};
  state.multiplayerActive = true;

  // Initialize quiz states for all players (each at their own effective subject)
  for (const player of multiplayerState.players) {
    state.activeChild = player.id;
    startQuiz(mpEffectiveSubject(subject, player.id));
    quizState._multiplayer = true;
    multiplayerState.quizStates[player.id] = quizState;
  }

  // Start with first player — their first question is already loaded from startQuiz
  const firstPlayer = multiplayerState.players[0];
  state.activeChild = firstPlayer.id;
  quizState = multiplayerState.quizStates[firstPlayer.id];
  renderChildTabs();
  renderQuiz();
  speak(quizState.currentQuestion.q);
}

function mpNextPlayer() {
  // Save current player's quiz state
  const currentPlayer = multiplayerState.players[multiplayerState.currentPlayerIdx];
  multiplayerState.quizStates[currentPlayer.id] = quizState;
  saveQuizState();

  // Move to next player
  multiplayerState.currentPlayerIdx = (multiplayerState.currentPlayerIdx + 1) % multiplayerState.players.length;
  const nextPlayer = multiplayerState.players[multiplayerState.currentPlayerIdx];

  // Restore next player's quiz state and advance to next question
  state.activeChild = nextPlayer.id;
  quizState = multiplayerState.quizStates[nextPlayer.id];
  renderChildTabs();
  nextQuestion();
}

// ═══════════════════════════════════════════
//  QUIZ ENGINE
// ═══════════════════════════════════════════

// removeWordFromQuiz moved to Word Entry section above

function saveQuizState() {
  if (!quizState) return;
  const session = getSession(quizState.childId);
  const dist = quizState.quizDistracted;
  if (quizState.isAll) {
    for (const s of quizState.childSubjects) {
      const key = getLevelKey(s, dist);
      session.levels[key] = quizState.currentLevels[s];
      session.levels[s] = quizState.currentLevels[s]; // also save to legacy key
    }
  } else if (quizState.isNewWords) {
    const key = getLevelKey('newWords', dist);
    session.levels[key] = quizState.currentLevel;
    session.levels.newWords = quizState.currentLevel; // legacy
  } else if (!quizState.isWordStudy && !quizState.isSpelling && !quizState.isWordFlashcards && !quizState.isCustom && !quizState.isGradeWords) {
    const key = getLevelKey(quizState.subject, dist);
    session.levels[key] = quizState.currentLevel;
    session.levels[quizState.subject] = quizState.currentLevel; // legacy
    if (!session.history[quizState.subject]) session.history[quizState.subject] = [];
    session.history[quizState.subject] = quizState.results;
  }
  // Dashboard progress log
  if (quizState.isAll) {
    for (const s of quizState.childSubjects) logProgress(quizState.childId, s, quizState.currentLevels[s]);
  } else if (!quizState.isWordStudy && !quizState.isSpelling && !quizState.isWordFlashcards && !quizState.isCustom && !quizState.isGradeWords) {
    logProgress(quizState.childId, quizState.subject, quizState.currentLevel);
  }
  saveState();
}

const CORE_SUBJECTS = ['math', 'english', 'science'];

function getChildSubjects(childId) {
  const child = CHILDREN[childId];
  if (child && child.adult) return child.subjects || [];
  // Some kids skip science by preset flag
  if (child && child.noScience) return ['math', 'english'];
  // Younger kids (JK/SK + Grade 1) skip science
  if (childGrade(childId) <= 1) return ['math', 'english'];
  return CORE_SUBJECTS;
}

function startQuiz(subject) {
  const childId = state.activeChild;
  const session = getSession(childId);
  // Ensure newWords level exists (kids only)
  if (!isAdultChild(childId) && !session.levels.newWords) session.levels.newWords = session.levels.english;
  const isAll = subject === 'all';
  const isWordStudy = subject === 'wordStudy';
  const isNewWords = subject === 'newWords';
  const isER = subject === 'erQuestions';
  const isResearch = subject === 'newResearch';
  const isCustom = subject === 'custom';
  const isSpelling = subject === 'spelling';
  const isWordFlashcards = subject === 'wordFlashcards';
  const isGradeWords = subject === 'gradeWords';
  const isWriting = subject === 'writing';
  if (isGradeWords) gwBumpSession(childId);
  if (!isAdultChild(childId) && isWriting && session.levels.writing === undefined) session.levels.writing = session.levels.english;
  const childSubjects = getChildSubjects(childId);

  // For "all" mode, we track levels per subject individually
  const distracted = state.distracted;
  const startLevels = {};
  if (isAll) {
    for (const s of childSubjects) {
      const key = getLevelKey(s, distracted);
      startLevels[s] = session.levels[key] !== undefined ? session.levels[key] : session.levels[s];
    }
  } else if (isNewWords) {
    const key = getLevelKey('newWords', distracted);
    startLevels.newWords = session.levels[key] !== undefined ? session.levels[key] : session.levels.newWords;
  } else if (isER || isResearch) {
    startLevels[subject] = session.levels[subject] || 30;
  } else if (!isWordStudy && !isCustom && !isSpelling && !isWordFlashcards && !isGradeWords) {
    const key = getLevelKey(subject, distracted);
    startLevels[subject] = session.levels[key] !== undefined ? session.levels[key] : session.levels[subject];
  }

  const prevHistory = isAll ? [] : (session.history[subject] || []);

  const getStartLevel = () => {
    if (isAll) return null;
    if (isNewWords) {
      const key = getLevelKey('newWords', distracted);
      return session.levels[key] !== undefined ? session.levels[key] : session.levels.newWords;
    }
    if (isER) return session.levels.erQuestions || 30;
    if (isResearch) return session.levels.newResearch || 30;
    if (isWordStudy || isCustom || isSpelling || isWordFlashcards || isGradeWords) return 0;
    const key = getLevelKey(subject, distracted);
    return session.levels[key] !== undefined ? session.levels[key] : session.levels[subject];
  };
  const startLevel = getStartLevel();

  quizState = {
    childId,
    subject,
    isAll,
    isWordStudy,
    isNewWords,
    isER,
    isCustom,
    isSpelling,
    isWordFlashcards,
    isGradeWords,
    isWriting,
    isResearch,
    quizDistracted: distracted, // lock mode for this session
    currentLevels: { ...startLevels },
    currentLevel: isAll ? (session.levels[getLevelKey(childSubjects[0], distracted)] || session.levels[childSubjects[0]]) : startLevel,
    startLevels: { ...startLevels },
    startLevel: startLevel,
    currentSubject: isAll ? childSubjects[0] : subject,
    childSubjects,
    subjectRotation: 0,
    questionNum: 0,
    results: [...prevHistory],
    sessionResults: [],
    repeatQueue: [],
    showingAnswer: false,
    currentQuestion: null,
    correctRun: 0,
    incorrectRun: 0
  };

  streak = 0;
  bestStreak = 0;

  showScreen('quiz');
  nextQuestion();
}

function nextQuestion() {
  quizState.questionNum++;
  const distracted = state.distracted;

  // Rotate subject in "all" mode.
  // When science is available it's weighted to ~15% (it's a fixed question bank,
  // so heavy rotation would burn through it); math/english split the rest.
  if (quizState.isAll) {
    if (quizState.childSubjects.includes('science')) {
      const r = Math.random();
      if (r < 0.15) {
        quizState.currentSubject = 'science';
      } else if (r < 0.575) {
        quizState.currentSubject = 'math';
      } else {
        quizState.currentSubject = 'english';
      }
    } else {
      quizState.currentSubject = quizState.childSubjects[quizState.subjectRotation % quizState.childSubjects.length];
      quizState.subjectRotation++;
    }
    quizState.currentLevel = quizState.currentLevels[quizState.currentSubject];
  }

  // Check repeat queue
  let fromRepeat = false;
  const repeatIdx = quizState.repeatQueue.findIndex(r => r.repeatAtNum <= quizState.questionNum);
  let question;

  if (repeatIdx >= 0) {
    question = quizState.repeatQueue[repeatIdx].question;
    quizState.repeatQueue.splice(repeatIdx, 1);
    fromRepeat = true;
  } else if (quizState.isWordStudy) {
    question = genWordStudy(quizState.childId);
    if (!question) {
      alert('No words in your Word Study list! Add words in Word Entry first.');
      setWordCategory('study');
      showScreen('wordEntry');
      return;
    }
    // Track how many times each word has been shown this session.
    // 2nd+ appearance hides the Mastered button (must wait for fresh session).
    if (!quizState.wordStudyCounts) quizState.wordStudyCounts = {};
    const w = question._customWord;
    if (w) {
      quizState.wordStudyCounts[w] = (quizState.wordStudyCounts[w] || 0) + 1;
      if (quizState.wordStudyCounts[w] > 1) question._wordStudyRepeat = true;
    }
  } else if (quizState.isSpelling) {
    question = genSpelling(quizState.childId);
    if (!question) {
      alert('No words in your Spelling list! Add words in Word Entry first.');
      setWordCategory('spelling');
      showScreen('wordEntry');
      return;
    }
  } else if (quizState.isWordFlashcards) {
    question = genWordFlashcard(quizState.childId);
    if (!question) {
      alert('All words mastered! 🎉');
      showScreen('subject');
      return;
    }
  } else if (quizState.isGradeWords) {
    question = genGradeWord(quizState.childId);
    if (!question) {
      alert('🎉 Every word in this list is mastered! Amazing work!');
      showScreen('subject');
      return;
    }
  } else if (quizState.isNewWords) {
    question = genNewWord(quizState.currentLevel);
  } else if (quizState.isCustom) {
    question = genCustomFlashcard(quizState.childId);
    if (!question) {
      alert('No flashcards! Add some in Flashcard Entry first.');
      showScreen('subject');
      return;
    }
  } else if (quizState.isER) {
    question = genERQuestion(quizState.currentLevel);
  } else if (quizState.isResearch) {
    question = genERResearch(quizState.currentLevel);
  } else {
    // Try up to 5 times to avoid repeating recent question text
    let attempts = 0;
    do {
      question = generateQuestion(quizState.currentSubject, quizState.currentLevel, distracted);
      attempts++;
    } while (attempts < 5 && quizState.recentQuestionTexts && quizState.recentQuestionTexts.has(question.q));
  }

  // Track recent question texts to minimize repeats
  if (!quizState.recentQuestionTexts) quizState.recentQuestionTexts = new Set();
  quizState.recentQuestionTexts.add(question.q);
  // Keep set manageable — clear when it gets large
  if (quizState.recentQuestionTexts.size > 200) {
    const arr = [...quizState.recentQuestionTexts];
    quizState.recentQuestionTexts = new Set(arr.slice(-100));
  }

  quizState.currentQuestion = question;
  quizState.currentQuestion._fromRepeat = fromRepeat;
  quizState.currentQuestion._subject = quizState.currentSubject;
  quizState.showingAnswer = false;

  renderQuiz();
  updateStreakDisplay();

  // TTS: read the question aloud
  speak(question.q);

  // Start timer
  if (state.timer) startTimer();

  // Start voice recognition
  if (state.voice) startVoiceRecognition();
}

function renderQuiz() {
  const child = CHILDREN[quizState.childId];
  const grade = Math.floor(quizState.currentLevel / 10);
  const decile = quizState.currentLevel % 10;
  let currentSubjName;
  if (quizState.isER) currentSubjName = 'ER Questions';
  else if (quizState.isResearch) currentSubjName = 'New Research';
  else if (quizState.isAll) currentSubjName = SUBJECTS.find(s => s.id === quizState.currentSubject).name;
  else currentSubjName = (SUBJECTS.find(s => s.id === quizState.subject) || {name: quizState.subject}).name;
  const distracted = state.distracted;

  const adult = isAdultChild(quizState.childId);
  const levelLabel = adult
    ? (() => { const l = quizState.currentLevel; return l < 20 ? 'Intern' : l < 40 ? 'Resident' : l < 50 ? 'Attending' : 'Expert'; })() + ` (${quizState.currentLevel})`
    : `Grade ${grade}.${decile}`;

  // In multiplayer, show big player name banner
  const isMP = multiplayerState.active;
  let infoPrefix = '';
  if (isMP) {
    infoPrefix = `🎮 `;
  }
  if (quizState.isGradeWords) {
    const st = gradeWordsStats(quizState.childId);
    document.getElementById('quizInfo').textContent = st
      ? `${infoPrefix}${child.emoji} ${child.name} | ${currentSubjName} | 📚 Level ${st.level + 1}/${st.levels} | ⭐ ${st.mastered} mastered${st.reviewDue ? ' | 🔁 ' + st.reviewDue + ' to review' : ''} | Q#${quizState.questionNum}`
      : '';
  } else {
    document.getElementById('quizInfo').textContent =
      `${infoPrefix}${child.emoji} ${child.name} | ${currentSubjName} | ${levelLabel} | Q#${quizState.questionNum} | ${distracted ? '🏃 Distracted' : '🎯 Focused'} | Repeat queue: ${quizState.repeatQueue.length}`;
  }

  // Show/hide scratchpad button
  updateScratchpadBtn();
  // Auto-close scratchpad on new question and clear it
  if (scratchpadOpen) { toggleScratchpad(); }

  // Show large player name banner in multiplayer
  const mpBanner = document.getElementById('mpBanner');
  if (isMP) {
    mpBanner.style.display = '';
    mpBanner.style.border = `3px solid ${childColor(child)}`;
    mpBanner.textContent = `${child.emoji} ${child.name}'s Turn!`;
  } else {
    mpBanner.style.display = 'none';
  }

  // Word Study: show large display word for Cole/Mackenzie to read
  const questionTextEl = document.getElementById('questionText');
  if (quizState.isWordFlashcards && quizState.currentQuestion._wordFlashcardBigWord) {
    // Word Flashcards: show the word in big white letters
    questionTextEl.innerHTML = '<div style="font-size:4rem;font-weight:800;letter-spacing:4px;color:white;">' + quizState.currentQuestion.q.toUpperCase() + '</div>';
  } else if (quizState.currentQuestion._wordStudyBigWord) {
    // Cole/Mack Word Study: show word in big white letters
    questionTextEl.innerHTML = '<div style="font-size:4rem;font-weight:800;letter-spacing:4px;color:white;">' + quizState.currentQuestion.q.toUpperCase() + '</div>';
  } else if (quizState.currentQuestion._gwBigWord) {
    // Grade Words (read-aloud): show the word big; flag review checks
    const reviewTag = quizState.currentQuestion._gwReview ? '<div style="font-size:0.85rem;color:var(--yellow);margin-bottom:8px;">🔁 Mastery check — read it again!</div>' : '';
    questionTextEl.innerHTML = reviewTag + '<div style="font-size:4rem;font-weight:800;letter-spacing:4px;color:white;">' + quizState.currentQuestion.q.toUpperCase() + '</div>';
  } else if (quizState.isWordStudy && quizState.currentQuestion._displayWord && !quizState.showingAnswer) {
    questionTextEl.innerHTML = quizState.currentQuestion.q + '<div style="font-size:3rem;margin-top:20px;font-weight:800;letter-spacing:4px;">' + quizState.currentQuestion._displayWord + '</div>';
  } else {
    questionTextEl.textContent = quizState.currentQuestion.q;
  }

  const answerEl = document.getElementById('answerText');
  const buttonsEl = document.getElementById('quizButtons');

  if (quizState.showingAnswer) {
    // Build answer display
    let answerHTML = quizState.currentQuestion.a;
    // Word Flashcards: show word again in big letters + sentence underneath
    if (quizState.isWordFlashcards && quizState.currentQuestion._wordFlashcardSentence) {
      answerHTML = '<div style="font-size:3rem;font-weight:800;letter-spacing:3px;color:white;">' + quizState.currentQuestion.a.toUpperCase() + '</div>';
      answerHTML += '<div style="font-size:1.1rem;color:var(--text-dim);margin-top:16px;font-style:italic;font-weight:400;line-height:1.6;">"' + quizState.currentQuestion._wordFlashcardSentence + '"</div>';
    }
    // Grade Words (read-aloud): show the word big again + an example sentence
    if (quizState.isGradeWords && quizState.currentQuestion._gwBigWord) {
      answerHTML = '<div style="font-size:3rem;font-weight:800;letter-spacing:3px;color:white;">' + quizState.currentQuestion.a.toUpperCase() + '</div>';
      if (quizState.currentQuestion._gwSentence) {
        answerHTML += '<div style="font-size:1.1rem;color:var(--text-dim);margin-top:16px;font-style:italic;font-weight:400;line-height:1.6;">"' + quizState.currentQuestion._gwSentence + '"</div>';
      }
    }
    // New Words / Word Study / Grade Words (meaning): example sentence is hidden behind a button — only revealed on click.
    if ((quizState.isNewWords || quizState.isWordStudy || quizState.isGradeWords) && quizState.currentQuestion._sentence) {
      const safeSentence = quizState.currentQuestion._sentence
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
      answerHTML += `
        <div id="exampleSentenceWrap" style="margin-top:12px;">
          <button id="exampleSentenceBtn" onclick="
            this.style.display='none';
            document.getElementById('exampleSentenceText').style.display='block';
          " style="background:var(--accent);border:1px solid var(--text-dim);color:var(--text);padding:6px 14px;border-radius:8px;font-size:0.8rem;cursor:pointer;">📖 Show Example Sentence</button>
          <div id="exampleSentenceText" style="display:none;font-size:0.9rem;color:var(--text-dim);margin-top:8px;font-style:italic;font-weight:400;">Example: "${safeSentence}"</div>
        </div>`;
    }
    // ER Research: show article citation and context
    if (quizState.isResearch && quizState.currentQuestion._article) {
      answerHTML += `<div style="font-size:0.75rem;color:var(--yellow);margin-top:12px;font-weight:400;text-align:left;">📄 ${quizState.currentQuestion._article}</div>`;
    }
    if (quizState.isResearch && quizState.currentQuestion._context) {
      answerHTML += `<div style="font-size:0.8rem;color:var(--text-dim);margin-top:8px;font-weight:400;text-align:left;line-height:1.5;padding:10px;background:rgba(255,255,255,0.05);border-radius:8px;">💡 ${quizState.currentQuestion._context}</div>`;
    }
    answerEl.innerHTML = answerHTML;
    answerEl.style.display = 'block';

    // Build buttons
    let extraButtons = '';
    // Word Study: add Mastered button (only on first appearance this session; repeats already show the word again so they aren't truly mastered yet).
    // The Mastered button is small to keep the main Correct/Difficulty/Incorrect row dominant.
    if (quizState.isWordStudy && quizState.currentQuestion._customWord
        && !quizState.currentQuestion._wordStudyRepeat
        && !quizState.currentQuestion._fromRepeat) {
      const safeWord = quizState.currentQuestion._customWord.replace(/'/g, "\\'");
      extraButtons += `<button class="btn" style="background:#2e7d32;margin-top:8px;font-size:0.75rem;padding:6px 12px;" onclick="masterWord('${safeWord}')">⭐ Mastered</button>`;
    }
    // Spelling: add Remove from List button
    if (quizState.isSpelling && quizState.currentQuestion._customWord) {
      const safeWord = quizState.currentQuestion._customWord.replace(/'/g, "\\'");
      extraButtons += `<button class="btn" style="background:#7b1fa2;margin-top:8px;" onclick="removeSpellingWord('${safeWord}')">🗑 Remove from List</button>`;
    }
    // Word Flashcards: add Mastered button
    if (quizState.isWordFlashcards && quizState.currentQuestion._wordFlashcard) {
      const safeWord = quizState.currentQuestion._wordFlashcard.replace(/'/g, "\\'");
      extraButtons += `<button class="btn" style="background:#2e7d32;margin-top:8px;" onclick="masterWordFlashcard('${safeWord}')">⭐ Mastered</button>`;
    }
    // Grade Words: Mastered button, or confirm/practice buttons on a mastery re-check
    if (quizState.isGradeWords && quizState.currentQuestion._gwWord) {
      const safeWord = quizState.currentQuestion._gwWord.replace(/'/g, "\\'");
      if (quizState.currentQuestion._gwReview) {
        extraButtons += `<button class="btn" style="background:#2e7d32;margin-top:8px;" onclick="gwConfirmMastery('${safeWord}')">✓ Still Got It</button>`;
        extraButtons += `<button class="btn" style="background:#c62828;margin-top:8px;" onclick="gwNeedsPractice('${safeWord}')">🔁 Practice Again</button>`;
      } else {
        extraButtons += `<button class="btn" style="background:#2e7d32;margin-top:8px;font-size:0.8rem;padding:6px 12px;" onclick="masterGradeWord('${safeWord}')">⭐ Mastered</button>`;
      }
    }
    // New Words: add "Add to Word List" button (goes to Word Study only)
    if (quizState.isNewWords && quizState.currentQuestion._newWord) {
      const safeNewWord = quizState.currentQuestion._newWord.replace(/'/g, "\\'");
      extraButtons += `<button class="btn" style="background:#1565c0;margin-top:8px;" onclick="addNewWordToList('${safeNewWord}')">📝 Add to Word Study</button>`;
    }

    buttonsEl.innerHTML = `
      <button class="btn btn-correct" onclick="recordAnswer('correct')">✓ Correct</button>
      <button class="btn btn-difficulty" onclick="recordAnswer('difficulty')">~ With Difficulty</button>
      <button class="btn btn-incorrect" onclick="recordAnswer('incorrect')">✗ Incorrect</button>
      <button class="btn" style="background:var(--accent);margin-top:8px;" onclick="skipQuestion()">⏭ Skip Question</button>
      ${extraButtons}
      <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:12px;">
        <button onclick="nudgeLevel(-1)" style="font-size:0.65rem;padding:4px 8px;background:var(--accent);color:var(--text-dim);border:1px solid var(--text-dim);border-radius:6px;cursor:pointer;">▼ decile</button>
        <button onclick="nudgeLevel(1)" style="font-size:0.65rem;padding:4px 8px;background:var(--accent);color:var(--text-dim);border:1px solid var(--text-dim);border-radius:6px;cursor:pointer;">▲ decile</button>
      </div>
    `;
  } else {
    answerEl.style.display = 'none';
    buttonsEl.innerHTML = `
      <button class="btn btn-show" onclick="showAnswer()">Show Answer</button>
      <button class="btn" style="background:var(--accent);margin-top:8px;" onclick="skipQuestion()">⏭ Skip Question</button>
    `;
  }
}

function showAnswer() {
  quizState.showingAnswer = true;
  stopTimer();
  stopVoiceRecognition();
  renderQuiz();
  // TTS: read the answer
  speak('The answer is: ' + quizState.currentQuestion.a);
}

function nudgeLevel(delta) {
  const newLevel = Math.max(0, Math.min(99, quizState.currentLevel + delta));
  quizState.currentLevel = newLevel;
  if (quizState.isAll) {
    quizState.currentLevels[quizState.currentSubject] = newLevel;
  }
  // Update the info line to reflect the change
  renderQuiz();
}

function skipQuestion() {
  // Skip without affecting difficulty or subject rotation
  stopTimer();
  stopVoiceRecognition();
  window.speechSynthesis.cancel();
  const distracted = state.distracted;
  let question;
  if (quizState.isWordStudy) {
    question = genWordStudy(quizState.childId);
    if (!question) { alert('No words left in your list!'); showScreen('subject'); return; }
  } else if (quizState.isSpelling) {
    question = genSpelling(quizState.childId);
    if (!question) { alert('No spelling words left!'); showScreen('subject'); return; }
  } else if (quizState.isWordFlashcards) {
    question = genWordFlashcard(quizState.childId);
    if (!question) { alert('All words mastered! 🎉'); showScreen('subject'); return; }
  } else if (quizState.isGradeWords) {
    question = genGradeWord(quizState.childId);
    if (!question) { alert('🎉 Every word in this list is mastered!'); showScreen('subject'); return; }
  } else if (quizState.isNewWords) {
    question = genNewWord(quizState.currentLevel);
  } else if (quizState.isCustom) {
    question = genCustomFlashcard(quizState.childId);
    if (!question) { alert('No flashcards left!'); showScreen('subject'); return; }
  } else if (quizState.isER) {
    question = genERQuestion(quizState.currentLevel);
  } else if (quizState.isResearch) {
    question = genERResearch(quizState.currentLevel);
  } else {
    question = generateQuestion(quizState.currentSubject, quizState.currentLevel, distracted);
  }
  question._subject = quizState.currentSubject;
  quizState.currentQuestion = question;
  quizState.showingAnswer = false;
  quizState.questionNum++;
  renderQuiz();
  updateStreakDisplay();
  speak(question.q);
  if (state.timer) startTimer();
  if (state.voice) startVoiceRecognition();
}

function recordAnswer(result) {
  const q = quizState.currentQuestion;
  const levelBefore = quizState.currentLevel;

  // Streak tracking and sounds
  if (result === 'correct') {
    streak++;
    if (streak > bestStreak) bestStreak = streak;
    if (streak >= 5 && streak % 5 === 0) {
      playSound('streak');
      speak(`Amazing! ${streak} in a row!`);
    } else {
      playSound('correct');
    }
  } else if (result === 'incorrect') {
    if (streak >= 3) speak(`Streak ended at ${streak}`);
    streak = 0;
    playSound('incorrect');
  } else {
    // difficulty — don't break streak but don't grow it
    playSound('correct');
  }
  updateStreakDisplay();

  // Record
  const record = {
    question: q.q,
    answer: q.a,
    result,
    level: quizState.currentLevel,
    subject: quizState.currentSubject,
    timestamp: Date.now()
  };
  quizState.results.push(record);
  quizState.sessionResults.push(record);

  // Adaptive difficulty — need 3 correct to move up 1 decile, 3 incorrect to move down 1
  if (!q._fromRepeat) {
    if (result === 'correct') {
      quizState.correctRun++;
      quizState.incorrectRun = 0;
      if (quizState.correctRun >= 3) {
        quizState.currentLevel = Math.min(99, quizState.currentLevel + 1);
        quizState.correctRun = 0;
      }
    } else if (result === 'difficulty') {
      // Doesn't break correct run but doesn't add to it; resets incorrect run
      quizState.incorrectRun = 0;
    } else {
      // incorrect
      quizState.incorrectRun++;
      quizState.correctRun = 0;
      if (quizState.incorrectRun >= 3) {
        quizState.currentLevel = Math.max(0, quizState.currentLevel - 1);
        quizState.incorrectRun = 0;
      }
    }
    // Update per-subject level in "all" mode
    if (quizState.isAll) {
      quizState.currentLevels[quizState.currentSubject] = quizState.currentLevel;
    }
  }

  // Spaced repetition
  if (result === 'incorrect') {
    quizState.repeatQueue.push({ question: { q: q.q, a: q.a }, repeatAtNum: quizState.questionNum + 10 });
    quizState.repeatQueue.push({ question: { q: q.q, a: q.a }, repeatAtNum: quizState.questionNum + 20 });
  } else if (result === 'difficulty') {
    quizState.repeatQueue.push({ question: { q: q.q, a: q.a }, repeatAtNum: quizState.questionNum + 15 });
  }

  saveQuizState();

  // In multiplayer mode, switch to next player after each answer
  if (multiplayerState.active) {
    mpNextPlayer();
  } else {
    nextQuestion();
  }
}

function finishQuiz() {
  saveQuizState();
  stopTimer();
  stopVoiceRecognition();
  window.speechSynthesis.cancel();

  // End multiplayer mode
  if (multiplayerState.active) {
    multiplayerState.active = false;
    state.multiplayerActive = false;
    renderChildTabs();
  }

  const results = quizState.sessionResults;
  const childName = CHILDREN[quizState.childId].name;
  const isAll = quizState.isAll;

  const total = results.length;
  const correct = results.filter(r => r.result === 'correct').length;
  const difficulty = results.filter(r => r.result === 'difficulty').length;
  const incorrect = results.filter(r => r.result === 'incorrect').length;
  const pct = total > 0 ? Math.round(correct / total * 100) : 0;

  let html = `
    <h2>${childName}'s ${isAll ? 'All Subjects' : SUBJECTS.find(s => s.id === quizState.subject).name} Report</h2>

    <div class="stat-row">
      <div class="stat-box">
        <div class="stat-val">${total}</div>
        <div class="stat-label">Questions</div>
      </div>
      <div class="stat-box">
        <div class="stat-val" style="color:var(--green)">${correct}</div>
        <div class="stat-label">Correct</div>
      </div>
      <div class="stat-box">
        <div class="stat-val" style="color:var(--yellow)">${difficulty}</div>
        <div class="stat-label">With Difficulty</div>
      </div>
      <div class="stat-box">
        <div class="stat-val" style="color:var(--highlight)">${incorrect}</div>
        <div class="stat-label">Incorrect</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${pct}%</div>
        <div class="stat-label">Accuracy</div>
      </div>
      <div class="stat-box">
        <div class="stat-val" style="color:var(--yellow)">🔥 ${bestStreak}</div>
        <div class="stat-label">Best Streak</div>
      </div>
    </div>
  `;

  // Grade level report — per subject in "all" mode, single subject otherwise
  const subjectsToReport = isAll ? quizState.childSubjects : [quizState.subject];

  for (const subj of subjectsToReport) {
    const subjLabel = SUBJECTS.find(s => s.id === subj).name;
    const finalLevel = isAll ? quizState.currentLevels[subj] : quizState.currentLevel;
    const startLevel = isAll ? quizState.startLevels[subj] : quizState.startLevel;
    const finalGrade = Math.floor(finalLevel / 10);
    const finalDecile = finalLevel % 10;
    const startGrade = Math.floor(startLevel / 10);
    const startDecile = startLevel % 10;
    const gradeColor = finalLevel >= startLevel ? 'var(--green)' : 'var(--highlight)';
    const gradeWidth = ((finalDecile + 1) / 10) * 100;

    html += `
      <h3 style="margin-top:20px;">${subjLabel}</h3>
      <table class="report-table">
        <tr><th>Metric</th><th>Value</th></tr>
        <tr><td>Starting Level</td><td>Grade ${startGrade}, Decile ${startDecile}/10</td></tr>
        <tr><td>Final Level</td><td style="color:${gradeColor};font-weight:700">Grade ${finalGrade}, Decile ${finalDecile}/10</td></tr>
        <tr><td>Change</td><td>${finalLevel >= startLevel ? '↑' : '↓'} ${Math.abs(finalLevel - startLevel)} levels</td></tr>
      </table>
      <p style="margin-bottom:4px;font-size:0.9rem;">Grade ${finalGrade} Position (Decile ${finalDecile}/10):</p>
      <div class="grade-bar">
        <div class="grade-fill" style="width:${gradeWidth}%;background:${gradeColor}"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.7rem;color:var(--text-dim);margin-top:2px;">
        <span>Grade ${finalGrade}.0</span><span>Grade ${finalGrade}.5</span><span>Grade ${finalGrade}.9</span>
      </div>
    `;
  }

  let recentWrong = results.filter(r => r.result === 'incorrect').slice(-5);
  if (recentWrong.length > 0) {
    html += `<h3 style="margin-top:20px;">Questions to Review</h3>
    <table class="report-table">
      <tr><th>Question</th><th>Answer</th></tr>
      ${recentWrong.map(r => `<tr><td>${r.question}</td><td>${r.answer}</td></tr>`).join('')}
    </table>`;
  }

  // Level history mini-chart
  if (results.length > 1) {
    const levels = results.map(r => r.level);
    const minL = Math.min(...levels);
    const maxL = Math.max(...levels);
    html += `<h3>Difficulty Progression</h3><div style="font-family:monospace;font-size:0.8rem;color:var(--text-dim);line-height:1.6;">`;
    const step = Math.max(1, Math.floor(results.length / 20));
    for (let i = 0; i < results.length; i += step) {
      const r = results[i];
      const g = Math.floor(r.level / 10);
      const d = r.level % 10;
      const bar = '█'.repeat(Math.max(1, Math.round((r.level - minL + 1) / Math.max(1, maxL - minL + 1) * 20)));
      const color = r.result === 'correct' ? 'var(--green)' : r.result === 'difficulty' ? 'var(--yellow)' : 'var(--highlight)';
      html += `<div>Q${String(i+1).padStart(3,' ')} <span style="color:${color}">${bar}</span> G${g}.${d}</div>`;
    }
    html += `</div>`;
  }

  document.getElementById('reportContent').innerHTML = html;
  showScreen('report');
  quizState = null;
}

// ═══════════════════════════════════════════
//  SCRATCHPAD (for Logan's math)
// ═══════════════════════════════════════════

let scratchpadOpen = false;
let scratchpadDrawing = false;
let scratchpadEraser = false;

function toggleScratchpadEraser() {
  scratchpadEraser = !scratchpadEraser;
  updateScratchpadCursor();
  const btn = document.getElementById('scratchpadEraserBtn');
  if (btn) {
    if (scratchpadEraser) {
      btn.style.background = 'var(--highlight)';
      btn.style.color = 'white';
      btn.textContent = '🩹 Eraser ON';
    } else {
      btn.style.background = 'var(--accent)';
      btn.style.color = 'var(--text)';
      btn.textContent = '🩹 Eraser';
    }
  }
}

function updateScratchpadCursor() {
  const c = document.getElementById('scratchpadCanvas');
  if (!c) return;
  c.style.cursor = scratchpadEraser ? 'cell' : 'crosshair';
}

function toggleScratchpad() {
  const overlay = document.getElementById('scratchpadOverlay');
  scratchpadOpen = !scratchpadOpen;
  overlay.style.display = scratchpadOpen ? 'flex' : 'none';
  if (scratchpadOpen) {
    // Reset to pen mode each time the scratchpad opens.
    if (scratchpadEraser) toggleScratchpadEraser();
    initScratchpad();
    updateScratchpadCursor();
    // Show the current question at the top
    if (quizState && quizState.currentQuestion) {
      document.getElementById('scratchpadQuestionBar').textContent = quizState.currentQuestion.q;
    }
  }
}

function initScratchpad() {
  const canvas = document.getElementById('scratchpadCanvas');
  const rect = canvas.parentElement.getBoundingClientRect();
  const questionBarHeight = document.getElementById('scratchpadQuestionBar').offsetHeight;
  const headerHeight = canvas.parentElement.querySelector('div').offsetHeight + questionBarHeight;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight - headerHeight - 10;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Remove old listeners by cloning
  const newCanvas = canvas.cloneNode(true);
  canvas.parentNode.replaceChild(newCanvas, canvas);

  const c = newCanvas;
  const cx = c.getContext('2d');
  cx.fillStyle = 'white';
  cx.fillRect(0, 0, c.width, c.height);
  cx.strokeStyle = '#333';
  cx.lineWidth = 2;
  cx.lineCap = 'round';
  cx.lineJoin = 'round';

  function getPos(e) {
    const rect = c.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : e;
    return { x: (touch.clientX - rect.left) * (c.width / rect.width), y: (touch.clientY - rect.top) * (c.height / rect.height) };
  }

  function applyDrawMode() {
    if (scratchpadEraser) {
      cx.strokeStyle = 'white';
      cx.lineWidth = 24;
    } else {
      cx.strokeStyle = '#333';
      cx.lineWidth = 2;
    }
  }

  function startDraw(e) {
    e.preventDefault();
    scratchpadDrawing = true;
    applyDrawMode();
    const pos = getPos(e);
    cx.beginPath();
    cx.moveTo(pos.x, pos.y);
  }

  function draw(e) {
    e.preventDefault();
    if (!scratchpadDrawing) return;
    applyDrawMode();
    const pos = getPos(e);
    cx.lineTo(pos.x, pos.y);
    cx.stroke();
  }

  function endDraw(e) {
    e.preventDefault();
    scratchpadDrawing = false;
  }

  // Mouse events
  c.addEventListener('mousedown', startDraw);
  c.addEventListener('mousemove', draw);
  c.addEventListener('mouseup', endDraw);
  c.addEventListener('mouseleave', endDraw);

  // Touch events
  c.addEventListener('touchstart', startDraw, { passive: false });
  c.addEventListener('touchmove', draw, { passive: false });
  c.addEventListener('touchend', endDraw);
  c.addEventListener('touchcancel', endDraw);
}

function clearScratchpad() {
  const canvas = document.getElementById('scratchpadCanvas');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Show/hide scratchpad icon based on child and subject
function updateScratchpadBtn() {
  const btn = document.getElementById('scratchpadBtn');
  if (!btn || !quizState) { if (btn) btn.style.display = 'none'; return; }
  // Show for Logan on math questions (or any math in All Subjects)
  const isMath = quizState.currentSubject === 'math' || quizState.subject === 'math';
  const isWriting = quizState.currentSubject === 'writing' || quizState.subject === 'writing';
  // Scratchpad: per-child flag (family preset) or any kid grade 3+ (younger kids do mental math only)
  const spChild = CHILDREN[quizState.childId];
  const spEnabled = spChild && (spChild.scratchpad || (IS_GENERIC && (spChild.grade || 0) >= 3));
  // Writing always offers the scratchpad — it's a writing exercise.
  btn.style.display = ((spEnabled && isMath) || isWriting) ? 'block' : 'none';
}

// ═══════════════════════════════════════════
//  KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════

document.addEventListener('keydown', (e) => {
  if (!quizState) return;

  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (!quizState.showingAnswer) {
      showAnswer();
    }
  } else if (quizState.showingAnswer) {
    if (e.key === '1' || e.key === 'c' || e.key === 'C') recordAnswer('correct');
    else if (e.key === '2' || e.key === 'd' || e.key === 'D') recordAnswer('difficulty');
    else if (e.key === '3' || e.key === 'i' || e.key === 'I') recordAnswer('incorrect');
  }
});

// ═══════════════════════════════════════════
//  MODE TOGGLE
// ═══════════════════════════════════════════

function toggleMode() {
  state.distracted = !state.distracted;
  updateToggleVisual();
  saveState();
}

function updateToggleVisual() {
  const el = document.getElementById('modeToggle');
  if (state.distracted) {
    el.classList.add('on');
  } else {
    el.classList.remove('on');
  }
}

// ═══════════════════════════════════════════
//  FEATURE TOGGLES (TTS, Voice, Timer)
// ═══════════════════════════════════════════

function toggleFeature(feat) {
  state[feat] = !state[feat];
  updateFeatureToggles();
  saveState();
  // Stop voice recognition if toggled off
  if (feat === 'voice' && !state.voice) stopVoiceRecognition();
  // Stop timer if toggled off
  if (feat === 'timer' && !state.timer) stopTimer();
}

function updateFeatureToggles() {
  ['tts', 'voice', 'timer'].forEach(f => {
    const el = document.getElementById(f + 'Toggle');
    if (el) {
      if (state[f]) el.classList.add('on');
      else el.classList.remove('on');
    }
  });
}

// ── Text-to-Speech ──

function speak(text) {
  if (!state.tts) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9;
  u.pitch = 1;
  u.lang = 'en-CA';
  window.speechSynthesis.speak(u);
}

// ── Sound Effects (Web Audio API) ──

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
  // Ensure AudioContext is resumed (iOS requires user gesture)
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === 'correct') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(659, now + 0.1);
    osc.frequency.setValueAtTime(784, now + 0.2);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (type === 'streak') {
    // Triumphant ascending arpeggio
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(659, now + 0.08);
    osc.frequency.setValueAtTime(784, now + 0.16);
    osc.frequency.setValueAtTime(1047, now + 0.24);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc.start(now);
    osc.stop(now + 0.5);
  } else if (type === 'incorrect') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.setValueAtTime(150, now + 0.15);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === 'timerWarning') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'timeUp') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.setValueAtTime(200, now + 0.2);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

function updateStreakDisplay() {
  const el = document.getElementById('streakDisplay');
  if (!el) return;
  if (streak >= 3) {
    el.textContent = `🔥 Streak: ${streak}!` + (streak >= 5 ? ' 🔥🔥' : '') + (streak >= 10 ? '🔥' : '');
    el.style.display = 'block';
  } else if (streak > 0) {
    el.textContent = `✓ ${streak} in a row`;
    el.style.display = 'block';
  } else {
    el.textContent = '';
  }
}

// ── Timer ──

function startTimer() {
  stopTimer();
  if (!state.timer) return;
  timerSeconds = state.distracted ? TIMER_DURATION.distracted : TIMER_DURATION.focused;
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerDisplay();
    if (timerSeconds === 10) playSound('timerWarning');
    if (timerSeconds === 5) playSound('timerWarning');
    if (timerSeconds <= 0) {
      playSound('timeUp');
      stopTimer();
      // Auto show answer when time is up
      if (quizState && !quizState.showingAnswer) {
        showAnswer();
      }
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  const el = document.getElementById('timerDisplay');
  if (el) { el.textContent = ''; el.className = 'timer-display'; }
}

function updateTimerDisplay() {
  const el = document.getElementById('timerDisplay');
  if (!el || !state.timer) { if (el) el.textContent = ''; return; }
  el.textContent = `⏱ ${timerSeconds}s`;
  el.className = 'timer-display';
  if (timerSeconds <= 5) el.classList.add('danger');
  else if (timerSeconds <= 10) el.classList.add('warning');
}

// ── Voice Recognition ──

let recognition = null;
let voiceListening = false;

function startVoiceRecognition() {
  if (!state.voice) return;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    document.getElementById('voiceStatus').textContent = 'Voice not supported on this browser';
    return;
  }
  stopVoiceRecognition();
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-CA';

  const statusEl = document.getElementById('voiceStatus');

  recognition.onstart = () => {
    voiceListening = true;
    if (statusEl) { statusEl.textContent = '🎤 Listening...'; statusEl.className = 'voice-status listening'; }
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.toLowerCase().trim();
    if (statusEl) statusEl.textContent = `🎤 Heard: "${transcript}"`;

    if (event.results[0].isFinal && quizState) {
      // Check if the heard answer matches
      const answer = quizState.currentQuestion.a.toLowerCase().trim();
      const heard = transcript;

      // Simple matching: check if the answer starts with what was heard, or vice versa
      const match = answer.includes(heard) || heard.includes(answer) ||
        // For numeric answers
        heard.replace(/[^0-9.-]/g, '') === answer.replace(/[^0-9.-]/g, '');

      if (statusEl) {
        statusEl.textContent = match ? `🎤 "${transcript}" ✓ Sounds right!` : `🎤 "${transcript}"`;
      }
    }
  };

  recognition.onerror = (event) => {
    voiceListening = false;
    if (event.error !== 'aborted' && event.error !== 'no-speech') {
      if (statusEl) statusEl.textContent = `🎤 ${event.error}`;
    }
  };

  recognition.onend = () => {
    voiceListening = false;
    // Auto-restart if still in quiz and voice is on
    if (state.voice && quizState && !quizState.showingAnswer) {
      setTimeout(() => { if (state.voice && quizState && !quizState.showingAnswer) startVoiceRecognition(); }, 300);
    } else {
      if (statusEl) { statusEl.textContent = ''; statusEl.className = 'voice-status'; }
    }
  };

  recognition.start();
}

function stopVoiceRecognition() {
  if (recognition) {
    try { recognition.abort(); } catch(e) {}
    recognition = null;
  }
  voiceListening = false;
  const statusEl = document.getElementById('voiceStatus');
  if (statusEl) { statusEl.textContent = ''; statusEl.className = 'voice-status'; }
}

// ═══════════════════════════════════════════
//  PROGRESS BACKUP / RESTORE
// ═══════════════════════════════════════════

function exportProgress() {
  const data = JSON.stringify(state, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'homuth-learning-backup.json';
  a.click();
  URL.revokeObjectURL(url);
}

function importProgress(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed.sessions) {
        state.sessions = parsed.sessions;
        saveState();
        alert('Progress restored successfully!');
        location.reload();
      } else {
        alert('Invalid backup file');
      }
    } catch(err) {
      alert('Error reading backup: ' + err.message);
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// ═══════════════════════════════════════════
//  AI DEFINITION LAYER
//  Looks up a kid-friendly definition + sentence for any word.
//  Order: built-in STUDY_WORD_DEFS → cached AI result → live AI (if endpoint set).
//  Works fully offline; AI is purely additive when CFG.aiEndpoint is configured.
// ═══════════════════════════════════════════

function getAIDefCache() {
  try { return JSON.parse(localStorage.getItem(PREFIX + 'aidefs') || '{}'); } catch(e) { return {}; }
}
function saveAIDefCache(c) {
  try { localStorage.setItem(PREFIX + 'aidefs', JSON.stringify(c)); } catch(e) {}
}

// Synchronous lookup — returns {d, s} or null. Never hits the network.
function lookupDefinition(word) {
  const key = word.toLowerCase();
  if (STUDY_WORD_DEFS[key]) return STUDY_WORD_DEFS[key];
  const cache = getAIDefCache();
  if (cache[key]) return cache[key];
  return null;
}

// Async fetch from the AI endpoint; caches result and patches the live question.
function requestAIDefinition(word, questionObj) {
  if (!CFG.aiEndpoint) return;
  fetch(CFG.aiEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ word: word })
  })
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (!data || !data.definition) return;
      const entry = { d: data.definition, s: data.sentence || '' };
      const cache = getAIDefCache();
      cache[word.toLowerCase()] = entry;
      saveAIDefCache(cache);
      // If this exact question is still active, patch it so Show Answer is correct
      if (quizState && quizState.currentQuestion === questionObj) {
        questionObj.a = entry.d;
        questionObj._sentence = entry.s;
        questionObj._aiPending = false;
        if (quizState.showingAnswer) renderQuiz();
      }
    })
    .catch(() => {}); // offline / endpoint down — silently keep fallback text
}

// ═══════════════════════════════════════════
//  PROGRESS LOG (for the dashboard)
//  Appends a dated level snapshot per child+subject, deduped by day.
// ═══════════════════════════════════════════

function logProgress(childId, subject, level) {
  if (isAdultChild(childId)) return;
  try {
    const key = PREFIX + 'plog_' + childId;
    const log = JSON.parse(localStorage.getItem(key) || '[]');
    const day = new Date().toISOString().slice(0, 10);
    // Replace today's entry for this subject if present, else append
    const i = log.findIndex(e => e.day === day && e.subject === subject);
    if (i >= 0) log[i].level = level;
    else log.push({ day, subject, level });
    // Keep the log bounded
    if (log.length > 400) log.splice(0, log.length - 400);
    localStorage.setItem(key, JSON.stringify(log));
  } catch(e) {}
}

function getProgressLog(childId) {
  try { return JSON.parse(localStorage.getItem(PREFIX + 'plog_' + childId) || '[]'); } catch(e) { return []; }
}

// ═══════════════════════════════════════════
//  PROGRESS DASHBOARD
// ═══════════════════════════════════════════

function renderDashboard() {
  const el = document.getElementById('dashboardContent');
  if (!el) return;
  const ids = Object.keys(CHILDREN);
  if (ids.length === 0) { el.innerHTML = '<p style="color:var(--text-dim);">No learners yet.</p>'; return; }

  let html = '';
  for (const id of ids) {
    const child = CHILDREN[id];
    if (isAdultChild(id)) continue;
    const session = getSession(id);
    const color = childColor(child);
    const studyN = getStudyWords(id).length;
    const spellN = getSpellingWords(id).length;
    const masteredN = getArchivedWords(id).length;
    const qStats = getQuizStats(id);
    const quizMastered = Object.values(qStats).filter(s => (s.r || 0) >= QUIZME_MASTER_AT).length;

    html += `<div style="background:var(--card);border-radius:14px;border-left:5px solid ${color};padding:16px;margin-bottom:16px;">`;
    html += `<h3 style="margin-bottom:10px;">${child.emoji} ${escapeHTML(child.name)} <span style="font-size:0.8rem;color:var(--text-dim);font-weight:400;">${escapeHTML(child.info)}</span></h3>`;

    // Current levels table (focused vs distracted)
    html += `<table class="report-table" style="margin:0 0 12px;"><tr><th>Subject</th><th>🎯 Focused</th><th>🏃 Distracted</th></tr>`;
    for (const subj of getChildSubjects(id)) {
      const f = session.levels[subj + '_focused'];
      const d = session.levels[subj + '_distracted'];
      const name = (SUBJECTS.find(s => s.id === subj) || { name: subj }).name;
      const fmt = v => (v === undefined ? '—' : `Grade ${Math.floor(v/10)}.${v%10}`);
      html += `<tr><td>${name}</td><td>${fmt(f)}</td><td>${fmt(d)}</td></tr>`;
    }
    html += `</table>`;

    // Word counts
    html += `<div class="stat-row" style="margin:0;">
      <div class="stat-box"><div class="stat-val">${studyN}</div><div class="stat-label">Study words</div></div>
      <div class="stat-box"><div class="stat-val">${spellN}</div><div class="stat-label">Spelling words</div></div>
      <div class="stat-box"><div class="stat-val">${masteredN}</div><div class="stat-label">Mastered</div></div>
      <div class="stat-box"><div class="stat-val">${quizMastered}</div><div class="stat-label">Quiz mastered</div></div>
    </div>`;

    // Sparkline of recent levels (All-subject average per day)
    const log = getProgressLog(id);
    if (log.length >= 2) {
      const byDay = {};
      for (const e of log) { (byDay[e.day] = byDay[e.day] || []).push(e.level); }
      const days = Object.keys(byDay).sort().slice(-14);
      const avgs = days.map(d => byDay[d].reduce((a,b)=>a+b,0) / byDay[d].length);
      const min = Math.min(...avgs), max = Math.max(...avgs), range = (max - min) || 1;
      const w = 280, h = 50;
      const pts = avgs.map((v, i) => `${(i/(avgs.length-1))*w},${h - ((v-min)/range)*h}`).join(' ');
      html += `<div style="margin-top:12px;"><div style="font-size:0.75rem;color:var(--text-dim);margin-bottom:4px;">Level trend (last ${days.length} active days)</div>
        <svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:${w}px;height:${h}px;">
          <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        </svg></div>`;
    }
    html += `</div>`;
  }
  el.innerHTML = html || '<p style="color:var(--text-dim);">No learner data yet.</p>';
}

// ═══════════════════════════════════════════
//  QUIZ ME — self-serve multiple-choice vocabulary test
//  (like the Word Explorer's Quiz Me). The KID taps the answer and gets
//  instant feedback; 3 correct in a row offers to master the word.
// ═══════════════════════════════════════════

const QUIZME_MASTER_AT = 3;
let quizMe = null;

function getQuizStats(childId) {
  try { return JSON.parse(localStorage.getItem(PREFIX + 'quizstats_' + childId) || '{}'); } catch(e) { return {}; }
}
function saveQuizStats(childId, stats) {
  try { localStorage.setItem(PREFIX + 'quizstats_' + childId, JSON.stringify(stats)); } catch(e) {}
}

// Words in the child's study list that have a usable definition (built-in or cached AI).
function quizMePool(childId) {
  return getStudyWords(childId)
    .map(w => ({ w: w, def: lookupDefinition(w) }))
    .filter(e => e.def && e.def.d);
}

function startQuizMe() {
  const childId = state.activeChild;
  if (!childId) { showScreen('home'); return; }
  const pool = quizMePool(childId);
  if (pool.length < 4) {
    alert('Quiz Me needs at least 4 study words with definitions. Add more words in Word Entry first!');
    return;
  }
  quizMe = { childId };
  nextQuizMeQuestion();
  showScreen('quizMe');
}

function buildQuizMeQuestion() {
  const pool = quizMePool(quizMe.childId);
  if (pool.length < 4) return null;
  const target = pool[randInt(0, pool.length - 1)];
  const distractors = shuffle(pool.filter(e => e.w !== target.w)).slice(0, 3);
  const options = shuffle([target.w, ...distractors.map(e => e.w)]);
  return { entry: target, options, correctIdx: options.indexOf(target.w), answered: false };
}

function nextQuizMeQuestion() {
  const q = buildQuizMeQuestion();
  if (!q) { alert('Need at least 4 study words with definitions.'); exitQuizMe(); return; }
  quizMe.q = q;
  const c = CHILDREN[quizMe.childId];
  document.getElementById('quizMeWho').textContent = `${c.emoji} ${c.name}`;
  document.getElementById('quizMeDef').textContent = q.entry.def.d;
  document.getElementById('quizMeFeedback').textContent = '';
  document.getElementById('quizMeMasterBtn').style.display = 'none';
  document.getElementById('quizMeNextBtn').style.display = 'none';
  document.getElementById('quizMeOptions').innerHTML = q.options.map((w, i) =>
    `<button class="btn btn-next quizme-opt" id="quizMeOpt-${i}" style="display:block;width:100%;margin:8px 0;" onclick="answerQuizMe(${i})">${escapeHTML(w)}</button>`
  ).join('');
  speak('Which word means: ' + q.entry.def.d);
}

function answerQuizMe(i) {
  const q = quizMe && quizMe.q;
  if (!q || q.answered) return;
  q.answered = true;
  const correct = i === q.correctIdx;
  const wl = q.entry.w.toLowerCase();

  const stats = getQuizStats(quizMe.childId);
  const st = stats[wl] || { r: 0, w: 0 };
  if (correct) st.r++; else { st.r = 0; st.w++; }
  stats[wl] = st;
  saveQuizStats(quizMe.childId, stats);

  q.options.forEach((w, idx) => {
    const btn = document.getElementById('quizMeOpt-' + idx);
    if (!btn) return;
    btn.disabled = true;
    if (idx === q.correctIdx) btn.style.background = '#2e7d32';
    else if (idx === i) btn.style.background = '#c62828';
  });

  const fb = document.getElementById('quizMeFeedback');
  if (correct) {
    fb.textContent = `✅ Correct! (${st.r} in a row)`;
    playSound('correct');
    const archived = getArchivedWords(quizMe.childId).map(s => s.toLowerCase());
    if (st.r >= QUIZME_MASTER_AT && !archived.includes(wl)) {
      document.getElementById('quizMeMasterBtn').style.display = 'block';
    }
  } else {
    fb.textContent = `❌ It was "${q.entry.w}"`;
    playSound('incorrect');
  }
  document.getElementById('quizMeNextBtn').style.display = 'block';
}

function masterQuizMeWord() {
  if (!quizMe || !quizMe.q) return;
  const word = quizMe.q.entry.w;
  // Add to mastered archive and remove from the active study list
  const arc = getArchivedWords(quizMe.childId);
  if (!arc.includes(word)) { arc.push(word); saveArchivedWords(quizMe.childId, arc); }
  const studyKey = PREFIX + 'words_' + quizMe.childId;
  try {
    const list = JSON.parse(localStorage.getItem(studyKey) || '[]').filter(w => w !== word);
    localStorage.setItem(studyKey, JSON.stringify(list));
  } catch(e) {}
  document.getElementById('quizMeMasterBtn').style.display = 'none';
  document.getElementById('quizMeFeedback').textContent = `⭐ "${word}" mastered!`;
  syncPushDebounced();
}

function exitQuizMe() {
  quizMe = null;
  try { window.speechSynthesis.cancel(); } catch(e) {}
  showScreen('subject');
}

// ═══════════════════════════════════════════
//  ADD / SUBTRACT HELPER — "Make a Ten" strategy
//  Teaches single-digit ± double-digit by first bridging the double-digit
//  number to the nearest multiple of ten, then adding/subtracting the rest.
//  Starts as a fully-animated demonstration for every question; as the child
//  progresses (level rises) it switches to answer-first, then reinforces with
//  the same animation. Difficulty (number size) grows with level.
// ═══════════════════════════════════════════

let makeTen = null;
const MAKETEN_ANSWERFIRST_LEVEL = 8; // once level reaches this, ask before showing the animation

function makeTenLevel(childId) {
  const s = getSession(childId);
  if (s.levels.makeTen === undefined) s.levels.makeTen = 0;
  return s.levels.makeTen;
}

function setMakeTenLevel(childId, lvl) {
  const s = getSession(childId);
  s.levels.makeTen = Math.max(0, Math.min(99, Math.round(lvl)));
  saveState();
  logProgress(childId, 'makeTen', s.levels.makeTen);
}

function clearMakeTenTimers() {
  if (makeTen && makeTen.timers) { makeTen.timers.forEach(t => clearTimeout(t)); makeTen.timers = []; }
  try { window.speechSynthesis.cancel(); } catch(e) {}
}

// Build a make-a-ten question. b is always a single digit that crosses a ten,
// so the bridging strategy is genuinely needed.
function buildMakeTenQuestion(level) {
  const maxTens = Math.min(9, 2 + Math.floor(level / 5)); // 10s..up to 90s as level climbs
  const op = Math.random() < 0.5 ? '+' : '-';
  let A, b, gap, rest, tenTarget, answer;
  if (op === '+') {
    const tens = randInt(1, maxTens);
    const units = randInt(2, 8);      // leaves a gap of 2..8 to the next ten
    gap = 10 - units;                 // add this to reach the next ten
    rest = randInt(1, 9 - gap);       // what's left after bridging (keeps b <= 9)
    A = tens * 10 + units;
    b = gap + rest;
    tenTarget = A + gap;
    answer = A + b;
  } else {
    const tens = randInt(1, maxTens);
    const units = randInt(1, 8);      // subtract these to reach the ten below
    gap = units;
    rest = randInt(1, 9 - units);     // what's left after bridging (keeps b <= 9)
    A = tens * 10 + units;
    b = gap + rest;
    tenTarget = A - gap;
    answer = A - b;
  }
  return { op, opDisplay: op === '+' ? '+' : '\u2212', A, b, gap, rest, tenTarget, answer, answered: false };
}

function startMakeTen() {
  const childId = state.activeChild;
  if (!childId) { showScreen('home'); return; }
  makeTen = { childId, timers: [], correctRun: 0, incorrectRun: 0 };
  showScreen('makeTen');
  nextMakeTen();
}

function nextMakeTen() {
  clearMakeTenTimers();
  const childId = makeTen.childId;
  const level = makeTenLevel(childId);
  const answerFirst = level >= MAKETEN_ANSWERFIRST_LEVEL;
  const q = buildMakeTenQuestion(level);
  makeTen.q = q;
  makeTen.answerFirst = answerFirst;

  const c = CHILDREN[childId];
  document.getElementById('makeTenWho').textContent = `${c.emoji} ${c.name}`;
  document.getElementById('makeTenProblem').textContent = `${q.A} ${q.opDisplay} ${q.b} = ?`;
  document.getElementById('makeTenAnswerReveal').textContent = '';
  document.getElementById('makeTenSteps').innerHTML = '';
  document.getElementById('makeTenFeedback').textContent = '';
  document.getElementById('makeTenLine').innerHTML = '';
  document.getElementById('makeTenNextBtn').style.display = 'none';

  const area = document.getElementById('makeTenAnswerArea');
  const input = document.getElementById('makeTenInput');
  if (answerFirst) {
    document.getElementById('makeTenHint').textContent = 'Try it first — then watch how!';
    area.style.display = 'block';
    input.value = '';
    input.disabled = false;
    setTimeout(() => { try { input.focus(); } catch(e) {} }, 50);
    speak(`What is ${q.A} ${q.op === '+' ? 'plus' : 'minus'} ${q.b}?`);
  } else {
    document.getElementById('makeTenHint').textContent = "Let's make a ten!";
    area.style.display = 'none';
    speak(`Let's solve ${q.A} ${q.op === '+' ? 'plus' : 'minus'} ${q.b}.`);
    makeTen.timers.push(setTimeout(runMakeTenAnimation, 700));
  }
}

function submitMakeTen() {
  const q = makeTen && makeTen.q;
  if (!q || q.answered) return;
  const input = document.getElementById('makeTenInput');
  const val = parseInt(input.value, 10);
  if (isNaN(val)) { input.focus(); return; }
  q.answered = true;
  input.disabled = true;
  const correct = val === q.answer;
  const fb = document.getElementById('makeTenFeedback');
  if (correct) {
    fb.textContent = '✅ Correct!';
    fb.style.color = 'var(--green)';
    playSound('correct');
    makeTen.correctRun++; makeTen.incorrectRun = 0;
    let lvl = makeTenLevel(makeTen.childId) + 2;
    if (makeTen.correctRun >= 3) { lvl += 2; makeTen.correctRun = 0; }
    setMakeTenLevel(makeTen.childId, lvl);
  } else {
    fb.textContent = `Not quite — let's see how.`;
    fb.style.color = 'var(--yellow)';
    playSound('incorrect');
    makeTen.incorrectRun++; makeTen.correctRun = 0;
    if (makeTen.incorrectRun >= 2) {
      setMakeTenLevel(makeTen.childId, makeTenLevel(makeTen.childId) - 3);
      makeTen.incorrectRun = 0;
    }
  }
  // Always reinforce with the animation after an answer
  makeTen.timers.push(setTimeout(runMakeTenAnimation, 500));
}

// Draw the number line and return a position helper. Markers for the bridge
// ten and the answer start hidden and are revealed as the dot hops.
function makeTenRenderLine(q) {
  const lineMin = Math.floor(Math.min(q.A, q.answer, q.tenTarget) / 10) * 10;
  let lineMax = Math.ceil(Math.max(q.A, q.answer, q.tenTarget) / 10) * 10;
  if (lineMax <= lineMin) lineMax = lineMin + 10;
  const span = lineMax - lineMin;
  const pos = v => ((v - lineMin) / span) * 100;
  let ticks = '';
  for (let v = lineMin; v <= lineMax; v++) {
    const isTen = v % 10 === 0;
    ticks += `<div class="mt-tick${isTen ? ' mt-tick-ten' : ''}" style="left:${pos(v)}%"></div>`;
    if (isTen) ticks += `<div class="mt-lbl" style="left:${pos(v)}%">${v}</div>`;
  }
  const html =
    `<div class="mt-line">${ticks}` +
    `<div class="mt-mark mt-start" style="left:${pos(q.A)}%">${q.A}</div>` +
    `<div class="mt-mark mt-ten" id="mtTenMark" style="left:${pos(q.tenTarget)}%;opacity:0">${q.tenTarget}</div>` +
    `<div class="mt-mark mt-ans" id="mtAnsMark" style="left:${pos(q.answer)}%;opacity:0">${q.answer}</div>` +
    `<div class="mt-dot" id="mtDot" style="left:${pos(q.A)}%"></div>` +
    `</div>`;
  document.getElementById('makeTenLine').innerHTML = html;
  return pos;
}

function runMakeTenAnimation() {
  const q = makeTen.q;
  const pos = makeTenRenderLine(q);
  const stepsEl = document.getElementById('makeTenSteps');
  const verb = q.op === '+' ? 'Add' : 'Take away';
  const verbLow = q.op === '+' ? 'add' : 'take away';
  const T = (fn, ms) => makeTen.timers.push(setTimeout(fn, ms));

  stepsEl.innerHTML = `Start at <b>${q.A}</b>.`;
  speak(`Start at ${q.A}.`);

  T(() => {
    stepsEl.innerHTML += `<br>${verb} <b>${q.gap}</b> to make <b>${q.tenTarget}</b>.`;
    const d = document.getElementById('mtDot'); if (d) d.style.left = pos(q.tenTarget) + '%';
    const tm = document.getElementById('mtTenMark'); if (tm) tm.style.opacity = 1;
    speak(`${verb} ${q.gap} to make ${q.tenTarget}.`);
  }, 1300);

  T(() => {
    stepsEl.innerHTML += `<br>Then ${verbLow} <b>${q.rest}</b> more.`;
    const d = document.getElementById('mtDot'); if (d) d.style.left = pos(q.answer) + '%';
    const am = document.getElementById('mtAnsMark'); if (am) am.style.opacity = 1;
    speak(`Then ${verbLow} ${q.rest} more.`);
  }, 2700);

  T(() => {
    stepsEl.innerHTML += `<br><span style="color:var(--green);font-weight:800;font-size:1.2rem;">${q.A} ${q.opDisplay} ${q.b} = ${q.answer}</span>`;
    document.getElementById('makeTenAnswerReveal').textContent = `= ${q.answer}`;
    playSound('correct');
    speak(`${q.A} ${q.op === '+' ? 'plus' : 'minus'} ${q.b} equals ${q.answer}.`);
    document.getElementById('makeTenNextBtn').style.display = 'block';
    // Demo phase earns steady progress toward the answer-first stage
    if (!makeTen.answerFirst) setMakeTenLevel(makeTen.childId, makeTenLevel(makeTen.childId) + 1);
  }, 4100);
}

function exitMakeTen() {
  clearMakeTenTimers();
  makeTen = null;
  showScreen('subject');
}

// ═══════════════════════════════════════════
//  BACK TO BASICS MATH  (Grade 2)
//  Number facts to 14. Every question — the numbers, the hints, the
//  ten-frame count — comes from mathFacts.js. This block only renders
//  what the module hands back and never inspects the arithmetic.
// ═══════════════════════════════════════════

let mathFacts = null;
const MATHFACTS_COUNT = 24;

// Multiplayer Back to Basics: each child works at a band chosen by grade.
//  Junior K / grade ≤1 → finger counting (within 10, ten-frame shown)
//  Grade 2–3           → Cole's existing Back to Basics facts (0–14, from mathFacts.js)
//  Grade 4+            → mental math (within 100, no ten-frame)
function mfBandForChild(id) {
  const g = childGrade(id);
  if (g <= 1) return 'fingers';
  if (g <= 3) return 'basics';
  return 'mental';
}

function mfBandLabel(band) {
  if (band === 'fingers') return '✋ Finger counting';
  if (band === 'mental') return '🧠 Mental math';
  return '🔟 Back to Basics';
}

function buildBasicsQueue(band) {
  if (band === 'basics') return MathFacts.buildSession({ count: MATHFACTS_COUNT, section: 'mix' });
  if (band === 'fingers') return genFingersSession(MATHFACTS_COUNT);
  return genMentalSession(MATHFACTS_COUNT);
}

// Question shape matches mathFacts.js: {parts:[{t:'num'|'op'|'blank',v?}], answer, frame?, hint?}
function mfProblem(a, op, b, answer, frame, hint) {
  const parts = [
    { t: 'num', v: a }, { t: 'op', v: op }, { t: 'num', v: b },
    { t: 'op', v: '=' }, { t: 'blank' }
  ];
  const q = { parts, answer };
  if (frame !== undefined) q.frame = frame;
  if (hint) q.hint = hint;
  return q;
}

function genFingersSession(count) {
  const out = [], seen = new Set();
  let guard = 0;
  while (out.length < count && guard++ < 600) {
    const add = Math.random() < 0.6;
    let q;
    if (add) {
      const a = 1 + Math.floor(Math.random() * 8);       // 1..8
      const b = 1 + Math.floor(Math.random() * (10 - a)); // keep sum ≤ 10
      q = mfProblem(a, '+', b, a + b, a, `Start at ${a}, then count up ${b} more on your fingers.`);
    } else {
      const a = 2 + Math.floor(Math.random() * 9);        // 2..10
      const b = 1 + Math.floor(Math.random() * a);        // 1..a
      q = mfProblem(a, '−', b, a - b, a, `Hold up ${a} fingers, then put down ${b}.`);
    }
    const key = q.parts[0].v + q.parts[1].v + q.parts[2].v;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

function genMentalSession(count) {
  const out = [], seen = new Set();
  let guard = 0;
  while (out.length < count && guard++ < 800) {
    const r = Math.random();
    let q;
    if (r < 0.4) {                                        // add within 100
      const a = 10 + Math.floor(Math.random() * 80);      // 10..89
      const b = 2 + Math.floor(Math.random() * (100 - a)); // sum ≤ 100
      q = mfProblem(a, '+', b, a + b, undefined, `Add the tens, then the ones.`);
    } else if (r < 0.75) {                                // subtract within 100
      const a = 20 + Math.floor(Math.random() * 80);      // 20..99
      const b = 2 + Math.floor(Math.random() * (a - 1));  // 2..a-1
      q = mfProblem(a, '−', b, a - b, undefined, `Count back, or take the ones then the tens.`);
    } else {                                              // multiply, product ≤ 100
      const a = 2 + Math.floor(Math.random() * 8);        // 2..9
      const b = 2 + Math.floor(Math.random() * 8);        // 2..9
      q = mfProblem(a, '×', b, a * b, undefined, `Think of the ${a} times table.`);
    }
    const key = q.parts[0].v + q.parts[1].v + q.parts[2].v;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

function startMultiplayerBasics() {
  if (multiplayerState.players.length < 2) { alert('Select at least 2 players for multiplayer!'); return; }
  if (!window.MathFacts) { alert('Math facts module failed to load.'); return; }
  const players = multiplayerState.players.map(p => {
    const band = mfBandForChild(p.id);
    return { id: p.id, band, queue: buildBasicsQueue(band), idx: 0 };
  });
  mathFacts = { mp: true, players, curIdx: 0, revealed: false };
  state.multiplayerActive = true;
  showScreen('mathFacts');
  document.getElementById('mathFactsPicker').style.display = 'none';
  document.getElementById('mathFactsPlay').style.display = 'block';
  renderMathFactsQuestion();
}

// Current player's queue + index (single-player or multiplayer).
function mfCurrent() {
  const mf = mathFacts;
  if (mf.mp) { const p = mf.players[mf.curIdx]; return { queue: p.queue, idx: p.idx, player: p }; }
  return { queue: mf.queue, idx: mf.idx, player: null };
}

function startMathFacts() {
  const childId = state.activeChild;
  if (!childId) { showScreen('home'); return; }
  if (!window.MathFacts) { alert('Math facts module failed to load.'); return; }
  mathFacts = { childId, section: null, queue: [], idx: 0, revealed: false };
  showScreen('mathFacts');
}

function renderMathFactsSections() {
  if (!mathFacts) return;
  const c = CHILDREN[mathFacts.childId];
  const whoEl = document.getElementById('mathFactsWho');
  whoEl.textContent = `${c.emoji} ${c.name}`;
  whoEl.style.color = '';
  document.getElementById('mathFactsPicker').style.display = 'block';
  document.getElementById('mathFactsPlay').style.display = 'none';
  const wrap = document.getElementById('mathFactsSectionBtns');
  wrap.innerHTML = '';
  for (const s of MathFacts.SECTIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-primary';
    b.style.cssText = 'flex:1 1 40%;min-width:140px;padding:20px 12px;font-size:1.05rem;';
    b.textContent = `${s.icon} ${s.name}`;
    b.addEventListener('click', () => startMathFactsSection(s.id));
    wrap.appendChild(b);
  }
}

function startMathFactsSection(section) {
  mathFacts.section = section;
  mathFacts.queue = MathFacts.buildSession({ count: MATHFACTS_COUNT, section });
  mathFacts.idx = 0;
  document.getElementById('mathFactsPicker').style.display = 'none';
  document.getElementById('mathFactsPlay').style.display = 'block';
  renderMathFactsQuestion();
}

function mathFactsSpeech(q) {
  return q.parts.map(p => {
    if (p.t === 'blank') return 'what';
    if (p.t === 'op') return p.v === '+' ? 'plus' : (p.v === '=' ? 'equals' : (p.v === '×' ? 'times' : 'minus'));
    return String(p.v);
  }).join(' ');
}

function renderMathFactsQuestion() {
  const mf = mathFacts;
  if (!mf) return;
  const cur = mfCurrent();
  if (cur.idx >= cur.queue.length) { finishMathFacts(); return; }
  const q = cur.queue[cur.idx];
  mf.revealed = false;

  // Multiplayer: show whose turn it is (coloured) and their band.
  if (mf.mp) {
    const c = CHILDREN[cur.player.id];
    const who = document.getElementById('mathFactsWho');
    who.textContent = `${c.emoji} ${c.name} · ${mfBandLabel(cur.player.band)}`;
    who.style.color = childColor(c);
  }

  // Render straight from parts — the blank is wherever the module put it.
  const row = document.getElementById('mathFactsProblem');
  row.innerHTML = '';
  for (const p of q.parts) {
    const el = document.createElement('span');
    if (p.t === 'blank') { el.className = 'mf-blank'; el.id = 'mfBlank'; el.textContent = '?'; }
    else { el.className = p.t === 'op' ? 'mf-op' : 'mf-num'; el.textContent = p.v; }
    row.appendChild(el);
  }

  const frame = document.getElementById('mathFactsFrame');
  frame.innerHTML = '';
  frame.style.display = q.frame === undefined ? 'none' : 'grid';
  if (q.frame !== undefined) {
    for (let i = 0; i < 10; i++) {
      const cell = document.createElement('span');
      cell.className = 'mf-cell' + (i < q.frame ? ' filled' : '');
      frame.appendChild(cell);
    }
  }

  const hint = document.getElementById('mathFactsHint');
  hint.textContent = ''; hint.style.display = 'none';
  document.getElementById('mathFactsTapHint').style.display = 'block';
  document.getElementById('mathFactsJudge').style.display = 'none';
  document.getElementById('mathFactsNext').style.display = 'none';
  document.getElementById('mathFactsProgress').textContent = `${cur.idx + 1} of ${cur.queue.length}`;
  speak(mathFactsSpeech(q));
}

function revealMathFacts() {
  const mf = mathFacts;
  if (!mf || mf.revealed) return;
  const cur = mfCurrent();
  if (cur.idx >= cur.queue.length) return;
  const q = cur.queue[cur.idx];
  mf.revealed = true;
  const blank = document.getElementById('mfBlank');
  if (blank) { blank.textContent = q.answer; blank.classList.add('revealed'); }
  document.getElementById('mathFactsTapHint').style.display = 'none';
  document.getElementById('mathFactsJudge').style.display = 'flex';
  speak(String(q.answer));
}

function judgeMathFacts(gotIt) {
  const mf = mathFacts;
  if (!mf || !mf.revealed) return;
  if (gotIt) { advanceMathFacts(false); return; }
  const cur = mfCurrent();
  const q = cur.queue[cur.idx];
  const hint = document.getElementById('mathFactsHint');
  hint.textContent = '💡 ' + (q.hint || 'Have another look — this one comes back later.');
  hint.style.display = 'block';
  if (q.hint) speak(q.hint);
  document.getElementById('mathFactsJudge').style.display = 'none';
  document.getElementById('mathFactsNext').style.display = 'block';
}

function advanceMathFacts(requeue) {
  const mf = mathFacts;
  if (!mf) return;
  const cur = mfCurrent();
  const queue = cur.queue;
  // Append only — never reorder, or fact pairs come apart.
  if (requeue) {
    const q = queue[cur.idx];
    const prev = queue[cur.idx - 1], next = queue[cur.idx + 1];
    // A lone half loses the point of the pair, so both come back together.
    if (q.pairId && prev && prev.pairId === q.pairId) queue.push(prev, q);
    else if (q.pairId && next && next.pairId === q.pairId) queue.push(q, next);
    else queue.push(q);
  }
  if (mf.mp) {
    mf.players[mf.curIdx].idx = cur.idx + 1;
    mpAdvanceTurn();
  } else {
    mf.idx++;
    renderMathFactsQuestion();
  }
}

// Rotate to the next player who still has questions; finish when nobody does.
function mpAdvanceTurn() {
  const mf = mathFacts;
  const n = mf.players.length;
  for (let step = 1; step <= n; step++) {
    const cand = (mf.curIdx + step) % n;
    if (mf.players[cand].idx < mf.players[cand].queue.length) {
      mf.curIdx = cand;
      renderMathFactsQuestion();
      return;
    }
  }
  finishMathFacts();
}

function finishMathFacts() {
  const mf = mathFacts;
  if (mf && mf.mp) {
    try { window.speechSynthesis.cancel(); } catch(e) {}
    mathFacts = null;
    state.multiplayerActive = false;
    alert('Great teamwork! All done 🎉');
    showScreen('multiplayerSetup');
    return;
  }
  renderMathFactsSections();
  alert('All done for now! 🎉');
}

function exitMathFacts() {
  const wasMp = mathFacts && mathFacts.mp;
  mathFacts = null;
  try { window.speechSynthesis.cancel(); } catch(e) {}
  if (wasMp) { state.multiplayerActive = false; showScreen('multiplayerSetup'); return; }
  showScreen('subject');
}

// ═══════════════════════════════════════════
//  SPELLING BEE (spellingBee.js)
//  Flash cards over the Grade 2 word list. The module owns the words, the
//  masks and the scheduling; this layer only draws cards and records ratings.
// ═══════════════════════════════════════════

let spellingBee = null;
const SPELLBEE_COUNT = 15;

function sbLoad(childId) {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + 'sb_' + childId) || '{}');
    return { ease: d.ease || {}, mastered: d.mastered || {} };
  } catch(e) { return { ease: {}, mastered: {} }; }
}

function sbSave(childId, data) {
  try { localStorage.setItem(PREFIX + 'sb_' + childId, JSON.stringify(data)); } catch(e) {}
}

function sbStats(childId) {
  if (!window.SpellingBee) return { left: 0, mastered: 0, hard: 0 };
  const d = sbLoad(childId);
  const mastered = SpellingBee.WORDS.filter(w => d.mastered[w]).length;
  const hard = SpellingBee.WORDS.filter(w => !d.mastered[w] && d.ease[w] && d.ease[w] <= 2).length;
  return { left: SpellingBee.WORDS.length - mastered, mastered, hard };
}

function startSpellingBee() {
  const childId = state.activeChild;
  if (!childId) { showScreen('home'); return; }
  if (!window.SpellingBee) { alert('Spelling Bee module failed to load.'); return; }
  spellingBee = { childId, mode: null, queue: [], idx: 0, revealed: false };
  showScreen('spellingBee');
}

function renderSpellingBeeModes() {
  if (!spellingBee) return;
  const c = CHILDREN[spellingBee.childId];
  document.getElementById('spellingBeeWho').textContent = `${c.emoji} ${c.name}`;
  document.getElementById('spellingBeePicker').style.display = 'block';
  document.getElementById('spellingBeePlay').style.display = 'none';

  const data = sbLoad(spellingBee.childId);
  const wrap = document.getElementById('spellingBeeModeBtns');
  wrap.innerHTML = '';
  for (const m of SpellingBee.MODES) {
    // Picture mode only offers words whose picture can only mean that word.
    const pool = (m.id === 'picture' ? SpellingBee.wordsWithPictures() : SpellingBee.WORDS)
      .filter(w => !data.mastered[w]);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-primary';
    b.style.cssText = 'padding:18px 14px;font-size:1.05rem;text-align:left;';
    b.innerHTML = `${m.icon} ${m.name}
      <div style="font-size:0.78rem;opacity:0.85;margin-top:4px;font-weight:400;">${m.desc}</div>
      <div style="font-size:0.72rem;opacity:0.7;font-weight:400;">${pool.length} word${pool.length === 1 ? '' : 's'} ready</div>`;
    if (pool.length === 0) { b.disabled = true; b.style.opacity = '0.5'; }
    else b.addEventListener('click', () => startSpellingBeeMode(m.id));
    wrap.appendChild(b);
  }

  const st = sbStats(spellingBee.childId);
  document.getElementById('spellingBeeStats').textContent =
    `${st.mastered} mastered · ${st.left} still in rotation${st.hard ? ` · ${st.hard} marked hard` : ''}`;
  document.getElementById('spellingBeeResetBtn').style.display =
    (st.mastered || st.hard) ? 'inline-block' : 'none';
}

function startSpellingBeeMode(mode) {
  const data = sbLoad(spellingBee.childId);
  spellingBee.mode = mode;
  spellingBee.queue = SpellingBee.buildSession({
    count: SPELLBEE_COUNT, mode, ease: data.ease, mastered: data.mastered
  });
  spellingBee.idx = 0;
  document.getElementById('spellingBeePicker').style.display = 'none';
  document.getElementById('spellingBeePlay').style.display = 'block';
  renderSpellingBeeCard();
}

// Letter boxes; `solved` reveals the blanked-out letters in green.
function sbLetterRow(card, solved) {
  return `<div class="sb-letters">` + card.letters.map(L =>
    `<span class="sb-letter${L.hidden ? (solved ? ' solved' : ' hidden') : ''}">${L.hidden && !solved ? '_' : L.ch}</span>`
  ).join('') + `</div>`;
}

function renderSpellingBeeCard() {
  const sb = spellingBee;
  if (!sb) return;
  if (sb.idx >= sb.queue.length) { finishSpellingBee(); return; }
  const card = sb.queue[sb.idx];
  sb.revealed = false;

  const front = document.getElementById('spellingBeeFront');
  if (card.mode === 'picture') front.innerHTML = `<div class="sb-pic">${card.picture}</div>`;
  else if (card.mode === 'missing') front.innerHTML = sbLetterRow(card, false);
  else front.innerHTML = `<div class="sb-word">${card.word}</div>`;

  const trap = document.getElementById('spellingBeeTrap');
  if (card.mode === 'missing' && card.trap) {
    trap.textContent = '💡 ' + card.trap.label;
    trap.style.display = 'block';
  } else { trap.textContent = ''; trap.style.display = 'none'; }

  document.getElementById('spellingBeeTapHint').textContent =
    card.mode === 'word' ? '👆 Spell it out, then tap to check' : '👆 Tap to see the word';
  document.getElementById('spellingBeeTapHint').style.display = 'block';
  document.getElementById('spellingBeeJudge').style.display = 'none';
  document.getElementById('spellingBeeProgress').textContent = `${sb.idx + 1} of ${sb.queue.length}`;
  if (card.mode === 'word') speak(card.word);
}

function revealSpellingBee() {
  const sb = spellingBee;
  if (!sb || sb.revealed || sb.idx >= sb.queue.length) return;
  const card = sb.queue[sb.idx];
  sb.revealed = true;

  const front = document.getElementById('spellingBeeFront');
  if (card.mode === 'picture') {
    front.innerHTML = `<div class="sb-pic">${card.picture}</div>
      <div class="sb-word" style="margin-top:10px;">${card.word}</div>
      <div class="sb-spelled" style="margin-top:8px;">${card.spelled}</div>`;
  } else if (card.mode === 'missing') {
    front.innerHTML = sbLetterRow(card, true) +
      `<div class="sb-spelled" style="margin-top:14px;">${card.spelled}</div>`;
  } else {
    front.innerHTML = `<div class="sb-word">${card.word}</div>
      <div class="sb-spelled" style="margin-top:12px;">${card.spelled}</div>`;
  }

  document.getElementById('spellingBeeTapHint').style.display = 'none';
  renderSpellingBeeEase();
  document.getElementById('spellingBeeJudge').style.display = 'block';
  speak(card.word);
}

function renderSpellingBeeEase() {
  const row = document.getElementById('spellingBeeEase');
  const labels = document.getElementById('spellingBeeEaseLabels');
  if (row.childElementCount) return;   // built once, reused every card
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.style.background = i <= 2 ? 'var(--highlight)' : (i === 3 ? 'var(--accent)' : 'var(--green)');
    if (i >= 4) b.style.color = 'var(--bg)';
    b.textContent = i;
    b.addEventListener('click', () => rateSpellingBee(i));
    row.appendChild(b);
    const s = document.createElement('span');
    s.textContent = SpellingBee.EASE_LABELS[i - 1];
    labels.appendChild(s);
  }
}

function rateSpellingBee(ease) {
  const sb = spellingBee;
  if (!sb || !sb.revealed) return;
  const card = sb.queue[sb.idx];
  const data = sbLoad(sb.childId);
  data.ease[card.word] = ease;
  sbSave(sb.childId, data);
  // Harder words come back sooner; the module decides how far ahead.
  SpellingBee.reinsert(sb.queue, sb.idx, ease);
  advanceSpellingBee();
}

function masterSpellingBee() {
  const sb = spellingBee;
  if (!sb || !sb.revealed) return;
  const card = sb.queue[sb.idx];
  const data = sbLoad(sb.childId);
  data.mastered[card.word] = true;
  delete data.ease[card.word];
  sbSave(sb.childId, data);
  // Mastered words leave rotation, including any copy already queued ahead.
  sb.queue = sb.queue.filter((c, i) => i <= sb.idx || c.word !== card.word);
  advanceSpellingBee();
}

function advanceSpellingBee() {
  if (!spellingBee) return;
  spellingBee.idx++;
  renderSpellingBeeCard();
}

function finishSpellingBee() {
  renderSpellingBeeModes();
  alert('Nice spelling! 🐝');
}

function resetSpellingBee() {
  if (!spellingBee) return;
  if (!confirm('Clear mastered words and all easy/hard ratings for this list?')) return;
  sbSave(spellingBee.childId, { ease: {}, mastered: {} });
  renderSpellingBeeModes();
}

function exitSpellingBee() {
  spellingBee = null;
  try { window.speechSynthesis.cancel(); } catch(e) {}
  showScreen('subject');
}

// ═══════════════════════════════════════════
//  CROSS-DEVICE SYNC (Firebase Realtime Database)
//  Shares progress across devices under a family code. Last-write-wins by
//  timestamp. Disabled unless CFG.firebase is set and a sync code is saved.
// ═══════════════════════════════════════════

let _fbDb = null, _syncCode = null, _syncTimer = null, _syncApplying = false;

function syncCodeKey() { return PREFIX + 'synccode'; }

function initSync() {
  if (!CFG.firebase || typeof firebase === 'undefined') return;
  _syncCode = localStorage.getItem(syncCodeKey());
  if (!_syncCode) return; // sync not set up on this device
  try {
    if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(CFG.firebase);
    _fbDb = firebase.database();
    syncPull(true); // initial pull, then live updates
    _fbDb.ref('learningHub/' + _syncCode).on('value', snap => {
      const data = snap.val();
      if (data) applyRemote(data);
    });
    updateSyncBtn();
  } catch(e) { console.warn('Sync init failed', e); }
}

function syncSetup() {
  if (!CFG.firebase || typeof firebase === 'undefined') {
    alert('Sync is not configured for this version.');
    return;
  }
  const current = localStorage.getItem(syncCodeKey()) || '';
  const code = prompt(
    'Cross-device sync\n\nEnter a family sync code (any word or phrase — use the SAME code on every device to share progress):',
    current
  );
  if (code === null) return;
  const clean = code.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!clean) { alert('Please enter a code with letters or numbers.'); return; }
  localStorage.setItem(syncCodeKey(), clean);
  _syncCode = clean;
  initSync();
  syncPush(); // push current device state up immediately
  alert('Sync enabled with code "' + clean + '". Enter the same code on your other devices.');
  updateSyncBtn();
}

function updateSyncBtn() {
  const btn = document.getElementById('syncBtn');
  if (!btn) return;
  if (_syncCode) { btn.textContent = '☁️ Synced'; btn.style.borderColor = 'var(--green)'; btn.style.color = 'var(--green)'; }
}

// Gather the syncable blob for this child set
function syncSnapshot() {
  const blob = { _ts: Date.now(), sessions: state.sessions, children: IS_GENERIC ? CHILDREN : undefined, words: {}, spelling: {}, archive: {}, flashcards: {}, quizstats: {} };
  const ids = Object.keys(CHILDREN);
  for (const id of ids) {
    blob.words[id] = getStudyWords(id);
    blob.spelling[id] = getSpellingWords(id);
    blob.archive[id] = getArchivedWords(id);
    try { blob.flashcards[id] = JSON.parse(localStorage.getItem(PREFIX + 'flashcards_' + id) || '[]'); } catch(e) { blob.flashcards[id] = []; }
    blob.quizstats[id] = getQuizStats(id);
  }
  return blob;
}

function syncPush() {
  if (!_fbDb || !_syncCode || _syncApplying) return;
  try { _fbDb.ref('learningHub/' + _syncCode).set(syncSnapshot()); } catch(e) {}
}

function syncPushDebounced() {
  if (!_fbDb || !_syncCode) return;
  clearTimeout(_syncTimer);
  _syncTimer = setTimeout(syncPush, 1500);
}

function syncPull(initial) {
  if (!_fbDb || !_syncCode) return;
  _fbDb.ref('learningHub/' + _syncCode).once('value').then(snap => {
    const data = snap.val();
    if (data) applyRemote(data);
    else if (initial) syncPush(); // nothing remote yet — seed it from this device
  }).catch(() => {});
}

// Apply a remote snapshot to local storage. Last-write-wins on the whole blob.
function applyRemote(data) {
  if (!data || typeof data !== 'object') return;
  _syncApplying = true;
  try {
    if (data.sessions) { state.sessions = data.sessions; }
    if (IS_GENERIC && data.children) { CHILDREN = data.children; saveChildren(); }
    const ids = Object.keys(CHILDREN);
    for (const id of ids) {
      if (data.words && data.words[id]) localStorage.setItem(PREFIX + 'words_' + id, JSON.stringify(data.words[id]));
      if (data.spelling && data.spelling[id]) localStorage.setItem(PREFIX + 'spelling_' + id, JSON.stringify(data.spelling[id]));
      if (data.archive && data.archive[id]) localStorage.setItem(PREFIX + 'archive_' + id, JSON.stringify(data.archive[id]));
      if (data.flashcards && data.flashcards[id]) localStorage.setItem(PREFIX + 'flashcards_' + id, JSON.stringify(data.flashcards[id]));
      if (data.quizstats && data.quizstats[id]) saveQuizStats(id, data.quizstats[id]);
    }
    saveState();
    renderHome();
    renderChildTabs();
  } catch(e) { console.warn('applyRemote failed', e); }
  _syncApplying = false;
}

// ═══════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════

// Seed spelling/study word lists once per seed key.
// Each entry runs once per device — won't re-add if user deletes words.
// Only the family variant ships preset seed lists; generic starts empty.
function seedWords() {
  if (CFG.seeds !== 'family') return;
  const seeds = [
    {
      key: PREFIX + 'seed_logan_spelling_ight_ought_2026_05_02',
      childId: 'logan',
      list: 'spelling',
      words: ['frighten','flight','brighter','flashlight','mighty','delight','tighten','nightly','sight','brought','ought','thought','fought','caught','daughter','taught','naughty','fault']
    },
    { key: PREFIX + 'seed_logan_study_list01_2026_06_02', childId: 'logan', list: 'study',
      words: ['accomplish','combination','crucial','duplicate','emerge','independent','overcome','peculiar','perplex','sparse'] },
    { key: PREFIX + 'seed_logan_study_list02_2026_06_02', childId: 'logan', list: 'study',
      words: ['beckon','bestow','challenge','decrease','essential','gigantic','intently','modest','resemble','solemn'] },
    { key: PREFIX + 'seed_logan_study_list03_2026_06_02', childId: 'logan', list: 'study',
      words: ['accurate','culture','distract','frequent','hesitate','infuriate','population','realistic','resource','thrive'] },
    { key: PREFIX + 'seed_logan_study_list04_2026_06_02', childId: 'logan', list: 'study',
      words: ['assure','comprehend','establish','exaggerate','ignorant','immense','ordeal','strategy','summon','taunt'] },
    { key: PREFIX + 'seed_logan_study_list05_2026_06_02', childId: 'logan', list: 'study',
      words: ['achievement','compose','extraordinary','gape','gleeful','identify','persuade','predict','tolerate','vague'] },
    { key: PREFIX + 'seed_logan_study_list06_2026_06_02', childId: 'logan', list: 'study',
      words: ['blurt','criticize','flimsy','fortunate','illuminate','intend','mimic','ridicule','trait','utter'] },
    { key: PREFIX + 'seed_logan_study_list07_2026_06_02', childId: 'logan', list: 'study',
      words: ['adjust','approve','conduct','conflict','equivalent','likely','neglect','seldom','significant','vital'] },
    { key: PREFIX + 'seed_logan_study_list08_2026_06_02', childId: 'logan', list: 'study',
      words: ['claim','context','debris','eerie','graphic','investigate','irregular','rustle','scrawny','wage'] },
    { key: PREFIX + 'seed_logan_study_list09_2026_06_02', childId: 'logan', list: 'study',
      words: ['affect','despair','detect','external','gleam','internal','peril','restrict','secure','summary'] },
    { key: PREFIX + 'seed_logan_study_list10_2026_06_02', childId: 'logan', list: 'study',
      words: ['coax','enhance','exhibit','familiar','ferocious','murky','outcome','restrain','sorrowful','sympathy'] },
    { key: PREFIX + 'seed_logan_study_list11_2026_06_02', childId: 'logan', list: 'study',
      words: ['appropriate','approximate','conclude','erupt','grim','imitate','insist','sneer','tuft','unravel'] },
    { key: PREFIX + 'seed_logan_study_list12_2026_06_02', childId: 'logan', list: 'study',
      words: ['aggressive','anxious','bewildered','generosity','insight','pitiful','primary','sincere','sluggish','yearn'] },
    { key: PREFIX + 'seed_logan_study_list13_2026_06_02', childId: 'logan', list: 'study',
      words: ['cringe','dismay','evidence','express','hoist','humiliate','practical','puny','seep','wistful'] },
    { key: PREFIX + 'seed_logan_study_list14_2026_06_02', childId: 'logan', list: 'study',
      words: ['analyze','assume','devour','envious','influence','prohibit','pry','recall','regret','wring'] },
    { key: PREFIX + 'seed_logan_study_list15_2026_06_02', childId: 'logan', list: 'study',
      words: ['confide','dread','glimpse','glisten','isolate','option','passage','smirk','vast','visual'] }
  ];
  for (const seed of seeds) {
    if (localStorage.getItem(seed.key)) continue;
    const existing = seed.list === 'spelling' ? getSpellingWords(seed.childId) : getStudyWords(seed.childId);
    const merged = [...existing];
    for (const w of seed.words) {
      if (!merged.includes(w)) merged.push(w);
    }
    if (seed.list === 'spelling') saveSpellingWords(seed.childId, merged);
    else saveStudyWords(seed.childId, merged);
    try { localStorage.setItem(seed.key, '1'); } catch(e) {}
  }
}

// Inject the make-a-ten number-line styles once.
(function injectMakeTenStyles() {
  const css = `
.mt-line{position:relative;height:74px;margin:0 16px;}
.mt-line::before{content:'';position:absolute;left:0;right:0;top:36px;height:4px;background:var(--accent);border-radius:2px;}
.mt-tick{position:absolute;top:30px;width:2px;height:14px;background:var(--text-dim);transform:translateX(-50%);}
.mt-tick-ten{height:24px;top:24px;width:3px;background:var(--text);}
.mt-lbl{position:absolute;top:52px;font-size:0.72rem;color:var(--text-dim);transform:translateX(-50%);}
.mt-mark{position:absolute;top:0;transform:translateX(-50%);font-weight:800;font-size:0.9rem;padding:2px 7px;border-radius:8px;transition:opacity .4s;z-index:2;}
.mt-start{background:#1565c0;color:#fff;}
.mt-ten{background:#f9a825;color:#000;}
.mt-ans{background:#2e7d32;color:#fff;}
.mt-dot{position:absolute;top:27px;width:20px;height:20px;border-radius:50%;background:var(--yellow,#ffd600);border:3px solid #fff;transform:translateX(-50%);transition:left .7s ease;box-shadow:0 0 8px rgba(255,214,0,.8);z-index:3;}
`;
  const el = document.createElement('style');
  el.textContent = css;
  document.head.appendChild(el);
})();

loadChildren();
loadState();
seedWords();
updateToggleVisual();
updateFeatureToggles();
renderHome();
renderChildTabs();
initSync();
updateSyncBtn();
