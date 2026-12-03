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

   Notes:
   - pipwerks already sets cmi.core.lesson_status = "incomplete"
     on first launch and sets cmi.core.exit on quit (suspend
     unless passed/completed). We do not write those ourselves.
   - Only SCORM 1.2 fields (cmi.core.*, cmi.suspend_data,
     cmi.interactions.*) are used.
   ========================================================== */
const Scorm = (function () {
  const scorm = (window.pipwerks && window.pipwerks.SCORM) || null;
  const PASSING_SCORE = 80;
  const SUSPEND_LIMIT = 4096; // SCORM 1.2 max length of cmi.suspend_data
  const startedAt = Date.now();
  let connected = false;
  let reviewMode = false;
  let finished = false;          // quit was already called
  let interactionsWritten = false; // never write the 13 interactions twice

  /* ---------- Connection ---------- */

  /* Opens the session once. Returns true only inside an LMS. */
  function initScorm() {
    if (!scorm) {
      console.warn('[SCORM] pipwerks wrapper is missing – running outside the LMS.');
      return false;
    }
    scorm.version = '1.2';
    try {
      connected = scorm.init() === true;
    } catch (e) {
      connected = false;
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
       submitted  – {score, status} after the final submit */
  const LOCAL_KEYS = {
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

  /* Outside the LMS → "preview mode" notice.
     Review mode → "view only" notice + no submit button. */
  function showLmsNotice() {
    const box = document.getElementById('lmsNotice');
    if (!box) return;
    let text = '';
    if (!connected) {
      text = 'מצב תצוגה: הלומדה לא מחוברת למערכת למידה. ההתקדמות נשמרת רק בדפדפן הזה.';
      box.dataset.kind = 'offline';
    } else if (reviewMode) {
      text = 'מצב צפייה: אפשר לעבור על הלומדה, התשובות לא נשמרות.';
      box.dataset.kind = 'review';
      const submit = document.querySelector('.submit-box');
      if (submit) submit.hidden = true;
    }
    if (!text) return;
    box.querySelector('.lms-notice-text').textContent = text;
    box.hidden = false;
  }

  /* ---------- First answers + interactions ---------- */

  /* One line, no extra spaces, at most 255 characters (CMIString255) */
  function cleanText(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 255);
  }

  /* SCORM 1.2 time format HH:MM:SS */
  function timeNow() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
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

  /* Writes the 13 questions as interactions, appended after cmi.interactions._count.
     Returns true only if every write succeeded. No commit here. */
  function writeInteractions() {
    const answers = getState('answers', {});
    let n = parseInt(scormGet('cmi.interactions._count'), 10);
    if (!Number.isFinite(n)) n = 0;
    let ok = true;
    SCORM_INTERACTIONS.forEach((q) => {
      const a = answers[q.id];
      if (!a) {
        console.warn(`[SCORM] No answer recorded for ${q.id} – not sent.`);
        return;
      }
      const base = `cmi.interactions.${n}.`;
      ok = scormSet(`${base}id`, q.id) && ok;
      ok = scormSet(`${base}type`, q.type) && ok;
      ok = scormSet(`${base}student_response`, a.response) && ok;
      ok = scormSet(`${base}correct_responses.0.pattern`, cleanText(q.pattern)) && ok;
      ok = scormSet(`${base}result`, a.result) && ok;
      ok = scormSet(`${base}weighting`, q.weighting) && ok;
      ok = scormSet(`${base}time`, a.time) && ok;
      n++;
    });
    if (!ok) console.warn('[SCORM] Some interaction fields were refused by the LMS.');
    return ok;
  }

  /* ---------- Score, status, submit ---------- */

  /* 0–100: correct first answers out of all 13 (a missing answer counts as wrong) */
  function computeScore() {
    const answers = getState('answers', {});
    const correct = SCORM_INTERACTIONS.filter((q) => answers[q.id] && answers[q.id].result === 'correct').length;
    return Math.round((correct / SCORM_INTERACTIONS.length) * 100);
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
    const status = score >= PASSING_SCORE ? 'passed' : 'failed';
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
    get reviewMode() { return reviewMode; },
    get submitted() { return getState('submitted', null); },
    PASSING_SCORE,
    get: scormGet,
    getFirstName,
    getState,
    setState,
    setLocation,
    recordAnswer,
    computeScore,
    submit,
    quit: quitScorm
  };
})();
