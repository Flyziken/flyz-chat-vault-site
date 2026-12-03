/* Flyz Chat Vault site. Three small things, all inside the page:
   1. the hero handoff: a chat is saved into the vault, then exported and carried to another assistant;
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

if (typeof document !== 'undefined') {
  (function () {
    'use strict';
    var root = document.documentElement;
    var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function each(list, fn) { Array.prototype.forEach.call(list, fn); }

    /* ---------- 1. the handoff ---------- */
    function handoff() {
      var fig = document.getElementById('handoff');
      var btn = fig && fig.querySelector('.handoff__btn');
      if (!fig || !btn) { root.classList.remove('will-play'); return; }

      var status = document.getElementById('handoff-status');
      var source = fig.querySelector('.station--from .chat-title');
      var kept = fig.querySelector('.kept');
      var savedPill = fig.querySelector('.saved .pill');
      var file = fig.querySelector('.file-pill');
      var carry = fig.querySelector('.msg--carry');
      var vault = fig.querySelector('.station--vault');
      var labels = ['Save the chat', 'Export as Markdown', 'Start over'];
      var says = [
        'Back at the start. The chat is only in ChatGPT.',
        'Saved in your vault: Trip plan: 4 days in Lisbon, 4 records.',
        'Exported as Trip plan - 4 days in Lisbon.md. You attach the file in the other assistant yourself.'
      ];
      var step = 2;
      var busy = false;
      var watcher = null;

      function setStep(n) { step = n; fig.setAttribute('data-step', String(n)); }
      function setButton(n, ready) {
        btn.textContent = labels[n];
        if (ready) { btn.removeAttribute('aria-disabled'); } else { btn.setAttribute('aria-disabled', 'true'); }
      }
      function press() {
        btn.classList.add('is-pressed');
        window.setTimeout(function () { btn.classList.remove('is-pressed'); }, 200);
      }
      function pop(el) {
        el.classList.remove('is-waiting', 'is-pop');
        el.getBoundingClientRect();
        el.classList.add('is-pop');
      }
      function settle() {
        [kept, savedPill, file, carry].forEach(function (el) { el.classList.remove('is-waiting', 'is-pop'); });
      }

      /* a short hop: the element starts where "from" is and lands in its own place.
         It is a copy that travels; the original stays where it was. */
      function hop(el, from, finished) {
        var a = from.getBoundingClientRect();
        var b = el.getBoundingClientRect();
        var dx = Math.round(a.left - b.left);
        var dy = Math.round(a.top - b.top);
        if (!el.animate) { finished(); return; }
        var done = false;
        function end() { if (!done) { done = true; finished(); } }
        var flight = el.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.85)', opacity: 0, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { transform: 'translate(' + Math.round(dx * 0.48) + 'px,' + (Math.round(dy * 0.48) - 52) + 'px) scale(1)', opacity: 1, offset: 0.5, easing: 'cubic-bezier(.5,0,.8,.5)' },
          { transform: 'translate(0,0) scale(1.07)', opacity: 1, offset: 0.86, easing: 'ease-out' },
          { transform: 'translate(0,0) scale(1)', opacity: 1 }
        ], { duration: 700 });
        flight.onfinish = end;
        window.setTimeout(end, 900);
      }

      function reset() {
        settle();
        setStep(0);
      }

      function save(moving, finished) {
        if (!moving) { setStep(1); finished(); return; }
        savedPill.classList.add('is-waiting');
        setStep(1);
        hop(kept, source, function () {
          pop(savedPill);
          window.setTimeout(finished, 380);
        });
      }

      function carryOver(moving, finished) {
        if (!moving) { setStep(2); finished(); return; }
        carry.classList.add('is-waiting');
        setStep(2);
        hop(file, kept, function () {
          pop(carry);
          window.setTimeout(finished, 420);
        });
      }

      function stopWatching() {
        if (watcher) { watcher.disconnect(); watcher = null; }
      }

      btn.addEventListener('click', function () {
        if (busy) { return; }
        stopWatching();
        var moving = !calm;
        if (step === 2) {
          reset();
          setButton(0, true);
          status.textContent = says[0];
          return;
        }
        busy = true;
        btn.setAttribute('aria-disabled', 'true');
        var next = step + 1;
        (step === 0 ? save : carryOver)(moving, function () {
          setButton(next, true);
          status.textContent = says[next];
          busy = false;
        });
      });

      /* With motion allowed, the stage waits at the start and plays once by itself
         the first time it is properly in view; after that the button belongs to the visitor. */
      if (calm || !root.classList.contains('will-play')) {
        root.classList.remove('will-play');
        return;
      }
      reset();
      setButton(0, true);
      root.classList.remove('will-play');

      function play() {
        if (busy || step !== 0) { return; }
        busy = true;
        setButton(0, false);
        window.setTimeout(function () {
          press();
          save(true, function () {
            setButton(1, false);
            window.setTimeout(function () {
              press();
              carryOver(true, function () {
                setButton(2, true);
                busy = false;
              });
            }, 520);
          });
        }, 420);
      }

      if (!('IntersectionObserver' in window)) { play(); return; }
      /* the vault is the middle of the stage: once half of it shows, at least half the stage does */
      watcher = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            stopWatching();
            play();
          }
        });
      }, { threshold: [0.5, 0.75, 1] });
      watcher.observe(vault);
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
        first: 'First save, Dec 03, 2026: 2 records.',
        second: 'Second save, Dec 03, 2026: 4 records. The first save is still kept.'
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
        /* whatever went wrong, the page keeps its finished, readable state */
        root.classList.remove('will-play');
        var fig = document.getElementById('handoff');
        if (fig) { fig.setAttribute('data-step', '2'); }
      }
    }

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
  })();
}
