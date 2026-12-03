/* ==========================================================
   submit.js – the final "submit" button in the finale.
   One submit per attempt: interactions, score, status, save
   and quit all happen in Scorm.submit() (SCORM_SPEC.md, part 5).
   ========================================================== */
(function initSubmit() {
  const btn = document.getElementById('btnSubmit');
  const note = document.getElementById('submitNote');
  if (!btn) return;

  function lock(isLocked) {
    btn.disabled = isLocked;
    if (isLocked) btn.setAttribute('aria-disabled', 'true');
    else btn.removeAttribute('aria-disabled');
  }

  function setNote(text, kind) {
    note.textContent = text;
    note.classList.toggle('is-done', kind === 'done');
    note.classList.toggle('is-error', kind === 'error');
  }

  // Sends everything to the LMS and closes the connection
  function finalizeAndCloseLMSConnection() {
    return Scorm.submit();
  }

  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    lock(true); // block a double click right away

    const res = finalizeAndCloseLMSConnection();
    Progress.renderFinale(); // shows the score + passed / not passed

    if (res.offline) {
      setNote('הלומדה לא מחוברת למערכת למידה, ולכן התשובות והציון לא נשלחו.', 'done');
    } else if (res.ok) {
      setNote('הלומדה הוגשה והציון נשלח למערכת הלמידה. אפשר לסגור את החלון.', 'done');
    } else {
      setNote('השליחה למערכת הלמידה נכשלה. נסו ללחוץ שוב על "הגשת הלומדה".', 'error');
      lock(false);
    }
  });

  // Coming back to an attempt that was already submitted: locked + the score that was sent
  if (Scorm.submitted) {
    lock(true);
    setNote('הלומדה כבר הוגשה בניסיון הזה.', 'done');
    Progress.renderFinale();
  }
})();
