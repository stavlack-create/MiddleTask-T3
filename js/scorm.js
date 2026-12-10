/* ==========================================================
   scorm.js – the only file that talks to the LMS (SCORM 1.2).
   Built on the pipwerks SCORM API Wrapper (loaded before it).
   Written according to SCORM_SPEC.md.

   Milestone 1: open the connection, show the learner's first
   name, tell the learner when there is no LMS (or when the LMS
   opened the lomda in review mode), close the connection once.
   Milestone 2: keep the first answer of each graded question
   and send all 13 as interactions when the learner submits.
   Milestone 3: score + status on submit, the learner's state
   (chapters, first answers, "submitted") kept in
   cmi.suspend_data, lesson_location, session_time, clean exit.

   Stage 3 (client incident):
   - Learning path (new / refresh) is the FIRST interaction,
     written the moment the learner answers the opening call.
   - Graded questions depend on the path (data.js).
   - Two free-text descriptions from the handover sheet are
     reported in full, exactly as the learner approved them.

   Notes:
   - pipwerks already sets cmi.core.lesson_status = "incomplete"
     on first launch and sets cmi.core.exit on quit (suspend
     unless passed/completed). We do not write those ourselves.
   - Only SCORM 1.2 fields (cmi.core.*, cmi.suspend_data,
     cmi.interactions.*) are used.
   ========================================================== */
