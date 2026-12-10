/* ==========================================================
   hero.js – the opening. Noa greets the learner and asks
   "אתם חדשים במוקד?". The answer is a two-option toggle
   (new / refresh). Only after a choice does the desk phone
   ring and the answer key light up. Answering locks the path,
   reports it to the LMS (first interaction) and opens the
   first chapter of that path. Returning learners see the call
   as answered + a "continue" button, and a "welcome back" pop-up
   asks whether to continue where they stopped or start over.
   ========================================================== */
(function initHero() {
  const phone = document.getElementById('deskphone');
  const answer = document.getElementById('heroAnswer');
  const state = document.getElementById('incomingWho');
  const name = document.getElementById('incomingSub');
  const ask = document.getElementById('noaAsk');
  const resume = document.getElementById('heroResume');
  const toggle = document.getElementById('pathToggle');
  const opts = [...toggle.querySelectorAll('.pt-opt')];
  let path = null;

  /* Toggle: nothing is marked until the learner picks. The knob slides to the choice. */
  function mark(p) {
    path = p;
    toggle.dataset.path = p;
    opts.forEach((o) => o.setAttribute('aria-checked', String(o.dataset.path === p)));
  }

  /* A path is chosen: the phone starts ringing and the answer key lights up */
  function ring() {
    phone.classList.add('is-ringing');
    document.getElementById('top').classList.add('has-path');
    answer.disabled = false;
    state.textContent = 'שיחה נכנסת';
    name.textContent = 'גב\' לוי · טלפון ביתי';
    ask.textContent = 'מעולה. עכשיו ענו לטלפון.';
    // Mobile: a see-through finger taps the answer key (shown by CSS on narrow screens only)
    if (!answer.querySelector('.tap-finger')) {
      answer.insertAdjacentHTML('beforeend', '<span class="tap-finger" aria-hidden="true"><span class="lf-touch"></span><svg class="hint-hand"><use href="#i-hand"/></svg></span>');
    }
  }

  /* A pointing hand taps between the two options until the learner chooses
     (mobile and desktop); it goes away on the first choice */
  const chooseHint = document.createElement('span');
  chooseHint.className = 'choose-hint';
  chooseHint.setAttribute('aria-hidden', 'true');
  chooseHint.innerHTML = '<span class="ch-touch"></span><svg class="hint-hand"><use href="#i-hand"/></svg>';
  if (!Progress.introDone()) toggle.appendChild(chooseHint);

  toggle.addEventListener('click', (e) => {
    const o = e.target.closest('.pt-opt');
    if (!o || o.disabled) return;
    chooseHint.remove();
    mark(o.dataset.path);
    Progress.previewPath(path);
    ring();
  });

  /* Arrow keys move between the two options (radio group pattern) */
  toggle.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const i = opts.indexOf(document.activeElement);
    const next = opts[(i + 1) % opts.length];
    next.focus();
    next.click();
  });

  function lockToggle() {
    opts.forEach((o) => { o.disabled = true; });
    toggle.classList.add('is-locked');
  }

  function setAnswered() {
    phone.classList.remove('is-ringing');
    phone.classList.add('is-live');
    document.getElementById('top').classList.remove('has-path');
    state.textContent = 'בשיחה · 00:00';
    name.textContent = '"זה הטלפון היחיד שלי"';
    // The key stays in place (the phone keeps its size): now it shows the live call
    answer.disabled = true;
    answer.classList.add('is-on-call');
    const finger = answer.querySelector('.tap-finger');
    if (finger) finger.remove();
    answer.innerHTML = `${icon('i-phone')} בשיחה`;
    ask.textContent = path === 'refresh' ? 'מצוין. נתחיל מהעיקר.' : 'מצוין. עכשיו נראה מה קרה לשיחה הזו אחרי 15:00.';
  }

  answer.addEventListener('click', () => {
    if (!path || answer.disabled) return;
    lockToggle();
    setAnswered();
    let sec = 0;
    const t = setInterval(() => { sec++; state.textContent = `בשיחה · 00:${String(sec).padStart(2, '0')}`; if (sec >= 59) clearInterval(t); }, 1000);
    Progress.completeIntro(path);
  });

  if (Progress.introDone()) {
    mark(Progress.path);
    lockToggle();
    setAnswered();
    state.textContent = 'השיחה הסתיימה';
    name.textContent = 'גב\' לוי · טלפון ביתי';
    ask.textContent = Scorm.reviewMode ? 'ממשיכים מאיפה שעצרתם?' : 'שמחה שחזרתם!';
    // The "welcome back" pop-up asks where to go; the plain button is kept only for review mode (no pop-up there)
    if (Scorm.reviewMode) {
      resume.hidden = false;
      resume.innerHTML = `${Progress.nextOpenId() === 'finale' ? 'לסיכום הלומדה' : 'ממשיכים מאיפה שעצרתם'} ${icon('i-down')}`;
      resume.addEventListener('click', () => Progress.go(Progress.nextOpenId()));
    } else {
      welcomeBack();
    }
  }

  /* Pop-up for a returning learner: continue (to the next open chapter)
     or start over (a second step confirms it, since progress is cleared). */
  function welcomeBack() {
    const nextId = Progress.nextOpenId();
    const chapters = chaptersFor(Progress.path);
    const idx = chapters.findIndex((c) => c.id === nextId);
    const where = nextId === 'finale'
      ? 'סיימתם את כל הפרקים.'
      : `עצרתם בפרק ${idx + 1} מתוך ${chapters.length}: ${chapters[idx].label}.`;
    const first = Scorm.getFirstName(Scorm.get('cmi.core.student_name'));
    const keepNote = Scorm.connected ? ' התשובות שכבר נשלחו נשארות.' : '';
    const pop = document.createElement('div');
    pop.className = 'resume-pop';
    pop.innerHTML = `
      <div class="rp-scrim"></div>
      <div class="rp-card" role="dialog" aria-modal="true" aria-labelledby="rpTitle" aria-describedby="rpText">
        <span class="say-face rp-face" aria-hidden="true"><img class="noa" src="assets/img/noa.jpg" alt="" width="420" height="420"></span>
        <div class="rp-step" data-step="ask">
          <h2 class="rp-title" id="rpTitle" tabindex="-1">שמחה שחזרתם${first ? `, ${first}` : ''}!</h2>
          <p class="rp-text" id="rpText">${where}</p>
          <div class="rp-actions">
            <button type="button" class="btn btn-main btn-lg rp-continue">${nextId === 'finale' ? 'לסיכום הלומדה' : `ממשיכים מפרק ${idx + 1}`}</button>
            <button type="button" class="btn-text rp-restart">מתחילים מההתחלה</button>
          </div>
        </div>
        <div class="rp-step" data-step="confirm" hidden>
          <h2 class="rp-title" tabindex="-1">להתחיל מההתחלה?</h2>
          <p class="rp-text">ההתקדמות בפרקים תימחק, ותבחרו שוב מסלול.${keepNote}</p>
          <div class="rp-actions">
            <button type="button" class="btn btn-main btn-lg rp-yes">כן, מההתחלה</button>
            <button type="button" class="btn-text rp-back">חזרה</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(pop);
    document.body.classList.add('has-resume-pop');
    const card = pop.querySelector('.rp-card');
    const steps = pop.querySelectorAll('.rp-step');
    const show = (name) => {
      steps.forEach((st) => { st.hidden = st.dataset.step !== name; });
      pop.querySelector(`.rp-step[data-step="${name}"] .btn-main`).focus();
    };
    const close = (then) => {
      pop.classList.remove('is-on');
      document.body.classList.remove('has-resume-pop');
      setTimeout(() => { pop.remove(); if (then) then(); }, 220);
    };
    pop.querySelector('.rp-continue').addEventListener('click', () => close(() => Progress.go(nextId)));
    pop.querySelector('.rp-restart').addEventListener('click', () => show('confirm'));
    pop.querySelector('.rp-back').addEventListener('click', () => show('ask'));
    pop.querySelector('.rp-yes').addEventListener('click', () => {
      Scorm.restart();
      Scorm.prepareReload();
      history.replaceState(null, '', location.pathname + location.search);
      window.scrollTo(0, 0);
      window.location.reload();
    });
    // Closing without a choice (Esc / outside): stay on the opening; the chapter menu leads on
    const focusNav = () => { const t = document.getElementById('navToggle'); const cur = document.querySelector('#steps .step.is-current, #steps .step:not(:disabled)'); ((t && t.offsetParent) ? t : cur)?.focus(); };
    pop.querySelector('.rp-scrim').addEventListener('click', () => close(focusNav));
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(focusNav); return; }
      if (e.key !== 'Tab') return; // focus stays inside the pop-up
      const items = [...card.querySelectorAll('.rp-step:not([hidden]) button')];
      const firstEl = items[0], lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    });
    requestAnimationFrame(() => { pop.classList.add('is-on'); pop.querySelector('.rp-continue').focus(); });
  }
})();

/* ---------- Dark mode toggle (choice kept in localStorage) ---------- */
(function initTheme() {
  const btn = document.getElementById('themeToggle');
  const root = document.documentElement;
  function sync() {
    const dark = root.dataset.theme === 'dark';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? 'מצב בהיר' : 'מצב כהה');
    btn.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  }
  btn.addEventListener('click', () => {
    if (root.dataset.theme === 'dark') delete root.dataset.theme; else root.dataset.theme = 'dark';
    try { localStorage.setItem('kishurim-theme', root.dataset.theme || 'light'); } catch (e) { /* storage blocked */ }
    sync();
  });
  sync();
})();

/* ---------- Fade-up on scroll for the main blocks of each section ---------- */
(function initReveal() {
  if (REDUCED_MOTION || !('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll('.ch-head, .flips, .ex-layout, .split-body > .ch-title, .split-body > .ch-lead, .split-media, .flow, .life, .rec-intro, .rec-card, .board, .sim-intro, .app, .ho-side, .sheet, .quiz, .finale-inner');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  targets.forEach((el) => { el.classList.add('reveal'); io.observe(el); });
})();
