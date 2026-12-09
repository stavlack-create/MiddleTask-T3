/* ==========================================================
   progress.js – the one-pager grows as the learner advances.
   Gate 0 is the hero (answering the first call). After that,
   each chapter calls Progress.complete('<id>') when its
   completion condition is met. Then:
     1. a short "done" line + toast appear,
     2. the next chapter is revealed with a soft animation,
     3. the page scrolls smoothly to it (only the first time).
   No "continue" buttons. Finished chapters stay on the page.
   The learner's state is kept through Scorm.getState/setState:
   cmi.suspend_data inside the LMS, localStorage outside it.
   ========================================================== */
const Progress = (function () {
  const KEY = 'kishurim-lomda-progress';
  const KEY_INTRO = 'kishurim-lomda-intro';
  // Time to read the feedback before the next part opens (longer where the result matters)
  const REVEAL_DELAY = { practice: 5500, record: 3500, example: 4000, handover: 3500 };
  const REVEAL_DEFAULT = 2800;

  // KEY → 'done', KEY_INTRO → 'intro' in the learner's state (see scorm.js)
  const STATE_KEY = { [KEY]: 'done', [KEY_INTRO]: 'intro' };
  const read = (k, fallback) => Scorm.getState(STATE_KEY[k], fallback);
  const write = (k, v) => Scorm.setState(STATE_KEY[k], v);

  /* Editor mode (address ends with #editor, or #overview for the all-screens view): every screen is open, nothing is locked,
     nothing is saved and nothing scrolls by itself. */
  /* Inside the LMS the editor views are switched off (SCORM_SPEC.md, part 6) */
  const inLms = typeof Scorm !== 'undefined' && Scorm.connected;
  const editorHash = !inLms && (location.hash === '#editor' || location.hash === '#overview');
  /* The editor views are for the team: they open only after the team password (once per browser tab).
     A light gate for learners, not real security – the code is public. */
  let editorOk = false;
  try { editorOk = sessionStorage.getItem('kishurim-editor-ok') === '1'; } catch (e) { /* storage blocked */ }
  const EDITOR = editorHash && editorOk;
  if (editorHash && !editorOk) document.addEventListener('DOMContentLoaded', askEditorPassword);
  /* The chapters depend on the learner's path (chosen in the hero).
     Before the choice the list is empty; learners from stage 2 (no path saved) continue as "new". */
  const savedDone = read(KEY, []);
  let intro = Boolean(read(KEY_INTRO, false)) || savedDone.length > 0;
  /* Editor mode shows ONE path at a time (switch in the editor bar), never both mixed */
  let editorPath = 'new';
  try { editorPath = localStorage.getItem('kishurim-editor-path') === 'refresh' ? 'refresh' : 'new'; } catch (e) { /* storage blocked */ }
  let path = EDITOR ? editorPath : (Scorm.path || (intro ? 'new' : null));
  let CHAPTERS = chaptersFor(path);
  let ids = CHAPTERS.map((c) => c.id);
  const ALL_IDS = CHAPTERS_ALL.map((c) => c.id);
  const done = new Set(savedDone.filter((id) => ids.includes(id)));

  /* Index of the furthest chapter that may be on the page (-1 = none) */
  const openUntil = () => {
    if (!intro) return -1;
    const i = ids.findIndex((id) => !done.has(id));
    return i === -1 ? ids.length - 1 : i;
  };
  const canOpen = (id) => ids.includes(id) && (EDITOR || ids.indexOf(id) <= openUntil());
  const allDone = () => EDITOR || (ids.length > 0 && done.size === ids.length);
  const nextOpenId = () => (allDone() ? 'finale' : ids[openUntil()]);

  /* ---- Top navigation: numbered steps, current chapter expands with its name ---- */
  let currentId = null;
  function renderSteps() {
    const list = document.getElementById('steps');
    list.innerHTML = CHAPTERS.map((c, i) => {
      const state = done.has(c.id) ? 'done' : canOpen(c.id) ? 'open' : 'locked';
      const sr = state === 'done' ? 'הושלם' : state === 'locked' ? 'נעול' : 'בתהליך';
      return `<li><button type="button" class="step step--${state}" data-go="${c.id}" ${state === 'locked' ? 'disabled' : ''}
        aria-label="פרק ${i + 1}: ${c.label} (${sr})">
        ${state === 'done' ? icon('i-check') : ''}<span aria-hidden="true">${c.label}</span></button></li>`;
    }).join('');
    setCurrent(currentId, true);
  }

  /* Marks the chapter that is in view right now */
  function setCurrent(id, force) {
    if (id === currentId && !force) return;
    currentId = id;
    document.querySelectorAll('#steps .step').forEach((b) => {
      const on = b.dataset.go === id;
      b.classList.toggle('is-current', on);
      if (on) {
        b.setAttribute('aria-current', 'step');
        const list = b.closest('.steps');
        if (list.scrollWidth > list.clientWidth) {
          // Center the current step; measured on screen so it works in RTL too
          const br = b.getBoundingClientRect(), lr = list.getBoundingClientRect();
          list.scrollBy({ left: (br.left + br.width / 2) - (lr.left + lr.width / 2), behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
        }
      } else b.removeAttribute('aria-current');
    });
  }

  function watchSections() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) setCurrent(ids.includes(en.target.id) ? en.target.id : null);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['top', ...ALL_IDS, 'finale'].forEach((id) => io.observe(document.getElementById(id)));
  }

  function toast(text) {
    const t = document.getElementById('toast');
    t.innerHTML = `${icon('i-check')} <span>${text}</span>`;
    t.classList.remove('is-on');
    void t.offsetWidth;
    t.classList.add('is-on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  /* Chapter separators ("פרק 2 מתוך 5 · …") follow the path; separators of other paths are hidden */
  function renderSeps() {
    document.querySelectorAll('.ch-sep[data-for]').forEach((sep) => {
      const i = ids.indexOf(sep.dataset.for);
      sep.hidden = i === -1 || !canOpen(sep.dataset.for);
      const label = sep.querySelector('.ch-sep-label');
      if (i !== -1 && label) label.textContent = `פרק ${i + 1} מתוך ${ids.length} · ${CHAPTERS[i].label}`;
    });
    const fin = document.querySelector('.ch-sep[data-for="finale"]');
    if (fin) fin.hidden = !allDone();
  }

  /* Shows every unlocked part; future parts and parts of the other path stay closed */
  function revealOpen(animate) {
    ALL_IDS.filter((cid) => !ids.includes(cid)).forEach((cid) => { document.getElementById(cid).hidden = true; });
    ids.forEach((cid) => {
      const el = document.getElementById(cid);
      const open = canOpen(cid);
      if (open && el.hidden && animate) el.classList.add('is-new');
      el.hidden = !open;
    });
    const finale = document.getElementById('finale');
    if (allDone() && finale.hidden && animate) finale.classList.add('is-new');
    finale.hidden = !allDone();
    if (allDone()) renderFinale();
    renderSeps();
  }

  function renderFinale() {
    // After submitting: the score that was sent (see submit.js)
    const sub = Scorm.submitted;
    const box = document.getElementById('finaleScore');
    box.textContent = sub ? `הציון שלך: ${sub.score} מתוך 100 · ${sub.status === 'passed' ? 'עברת' : `לא עברת (ציון מעבר ${Scorm.passingScore})`}` : '';
    box.hidden = !sub;
  }

  /* Smooth scroll to a section, below the fixed top bar */
  function scrollTo(id, focus = true) {
    const section = document.getElementById(id);
    if (!section || section.hidden) return;
    const top = section.getBoundingClientRect().top + window.scrollY - document.querySelector('.topbar').getBoundingClientRect().bottom - 12;
    window.scrollTo({ top, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    const title = section.querySelector('[tabindex="-1"]');
    if (focus && title) title.focus({ preventScroll: true });
  }

  function go(id) { if (id === 'finale' ? allDone() : canOpen(id)) scrollTo(id); }

  /* Called by each chapter once its condition is met (first time only) */
  function complete(id) {
    if (EDITOR) { toast(`התנאי של "${CHAPTERS.find((c) => c.id === id).label}" הושלם (מצב עורך)`); return; }
    if (done.has(id)) return;
    done.add(id);
    write(KEY, [...done]);
    Scorm.setLocation(nextOpenId());
    renderSteps();
    const i = ids.indexOf(id);
    toast(i < ids.length - 1 ? `פרק ${i + 1} הושלם` : 'הלומדה הושלמה');
    setTimeout(() => {
      revealOpen(true);
      scrollTo(nextOpenId());
    }, REVEAL_DELAY[id] || REVEAL_DEFAULT);
  }

  /* The learner picked a path (hero toggle). Until the call is answered it can still change. */
  function previewPath(p) {
    if (EDITOR || intro) return;
    path = p;
    CHAPTERS = chaptersFor(p);
    ids = CHAPTERS.map((c) => c.id);
    renderSteps();
  }

  /* Gate 0: the hero call was answered – the path is locked and reported */
  function completeIntro(p) {
    const first = () => ids[0];
    if (EDITOR) {
      setTimeout(() => { scrollTo('story'); document.dispatchEvent(new CustomEvent('lomda:storyStart')); }, 1200);
      return;
    }
    if (intro) return;
    previewPath(p);
    Scorm.lockPath(p);
    intro = true;
    write(KEY_INTRO, true);
    Scorm.setLocation(first());
    renderSteps();
    setTimeout(() => {
      revealOpen(true);
      scrollTo(first());
      if (first() === 'story') document.dispatchEvent(new CustomEvent('lomda:storyStart'));
    }, 1500);
  }

  /* Mobile: the chapter list opens as a hamburger menu */
  const topbar = document.querySelector('.topbar');
  const navToggle = document.getElementById('navToggle');
  const navScrim = document.getElementById('navScrim');
  function setMenu(open) {
    if (!navToggle || topbar.classList.contains('is-open') === open) return;
    topbar.classList.toggle('is-open', open);
    navScrim.classList.toggle('is-on', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'סגירת תפריט הפרקים' : 'תפריט הפרקים');
    if (open) {
      const target = document.querySelector('#steps .step.is-current') || document.querySelector('#steps .step:not(:disabled)');
      if (target) setTimeout(() => target.focus(), 50);
    }
  }
  function initMenu() {
    if (!navToggle) return;
    navToggle.addEventListener('click', () => setMenu(!topbar.classList.contains('is-open')));
    navScrim.addEventListener('click', () => setMenu(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && topbar.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
    });
    window.matchMedia('(min-width: 761px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });
  }

  function init() {
    // Inside the LMS the editor views are off, so their footer links are hidden too
    if (inLms) document.querySelectorAll('.footer-editor').forEach((a) => { a.hidden = true; });
    revealOpen(false);
    renderSteps();
    watchSections();
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (b && !b.disabled) { setMenu(false); go(b.dataset.go); }
    });
    initMenu();
    window.addEventListener('hashchange', () => window.location.reload());
    document.querySelectorAll('.js-reset').forEach((b) => b.addEventListener('click', () => {
      try {
        [KEY, KEY_INTRO, 'kishurim-lomda-score', 'kishurim-lomda-current', 'kishurim-lomda-path', 'kishurim-lomda-path-sent', 'kishurim-lomda-notes', 'kishurim-lomda-answers', 'kishurim-lomda-submitted'].forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* storage blocked */ }
      window.scrollTo(0, 0);
      window.location.reload();
    }));
  }

  init();
  /* Small password dialog for #editor / #overview. Right → remember for this tab and reload into the
     editor; cancel/Esc → back to the regular lomda. */
  function askEditorPassword() {
    const PASS = 'תכנות 3';
    document.body.insertAdjacentHTML('beforeend', `
      <div class="pass-pop" id="passPop" role="dialog" aria-modal="true" aria-labelledby="passTitle">
        <form class="pass-card" id="passForm" novalidate>
          <p class="pass-title" id="passTitle">מצב עורך</p>
          <label class="form-label" for="passInput">סיסמה לצוות</label>
          <input class="form-control pass-input" id="passInput" type="password" autocomplete="off" aria-describedby="passError">
          <p class="pass-error" id="passError" role="alert"></p>
          <div class="pass-actions">
            <button type="submit" class="btn btn-main">כניסה</button>
            <button type="button" class="btn-text" id="passCancel">ביטול</button>
          </div>
        </form>
      </div>`);
    const pop = document.getElementById('passPop');
    const input = document.getElementById('passInput');
    const error = document.getElementById('passError');
    const leave = () => { pop.remove(); history.replaceState(null, '', location.pathname + location.search); };
    document.getElementById('passForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.replace(/\s+/g, ' ').trim() === PASS) {
        try { sessionStorage.setItem('kishurim-editor-ok', '1'); } catch (err) { /* storage blocked */ }
        window.location.reload();
      } else {
        error.textContent = 'הסיסמה לא נכונה.';
        input.setAttribute('aria-invalid', 'true');
        input.select();
      }
    });
    document.getElementById('passCancel').addEventListener('click', leave);
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') leave();
      if (e.key === 'Tab') { // keep focus inside the dialog
        const f = [...pop.querySelectorAll('input, button')];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    input.focus();
  }

  return { renderFinale, complete, completeIntro, previewPath, get path() { return path; }, go, scrollTo, nextOpenId, editor: EDITOR, isDone: (id) => (EDITOR && id === 'story') || done.has(id), introDone: () => !EDITOR && intro };
})();
