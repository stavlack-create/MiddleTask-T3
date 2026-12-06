/* ==========================================================
   handover.js – the digital handover sheet (last chapter of
   both paths).
   • Each block (urgent / open) has: customer, "עד מתי" and a
     free-text description "מה אבי צריך לדעת?" (stage 3).
   • Refresh path: "עד מתי" for Ronit is a choice of three
     times (the question that changes by path).
   • Each description has a live counter "used/255" whose color
     changes (blue → amber → red) as the text grows, and a
     message near / over the limit. The counter counts the text exactly as it will be
     saved (line breaks → " / "), so what is approved is what
     the LMS gets. A description that is too long cannot be sent.
   • On send: validation, then the existing content checks
     (graded, first complete attempt). Two attempts: after the
     second one that does not pass, feedback + the example sheet,
     and the learner continues. If they pass: a review
     step "ככה אבי יקבל את הדף" → "אישור ושליחה" or "עריכה".
     Confirming saves the two descriptions for the LMS report.
   ========================================================== */
(function initHandover() {
  const form = document.getElementById('handoverForm');
  const feedback = document.getElementById('handoverFeedback');
  const example = document.getElementById('handoverExample');
  const review = document.getElementById('hoReview');
  const reviewList = document.getElementById('hoReviewList');
  const sent = document.getElementById('hoSent');
  const sentList = document.getElementById('hoSentList');
  const sendBtn = document.getElementById('hoSend');
  const sendReason = document.getElementById('hoSendReason');
  const val = (id) => document.getElementById(id).value.trim();

  const isRefresh = () => Progress.path === 'refresh';
  let checkTries = 0; // complete attempts that reached the content check (two, then continue)

  /* ---- Path: the instructions and one question change ---- */
  const textDeadline = document.getElementById('urgDeadlineText');
  const choiceDeadline = document.getElementById('urgDeadlineChoice');
  const chips = [...choiceDeadline.querySelectorAll('.time-chip')];
  let chosenTime = '';

  function applyPath() {
    const refresh = isRefresh();
    textDeadline.hidden = refresh;
    document.getElementById('urgAction').required = !refresh;
    choiceDeadline.hidden = !refresh;
    document.getElementById('hoNoa').innerHTML = refresh
      ? 'כמו בסוף כל משמרת:<br><b>מלאו את הדף לאבי.</b>'
      : 'אלה הפניות שלי מהיום.<br><b>מלאו את הדף לאבי.</b>';
  }
  applyPath();
  // The path is known only after the opening call – apply it when the chapter opens
  new MutationObserver(applyPath).observe(document.getElementById('handover'), { attributes: true, attributeFilter: ['hidden'] });

  choiceDeadline.addEventListener('click', (e) => {
    const chip = e.target.closest('.time-chip');
    if (!chip) return;
    chosenTime = chip.dataset.time;
    chips.forEach((c) => c.setAttribute('aria-checked', String(c === chip)));
    choiceDeadline.classList.remove('is-invalid');
  });

  /* ---- Description counters ---- */
  const notes = [...form.querySelectorAll('.note')].map((wrap) => ({
    key: wrap.dataset.note,
    wrap,
    input: wrap.querySelector('textarea'),
    count: wrap.querySelector('.note-count'),
    msg: wrap.querySelector('.note-msg')
  }));

  /* Counter color by how full the description is: blue up to 60%, then amber, then red.
     Dark enough to read as small text on white (≥ 4.5:1). */
  function noteColor(f, over) {
    if (over) return 'hsl(0, 74%, 42%)';
    const hue = f < 0.6 ? 200 : f < 0.88 ? 200 - ((f - 0.6) / 0.28) * 170 : 30 - ((f - 0.88) / 0.12) * 30;
    return `hsl(${Math.round(hue)}, ${f < 0.6 ? 90 : 88}%, ${f < 0.6 ? 34 : 32}%)`;
  }

  function updateNote(n) {
    const saved = noteText(n.input.value);
    const used = saved.length;
    const left = NOTE_LIMIT - used;
    const over = left < 0;
    const near = !over && left <= NOTE_NEAR;
    const f = Math.min(1, used / NOTE_LIMIT);
    const color = noteColor(f, over);
    n.count.textContent = `${used}/${NOTE_LIMIT}`;
    n.count.style.color = used ? color : '';
    n.wrap.style.setProperty('--note-color', used ? color : '');
    n.wrap.classList.toggle('is-near', near);
    n.wrap.classList.toggle('is-over', over);
    n.wrap.classList.toggle('has-text', used > 0);
    n.msg.textContent = over ? `ארוך מדי ב-${-left} תווים. קצרו כדי שהכול יגיע לאבי.` : near ? `עוד ${left} תווים` : '';
    if (used) setInvalid(n.input, false);
    return over;
  }

  function updateSend() {
    const anyOver = notes.map(updateNote).some(Boolean);
    sendBtn.disabled = anyOver;
    sendReason.hidden = !anyOver;
    return anyOver;
  }
  notes.forEach((n) => n.input.addEventListener('input', updateSend));
  updateSend();

  // Clear the error state as soon as the learner types
  form.querySelectorAll('input[required]').forEach((f) => f.addEventListener('input', () => setInvalid(f, false)));

  /* ---- The sheet as Avi will receive it ---- */
  function sheetRows() {
    const deadline = isRefresh() ? chosenTime : val('urgAction');
    const note = (key) => escapeHtml(noteText(notes.find((n) => n.key === key).input.value));
    return `
      <div class="rv-row rv-row--red"><p class="rv-head"><span class="dot dot--red" aria-hidden="true"></span><b>${escapeHtml(val('urgCustomer'))} · עד ${escapeHtml(deadline.replace(/^עד\s*/, ''))}</b></p><p class="rv-note">${note('urgent')}</p></div>
      <div class="rv-row rv-row--yellow"><p class="rv-head"><span class="dot dot--yellow" aria-hidden="true"></span><b>${escapeHtml(val('openCustomer'))} · עד ${escapeHtml(val('openAction').replace(/^עד\s*/, ''))}</b></p><p class="rv-note">${note('open')}</p></div>`;
  }

  function show(part) {
    form.hidden = part !== 'form';
    review.hidden = part !== 'review';
    sent.hidden = part !== 'sent';
    const target = part === 'review' ? review : part === 'sent' ? sent : null;
    if (target) {
      target.focus({ preventScroll: true });
      Progress.scrollTo('handover', false);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (updateSend()) return; // a description is too long – nothing is sent

    // 1. Validation: every required field must be filled (+ the time choice in the refresh path)
    const fields = [...form.querySelectorAll('input[required], textarea[required]')].filter((f) => !f.closest('[hidden]'));
    const empty = fields.filter((f) => noteText(f.value) === '');
    fields.forEach((f) => setInvalid(f, empty.includes(f)));
    const missingChoice = isRefresh() && !chosenTime;
    choiceDeadline.classList.toggle('is-invalid', missingChoice);
    const missing = empty.length + (missingChoice ? 1 : 0);
    if (missing) {
      showFeedback(feedback, 'missing', `ההעברה לא נשלחה. יש ${missing} שדות ריקים, ומחליף שמקבל דף חסר יצטרך לנחש.`);
      (empty[0] || chips[0]).focus();
      return;
    }

    // 2. Content check: right customer in the right block + a time for each
    const hasTime = (s) => /\d{1,2}[:.]?\d{0,2}|מחר|היום|עד/.test(s);
    const checks = [
      { ok: /רונית/.test(val('urgCustomer')), msg: 'בדחוף צריכה להיות רונית אברהם: הביקור שלה בעוד שעה ואין טכנאי.' },
      { ok: /משה|כהן/.test(val('openCustomer')), msg: 'בפתוח צריך להיות משה כהן: מחכים לאישור שלו עד הערב.' },
      isRefresh()
        ? { ok: chosenTime === '15:30', msg: 'בדחוף: הביקור ב-16:00, ולכן צריך לשבץ טכנאי עד 15:30.' }
        : { ok: hasTime(val('urgAction')), msg: 'בדחוף חסר "עד מתי". המחליף צריך לדעת שיש לו עד 15:30.' },
      { ok: hasTime(val('openAction')), msg: 'בפתוח חסר "עד מתי". כתבו עד איזו שעה לחזור למשה.' }
    ];
    const failed = checks.filter((c) => !c.ok);

    // SCORM: the first complete submission is reported (recordAnswer ignores later ones)
    Scorm.recordAnswer(SCORM_HANDOVER_IDS.urgentCustomer, val('urgCustomer'), checks[0].ok);
    Scorm.recordAnswer(SCORM_HANDOVER_IDS.openCustomer, val('openCustomer'), checks[1].ok);
    if (isRefresh()) Scorm.recordAnswer(SCORM_HANDOVER_IDS.urgentDeadlineChoice, chosenTime, checks[2].ok);
    else Scorm.recordAnswer(SCORM_HANDOVER_IDS.urgentDeadline, val('urgAction'), checks[2].ok);
    Scorm.recordAnswer(SCORM_HANDOVER_IDS.openDeadline, val('openAction'), checks[3].ok);

    checkTries++;
    if (failed.length === 0) {
      clearFeedback(feedback);
      example.hidden = true;
      reviewList.innerHTML = sheetRows();
      show('review');
    } else if (checkTries >= 2) {
      // Second attempt that does not pass: feedback + the example sheet, then the learner continues
      showFeedback(feedback, 'partial', `<ul class="mb-0 mt-1">${failed.map((c) => `<li>${c.msg}</li>`).join('')}</ul>
        <button type="button" class="btn-text mt-3" id="hoContinue">הבנתי, ממשיכים ${icon('i-arrow')}</button>`);
      example.hidden = false;
      document.getElementById('hoContinue').addEventListener('click', () => {
        reviewList.innerHTML = sheetRows();
        show('review');
      });
    } else {
      if (failed.length < checks.length) {
        showFeedback(feedback, 'partial', `<ul class="mb-0 mt-1">${failed.map((c) => `<li>${c.msg}</li>`).join('')}</ul>`);
      } else {
        showFeedback(feedback, 'wrong', 'הפניות לא במקום הנכון. השוו לדף לדוגמה ונסו שוב.');
      }
      example.hidden = false;
    }
  });

  // Review step: back to the sheet
  document.getElementById('hoEdit').addEventListener('click', () => {
    show('form');
    notes[0].input.focus({ preventScroll: true });
  });

  // Review step: the descriptions approved here are the ones reported to the LMS
  document.getElementById('hoConfirm').addEventListener('click', () => {
    notes.forEach((n) => Scorm.recordNote(n.key, n.input.value));
    sentList.innerHTML = reviewList.innerHTML;
    show('sent');
    Progress.complete('handover');
  });

  // Coming back after the sheet was sent: show what was approved
  if (Progress.isDone('handover')) {
    const saved = Scorm.getState('notes', {});
    sentList.innerHTML = ['urgent', 'open'].filter((k) => saved[k]).map((k) => `
      <div class="rv-row rv-row--${k === 'urgent' ? 'red' : 'yellow'}"><p class="rv-head">${stateWord(k)}</p><p class="rv-note">${escapeHtml(saved[k].text)}</p></div>`).join('');
    form.hidden = true;
    sent.hidden = false;
  }

  // Print an empty sheet for the work stations
  document.getElementById('printBlank').addEventListener('click', () => {
    form.reset();
    chosenTime = '';
    chips.forEach((c) => c.setAttribute('aria-checked', 'false'));
    form.querySelectorAll('input, textarea').forEach((f) => setInvalid(f, false));
    updateSend();
    clearFeedback(feedback);
    example.hidden = true;
    document.body.classList.add('print-sheet');
    try { window.print(); } catch (err) { /* printing may be blocked in previews */ }
    document.body.classList.remove('print-sheet');
  });

  /* Mobile: tapping a field opens it in a pop-up editor – a large field
     with its label (and the character counter for descriptions), plus
     "הבא" to move to the next field and "סיום" to close. The text is
     written straight back into the sheet, so validation and the counter
     keep working as on desktop. */
  const narrow = window.matchMedia('(max-width: 760px)');
  const FIELDS = 'input.form-control, textarea.form-control';
  const pop = document.createElement('div');
  pop.className = 'field-pop';
  pop.hidden = true;
  pop.innerHTML = `
    <div class="fp-scrim"></div>
    <div class="fp-card" role="dialog" aria-modal="true" aria-labelledby="fpLabel">
      <label class="fp-label" id="fpLabel" for="fpInput"></label>
      <div class="fp-field"></div>
      <p class="fp-meta"><span class="fp-msg" aria-live="polite"></span><span class="fp-count" aria-hidden="true"></span></p>
      <div class="fp-actions">
        <button type="button" class="btn btn-main fp-next">הבא</button>
        <button type="button" class="btn-text fp-done">סיום</button>
      </div>
    </div>`;
  document.body.appendChild(pop);
  const fpLabel = pop.querySelector('.fp-label');
  const fpField = pop.querySelector('.fp-field');
  const fpCount = pop.querySelector('.fp-count');
  const fpMsg = pop.querySelector('.fp-msg');
  const fpNext = pop.querySelector('.fp-next');
  let source = null;      // the sheet field being edited
  let mirror = null;      // the big field inside the pop-up
  let quiet = false;      // focus returning to the sheet must not reopen the pop-up

  const visibleFields = () => [...form.querySelectorAll(FIELDS)].filter((f) => f.offsetParent && !f.disabled);

  function syncMeta() {
    const note = source && source.closest('.note');
    fpCount.parentNode.hidden = !note; // counter line only for descriptions
    fpCount.textContent = note ? note.querySelector('.note-count').textContent : '';
    fpCount.style.color = note ? note.querySelector('.note-count').style.color : '';
    fpMsg.textContent = note ? note.querySelector('.note-msg').textContent : '';
    pop.querySelector('.fp-card').classList.toggle('is-over', !!(note && note.classList.contains('is-over')));
  }

  function openPop(field) {
    source = field;
    const label = form.querySelector(`label[for="${field.id}"]`);
    const block = field.closest('fieldset');
    const legend = block ? block.querySelector('legend').textContent.trim() + ' · ' : '';
    fpLabel.textContent = legend + (label ? label.textContent.trim() : '');
    mirror = document.createElement(field.tagName === 'TEXTAREA' ? 'textarea' : 'input');
    if (field.tagName === 'INPUT') mirror.type = field.type;
    mirror.id = 'fpInput';
    mirror.className = 'form-control fp-input';
    mirror.value = field.value;
    mirror.placeholder = field.placeholder || '';
    mirror.autocomplete = 'off';
    if (field.tagName === 'TEXTAREA') mirror.rows = 5;
    mirror.addEventListener('input', () => {
      source.value = mirror.value;
      source.dispatchEvent(new Event('input', { bubbles: true }));
      syncMeta();
    });
    mirror.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && mirror.tagName === 'INPUT') { e.preventDefault(); next(); }
    });
    fpField.replaceChildren(mirror);
    const list = visibleFields();
    fpNext.hidden = list.indexOf(field) === list.length - 1;
    syncMeta();
    pop.hidden = false;
    document.body.classList.add('has-field-pop');
    requestAnimationFrame(() => pop.classList.add('is-on'));
    mirror.focus({ preventScroll: true });
  }

  function closePop(focusField) {
    if (pop.hidden) return;
    const field = source;
    pop.classList.remove('is-on');
    pop.hidden = true;
    document.body.classList.remove('has-field-pop');
    source = null;
    if (field && focusField) {
      quiet = true;
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'center' });
      quiet = false;
    }
  }

  function next() {
    const list = visibleFields();
    const i = list.indexOf(source);
    if (i > -1 && i < list.length - 1) openPop(list[i + 1]);
    else closePop(true);
  }

  form.addEventListener('focusin', (e) => {
    if (quiet || !narrow.matches || !e.target.matches(FIELDS)) return;
    openPop(e.target);
  });
  fpNext.addEventListener('click', next);
  pop.querySelector('.fp-done').addEventListener('click', () => closePop(true));
  pop.querySelector('.fp-scrim').addEventListener('click', () => closePop(true));
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closePop(true); return; }
    if (e.key !== 'Tab') return; // keep focus inside the pop-up
    const items = [...pop.querySelectorAll('.fp-input, button:not([hidden])')];
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  narrow.addEventListener('change', (m) => { if (!m.matches) closePop(false); });
})();
