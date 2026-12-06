/* ==========================================================
   story.js – Chapter 1 (both paths): the case video.
   - A large play button sits on the poster; the native controls
     stay available (keyboard, captions, full screen).
   - When the video ends, Noa's moral is revealed under it and
     the chapter is completed a moment later.
   - If the video cannot load, the moral is shown at once and the
     chapter completes once the moral has been in view ~2.5s.
   - On resume (chapter already done) and in editor mode the
     moral is shown right away.
   - Mobile: play opens the video full screen (landscape where the
     phone allows it); turning the phone sideways while it plays
     also goes full screen. It leaves full screen when it ends.
   ========================================================== */
(function initStory() {
  const video = document.getElementById('storyVideo');
  const playBtn = document.getElementById('storyPlay');
  const stage = document.getElementById('stage');
  const moral = document.getElementById('storyMoral');
  const MORAL_READ_MS = 2500;
  let finished = false;

  function showMoral(focus) {
    moral.classList.remove('is-waiting');
    if (focus) {
      moral.scrollIntoView({ behavior: 'smooth', block: 'center' });
      moral.focus({ preventScroll: true });
    }
  }

  function finish() {
    if (finished) return;
    finished = true;
    showMoral(true);
    setTimeout(() => Progress.complete('story'), MORAL_READ_MS);
  }

  // Fallback without the video: complete after the moral was read
  function completeWhenMoralSeen() {
    showMoral(false);
    if (!('IntersectionObserver' in window)) { Progress.complete('story'); return; }
    let timer = null;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          timer = setTimeout(() => { Progress.complete('story'); io.disconnect(); }, MORAL_READ_MS);
        } else {
          clearTimeout(timer);
        }
      });
    }, { threshold: 0.8 });
    io.observe(moral);
  }

  if (Progress.isDone('story')) showMoral(false);

  const narrow = window.matchMedia('(max-width: 760px)');
  const isFull = () => document.fullscreenElement || document.webkitFullscreenElement || video.webkitDisplayingFullscreen;
  function enterFull() {
    if (isFull()) return;
    try {
      if (video.requestFullscreen) {
        video.requestFullscreen().then(() => {
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        }).catch(() => {});
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen(); // iPhone
      }
    } catch (e) { /* full screen not allowed – the video keeps playing inline */ }
  }
  function exitFull() {
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (video.webkitExitFullscreen && video.webkitDisplayingFullscreen) video.webkitExitFullscreen();
    } catch (e) { /* ignore */ }
  }

  playBtn.addEventListener('click', () => {
    if (narrow.matches) enterFull();
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
  });
  // Turning the phone sideways while the video plays → full screen
  const landscape = window.matchMedia('(orientation: landscape) and (max-height: 500px)');
  landscape.addEventListener('change', (m) => { if (m.matches && !video.paused && !video.ended) enterFull(); });
  video.addEventListener('play', () => stage.classList.add('is-playing'));
  video.addEventListener('pause', () => { if (!video.ended) stage.classList.remove('is-playing'); });
  video.addEventListener('ended', () => {
    exitFull();
    stage.classList.remove('is-playing');
    stage.classList.add('is-ended');
    if (!Progress.isDone('story')) finish(); else showMoral(true);
  });
  video.addEventListener('error', completeWhenMoralSeen, { capture: true, once: true }); // <source> errors reach the video in the capture phase
})();