const Scorm = (function () {
  const scorm = (window.pipwerks && window.pipwerks.SCORM) || null;
  // Passing score, the same for both paths: new 10 of 13, refresh 4 of 5
  const PASSING_SCORE = 70;
  function passingScore() { return PASSING_SCORE; }
  const SUSPEND_LIMIT = 4096; // SCORM 1.2 max length of cmi.suspend_data
  const startedAt = Date.now();
  let connected = false;
  let reviewMode = false;
  let finished = false;          // quit was already called
  let keepOpen = false;          // reloading on purpose: save, but do not close the session
  const RELOAD_KEY = 'kishurim-scorm-reload';
  let interactionsWritten = false; // never write the interactions twice

  /* ---------- Connection ---------- */

  /* Opens the session once. Returns true only inside an LMS. */
  function initScorm() {
    if (!scorm) {
      console.warn('[SCORM] pipwerks wrapper is missing – running outside the LMS.');
      return false;
    }
    scorm.version = '1.2';
    // Back from our own reload ("start over"): the session was left open on purpose.
    // Moodle cannot initialize the same SCO twice in one player window (it throws),
    // so first check whether the open session still answers, and if so just use it.
    let reloaded = false;
    try { reloaded = sessionStorage.getItem(RELOAD_KEY) === '1'; sessionStorage.removeItem(RELOAD_KEY); } catch (e) { /* storage blocked */ }
    if (reloaded) {
      try {
        const api = scorm.API.getHandle();
        if (api) {
          api.LMSGetValue('cmi.core.lesson_mode');
          if (String(api.LMSGetLastError()) === '0') { scorm.connection.isActive = true; connected = true; }
        }
      } catch (e) { connected = false; }
    }
    if (!connected) {
      try {
        connected = scorm.init() === true;
      } catch (e) {
        connected = false;
      }
    }
    if (connected) reviewMode = scormGet('cmi.core.lesson_mode') === 'review';
    return connected;
  }

  /* Guarded read: '' outside the LMS, after quit, or on any error */
  function scormGet(field) {
    if (!connected || finished) return '';
    try {
      const value = scorm.get(field);
      return value === null || value === undefined ? '' : String(value);
    } catch (e) {
      return '';
    }
  }

  /* Guarded write: false outside the LMS, in review mode, after quit, or when the LMS refuses */
  function scormSet(field, value) {
    if (!connected || reviewMode || finished) return false;
    try {
      return scorm.set(field, String(value)) === true;
    } catch (e) {
      return false;
    }
  }

  /* Guarded save (LMSCommit) */
  function scormSave() {
    if (!connected || reviewMode || finished) return false;
    try {
      return scorm.save() === true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- Learner state ----------
     Inside the LMS: one JSON object in cmi.suspend_data, so it
     belongs to the learner and the attempt (not to the browser).
     Outside the LMS: the same values in localStorage.
       intro      – the opening call was answered
       done       – finished chapter ids
       answers    – first answer per graded question {response, result, time}
       submitted  – {score, status} after the final submit
       path       – 'new' | 'refresh' (locked once the call is answered)
       pathSent   – the path was already written as interaction 0
       notes      – {urgent, open}: the descriptions the learner approved */
  const LOCAL_KEYS = {
    path: 'kishurim-lomda-path',
    pathSent: 'kishurim-lomda-path-sent',
    notes: 'kishurim-lomda-notes',
    intro: 'kishurim-lomda-intro',
    done: 'kishurim-lomda-progress',
    answers: 'kishurim-lomda-answers',
    submitted: 'kishurim-lomda-submitted'
  };
  let state = {};

  function loadState() {
    if (connected) {
      try { state = JSON.parse(scormGet('cmi.suspend_data') || '{}') || {}; } catch (e) { state = {}; }
      return;
    }
    Object.keys(LOCAL_KEYS).forEach((k) => {
      try {
        const v = JSON.parse(localStorage.getItem(LOCAL_KEYS[k]));
        if (v !== null) state[k] = v;
      } catch (e) { /* storage blocked */ }
    });
  }

  /* Writes the state to cmi.suspend_data (no commit) */
  function writeSuspendData() {
    const json = JSON.stringify(state);
    if (json.length > SUSPEND_LIMIT) {
      console.warn(`[SCORM] suspend_data is ${json.length} chars – over the SCORM 1.2 limit, not saved.`);
      return false;
    }
    return scormSet('cmi.suspend_data', json);
  }

  /* Reads a value of the learner's state */
  function getState(key, fallback) {
    return state[key] === undefined ? fallback : state[key];
  }

  /* Changes one value and keeps it: suspend_data + save in the LMS, localStorage outside */
  function setState(key, value) {
    state[key] = value;
    if (connected) {
      if (writeSuspendData()) scormSave();
      return;
    }
    try { localStorage.setItem(LOCAL_KEYS[key], JSON.stringify(value)); } catch (e) { /* storage blocked */ }
  }

  /* Starting over (from the "welcome back" pop-up): the chapters, the path and
     the descriptions are cleared. Inside the LMS the first answers that were
     already reported, and a submission, stay – the grade is set by the first
     attempt (see SCORM_SPEC.md). Outside the LMS everything is cleared. */
  function restart() {
    const keep = connected ? ['answers', 'submitted'] : [];
    Object.keys(LOCAL_KEYS).forEach((k) => { if (!keep.includes(k)) delete state[k]; });
    if (connected) {
      if (writeSuspendData()) scormSave();
      if (scormSet('cmi.core.lesson_location', '')) scormSave();
      return;
    }
    Object.values(LOCAL_KEYS).forEach((key) => { try { localStorage.removeItem(key); } catch (e) { /* storage blocked */ } });
  }

  /* Before the page reloads itself inside the LMS (start over): keep the session open.
     Closing it would end the session – the LMS does not let the same page open it again. */
  function prepareReload() {
    if (!connected) return;
    keepOpen = true;
    try { sessionStorage.setItem(RELOAD_KEY, '1'); } catch (e) { /* storage blocked */ }
  }

  /* Where the learner is now (shown by Moodle, used on resume) */
  function setLocation(chapterId) {
    if (scormSet('cmi.core.lesson_location', chapterId)) scormSave();
  }

  /* ---------- Personalization ---------- */

  /* Moodle returns "Last, First". We show the first name only.
     No comma → the whole string. Nothing → ''. */
  function getFirstName(raw) {
    const clean = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const comma = clean.indexOf(',');
    if (comma === -1) return clean;
    const first = clean.slice(comma + 1).trim();
    return first || clean.slice(0, comma).trim();
  }

  /* Puts the name in the opening bubble and the finale title.
     The spans start empty, so without a name the sentence reads
     "היי, אני נועה…" / "כל הכבוד!" with no gap. */
  function showLearnerName() {
    const first = getFirstName(scormGet('cmi.core.student_name'));
    if (!first) return;
    ['learnerName', 'learnerNameFinale'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = ` ${first}`;
    });
  }

  /* Outside the LMS the lomda runs fully, with a quiet indication (stage 2:
     "continue to work outside the LMS with a suitable indication"): a small
     "מצב תצוגה" chip in the top bar that explains itself on click.
     Review mode → "view only" notice + no submit button. */
  function showLmsNotice() {
    if (!connected) { addOfflineChip(); return; }
    const box = document.getElementById('lmsNotice');
    if (!box) return;
    let text = '';
    if (reviewMode) {
      text = 'מצב צפייה · התשובות לא נשמרות';
      box.dataset.kind = 'review';
      const submit = document.querySelector('.submit-box');
      if (submit) submit.hidden = true;
    }
    if (!text) return;
    box.querySelector('.lms-notice-text').textContent = text;
    box.hidden = false;
    addNoticeChip(text);
  }

  /* Mobile: the notice becomes a small icon in the top bar. It opens by
     itself for a few seconds on arrival, then folds back into the icon;
     a tap opens it again. (On desktop the notice stays in the hero.) */
  function addNoticeChip(text) {
    const actions = document.querySelector('.topbar-actions');
    if (!actions) return;
    actions.insertAdjacentHTML('afterbegin', `
      <button type="button" class="notice-chip" id="noticeChip" aria-expanded="false" aria-controls="noticePop" aria-label="${text}">
        <svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg>
      </button>`);
    document.querySelector('.topbar').insertAdjacentHTML('beforeend', `<p class="notice-pop" id="noticePop" role="status" hidden>${text}</p>`);
    const chip = document.getElementById('noticeChip');
    const pop = document.getElementById('noticePop');
    let timer = null;
    const show = (open) => {
      clearTimeout(timer);
      pop.hidden = !open;
      chip.setAttribute('aria-expanded', String(open));
      if (open) timer = setTimeout(() => show(false), 4000);
    };
    chip.addEventListener('click', () => show(pop.hidden));
    if (window.matchMedia('(max-width: 760px)').matches) setTimeout(() => show(true), 600);
  }

  /* Offline chip: a dot + "מצב תצוגה"; click/Enter opens a short explanation,
     Esc or a click elsewhere closes it. It never opens by itself. */
  function addOfflineChip() {
    const actions = document.querySelector('.topbar-actions');
    if (!actions) return;
    actions.insertAdjacentHTML('afterbegin', `
      <button type="button" class="offline-chip" id="offlineChip" aria-expanded="false" aria-controls="offlinePop">
        <span class="oc-dot" aria-hidden="true"></span><span class="oc-text">מצב תצוגה</span>
      </button>`);
    document.querySelector('.topbar').insertAdjacentHTML('beforeend', `
      <div class="offline-pop" id="offlinePop" role="dialog" aria-label="מצב תצוגה" hidden>
        <p class="op-title">לא מחובר למערכת הלמידה</p>
        <p class="op-text">אפשר לעבור על הכול. ההתקדמות נשמרת רק בדפדפן הזה, והציון לא נשלח.</p>
      </div>`);
    const chip = document.getElementById('offlineChip');
    const pop = document.getElementById('offlinePop');
    const show = (open) => { pop.hidden = !open; chip.setAttribute('aria-expanded', String(open)); };
    chip.addEventListener('click', (e) => { e.stopPropagation(); show(pop.hidden); });
    document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target)) show(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { show(false); chip.focus(); } });
  }

  /* ---------- First answers + interactions ---------- */

  /* Graded answers come from short inputs (maxlength 200): one line, no extra spaces.
     The 255 cut is only a last guard – the free-text descriptions never reach it,
     because the handover sheet blocks sending a description that is too long. */
  function cleanText(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 255);
  }

  /* SCORM 1.2 time format HH:MM:SS */
  function timeNow() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
  }

  /* Appends one interaction after cmi.interactions._count. No commit here. */
  function writeInteraction(fields) {
    let n = parseInt(scormGet('cmi.interactions._count'), 10);
    if (!Number.isFinite(n)) n = 0;
    const base = `cmi.interactions.${n}.`;
    let ok = scormSet(`${base}id`, fields.id);
    ok = scormSet(`${base}type`, fields.type || 'fill-in') && ok;
    ok = scormSet(`${base}student_response`, fields.response) && ok;
    if (fields.pattern) ok = scormSet(`${base}correct_responses.0.pattern`, cleanText(fields.pattern)) && ok;
    ok = scormSet(`${base}result`, fields.result) && ok;
    ok = scormSet(`${base}weighting`, fields.weighting) && ok;
    ok = scormSet(`${base}time`, fields.time || timeNow()) && ok;
    return ok;
  }

  /* The learner's path. Locked when the opening call is answered.
     Inside the LMS it is written at once as the first interaction,
     before any answer of the questionnaire (client request). */
  function lockPath(path) {
    if (!PATHS[path] || getState('path', null)) return getState('path', null);
    if (typeof Progress !== 'undefined' && Progress.editor) return path;
    setState('path', path);
    if (connected && !reviewMode && !getState('pathSent', false)) {
      const ok = writeInteraction({ id: SCORM_PATH_ID, response: PATHS[path].label, result: 'neutral', weighting: 0 });
      if (ok) setState('pathSent', true); // setState also saves (commit)
    }
    return path;
  }

  /* Called by the exercises. Ignored if this question already has an answer,
     after submitting, and in editor mode (nothing is saved there). */
  function recordAnswer(id, response, isCorrect) {
    const answers = getState('answers', {});
    if (!id || answers[id] || getState('submitted', null)) return false;
    if (typeof Progress !== 'undefined' && Progress.editor) return false;
    answers[id] = { response: cleanText(response), result: isCorrect ? 'correct' : 'wrong', time: timeNow() };
    setState('answers', answers);
    return true;
  }

  /* A description the learner approved on the review step ("אישור ושליחה").
     Kept exactly as shown; refused (false) if it is empty or longer than the limit,
     so a description is never cut. The latest approved version is the one reported. */
  function recordNote(key, raw) {
    if (!SCORM_NOTE_IDS[key] || getState('submitted', null)) return false;
    if (typeof Progress !== 'undefined' && Progress.editor) return false;
    const text = noteText(raw);
    if (!text || text.length > NOTE_LIMIT) return false;
    const notes = getState('notes', {});
    notes[key] = { text, time: timeNow() };
    setState('notes', notes);
    return true;
  }

  /* Writes the graded questions of the learner's path, then the two descriptions.
     Returns true only if every write succeeded. No commit here. */
  function writeInteractions() {
    const answers = getState('answers', {});
    let ok = true;
    scormInteractionsFor(getState('path', 'new')).forEach((q) => {
      const a = answers[q.id];
      if (!a) {
        console.warn(`[SCORM] No answer recorded for ${q.id} – not sent.`);
        return;
      }
      ok = writeInteraction({ id: q.id, type: q.type, response: a.response, pattern: q.pattern, result: a.result, weighting: q.weighting, time: a.time }) && ok;
    });
    const notes = getState('notes', {});
    Object.keys(SCORM_NOTE_IDS).forEach((key) => {
      const note = notes[key];
      if (!note) return;
      ok = writeInteraction({ id: SCORM_NOTE_IDS[key], response: note.text, result: 'neutral', weighting: 0, time: note.time }) && ok;
    });
    if (!ok) console.warn('[SCORM] Some interaction fields were refused by the LMS.');
    return ok;
  }

  /* ---------- Score, status, submit ---------- */

  /* 0–100: correct first answers out of the graded questions of the learner's path
     (13 for new employees, 5 for refresh). A missing answer counts as wrong. */
  function computeScore() {
    const answers = getState('answers', {});
    const list = scormInteractionsFor(getState('path', 'new'));
    const correct = list.filter((q) => answers[q.id] && answers[q.id].result === 'correct').length;
    return Math.round((correct / list.length) * 100);
  }

  /* Session length as CMITimespan HHHH:MM:SS */
  function sessionTime() {
    let s = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    return `${String(Math.min(h, 9999)).padStart(4, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /* The final submit.
     Returns { ok, score, status, offline }.
     Order: interactions → score → status → suspend_data → session_time → save → quit.
     If saving fails the session stays open so the learner can try again
     (interactions are not written a second time). */
  function submit() {
    const score = computeScore();
    const status = score >= passingScore() ? 'passed' : 'failed';
    const already = getState('submitted', null);
    if (already) return { ok: true, score: already.score, status: already.status, offline: !connected };

    if (!connected) {
      setState('submitted', { score, status });
      return { ok: false, offline: true, score, status };
    }
    if (reviewMode || finished) return { ok: false, score, status };

    let ok = true;
    if (!interactionsWritten) {
      ok = writeInteractions();
      if (ok) interactionsWritten = true;
    }
    ok = scormSet('cmi.core.score.min', 0) && ok;
    ok = scormSet('cmi.core.score.max', 100) && ok;
    ok = scormSet('cmi.core.score.raw', score) && ok;
    ok = scormSet('cmi.core.lesson_status', status) && ok;
    state.submitted = { score, status };
    ok = writeSuspendData() && ok;
    scormSet('cmi.core.session_time', sessionTime()); // optional field – not part of ok
    ok = scormSave() && ok;

    if (!ok) {
      delete state.submitted; // the learner can press "submit" again
      return { ok: false, score, status };
    }
    quitScorm();
    return { ok: true, score, status };
  }

  /* ---------- Exit ---------- */

  /* Closes the session exactly once. Before quitting: the latest state
     and the session time. pipwerks sets cmi.core.exit and saves. */
  function quitScorm() {
    if (!connected || finished) return false;
    if (keepOpen) { writeSuspendData(); scormSave(); return false; }
    writeSuspendData();
    scormSet('cmi.core.session_time', sessionTime());
    finished = true;
    try {
      return scorm.quit() === true;
    } catch (e) {
      return false;
    }
  }

  // ---- Run on load ----
  initScorm();
  loadState();
  showLearnerName();
  showLmsNotice();
  // pagehide also covers mobile browsers and the back/forward cache
  window.addEventListener('pagehide', quitScorm);
  window.addEventListener('beforeunload', quitScorm);

  return {
    get connected() { return connected; },
    prepareReload,
    get reviewMode() { return reviewMode; },
    get submitted() { return getState('submitted', null); },
    get path() { return getState('path', null); },
    get passingScore() { return passingScore(); },
    get: scormGet,
    getFirstName,
    getState,
    setState,
    setLocation,
    recordAnswer,
    recordNote,
    lockPath,
    restart,
    computeScore,
    submit,
    quit: quitScorm
  };
})();
