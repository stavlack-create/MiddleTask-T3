/* ==========================================================
   refresh.js – the two chapters of the refresh path
   (stage 3, client request: "a short summary of the key
   points and one focused example of a case that needs action
   soon").

   1. summary – three flip cards (state, five M's, what comes
      first). Each card flips on click and its back (with a small
      title) builds up. The next card to open is marked. When all
      three are open a "next" button appears; it completes the chapter.
      Mobile: the cards become a deck – one big card at a time; a tap
      flips it, another tap on its back brings the next card.
   2. example – Ronit's case on a time line (09:10 → now 15:00 →
      ? → 16:00 visit). The learner picks what Avi must do and by
      when (four plausible options); the right one fills the gap. The first
      answer is reported (graded). Completion: the right task.
   ========================================================== */
(function initSummary() {
  const flips = [...document.querySelectorAll('#flips .flip')];
  const dots = document.getElementById('sumDots');
  if (!flips.length) return;

  function sync() {
    const open = flips.filter((f) => f.classList.contains('is-open')).length;
    dots.setAttribute('aria-label', `נפתחו ${open} מתוך 3`);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i < open));
    const next = flips.find((f) => !f.classList.contains('is-open'));
    flips.forEach((f) => f.classList.toggle('is-next', f === next));
    return { open, next };
  }

  function openFlip(flip) {
    if (flip.classList.contains('is-open')) return;
    flip.classList.add('is-open');
    const front = flip.querySelector('.flip-front');
    front.setAttribute('aria-expanded', 'true');
    front.tabIndex = -1;
    const { open, next } = sync();
    if (deckMode()) flip.querySelector('.flip-back').focus({ preventScroll: true }); // stays on top until tapped
    else if (next) next.querySelector('.flip-front').focus({ preventScroll: true });
    // All three are open: the learner moves on when ready (no automatic jump)
    if (open === flips.length && !Progress.isDone('summary')) {
      nextBox.hidden = false;
      setTimeout(() => nextBtn.focus({ preventScroll: true }), 1600);
    }
  }

  const nextBox = document.getElementById('sumNext');
  const nextBtn = document.getElementById('sumNextBtn');
  nextBtn.addEventListener('click', () => {
    nextBox.hidden = true;
    Progress.complete('summary');
  });

  flips.forEach((f) => f.querySelector('.flip-front').addEventListener('click', () => openFlip(f)));

  // ---- Mobile deck ----
  const narrow = window.matchMedia('(max-width: 760px)');
  const deckMode = () => narrow.matches;
  let top = 0;
  function renderDeck() {
    flips.forEach((f, i) => {
      const pos = i - top; // 0 = on top, 1 and 2 = under it
      f.dataset.deck = pos < 0 ? 'gone' : String(Math.min(pos, 2));
      const back = f.querySelector('.flip-back');
      const canNext = deckMode() && i === top && f.classList.contains('is-open') && i < flips.length - 1;
      back.tabIndex = canNext ? 0 : -1;
      if (canNext) { back.setAttribute('role', 'button'); back.setAttribute('aria-label', `${back.querySelector('.flip-cap').textContent}. לקלף הבא`); }
      else { back.removeAttribute('role'); back.removeAttribute('aria-label'); }
    });
  }
  function nextCard(f) {
    const i = flips.indexOf(f);
    if (!deckMode() || i !== top || !f.classList.contains('is-open') || i >= flips.length - 1) return;
    top = i + 1;
    renderDeck();
    flips[top].querySelector('.flip-front').focus({ preventScroll: true });
  }
  flips.forEach((f) => {
    const back = f.querySelector('.flip-back');
    back.addEventListener('click', () => nextCard(f));
    back.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextCard(f); } });
    f.querySelector('.flip-front').addEventListener('click', () => setTimeout(renderDeck, 0));
  });
  narrow.addEventListener('change', renderDeck);

  // Coming back (or editor mode): the cards are already open
  if (Progress.isDone('summary')) {
    flips.forEach((f) => { f.classList.add('is-open', 'no-anim'); f.querySelector('.flip-front').setAttribute('aria-expanded', 'true'); f.querySelector('.flip-front').tabIndex = -1; });
    top = flips.length - 1;
  }
  sync();
  renderDeck();
})();

(function initExample() {
  const box = document.getElementById('exOpts');
  if (!box) return;
  const section = document.getElementById('example');
  const task = document.getElementById('exTask');
  const badge = document.getElementById('exBadge');
  const feedback = document.getElementById('exFeedback');

  let tries = 0; // two tries, then the answer is shown
  box.innerHTML = REFRESH_EXAMPLE.options.map((o) => `<button type="button" class="ex-opt" data-id="${o.id}">${o.text}</button>`).join('');

  function solve(animate) {
    const right = REFRESH_EXAMPLE.options.find((o) => o.id === REFRESH_EXAMPLE.answer);
    task.textContent = right.text;
    section.classList.add('is-solved');
    if (!animate) section.classList.add('no-anim');
    badge.hidden = false;
    box.querySelectorAll('.ex-opt').forEach((b) => { b.disabled = true; b.classList.toggle('is-right', b.dataset.id === right.id); });
  }

  box.addEventListener('click', (e) => {
    const btn = e.target.closest('.ex-opt');
    if (!btn || btn.disabled) return;
    const opt = REFRESH_EXAMPLE.options.find((o) => o.id === btn.dataset.id);
    const correct = opt.id === REFRESH_EXAMPLE.answer;
    Scorm.recordAnswer(REFRESH_EXAMPLE.scormId, opt.text, correct); // first answer only
    tries++;
    if (correct) {
      solve(true);
      showFeedback(feedback, 'correct', 'פעולה אחת, עם שעה, ועם מרווח עד הביקור. ככה אבי יודע במה להתחיל.');
      Progress.complete('example');
    } else if (tries >= 2) {
      // Second miss: show the right task with the reason, then move on
      solve(true);
      showFeedback(feedback, 'wrong', `${opt.why} הנכון: לשבץ טכנאי עד 15:30 ולעדכן את רונית.`);
      Progress.complete('example');
    } else {
      btn.classList.remove('is-wrong');
      void btn.offsetWidth;
      btn.classList.add('is-wrong');
      btn.disabled = true;
      showFeedback(feedback, 'wrong', `${opt.why} נסו עוד פעם אחת.`);
    }
  });

  // The time line builds up when the chapter comes into view
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { section.classList.add('is-play'); io.disconnect(); } });
    }, { threshold: 0.35 });
    io.observe(section);
  } else section.classList.add('is-play');

  if (Progress.isDone('example')) { section.classList.add('is-play'); solve(false); }
})();
