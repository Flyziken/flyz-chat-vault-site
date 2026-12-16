/* AI Chat Exporter site. Three small things, all inside the page:
   1. the hero: five example chats take turns, each saved into your archive, then exported and
      carried to another assistant;
   2. "Search your chats" runs a tiny real matcher over the five example rows;
   3. "See what changed" switches between two saves and their comparison.
   Nothing here talks to a network or keeps anything between visits. */

/* ---------- the matcher ----------
   Syntax it understands, and nothing more:
   word            the word appears in the title or the first message
   "two words"     that exact phrase appears
   a OR b          either side may match
   -word           the word must not appear
   tag:x  folder:x  title:x  source:x  is:pinned     filters                     */
var VaultSearch = (function () {
  'use strict';

  function parse(query) {
    var re = /(-)?(?:(tag|folder|title|source|is):)?(?:"([^"]*)"|(\S+))/g;
    var groups = [];
    var joinNext = false;
    var m;
    while ((m = re.exec(query))) {
      var quoted = m[3] != null;
      var raw = quoted ? m[3] : m[4];
      if (!quoted && !m[1] && !m[2] && raw === 'OR') {
        joinNext = groups.length > 0;
        continue;
      }
      var term = { neg: !!m[1], key: m[2] || '', value: raw.toLowerCase() };
      if (joinNext) { groups[groups.length - 1].push(term); } else { groups.push([term]); }
      joinNext = false;
    }
    return groups;
  }

  function holds(term, row) {
    var v = term.value;
    switch (term.key) {
      case 'tag': return row.tags.indexOf(v.replace(/^#/, '')) !== -1;
      case 'folder': return row.folder.toLowerCase() === v;
      case 'title': return row.title.toLowerCase().indexOf(v) !== -1;
      case 'source': return row.source.toLowerCase() === v;
      case 'is': return v === 'pinned' && row.pinned === true;
      default: return (row.title + '\n' + row.text).toLowerCase().indexOf(v) !== -1;
    }
  }

  function matches(groups, row) {
    return groups.every(function (either) {
      return either.some(function (term) { return holds(term, row) !== term.neg; });
    });
  }

  /* the positive terms that are true for this row: these get underlined */
  function hits(groups, row) {
    var out = [];
    groups.forEach(function (either) {
      either.forEach(function (term) { if (!term.neg && holds(term, row)) { out.push(term); } });
    });
    return out;
  }

  return { parse: parse, matches: matches, hits: hits };
})();

if (typeof module !== 'undefined' && module.exports) { module.exports = VaultSearch; }

/* the hero's examples, shown in turn. The first one is also written in the page,
   so it is what shows without script and with reduced motion. */
var HANDOFF_EXAMPLES = [
  { title: 'Health diary: symptoms and test results', range: 'Aug 12 – Dec 09, 2026', count: '512 messages',
    user: 'Headaches again, three mornings this week. Same pattern as March?',
    bot: 'Added. For Thursday\'s appointment, your questions so far…',
    file: 'Health-diary-symptoms-and-test-results-chatgpt.md',
    ask: 'Is this the same pattern as March?',
    blank: 'I don\'t have your earlier notes. What happened in March?',
    pickup: 'Yes, like March: three mornings in a row. For Thursday…' },
  { title: 'Novel draft: The Salt Year', range: 'Feb 03 – Dec 09, 2026', count: '1,240 messages',
    user: 'Chapter 23: she finally reads the letter. Keep it under two pages.',
    bot: 'Here is the scene, picking up at the kitchen door…',
    file: 'Novel-draft-The-Salt-Year-chatgpt.md',
    ask: 'Continue chapter 23 from the letter.',
    blank: 'I haven\'t seen your novel. Can you paste the chapters?',
    pickup: 'Chapter 23, from the kitchen door: she unfolds the letter…' },
  { title: 'Documentary script: The Last Ferry', range: 'Nov 04 – Dec 09, 2026', count: '386 messages',
    user: 'Act two still sags after the storm. Can the harbour interview come earlier?',
    bot: 'Draft 7, scene 14: open on the empty ticket booth…',
    file: 'Documentary-script-The-Last-Ferry-chatgpt.md',
    ask: 'Move the harbour interview earlier.',
    blank: 'Which script is this? I don\'t have it.',
    pickup: 'Scene 14 moves up: the harbour interview now opens act two…' },
  { title: 'Master\'s thesis: methods and literature', range: 'Aug 09 – Dec 09, 2026', count: '640 messages',
    user: 'My advisor says the sample section is thin. Her notes are below.',
    bot: 'Then 3.2 needs the recruitment steps. A revised version…',
    file: 'Master-s-thesis-methods-and-literature-chatgpt.md', /* the apostrophe's spelling is being confirmed: change only this line */
    ask: 'Revise 3.2 with my advisor\'s notes.',
    blank: 'I don\'t have your thesis or the notes.',
    pickup: '3.2 revised: recruitment steps added, as her notes ask…' },
  { title: 'Café plan: budget, menu, lease', range: 'Jun 10 – Dec 09, 2026', count: '455 messages',
    user: 'The landlord wants 10% more. Does the budget still work with 28 seats?',
    bot: 'With 28 seats you break even in month nine, if…',
    file: 'Café-plan-budget-menu-lease-chatgpt.md',
    ask: 'Does the budget work with 28 seats?',
    blank: 'I don\'t know your budget. What are the numbers?',
    pickup: 'With 28 seats and 10% more rent: break-even in month ten…' }
];
/* seven seconds: long enough to read the new chat's blank answer and the answer that follows the file */
var HANDOFF_TURN_MS = 7000;

if (typeof document !== 'undefined') {
  (function () {
    'use strict';
    var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var root = document.documentElement;

    function each(list, fn) { Array.prototype.forEach.call(list, fn); }

    /* ---------- 1. the hero: five example chats, each telling its short story in turn ----------
       Once, when the stage first comes into view, an opening shows the situation without the
       product: the long chat and a new chat that knows nothing stand side by side; the new chat
       moves aside, your archive comes in between, and with the exported file the new chat carries on.
       After that, every seven seconds the next example tells the same story, left to middle to right.
       Transform and opacity only, on the final layout, so nothing around it moves.
       With reduced motion (or without script) the finished first example simply stays. */
    function handoff() {
      var fig = document.getElementById('handoff');
      if (!fig) { return; }
      var pauseBtn = document.getElementById('handoff-pause');
      var about = document.getElementById('handoff-about');
      if (calm) {
        about.textContent = 'One example conversation is shown: a health diary. The chat hits its length limit, and a new chat in another assistant does not know the earlier conversation. Saved in your archive and exported as a file, it carries on there.';
        return;
      }
      if (!fig.animate) { root.classList.remove('hero-opening'); return; }

      var stations = fig.querySelector('.handoff__stations');
      var fromCard = fig.querySelector('.station--from');
      var toCard = fig.querySelector('.station--to');
      var vault = fig.querySelector('.station--vault');
      var routes = [fig.querySelector('.route--save'), fig.querySelector('.route--carry')];
      var kept = fig.querySelector('.kept');
      var limit = fig.querySelector('.limit .pill');
      var saved = fig.querySelector('.saved .pill');
      var doc = fig.querySelector('.keepsake__file');

      /* every place that names the chat holds one copy per example, stacked in the same spot */
      var current = 0;
      var places = [
        { box: fig.querySelector('.station--from .ex'), fill: function (el, ex) {
          el.querySelector('.chat-title').textContent = ex.title;
          el.querySelector('.ex__user').textContent = ex.user;
          el.querySelector('.ex__bot').textContent = ex.bot;
        } },
        { box: kept, fill: function (el, ex) {
          el.querySelector('.kept__title').textContent = ex.title;
          el.querySelector('.kept__range').textContent = ex.range;
          el.querySelector('.kept__count').textContent = ex.count;
        } },
        { box: fig.querySelector('.station--to .ex'), fill: function (el, ex) {
          el.querySelector('.ex__ask').textContent = ex.ask;
          el.querySelector('.ex__blank').textContent = ex.blank;
          el.querySelector('.file-name').textContent = ex.file;
          el.querySelector('.ex__pickup').textContent = ex.pickup;
        } }
      ];
      places.forEach(function (place) {
        place.items = [place.box.querySelector('.ex__item')];
        for (var i = 1; i < HANDOFF_EXAMPLES.length; i += 1) {
          var copy = place.items[0].cloneNode(true);
          copy.classList.remove('is-shown');
          copy.setAttribute('aria-hidden', 'true');
          place.fill(copy, HANDOFF_EXAMPLES[i]);
          place.box.appendChild(copy);
          place.items.push(copy);
        }
      });
      function swapTo(n) {
        current = n;
        places.forEach(function (place) {
          place.items.forEach(function (el, i) {
            el.classList.toggle('is-shown', i === n);
            if (i === n) { el.removeAttribute('aria-hidden'); } else { el.setAttribute('aria-hidden', 'true'); }
          });
        });
      }

      /* ---- one easing family: ease-out curves, never linear. GLIDE for opacity and for moves
         over 10 px; SETTLE (the site's spring) only for moves of 10 px or less and small scales,
         where its overshoot stays around 1 px ---- */
      var GLIDE = 'cubic-bezier(.22,1,.36,1)';
      var SETTLE = 'cubic-bezier(.34,1.56,.64,1)';
      function play(el, frames, delay, duration, easing) {
        return el.animate(frames, { delay: delay, duration: duration, easing: easing || SETTLE, fill: 'backwards' });
      }
      var rise = [{ opacity: 0, transform: 'translateY(8px) scale(.96)' }, { opacity: 1, transform: 'none' }];
      var popIn = [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }];
      var fadeIn = [{ opacity: 0 }, { opacity: 1 }];
      var underDrawing = [{ opacity: 0, transform: 'translateY(-10px) scale(.96)' }, { opacity: 1, transform: 'none' }];
      var slideIn = [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }];
      function dip(delay) {
        return doc.animate([
          { transform: 'none', easing: GLIDE }, { transform: 'translateY(5px)', offset: 0.35, easing: GLIDE },
          { transform: 'translateY(-2px)', offset: 0.7, easing: GLIDE }, { transform: 'none' }
        ], { delay: delay, duration: 460 });
      }
      /* the blank answer arrives with its sorry face, which then droops 2 px, once */
      function sorry(item, at) {
        play(item.querySelector('.turn--blank'), rise, at, 460);
        item.querySelector('.face--sorry').animate([{ transform: 'translateY(-2px)' }, { transform: 'none' }],
          { delay: at + 460, duration: 380, easing: GLIDE, fill: 'backwards' });
      }
      function rightEnd(item) { return [item.querySelector('.attach'), item.querySelector('.msg--carry'), item.querySelector('.turn--pickup')]; }
      function fileArrives(item, at) {
        play(item.querySelector('.pill--file'), slideIn, at, 520, GLIDE);
        play(item.querySelector('.msg--carry'), rise, at + 180, 440);
        play(item.querySelector('.turn--pickup'), rise, at + 420, 460);
      }

      /* ---- the cycle: left, then middle, then right (times after the swap, in ms) ---- */
      var OUT_MS = 150;
      function enter(n) {
        var leaving = [places[0].items[current], places[2].items[current], kept, saved, limit];
        var fades = leaving.map(function (el) {
          return el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OUT_MS, easing: GLIDE, fill: 'forwards' });
        });
        window.setTimeout(function () {
          swapTo(n);
          var chat = places[0].items[n];
          var other = places[2].items[n];
          /* left: the long chat runs into its limit */
          play(chat.querySelector('.chat-title'), fadeIn, 0, 240, GLIDE);
          play(chat.querySelector('.msg--user'), rise, 0, 460);
          play(chat.querySelector('.msg--bot'), rise, 160, 460);
          play(limit, popIn, 320, 420);
          /* middle: the left arrow nudges, then the save lands in your archive */
          nudge(routes[0], 660);
          dip(820);
          play(kept, underDrawing, 860, 480);
          play(saved, popIn, 1020, 380);
          /* right: the right arrow nudges, a new chat knows nothing, then the file arrives and it carries on */
          nudge(routes[1], 1300);
          play(other.querySelector('.msg--ask'), rise, 1460, 460);
          sorry(other, 1700);
          fileArrives(other, 2160);
          fades.forEach(function (a) { a.cancel(); });
        }, OUT_MS);
      }
      /* the last entrance ends at 150 + 2160 + 420 + 460 = 3190 ms: about 3.8 seconds of rest */

      /* a small push along the arrow's own direction and back: the arrow says "now this" */
      function across() {
        return toCard.getBoundingClientRect().left >= fromCard.getBoundingClientRect().right - 1;
      }
      function nudge(route, delay) {
        var push = across() ? 'translateX(5px)' : 'translateY(5px)';
        return route.animate([
          { transform: 'none', easing: GLIDE }, { transform: push, offset: 0.4, easing: GLIDE }, { transform: 'none' }
        ], { delay: delay, duration: 420 });
      }

      /* ---- the opening, once per page view ----
         a. the long chat arrives and runs into its limit;
         b. a new chat arrives beside it and knows nothing (held long enough to read);
         c. the solution: the new chat moves aside, then 1. you save, 2. your archive, 3. you carry the file. */
      var opened = false;
      var opening = false;
      var GAP = 24;
      function startShift() {
        toCard.style.transform = '';
        var a = fromCard.getBoundingClientRect();
        var b = toCard.getBoundingClientRect();
        if (b.left >= a.right - 1) { return { x: Math.round(a.right + GAP - b.left), y: 0 }; }
        return { x: 0, y: Math.round(a.bottom + GAP - b.top) };
      }
      var leftChat = places[0].items[0];
      var rightChat = places[2].items[0];
      /* everything the opening brings in; until then the stage keeps its size and shows nothing */
      var waiting = [fromCard, toCard, vault, routes[0], routes[1], kept, saved, limit,
        leftChat.querySelector('.chat-title'), leftChat.querySelector('.msg--user'), leftChat.querySelector('.msg--bot'),
        rightChat.querySelector('.msg--ask'), rightChat.querySelector('.turn--blank')].concat(rightEnd(rightChat));
      waiting.forEach(function (el) { el.style.opacity = '0'; });
      root.classList.remove('hero-opening');

      function open() {
        opened = true;
        opening = true;
        var s = startShift();
        var wide = s.x !== 0;
        var at = 'translate(' + s.x + 'px,' + s.y + 'px)';
        var arrive = [{ opacity: 0, transform: 'translateY(10px) scale(.96)' }, { opacity: 1, transform: 'none' }];

        /* a. the long chat */
        play(fromCard, arrive, 0, 520);
        play(leftChat.querySelector('.chat-title'), fadeIn, 200, 240, GLIDE);
        play(leftChat.querySelector('.msg--user'), rise, 360, 460);
        play(leftChat.querySelector('.msg--bot'), rise, 560, 460);
        play(limit, popIn, 760, 420);

        /* b. the new chat, close beside it, that knows nothing; then hold so it can be read */
        var B = 1150;
        play(rightChat.querySelector('.msg--ask'), rise, B + 300, 460);
        sorry(rightChat, B + 540);
        var SLIDE = B + 540 + 460 + 1200;
        var SLIDE_MS = 860;

        /* c. the new chat moves aside on a glide with a 4 px settle (one animation from its arrival
           to its place, so the two moves never fight), then the story in its own order */
        var total = SLIDE + SLIDE_MS - B;
        var over = wide ? 'translate(4px,0)' : 'translate(0,4px)';
        toCard.animate([
          { opacity: 0, transform: at + ' translateY(10px) scale(.96)', easing: SETTLE },
          { opacity: 1, transform: at, offset: 520 / total, easing: GLIDE },
          { opacity: 1, transform: at, offset: (SLIDE - B) / total, easing: GLIDE },
          { opacity: 1, transform: over, offset: (SLIDE - B + 0.82 * SLIDE_MS) / total, easing: GLIDE },
          { opacity: 1, transform: 'none' }
        ], { delay: B, duration: total, fill: 'backwards' });
        var arrowFrom = wide ? 'translateX(-8px)' : 'translateY(-8px)';
        var STEP1 = SLIDE + 950;
        var STEP2 = STEP1 + 420;
        var STEP3 = STEP2 + 600;
        play(routes[0], [{ opacity: 0, transform: arrowFrom }, { opacity: 1, transform: 'none' }], STEP1, 420, GLIDE);
        play(vault, [{ opacity: 0, transform: 'translateY(10px) scale(.94)' }, { opacity: 1, transform: 'none' }], STEP2, 560);
        play(kept, underDrawing, STEP2 + 180, 480);
        play(saved, popIn, STEP2 + 330, 380);
        play(routes[1], [{ opacity: 0, transform: arrowFrom }, { opacity: 1, transform: 'none' }], STEP3, 420, GLIDE);
        fileArrives(rightChat, STEP3 + 260);
        waiting.forEach(function (el) { el.removeAttribute('style'); });

        /* the pause button arrives with the new chat in its corner, when it has settled */
        window.setTimeout(function () {
          pauseBtn.hidden = false;
          pauseBtn.animate(fadeIn, { duration: 300, easing: GLIDE });
        }, SLIDE + SLIDE_MS);
        /* ends at STEP3 + 260 + 420 + 460; then the first example rests its normal time before the cycle */
        window.setTimeout(function () { opening = false; schedule(); }, STEP3 + 1140);
      }

      /* ---- when to turn: every seven seconds while the stage is on screen, and not while the
         pointer is on it, keyboard focus is in it, or the visitor paused it ---- */
      var pointerIn = false;
      var keysIn = false;
      var held = false;
      var inView = false;
      var timer = null;
      function canTurn() { return opened && !opening && !held && !pointerIn && !keysIn && inView && !document.hidden; }
      function schedule() {
        window.clearTimeout(timer);
        timer = canTurn() ? window.setTimeout(turn, HANDOFF_TURN_MS) : null;
      }
      function turn() {
        timer = null;
        if (!canTurn()) { return; }
        enter((current + 1) % HANDOFF_EXAMPLES.length);
        schedule();
      }

      pauseBtn.addEventListener('click', function () {
        held = !held;
        if (!held) { keysIn = false; }
        pauseBtn.classList.toggle('is-paused', held);
        pauseBtn.setAttribute('aria-label', held ? 'Play examples' : 'Pause examples');
        schedule();
      });
      fig.addEventListener('pointerenter', function () { pointerIn = true; schedule(); });
      fig.addEventListener('pointerleave', function () { pointerIn = false; schedule(); });
      /* keyboard focus only (a mouse click leaves no focus ring). Pressing "Play examples" is a
         clear wish to see it move, so it starts again at once even with focus still on the button. */
      fig.addEventListener('focusin', function (e) {
        var t = e.target;
        keysIn = !!(t.matches && t.matches(':focus-visible'));
        schedule();
      });
      fig.addEventListener('focusout', function (e) {
        if (!e.relatedTarget || !fig.contains(e.relatedTarget)) { keysIn = false; schedule(); }
      });
      document.addEventListener('visibilitychange', schedule);

      /* the opening starts once the stage sits well up the screen: its centre at or above 70% of the
         screen's height, or, for a stage taller than the screen, its top at or above 45%. It plays
         once and, once started, always finishes. A stage already above the screen counts as ready,
         so the stage is never left empty. */
      function ready() {
        var r = stations.getBoundingClientRect();
        var vh = window.innerHeight || document.documentElement.clientHeight;
        return r.height <= vh ? r.top + r.height / 2 <= 0.7 * vh : r.top <= 0.45 * vh;
      }
      function check() {
        if (opened || !ready()) { return; }
        open();
        window.removeEventListener('scroll', check);
        window.removeEventListener('resize', check);
        schedule();
      }
      var steps = [];
      for (var k = 0; k <= 20; k += 1) { steps.push(k / 20); }
      /* wakes up as the stage moves through the top 70% of the screen; scroll and resize cover the rest */
      new IntersectionObserver(check, { rootMargin: '0px 0px -30% 0px', threshold: steps }).observe(stations);
      window.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
      /* the cycle only turns while some of the stage is on screen */
      new IntersectionObserver(function (entries) {
        inView = entries[entries.length - 1].isIntersecting;
        schedule();
      }).observe(stations);
      check();
    }

    /* ---------- 2. search your chats ---------- */
    function searchDemo() {
      var demo = document.getElementById('search-demo');
      if (!demo) { return; }
      var chips = demo.querySelectorAll('.chip[data-query]');
      var clear = demo.querySelector('[data-clear]');
      var count = demo.querySelector('.demo__count');
      var note = demo.querySelector('.demo__note');
      var rows = [];

      each(demo.querySelectorAll('.chat'), function (tr) {
        var pick = function (sel) { return tr.querySelector(sel); };
        var tags = [];
        each(tr.querySelectorAll('.e-tag'), function (el) { tags.push(el.textContent.replace(/^#/, '').toLowerCase()); });
        rows.push({
          tr: tr,
          elTitle: pick('.e-title'), elLine: pick('.e-line'), elSource: pick('.e-source'),
          elFolder: pick('.e-folder'), elPin: pick('.e-pin'), elOut: pick('.e-out'),
          title: pick('.e-title').textContent,
          text: pick('.e-line').textContent,
          source: pick('.e-source').textContent,
          folder: pick('.e-folder') ? pick('.e-folder').textContent : '',
          tags: tags,
          pinned: tr.getAttribute('data-pinned') === 'true'
        });
      });

      function underline(el, original, needles) {
        var lower = original.toLowerCase();
        var spans = [];
        needles.forEach(function (needle) {
          if (!needle) { return; }
          var at = 0;
          while ((at = lower.indexOf(needle, at)) !== -1) { spans.push([at, at + needle.length]); at += needle.length; }
        });
        el.textContent = '';
        if (!spans.length) { el.textContent = original; return; }
        spans.sort(function (a, b) { return a[0] - b[0]; });
        var pos = 0;
        spans.forEach(function (s) {
          if (s[1] <= pos) { return; }
          var from = Math.max(s[0], pos);
          if (from > pos) { el.appendChild(document.createTextNode(original.slice(pos, from))); }
          var mark = document.createElement('mark');
          mark.textContent = original.slice(from, s[1]);
          el.appendChild(mark);
          pos = s[1];
        });
        if (pos < original.length) { el.appendChild(document.createTextNode(original.slice(pos))); }
      }

      function run(query, noteText) {
        var groups = VaultSearch.parse(query || '');
        var active = groups.length > 0;
        var kept = 0;
        rows.forEach(function (row) {
          var ok = !active || VaultSearch.matches(groups, row);
          var found = ok && active ? VaultSearch.hits(groups, row) : [];
          var inTitle = [];
          var inLine = [];
          var hitTags = [];
          var hitFolder = false;
          var hitSource = false;
          var hitPin = false;
          found.forEach(function (term) {
            if (term.key === '') { inTitle.push(term.value); inLine.push(term.value); }
            else if (term.key === 'title') { inTitle.push(term.value); }
            else if (term.key === 'tag') { hitTags.push(term.value.replace(/^#/, '')); }
            else if (term.key === 'folder') { hitFolder = true; }
            else if (term.key === 'source') { hitSource = true; }
            else if (term.key === 'is') { hitPin = true; }
          });
          underline(row.elTitle, row.title, inTitle);
          underline(row.elLine, row.text, inLine);
          each(row.tr.querySelectorAll('.e-tag'), function (el) {
            el.classList.toggle('is-hit', hitTags.indexOf(el.textContent.replace(/^#/, '').toLowerCase()) !== -1);
          });
          if (row.elFolder) { row.elFolder.classList.toggle('is-hit', hitFolder); }
          if (row.elSource) { row.elSource.classList.toggle('is-hit', hitSource); }
          if (row.elPin) { row.elPin.classList.toggle('is-hit', hitPin); }
          row.tr.classList.toggle('is-out', !ok);
          if (row.elOut) { row.elOut.hidden = ok; }
          if (ok) { kept += 1; }
        });
        count.textContent = kept + ' of ' + rows.length + ' conversations';
        note.textContent = active && noteText ? noteText : '';
        clear.disabled = !active;
        each(chips, function (chip) {
          chip.setAttribute('aria-pressed', active && chip.getAttribute('data-query') === query ? 'true' : 'false');
        });
      }

      each(chips, function (chip) {
        chip.addEventListener('click', function () {
          var again = chip.getAttribute('aria-pressed') === 'true';
          if (again) { run('', ''); } else { run(chip.getAttribute('data-query'), chip.getAttribute('data-note')); }
        });
      });
      clear.addEventListener('click', function () {
        run('', '');
        if (chips.length) { chips[0].focus(); }
      });
    }

    /* ---------- 3. compare two saves ---------- */
    function compareDemo() {
      var demo = document.getElementById('compare-demo');
      if (!demo) { return; }
      var buttons = demo.querySelectorAll('.seg__btn');
      var status = demo.querySelector('.demo__status');
      var added = demo.querySelectorAll('.rec--new');
      /* the comparison line is the one already written in the page, so it reads the same before and after */
      var compareLine = status.innerHTML;
      var lines = {
        first: 'First save, Nov 12, 2026: 148 messages.',
        second: 'Second save, Dec 09, 2026: 386 messages. The first save is still kept.'
      };

      function show(view) {
        demo.setAttribute('data-view', view);
        each(buttons, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === view ? 'true' : 'false'); });
        each(added, function (tr) {
          if (view === 'first') { tr.setAttribute('aria-hidden', 'true'); } else { tr.removeAttribute('aria-hidden'); }
        });
        if (view === 'compare') { status.innerHTML = compareLine; } else { status.textContent = lines[view]; }
      }

      /* the comparison is the tallest view: hold its height so the page below never moves */
      function hold() {
        demo.style.minHeight = '';
        if (demo.getAttribute('data-view') === 'compare') { demo.style.minHeight = demo.offsetHeight + 'px'; }
      }
      hold();
      window.addEventListener('resize', hold);
      window.addEventListener('load', hold);
      if (document.fonts && document.fonts.ready && document.fonts.ready.then) { document.fonts.ready.then(hold, hold); }

      each(buttons, function (b) {
        b.addEventListener('click', function () {
          demo.classList.add('is-live');
          show(b.getAttribute('data-view'));
        });
      });
    }

    function init() {
      try {
        searchDemo();
        compareDemo();
        handoff();
      } catch (err) {
        /* whatever went wrong, the page keeps its readable state: the first example, standing still */
        root.classList.remove('hero-opening');
        var fig = document.getElementById('handoff');
        if (fig) { each(fig.querySelectorAll('[style]'), function (el) { el.removeAttribute('style'); }); }
      }
    }

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
  })();
}
