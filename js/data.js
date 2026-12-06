/* ==========================================================
   data.js – all learning content in one place.
   Change texts here without touching the logic files.
   ========================================================== */

/* The three case states – traffic-light colors + system tags */
const STATES = {
  urgent: { label: 'דחוף', light: 'red', key: '1', tag: 'URGENT' },
  open: { label: 'פתוח', light: 'yellow', key: '2', tag: 'OPEN' },
  done: { label: 'הסתיים', light: 'green', key: '3', tag: 'RESOLVED' }
};

/* Learning paths (client request, stage 3): the learner picks one right after Noa's greeting.
   label = what is reported to the LMS (first interaction) */
const PATHS = {
  new: { label: 'למידה ראשונה' },
  refresh: { label: 'ריענון' }
};

/* Chapters of each path – used by the progress bar and navigation */
/* The story video opens both paths */
const STORY_CHAPTER = { id: 'story', num: '01', label: 'פתיחה', hint: 'צפו בסרטון עד הסוף.' };
const CHAPTERS_NEW = [
  STORY_CHAPTER,
  { id: 'states', num: '02', label: 'מצבי הפניות', hint: 'הזיזו את השעון של הפנייה עד סוף היום.' },
  { id: 'record', num: '03', label: 'חמשת הממים', hint: 'השלימו את הרשומה (5/5) ומצאו את המ\' החסר בשלוש הרשומות.' },
  { id: 'practice', num: '04', label: 'מיון פניות', hint: 'מיינו את כל שש הפניות למקום הנכון.' },
  { id: 'handover', num: '05', label: 'טופס העברה', hint: 'מלאו דף העברה שעובר את הבדיקה.' }
];
const CHAPTERS_REFRESH = [
  STORY_CHAPTER,
  { id: 'summary', num: '02', label: 'עקרונות חשובים', hint: 'פתחו את שלושת הכרטיסים.' },
  { id: 'example', num: '03', label: 'דוגמה', hint: 'בחרו מה אבי צריך לעשות עם רונית.' },
  { id: 'handover', num: '04', label: 'טופס העברה', hint: 'מלאו דף העברה שעובר את הבדיקה.' }
];
/* Editor / overview mode shows every screen of both paths */
const CHAPTERS_ALL = [STORY_CHAPTER, CHAPTERS_REFRESH[1], CHAPTERS_REFRESH[2], ...CHAPTERS_NEW.slice(1)];
function chaptersFor(path) {
  return path === 'refresh' ? CHAPTERS_REFRESH : path === 'new' ? CHAPTERS_NEW : [];
}

/* Refresh path – the focused example (Ronit, one case that needs action soon).
   Experienced agents: four plausible options, only one has the right action AND time. */
const REFRESH_EXAMPLE = {
  scormId: 'Q14_RefreshExample_RonitTask',
  options: [
    { id: 'confirm', text: 'להתקשר לרונית ולוודא שהיא בבית ב-16:00', why: 'חשוב לעדכן אותה, אבל בלי טכנאי משובץ אין ביקור. הצעד הדחוף הוא השיבוץ.' },
    { id: 'ok', text: 'לשבץ טכנאי עד 15:30 ולעדכן את רונית', why: '' },
    { id: 'late', text: 'לשבץ טכנאי עד 16:00', why: 'ב-16:00 הטכנאי כבר צריך להיות אצלה. משבצים עד 15:30 כדי שיספיק להגיע.' },
    { id: 'later', text: 'להעביר כ"פתוח" ולטפל אחרי שאר הפניות', why: 'ביקור בעוד שעה בלי טכנאי היא פנייה דחופה. היא עוברת ראשונה.' }
  ],
  answer: 'ok'
};

/* Handover form – the free-text descriptions (stage 3).
   255 = the SCORM 1.2 limit of cmi.interactions.n.student_response.
   The counter shows how many characters will really be saved. */
