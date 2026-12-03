/* ==========================================================
   refresh.js – the two chapters of the refresh path
   (stage 3, client request: "a short summary of the key
   points and one focused example of a case that needs action
   soon").

   1. summary – three flip cards (state, five M's, what comes
      first). Each card flips on click and its back builds up.
      The next card to open is marked. Completion: all three open.
   2. example – Ronit's case. The record builds up with an empty
      "משימה"; the learner picks the task for Avi. The first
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
    if (next) next.querySelector('.flip-front').focus({ preventScroll: true });
    if (open === flips.length) Progress.complete('summary');
  }

  flips.forEach((f) => f.querySelector('.flip-front').addEventListener('click', () => openFlip(f)));

  // Coming back (or editor mode): the cards are already open
  if (Progress.isDone('summary')) flips.forEach((f) => { f.classList.add('is-open', 'no-anim'); f.querySelector('.flip-front').setAttribute('aria-expanded', 'true'); f.querySelector('.flip-front').tabIndex = -1; });
  sync();
})();

(function initExample() {
  const box = document.getElementById('exOpts');
  if (!box) return;
  const section = document.getElementById('example');
  const task = document.getElementById('exTask');
  const badge = document.getElementById('exBadge');
  const feedback = document.getElementById('exFeedback');
  const WHY = {
    wait: 'הביקור ב-16:00 ועוד אין טכנאי. אם מחכים, אף אחד לא יגיע.',
    tomorrow: 'רונית מחכה היום. מחר זה כבר מאוחר מדי.'
  };

  box.innerHTML = REFRESH_EXAMPLE.options.map((o) => `<button type="button" class="ex-opt" data-id="${o.id}">${o.text}</button>`).join('');

  function solve(animate) {
    const right = REFRESH_EXAMPLE.options.find((o) => o.id === REFRESH_EXAMPLE.answer);
    task.textContent = right.text;
    section.classList.add('is-solved');
    if (!animate) section.classList.add('no-anim');
    badge.hidden = false;
    section.querySelector('.ex-due-label').textContent = 'לשבץ עד';
    box.querySelectorAll('.ex-opt').forEach((b) => { b.disabled = true; b.classList.remove('is-wrong'); b.classList.toggle('is-right', b.dataset.id === right.id); });
  }

  box.addEventListener('click', (e) => {
    const btn = e.target.closest('.ex-opt');
    if (!btn || btn.disabled) return;
    const opt = REFRESH_EXAMPLE.options.find((o) => o.id === btn.dataset.id);
    const correct = opt.id === REFRESH_EXAMPLE.answer;
    Scorm.recordAnswer(REFRESH_EXAMPLE.scormId, opt.text, correct); // first answer only
    if (correct) {
      solve(true);
      showFeedback(feedback, 'correct', 'משימה עם שעה היא מה שהופך את הפנייה לדחופה.');
      Progress.complete('example');
    } else {
      btn.classList.remove('is-wrong');
      void btn.offsetWidth;
      btn.classList.add('is-wrong');
      showFeedback(feedback, 'wrong', WHY[opt.id]);
    }
  });

  // The time line fills when the chapter comes into view
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { section.classList.add('is-play'); io.disconnect(); } });
    }, { threshold: 0.35 });
    io.observe(section);
  } else section.classList.add('is-play');

  if (Progress.isDone('example')) { section.classList.add('is-play'); solve(false); }
})();
