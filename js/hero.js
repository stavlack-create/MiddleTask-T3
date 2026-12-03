/* ==========================================================
   hero.js – the opening. Noa greets the learner and asks
   "אתם חדשים במוקד?". The answer is a two-option toggle
   (new / refresh). Only after a choice does the desk phone
   ring and the answer key light up. Answering locks the path,
   reports it to the LMS (first interaction) and opens the
   first chapter of that path. Returning learners see the call
   as answered + a "continue" button.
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
  }

  toggle.addEventListener('click', (e) => {
    const o = e.target.closest('.pt-opt');
    if (!o || o.disabled) return;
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
    ask.textContent = 'ממשיכים מאיפה שעצרתם?';
    resume.hidden = false;
    resume.innerHTML = `${Progress.nextOpenId() === 'finale' ? 'לסיכום הלומדה' : 'ממשיכים מאיפה שעצרתם'} ${icon('i-down')}`;
    resume.addEventListener('click', () => Progress.go(Progress.nextOpenId()));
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