const NOTE_LIMIT = 255;
const NOTE_NEAR = 30;
/* The saved form of a description: every line break becomes " / ", extra spaces go away */
function noteText(raw) {
  return String(raw ?? '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t\u00A0]+/g, ' ').trim()).filter(Boolean).join(' / ');
}

/* Chapter 1 – the four key moments (kept from the original story) */
const STORY_STEPS = [
  {
    time: '14:50',
    title: 'הבטחה ללקוחה',
    text: 'נועה מבטיחה לגב\' לוי, בת 82 שגרה לבד, שטכנאי יגיע עד 17:00 לתקן את הטלפון בבית. זה הטלפון היחיד שלה.'
  },
  {
    time: '15:00',
    title: 'סוף המשמרת',
    text: 'נועה רושמת פתק לעצמה והולכת הביתה. היא לא מעדכנת במערכת ולא מספרת לאבי, שבא אחריה.'
  },
  {
    time: '17:00',
    title: 'אף אחד לא מגיע',
    text: 'הטכנאי לא מגיע. אף אחד לא שלח אותו, כי אף אחד לא ידע.'
  },
  {
    time: '18:30',
    title: 'שיחה בבהלה',
    text: 'הבת של גב\' לוי מתקשרת למוקד: "אמא לא עונה כבר שעות, אמרו לנו שמישהו יבוא!" אבי פותח את המערכת ולא מוצא שום פנייה.'
  }
];

/* Chapter 1 – live shift log. kind: call | note | chat | system | alert | ok
   step = index in STORY_STEPS (for the time markers) */
const STORY_FEED = {
  /* scene = what happens on the animated call-center stage:
     ring (desk phone rings), say {noa|avi|caller}, note (sticky note),
     screen (text on the monitor), avi:'in', noa:'out', home (cut to the customer's home), alert */
  bad: [
    { time: '14:50', kind: 'call', who: 'שיחה נכנסת · גב\' לוי', title: STORY_STEPS[0].title, text: STORY_STEPS[0].text, step: 0,
      scene: { ring: true, say: { noa: 'אל דאגה, גב\' לוי. טכנאי יגיע אלייך היום עד 17:00.' }, screen: 'שיחה פעילה · גב\' לוי · טלפון ביתי', narr: 'גב\' לוי, בת 82, גרה לבד. הטלפון הביתי הוא הטלפון היחיד שלה.' } },
    { time: '14:58', kind: 'note', who: 'פתק על המסך של נועה', text: '"לוי – טלפון – 17:00"',
      scene: { note: 'לוי – טלפון – 17:00', screen: 'אין פניות פתוחות על שמך', narr: 'נועה רושמת פתק ומדביקה על המסך. במערכת היא לא מעדכנת.' } },
    { time: '15:00', kind: 'system', who: 'מערכת', title: STORY_STEPS[1].title, text: STORY_STEPS[1].text, step: 1,
      scene: { avi: 'in', screen: 'המשמרת מסתיימת · 15:00', narr: 'אבי מגיע למשמרת הערב.' } },
    { time: '15:01', kind: 'chat', who: 'אבי → נועה', text: 'היי, יש משהו שאני צריך לדעת לפני שאת הולכת?',
      scene: { say: { avi: 'היי, יש משהו שאני צריך לדעת לפני שאת הולכת?' } } },
    { time: '15:01', kind: 'chat', who: 'נועה → אבי', text: 'לא, היה שקט היום. בהצלחה!', mine: true,
      scene: { say: { noa: 'לא, היה שקט היום. בהצלחה!' } } },
    { time: '16:00', kind: 'system', who: 'מערכת שיבוץ', text: 'שיבוץ הטכנאים לערב נסגר. 0 ביקורים פתוחים.',
      scene: { noa: 'out', screen: 'שיבוץ הטכנאים לערב נסגר · 0 ביקורים', narr: 'נועה הלכה הביתה. הפתק נשאר על המסך.' } },
    { time: '17:00', kind: 'alert', who: 'בבית של גב\' לוי', title: STORY_STEPS[2].title, text: STORY_STEPS[2].text, step: 2,
      scene: { home: true, narr: 'הטכנאי לא מגיע. אף אחד לא שלח אותו, כי אף אחד לא ידע.' } },
    { time: '18:30', kind: 'call', who: 'שיחה נכנסת · הבת של גב\' לוי', title: STORY_STEPS[3].title, text: STORY_STEPS[3].text, step: 3, alert: true,
      scene: { ring: true, say: { caller: 'אמא לא עונה כבר שעות! אמרו לנו שמישהו יבוא!' }, screen: 'שיחה נכנסת · הבת של גב\' לוי', narr: 'הבת של גב\' לוי מתקשרת למוקד בבהלה.' } },
    { time: '18:31', kind: 'alert', who: 'חיפוש במערכת', text: 'לוי · טלפון ביתי · 0 פניות פתוחות',
      scene: { alert: true, say: { avi: 'רגע... אין לי שום פנייה על שם לוי.' }, screen: 'חיפוש: לוי · טלפון ביתי → 0 פניות', narr: 'אבי מחפש במערכת ולא מוצא כלום.' } }
  ],
  good: [
    { time: '14:50', kind: 'call', who: 'שיחה נכנסת · גב\' לוי', title: 'הבטחה ללקוחה', text: 'אותה שיחה בדיוק. נועה מבטיחה טכנאי עד 17:00.', step: 0 },
    { time: '14:56', kind: 'note', who: 'דף העברת משמרת', text: 'דחוף · גב\' לוי, הרימון 4, 03-0000000 · אין צליל בטלפון, הטלפון היחיד שלה · עוד אין טכנאי · ביקור עד 17:00 · לשבץ טכנאי עד 15:30 ולעדכן את הבת.' },
    { time: '15:00', kind: 'chat', who: 'נועה → אבי', title: 'העברה מסודרת', text: 'יש פנייה אחת דחופה: גב\' לוי. הכול כתוב בדף. צריך לשבץ טכנאי עד 15:30.', mine: true, step: 1 },
    { time: '15:02', kind: 'chat', who: 'אבי → נועה', text: 'קיבלתי. מתחיל ממנה.' },
    { time: '15:14', kind: 'ok', who: 'מערכת שיבוץ', text: 'הטכנאי יוסי שובץ לגב\' לוי. הגעה משוערת 16:30. הבת עודכנה ב-SMS.' },
    { time: '17:00', kind: 'ok', who: 'עדכון סטטוס', title: 'הקו חזר לעבוד', text: 'הטכנאי החליף שקע. גב\' לוי אישרה שיש צליל. הפנייה נסגרה.', step: 2 },
    { time: '18:30', kind: 'system', who: 'מוקד', title: 'ערב שקט', text: 'אף אחד לא מתקשר בבהלה. הפנייה הסתיימה.', step: 3 }
  ]
};

/* Chapter 2 – state columns */
const STATE_CARDS = [
  { state: 'urgent', front: 'צריך לטפל בזה עכשיו, בשעה הקרובה.', example: 'ביקור בעוד שעה ועוד אין טכנאי.', todo: 'מספרים עליו למחליף ראשון.' },
  { state: 'open', front: 'עוד לא נגמר, אבל אפשר לחכות קצת.', example: 'קבענו ביקור למחר והלקוח עוד לא אישר.', todo: 'כותבים למחליף עד מתי לחזור ללקוח.' },
  { state: 'done', front: 'הטיפול נגמר. אין מה לעשות.', example: 'הטכנאי תיקן את הממיר והלקוח מרוצה.', todo: 'לא צריך להעביר למחליף.' }
];

/* Chapter 2 – one case through the day (status depends on the clock) */
const LIFECYCLE = [
  { time: '09:10', state: 'open', owner: 'noa', title: 'הפנייה נפתחה',
    text: 'רונית דיווחה שאין לה אינטרנט וטלפון, לכן נקבע ביקור טכנאי להיום ב-16:00.', why: 'יש עוד זמן עד הביקור, לכן הפנייה פתוחה.' },
  { time: '15:00', state: 'urgent', owner: 'noa', title: 'סוף המשמרת שלי',
    text: 'הביקור בעוד שעה, ועדיין לא שובץ טכנאי.', why: 'אם אף אחד לא יטפל בזה בשעה הקרובה, רונית תחכה לשווא. מעכשיו הפנייה דחופה.' },
  { time: '15:05', state: 'urgent', owner: 'avi', title: 'העברת המשמרת לאבי',
    text: 'כתבתי את הפנייה ראשונה בדף ההעברה: "רונית אברהם · אין אינטרנט וטלפון · לשבץ טכנאי עד 15:30".', why: 'אבי מתחיל את המשמרת שלו מהפנייה הזו, כי היא דחופה.' },
  { time: '16:45', state: 'done', owner: 'avi', title: 'הפנייה הסתיימה',
    text: 'אבי שיבץ טכנאי בזמן. האינטרנט והטלפון חזרו לעבוד, ורונית אישרה.', why: 'אין מה לעשות יותר, לכן הפנייה על סטטוס הסתיים.' }
];

/* Chapter 3 – the five M's of a good record */
const FIVE_M = [
  { word: 'מי', icon: 'i-user', question: 'מי הלקוח?', detail: 'שם, כתובת וטלפון.' },
  { word: 'מה', icon: 'i-wrench', question: 'מה התקלה?', detail: 'טלוויזיה, אינטרנט או טלפון, ומה בדיוק לא עובד.' },
  { word: 'מצב', icon: 'i-progress', question: 'מה כבר נעשה?', detail: 'מה ניסינו ואיפה עצרנו.' },
  { word: 'מתי', icon: 'i-clock', question: 'מתי זה קורה?', detail: 'שעת הביקור או המועד שמחכים לו.' },
  { word: 'משימה', icon: 'i-target', question: 'מה הצעד הבא?', detail: 'פעולה אחת למחליף, ועד מתי.' }
];

/* Chapter 3 – the good record, one part per M (from the original example) */
const RECORD_PARTS = {
  'מי': 'רונית אברהם, התמר 8, 050-0000000',
  'מה': 'אין אינטרנט וטלפון בבית מהבוקר',
  'מצב': 'הפעלנו מחדש את הנתב, לא עזר. טכנאי עוד לא שובץ',
  'מתי': 'ביקור היום ב-16:00',
  'משימה': 'לשבץ טכנאי עד 15:30 ולעדכן אותה'
};

/* Chapter 3 – "which M is missing?" drill */
const MISSING_M_DRILL = [
  {
    text: 'יוסי מזרחי, הרצל 12, 052-0000000 · הממיר לא נדלק · ביקור מחר ב-10:00 · לאשר מולו את הביקור עד 18:00 היום',
    answer: 'מצב',
    scormId: 'Q01_MissingM_Yossi',
    why: 'לא כתוב מה כבר ניסינו. המחליף עלול לבקש מיוסי שוב לנתק ולחבר את הממיר.'
  },
  {
    text: 'שרית בן דוד, הגפן 3, 054-0000000 · אין צליל בטלפון הביתי · בדקנו את הקו מרחוק ונמצאה תקלה בחוץ · לשבץ טכנאי ולעדכן אותה',
    answer: 'מתי',
    scormId: 'Q02_MissingM_Sarit',
    why: 'אין מועד. המחליף לא יודע אם הביקור היום, מחר, או מתי שרית זמינה.'
  },
  {
    text: 'אין אינטרנט מהבוקר · הפעלנו מחדש את הנתב, לא עזר · ביקור היום ב-17:00 · לוודא שטכנאי שובץ עד 16:00',
    answer: 'מי',
    scormId: 'Q03_MissingM_NoCustomer',
    why: 'אין שם, כתובת או טלפון. המחליף לא יודע לאן לשלוח את הטכנאי.'
  }
];

/* Chapter 4 – sorting cards (answer = correct state) */
const SORT_CARDS = [
  { id: 'c1', scormId: 'Q04_SortCase_4812', ref: '#4812', time: '13:40', text: 'הטלוויזיה לא קלטה ערוצים. הטכנאי החליף ממיר והכול עובד.', answer: 'done', why: 'הטיפול נגמר והלקוח מרוצה.' },
  { id: 'c2', scormId: 'Q05_SortCase_4827', ref: '#4827', time: '14:15', text: 'הצענו התקנת אינטרנט מהיר מחר ב-9:00. הלקוח עוד לא אישר.', answer: 'open', why: 'מחכים לאישור, אבל לא בשעה הקרובה.' },
  { id: 'c3', scormId: 'Q06_SortCase_4833', ref: '#4833', time: '14:50', text: 'אין אינטרנט וטלפון בבית. ביקור ב-16:00 ועוד אין טכנאי.', answer: 'urgent', why: 'הביקור בעוד שעה ואין מי שיגיע.' },
  { id: 'c4', scormId: 'Q07_SortCase_4836', ref: '#4836', time: '14:52', text: 'הלקוח ביטל את התקנת הטלוויזיה של היום.', answer: 'done', why: 'אין יותר מה לעשות בפנייה הזו.' },
  { id: 'c5', scormId: 'Q08_SortCase_4840', ref: '#4840', time: '14:55', text: 'הלקוח ביקש שנחזור אליו ביום ראשון.', answer: 'open', why: 'צריך לחזור אליו, אבל רק ביום ראשון.' },
  { id: 'c6', scormId: 'Q09_SortCase_4841', ref: '#4841', time: '14:58', text: 'הטכנאי יאחר בשעה, והלקוחה כבר מחכה בבית.', answer: 'urgent', why: 'הלקוחה מחכה עכשיו וצריך לעדכן אותה מיד.' }
];

/* Chapter 5 – shift simulator.
   result: correct | partial | wrong. trust = change to customer trust (0–100). */
const SCENARIOS = [
  {
    time: '14:20',
    title: 'הטכנאי לא הגיע',
    role: 'אתם נועה, באמצע משמרת בוקר',
    messages: [
      { kind: 'call', who: 'שיחה נכנסת · דני שושן', text: 'הטכנאי היה אמור להגיע ב-12:00. אני מחכה בבית מהבוקר ואף אחד לא הגיע ולא התקשר.' },
      { kind: 'system', who: 'מערכת', text: 'פנייה #4829 · התקנת טלוויזיה · סטטוס: פתוח · טכנאי: לא שובץ' }
    ],
    question: 'מה עושים?',
    options: [
      { text: 'מתנצלים ואומרים לדני שנבדוק ונחזור אליו מחר.', result: 'wrong', trust: -20,
        reply: { kind: 'call', who: 'דני שושן', text: 'מחר?! לקחתי יום חופש בשביל זה.' },
        feedback: 'דני מחכה עכשיו. "נחזור מחר" משאיר אותו בבית בלי תשובה, והפנייה נשארת פתוחה בלי משימה.' },
      { text: 'בודקים מה קרה עם השיבוץ, נותנים לדני זמן הגעה חדש ומסמנים את הפנייה כדחופה.', result: 'correct', trust: 10,
        reply: { kind: 'ok', who: 'מערכת שיבוץ', text: 'פנייה #4829 סומנה כדחופה · טכנאי שובץ, הגעה 15:30 · הלקוח עודכן.' },
        feedback: 'לקוח שמחכה עכשיו = דחוף. עכשיו גם אם המשמרת תיגמר, הפנייה מסומנת והמחליף יראה אותה ראשונה.' },
      { text: 'המשמרת כמעט נגמרת, אז משאירים את זה למשמרת הבאה.', result: 'wrong', trust: -25,
        reply: { kind: 'alert', who: 'מערכת', text: 'פנייה #4829 · אין עדכון כבר 3 שעות' },
        feedback: 'בלי רישום, המשמרת הבאה לא יודעת שהפנייה קיימת. זה בדיוק מה שקרה לגב\' לוי.' }
    ]
  },
  {
    time: '14:50',
    title: 'שלוש פניות פתוחות',
    role: 'אתם נועה, עשר דקות לסוף המשמרת',
    messages: [
      { kind: 'alert', who: 'תזכורת מערכת', text: 'המשמרת מסתיימת ב-15:00. יש 3 פניות פתוחות על שמך.' },
      { kind: 'system', who: 'התור שלך', text: '#4812 לוי – הממיר הוחלף, הכול עובד · #4827 כהן – מחכים לאישור ביקור מחר, עד 18:00 · #4833 רונית – ביקור ב-16:00, אין טכנאי' }
    ],
    question: 'מה מעבירים לאבי, ובאיזה סדר?',
    options: [
      { text: 'את שלוש הפניות, בסדר שבו הן נפתחו.', result: 'partial', trust: -5,
        reply: { kind: 'chat', who: 'אבי → נועה', text: 'רגע, אז במה להתחיל? הלוי הזה עוד פתוח?' },
        feedback: 'כל המידע עבר, אבל לא לפי דחיפות. ופנייה שהסתיימה (לוי) לא צריך להעביר בכלל.' },
      { text: 'את רונית קודם, כי היא דחופה, ואחריה את משה כהן עם מועד האישור. את לוי סוגרים.', result: 'correct', trust: 10,
        reply: { kind: 'chat', who: 'אבי → נועה', text: 'מעולה, מתחיל משיבוץ לרונית. אחר כך מתקשר למשה.' },
        feedback: 'דחוף ראשון, אחריו פתוח עם "עד מתי", ומה שהסתיים לא מעמיס על המחליף.' },
      { text: 'רק את רונית, כי רק היא דחופה. משה יחכה עד מחר.', result: 'wrong', trust: -15,
        reply: { kind: 'alert', who: 'מערכת', text: '18:00 · פנייה #4827 · מועד האישור עבר. ההתקנה של מחר בוטלה.' },
        feedback: 'גם פנייה פתוחה צריך להעביר. אחרת אף אחד לא יחזור למשה עד 18:00.' }
    ]
  },
  {
    time: '15:20',
    title: 'המחליף לא מבין',
    role: 'אתם אבי, עשרים דקות אחרי שקיבלתם את המשמרת',
    messages: [
      { kind: 'note', who: 'רשומה במערכת', text: '"דורית – לבדוק."' },
      { kind: 'chat', who: 'אבי → צוות', text: 'מישהו יודע מה עם דורית? לבדוק מה? היא מחכה למשהו?', mine: true },
      { kind: 'call', who: 'שיחה נכנסת · דורית לוין', text: 'שלום, רציתי לדעת מתי הטכנאי מגיע. אמרו לי שתחזרו אליי.' }
    ],
    question: 'מה היה מונע את המצב הזה?',
    options: [
      { text: 'רשומה לפי חמשת הממים: מי, מה, מצב, מתי ומשימה.', result: 'correct', trust: 10,
        reply: { kind: 'note', who: 'כך הרשומה הייתה צריכה להיראות', text: 'דורית לוין, 052-0000000 · אין אינטרנט · נבדק מרחוק, צריך טכנאי · ביקור מחר ב-10:00 · לאשר מולה עד 18:00' },
        feedback: 'עם הרשומה הזו אבי היה עונה לדורית תוך שנייה, בלי לחפש ובלי לנחש.' },
      { text: 'להשאיר לאבי את הטלפון של המוקדנית הקודמת, שיתקשר אם הוא לא מבין.', result: 'partial', trust: -5,
        reply: { kind: 'chat', who: 'מערכת', text: 'המוקדנית הקודמת לא זמינה. ההודעה נשלחה.' },
        feedback: 'זה יכול לעזור לפעמים, אבל אחרי המשמרת היא לא בהכרח זמינה. המידע צריך להיות ברשומה.' },
      { text: 'לכתוב "דחוף" בכותרת של הרשומה.', result: 'wrong', trust: -10,
        reply: { kind: 'chat', who: 'אבי → צוות', text: 'אוקיי, דחוף. אבל מה לעשות?' },
        feedback: 'סטטוס בלי תוכן לא עוזר. אבי עדיין לא יודע מה התקלה, מה נעשה ומה המשימה.' }
    ]
  },
  {
    time: '15:30',
    title: 'מה קודם?',
    role: 'אתם אבי, ובתור יש ארבע פניות',
    messages: [
      { kind: 'system', who: 'התור של אבי', text: '#4850 לקוח מבקש לשנות חבילת טלוויזיה · #4851 ביקור ב-16:10, ועוד אין טכנאי · #4852 לקוח רוצה לקבוע ביקור לשבוע הבא · #4853 שאלה על החשבונית' },
      { kind: 'alert', who: 'תזכורת מערכת', text: 'נשארו 40 דקות לביקור של #4851.' }
    ],
    question: 'במה מטפלים ראשון?',
    options: [
      { text: '#4850, שינוי החבילה. הלקוח על הקו כבר כמה דקות.', result: 'wrong', trust: -15,
        reply: { kind: 'alert', who: 'מערכת שיבוץ', text: '16:10 · פנייה #4851 · אין טכנאי. הלקוח מחכה.' },
        feedback: 'שינוי חבילה יכול לחכות. ביקור בעוד 40 דקות בלי טכנאי לא יכול.' },
      { text: '#4851, הביקור בעוד 40 דקות בלי טכנאי.', result: 'correct', trust: 10,
        reply: { kind: 'ok', who: 'מערכת שיבוץ', text: '#4851 → טכנאי שובץ, הגעה 16:10. אחר כך: #4850, #4853, #4852.' },
        feedback: 'זו הפנייה היחידה שתיפגע אם לא יטפלו בה בשעה הקרובה. כל השאר פתוחות.' },
      { text: 'לפי סדר המספרים, מהקטן לגדול.', result: 'partial', trust: -5,
        reply: { kind: 'chat', who: 'אבי', text: 'הגעתי ל-#4851 רק ב-16:00. בקושי הספקתי.', mine: true },
        feedback: 'בסוף טיפלתם בכולן, אבל הדחופה חיכתה מיותר. דחוף קודם, ואז השאר.' }
    ]
  }
];

/* ==========================================================
   SCORM – the 13 graded questions (SCORM_SPEC.md, part 4).
   All are reported as fill-in so the LMS report shows the
   learner's answer in Hebrew words. Order = order in the report.
   ========================================================== */
/* "מצב" → "מצב (מה כבר נעשה)" – so the report reads without a legend */
function mLabel(word) {
  const m = FIVE_M.find((x) => x.word === word);
  return m ? `${m.word} (${m.question.replace(/[?؟]$/, '')})` : word;
}

const SCORM_HANDOVER_IDS = {
  urgentCustomer: 'Q10_HandoverForm_UrgentCustomer',
  urgentDeadline: 'Q11_HandoverForm_UrgentDeadline',
  urgentDeadlineChoice: 'Q11_HandoverForm_UrgentDeadlineChoice',
  openCustomer: 'Q12_HandoverForm_OpenCustomer',
  openDeadline: 'Q13_HandoverForm_OpenDeadline'
};
/* Not graded – reported for the client to read (stage 3) */
const SCORM_PATH_ID = 'Q00_LearningPath';
const SCORM_NOTE_IDS = {
  urgent: 'N1_HandoverForm_UrgentNote',
  open: 'N2_HandoverForm_OpenNote'
};

const toInteraction = (q) => ({ ...q, type: 'fill-in', weighting: 1 });
/* New employees: the 13 questions of stage 2 (Q11 = free text "עד מתי") */
const SCORM_INTERACTIONS_NEW = [
  ...MISSING_M_DRILL.map((d) => ({ id: d.scormId, pattern: mLabel(d.answer) })),
  ...SORT_CARDS.map((c) => ({ id: c.scormId, pattern: STATES[c.answer].label })),
  { id: SCORM_HANDOVER_IDS.urgentCustomer, pattern: 'רונית אברהם' },
  { id: SCORM_HANDOVER_IDS.urgentDeadline, pattern: 'עד 15:30' },
  { id: SCORM_HANDOVER_IDS.openCustomer, pattern: 'משה כהן' },
  { id: SCORM_HANDOVER_IDS.openDeadline, pattern: 'עד 18:00' }
].map(toInteraction);
/* Refresh: the focused example + the form, where "עד מתי" for Ronit is a choice of three times */
const SCORM_INTERACTIONS_REFRESH = [
  { id: REFRESH_EXAMPLE.scormId, pattern: 'לשבץ טכנאי עד 15:30 ולעדכן את רונית' },
  { id: SCORM_HANDOVER_IDS.urgentCustomer, pattern: 'רונית אברהם' },
  { id: SCORM_HANDOVER_IDS.urgentDeadlineChoice, pattern: '15:30' },
  { id: SCORM_HANDOVER_IDS.openCustomer, pattern: 'משה כהן' },
  { id: SCORM_HANDOVER_IDS.openDeadline, pattern: 'עד 18:00' }
].map(toInteraction);
function scormInteractionsFor(path) {
  return path === 'refresh' ? SCORM_INTERACTIONS_REFRESH : SCORM_INTERACTIONS_NEW;
}
