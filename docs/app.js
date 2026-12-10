/* Sunni–Shia fieldwork tracker. Data arrive encrypted (AES-GCM, key from the
   passphrase via PBKDF2); nothing readable is ever stored on the server.
   Calls and payments are saved to the team's Google Sheet and read back live. */
"use strict";
const CODES = ["ENU01","ENU02","ENU03","ENU04","ENU05","ENU06","ENU07","ENU08","ENU09","ENU10","PAY","ADMIN"];
const PAGE = 40;
const $ = (s) => document.querySelector(s);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const pad = (n) => String(n).padStart(2, "0");
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => localDay(new Date());
/* any date text from the Sheet -> local YYYY-MM-DD */
function normDay(v) {
  v = String(v || "").trim();
  if (!v) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v.replace(/\s*\(.*\)$/, ""));
  return isNaN(d) ? v.slice(0, 10) : localDay(d);
}

/* ---------------------------------------------------------------- text */
const T = {
  en: {
    title: "Fieldwork Tracker", subtitle: "Sunni–Shia study · participant follow-up", code: "Your code",
    passphrase: "Passphrase", remember: "Remember on this phone", open: "Open my list", updated: "Updated",
    logout: "Log out", search: "Search name, ID or phone", searchAll: "searching everyone (all tabs)",
    export: "Download list (CSV)",
    exportLogs: "Download my unsent logs", more: "Show more", outcome: "What happened?", tags: "Tags", waPart: "WhatsApp / SMS", callPart: "Phone call",
    pickOne: "Choose what happened (message, call or both).",
    nextCall: "Next call date (optional)", note: "Note (optional)", cancel: "Cancel", save: "Save",
    badPass: "Wrong code or passphrase.", noData: "No data file for this code yet.", allTags: "All tags",
    allEnus: "All enumerators", shown: "shown", call: "Call", wa: "WhatsApp", sms: "SMS", log: "Log call",
    history: "History", notes: "notes", noCalls: "Nothing logged yet.", savedOnline: "Saved.", savedLocal:
    "Saved on this phone. It will be sent when you are online.", pending: "not yet synced",
    main: "Main", w2: "2-week", w4: "4-week", refresh: "Refresh", nextCallShort: "Next call",
    synced: "Live updates loaded", syncFail: "Could not load live updates (offline?)",
    progress: "Progress to target", payments: "Payments to my participants", payAll: "Payments",
    paidN: "Paid", dueN: "Waiting for payment", live: "Live", tapToSee: "tap to see", perRound: "per round, same people", plusPartial: "+ {n} partial",
    roundMain: "Main survey", round2: "2-week follow-up", round4: "4-week follow-up",
    of: "of", moreFilters: "More…",
    full: "Full compliance", partial: "Partial compliance",
    compTags: "Compliance — all 3 surveys", compAll: "everyone with this compliance (all tabs)",
    pay2: "2-week payment", pay4: "4-week payment", paid: "Paid", payDue: "Due", markPaid: "Mark as paid",
    method: "Method", payNumber: "Account number", amount: "Amount (PKR)", reference: "Transaction ID / reference",
    stat_pay2due: "2-week payments due", stat_pay4due: "4-week payments due",
    stat_paidtoday: "Paid today", stat_paidall: "Paid so far", pkr: "PKR", completed: "completed",
    savedPay: "Payment saved.", needRef: "Enter the transaction ID.",
    byEnum: "Completions by enumerator", target: "Target", details: "Details per enumerator",
    checks: "Checks", unmatched: "Follow-ups from numbers not in the study",
    lateTag: "{n} days late", late: "late", payHold: "On hold", newNumber: "New number",
    hpClosing: "High priority · 2-week: {n} day(s) left", hpMissed: "High priority · 2-week missed: get the 4-week done",
    inPair: "In {code}'s list", logInPair: "Log it in {code}",
    prio1: "Priority 1: main survey 100% + watched the video 3 minutes or more (or nearly all of a shorter one)",
    prio2: "Priority 2: main survey 80–99% + watched the video 3 minutes or more (or nearly all of a shorter one)",
    prio3: "Priority 3: main survey 100%, watched the video less than that",
    prio4: "Priority 4: main survey 80–99%, watched the video less than that", watched: "watched",
  },
  ur: {
    title: "فیلڈ ورک ٹریکر", subtitle: "سنی–شیعہ تحقیق · شرکاء سے رابطہ", code: "آپ کا کوڈ",
    passphrase: "پاس فریز", remember: "اس فون پر یاد رکھیں", open: "میری فہرست کھولیں", updated: "اپ ڈیٹ",
    logout: "لاگ آؤٹ", search: "نام، آئی ڈی یا نمبر تلاش کریں", searchAll: "سب میں تلاش (تمام ٹیب)",
    export: "فہرست ڈاؤن لوڈ کریں (CSV)",
    exportLogs: "نہ بھیجی گئی کالز ڈاؤن لوڈ کریں", more: "مزید دکھائیں", outcome: "کیا ہوا؟", tags: "ٹیگ", waPart: "واٹس ایپ / ایس ایم ایس", callPart: "فون کال",
    pickOne: "بتائیں کیا ہوا (پیغام، کال یا دونوں)۔",
    nextCall: "اگلی کال کی تاریخ (اختیاری)", note: "نوٹ (اختیاری)", cancel: "منسوخ", save: "محفوظ کریں",
    badPass: "کوڈ یا پاس فریز غلط ہے۔", noData: "اس کوڈ کی فائل ابھی موجود نہیں۔", allTags: "تمام ٹیگ",
    allEnus: "تمام انیومریٹرز", shown: "دکھائے گئے", call: "کال", wa: "واٹس ایپ", sms: "ایس ایم ایس", log: "کال درج کریں",
    history: "تاریخ", notes: "نوٹ", noCalls: "ابھی کچھ درج نہیں۔", savedOnline: "محفوظ ہو گیا۔", savedLocal:
    "اس فون پر محفوظ ہے، انٹرنیٹ ملنے پر بھیج دیا جائے گا۔", pending: "ابھی سنک نہیں ہوا",
    main: "مرکزی سروے", w2: "2 ہفتے", w4: "4 ہفتے", refresh: "تازہ کریں", nextCallShort: "اگلی کال",
    synced: "تازہ معلومات آ گئیں", syncFail: "تازہ معلومات نہیں آ سکیں (انٹرنیٹ؟)",
    progress: "ہدف کی طرف پیش رفت", payments: "میرے شرکاء کی ادائیگیاں", payAll: "ادائیگیاں",
    paidN: "ادا ہو گئی", dueN: "ادائیگی کا انتظار", live: "لائیو", tapToSee: "دیکھنے کے لیے دبائیں", perRound: "ہر مرحلہ، وہی لوگ", plusPartial: "+ {n} جزوی",
    roundMain: "مرکزی سروے", round2: "2 ہفتے کا فالو اپ", round4: "4 ہفتے کا فالو اپ",
    of: "میں سے", moreFilters: "مزید…",
    full: "مکمل شرکت", partial: "جزوی شرکت",
    compTags: "شرکت — تینوں سروے", compAll: "اس شرکت والے سب لوگ (تمام ٹیب)",
    pay2: "2 ہفتے کی ادائیگی", pay4: "4 ہفتے کی ادائیگی", paid: "ادا ہو گئی", payDue: "باقی", markPaid: "ادائیگی درج کریں",
    method: "طریقہ", payNumber: "اکاؤنٹ نمبر", amount: "رقم (روپے)", reference: "ٹرانزیکشن آئی ڈی",
    stat_pay2due: "2 ہفتے کی ادائیگیاں باقی", stat_pay4due: "4 ہفتے کی ادائیگیاں باقی",
    stat_paidtoday: "آج ادا کی گئیں", stat_paidall: "اب تک ادا", pkr: "روپے", completed: "مکمل",
    savedPay: "ادائیگی محفوظ ہو گئی۔", needRef: "ٹرانزیکشن آئی ڈی لکھیں۔",
    byEnum: "انیومریٹر کے حساب سے", target: "ہدف", details: "ہر انیومریٹر کی تفصیل",
    checks: "جانچ", unmatched: "ایسے نمبروں سے فالو اپ جو تحقیق میں نہیں",
    lateTag: "{n} دن کی تاخیر", late: "تاخیر", payHold: "روکی گئی", newNumber: "نیا نمبر",
    hpClosing: "اعلیٰ ترجیح · 2 ہفتے والا سروے: {n} دن باقی", hpMissed: "اعلیٰ ترجیح · 2 ہفتے والا رہ گیا: 4 ہفتے والا ضرور مکمل کروائیں",
    inPair: "{code} کی فہرست میں", logInPair: "{code} میں درج کریں",
    prio1: "ترجیح 1: مرکزی سروے 100٪ + ویڈیو 3 منٹ یا زیادہ دیکھی (یا چھوٹی ویڈیو تقریباً پوری)",
    prio2: "ترجیح 2: مرکزی سروے 80–99٪ + ویڈیو 3 منٹ یا زیادہ دیکھی (یا چھوٹی ویڈیو تقریباً پوری)",
    prio3: "ترجیح 3: مرکزی سروے 100٪، ویڈیو اس سے کم دیکھی",
    prio4: "ترجیح 4: مرکزی سروے 80–99٪، ویڈیو اس سے کم دیکھی", watched: "دیکھی",
  },
};
const STATUS = {
  en: { not_started: "Not started", in_progress: "Started (open)", stopped: "Started, closed", completed: "Completed",
        partial: "Saw video, not finished", declined: "Declined consent", not_eligible: "—", not_yet: "Not yet due",
        due: "Due", overdue: "Overdue", done: "Done", missed: "Missed" },
  ur: { not_started: "شروع نہیں کیا", in_progress: "شروع (کھلا)", stopped: "شروع، بند", completed: "مکمل",
        partial: "ویڈیو دیکھی، مکمل نہیں", declined: "رضامندی نہیں دی", not_eligible: "—", not_yet: "ابھی وقت نہیں",
        due: "وقت آ گیا", overdue: "تاخیر", done: "مکمل", missed: "رہ گیا" },
};
const ACTION = {
  en: { main_invite: "Send the main survey link",
        main_remind: "Remind to finish the main survey on the same phone",
        main_restart: "Ask them to fill the main survey again (earlier attempt closed)",
        wait_main: "Main survey in progress — wait",
        fu2: "2-week follow-up: send link / remind", fu4: "4-week follow-up: send link / remind",
        wait_fu: "Follow-up started today — wait", wait_followup: "Waiting for the next follow-up",
        all_done: "All surveys done", do_not_contact: "Do not contact",
        check_number: "Follow-up done, but no main survey under this number — ask which number they used for the main survey and tell the admin" },
  ur: { main_invite: "مرکزی سروے کا لنک بھیجیں",
        main_remind: "اسی فون پر مرکزی سروے مکمل کرنے کی یاد دہانی",
        main_restart: "مرکزی سروے دوبارہ بھرنے کا کہیں (پچھلی کوشش بند ہو چکی)",
        wait_main: "مرکزی سروے جاری ہے — انتظار کریں",
        fu2: "2 ہفتے کا فالو اپ: لنک / یاد دہانی", fu4: "4 ہفتے کا فالو اپ: لنک / یاد دہانی",
        wait_fu: "فالو اپ آج شروع ہوا — انتظار کریں", wait_followup: "اگلے فالو اپ کا انتظار",
        all_done: "تمام سروے مکمل", do_not_contact: "رابطہ نہ کریں",
        check_number: "فالو اپ مکمل، لیکن اس نمبر پر مرکزی سروے نہیں ملا — پوچھیں کہ مرکزی سروے کس نمبر سے بھرا تھا اور ایڈمن کو بتائیں" },
};
/* a contact entry can record one message (WhatsApp OR SMS) AND a phone call together; the Apps Script
   keeps 30 characters of the outcome, so a third part ("whatsapp_sent+sms_sent+no_answer") would not fit */
const WA_OPTS = [
  ["whatsapp_sent", "WhatsApp sent", "واٹس ایپ بھیجا"],
  ["whatsapp_reply", "WhatsApp reply", "واٹس ایپ پر جواب آیا"],
  ["sms_sent", "SMS sent", "ایس ایم ایس بھیجا"],
  ["sms_reply", "SMS reply", "ایس ایم ایس پر جواب آیا"],
];
const CALL_OPTS = [
  ["reached", "Reached — will fill it", "بات ہوئی — سروے کریں گے"],
  ["reached_done", "Says already done", "کہتے ہیں مکمل کر لیا"],
  ["no_answer", "No answer", "جواب نہیں دیا"],
  ["busy", "Busy", "مصروف"],
  ["switched_off", "Phone switched off", "فون بند"],
  ["call_back", "Call back later", "بعد میں کال کریں"],
  ["wrong_number", "Wrong number", "غلط نمبر"],
  ["refused", "Not interested — do not contact", "دلچسپی نہیں — رابطہ نہ کریں"],
];
const OUTCOMES = [         /* labels for the history (older entries used single outcomes) */
  ["whatsapp_sent", "WhatsApp message sent", "واٹس ایپ پیغام بھیجا"],
  ["whatsapp_reply", "Replied on WhatsApp", "واٹس ایپ پر جواب آیا"],
  ["sms_sent", "SMS sent", "ایس ایم ایس بھیجا"],
  ["sms_reply", "Replied by SMS", "ایس ایم ایس پر جواب آیا"],
  ["reached", "Reached — will fill it", "بات ہوئی — سروے کریں گے"],
  ["reached_done", "Says already done", "کہتے ہیں مکمل کر لیا"],
  ["no_answer", "No answer", "جواب نہیں دیا"],
  ["busy", "Busy", "مصروف"],
  ["switched_off", "Phone switched off", "فون بند"],
  ["call_back", "Asked to call back later", "بعد میں کال کرنے کا کہا"],
  ["wrong_number", "Wrong number", "غلط نمبر"],
  ["refused", "Not interested — do not contact again", "دلچسپی نہیں — دوبارہ رابطہ نہ کریں"],
];
const parts = (o) => String(o || "").split("+").filter(Boolean);       // "whatsapp_sent+no_answer"
const PAY_OUTCOMES = [["paid_fu2", "Paid — 2-week (PKR 200)", "ادائیگی — 2 ہفتے (200 روپے)"],
                      ["paid_fu4", "Paid — 4-week (PKR 150)", "ادائیگی — 4 ہفتے (150 روپے)"]];
const TAGS = [
  ["callback", "Call back", "دوبارہ کال"], ["wrong_number", "Wrong number", "غلط نمبر"],
  ["switched_off", "Phone off", "فون بند"], ["whatsapp_only", "WhatsApp only", "صرف واٹس ایپ"],
  ["language_help", "Needs help reading", "پڑھنے میں مدد"], ["payment_issue", "Payment issue", "ادائیگی کا مسئلہ"],
  ["refused", "Refused", "انکار"],
];
const MSG = {
  main_invite: "السلام علیکم {name}! آپ نے ہماری تحقیق کے لیے رجسٹریشن کروائی تھی۔ براہِ کرم یہ مختصر سروے مکمل کریں: {link}\nسروے میں اپنا یہی موبائل نمبر لکھیں: {phone}\nسروے اور دو مختصر فالو اپ مکمل کرنے پر آپ کو 350 روپے جاز کیش یا ایزی پیسہ کے ذریعے ملیں گے۔ شکریہ",
  main_remind: "السلام علیکم {name}! آپ نے ہمارا سروے شروع کیا تھا لیکن وہ ابھی مکمل نہیں ہوا۔ براہِ کرم اسی فون پر یہ لنک کھولیں، سروے وہیں سے شروع ہو گا جہاں آپ نے چھوڑا تھا: {link}\nاگر سروے شروع سے کھلے تو اپنا موبائل نمبر اس طرح لکھیں: {phone}\nشکریہ",
  main_restart: "السلام علیکم {name}! آپ کا پچھلا سروے مکمل نہیں ہوا تھا اور اب بند ہو چکا ہے۔ براہِ کرم یہ لنک کھول کر سروے دوبارہ شروع سے مکمل کریں: {link}\nاپنا موبائل نمبر اس طرح لکھیں: {phone}\nشکریہ",
  fu2: "السلام علیکم {name}! ہمارے سروے میں حصہ لینے کا شکریہ۔ اب دو ہفتے بعد کا مختصر فالو اپ سروے حاضر ہے (تقریباً 10 منٹ): {link}\nاپنا موبائل نمبر اس طرح لکھیں: {phone}\nمکمل کرنے پر آپ کو 200 روپے بھیجے جائیں گے۔ شکریہ",
  fu2_continue: "السلام علیکم {name}! آپ نے دو ہفتے والا فالو اپ سروے شروع کیا تھا ({pct} مکمل)۔ براہِ کرم اسی فون پر یہ لنک کھول کر مکمل کریں، سروے وہیں سے شروع ہو گا: {link}\nمکمل کرنے پر آپ کو 200 روپے بھیجے جائیں گے۔ شکریہ",
  fu2_again: "السلام علیکم {name}! آپ کا دو ہفتے والا فالو اپ سروے مکمل نہیں ہوا تھا۔ براہِ کرم یہ لنک کھول کر دوبارہ مکمل کریں: {link}\nاپنا موبائل نمبر اس طرح لکھیں: {phone}\nمکمل کرنے پر آپ کو 200 روپے بھیجے جائیں گے۔ شکریہ",
  fu4: "السلام علیکم {name}! یہ ہمارا آخری مختصر فالو اپ سروے ہے (تقریباً 10 منٹ): {link}\nاپنا موبائل نمبر اس طرح لکھیں: {phone}\nمکمل کرنے پر آپ کو 150 روپے بھیجے جائیں گے۔ شکریہ",
  fu4_continue: "السلام علیکم {name}! آپ نے آخری فالو اپ سروے شروع کیا تھا ({pct} مکمل)۔ براہِ کرم اسی فون پر یہ لنک کھول کر مکمل کریں، سروے وہیں سے شروع ہو گا: {link}\nمکمل کرنے پر آپ کو 150 روپے بھیجے جائیں گے۔ شکریہ",
  fu4_again: "السلام علیکم {name}! آپ کا آخری فالو اپ سروے مکمل نہیں ہوا تھا۔ براہِ کرم یہ لنک کھول کر دوبارہ مکمل کریں: {link}\nاپنا موبائل نمبر اس طرح لکھیں: {phone}\nمکمل کرنے پر آپ کو 150 روپے بھیجے جائیں گے۔ شکریہ",
  wait_next: "السلام علیکم {name}! ہمارے سروے میں حصہ لینے کا بہت شکریہ۔ اگلا مختصر فالو اپ سروے آپ کو {date} کو بھیجا جائے گا۔",
  check_number: "السلام علیکم {name}! فالو اپ سروے مکمل کرنے کا شکریہ۔ ہمیں آپ کا پہلا (مرکزی) سروے اس نمبر پر نہیں ملا۔ براہِ کرم بتائیں کہ آپ نے پہلا سروے کس موبائل نمبر سے بھرا تھا، تاکہ آپ کی ادائیگی بھیجی جا سکے۔ شکریہ",
  thanks: "السلام علیکم {name}! ہمارے تمام سروے مکمل کرنے کا بہت شکریہ۔ آپ کی رقم جاز کیش یا ایزی پیسہ کے ذریعے بھیجی جا رہی ہے۔",
};
/* SMS: the same message as WhatsApp, shorter and in Roman Urdu. Plain Latin letters keep an SMS at 160
   characters (Urdu script: 70), so with the link every message fits in 1-2 SMS. smsMessage() leaves out a
   name in Urdu script (it would turn the whole SMS into Urdu-script SMS) or one that makes it longer than 2 SMS. */
const SMS = {
  main_invite: "Assalam o Alaikum {name}! Aap ne hamari research ke liye registration ki thi. Ye survey mukammal karein:\n{link}\nSurvey mein yehi number likhein: {phone}\nSurvey aur 2 follow-up par Rs 350 milenge. Shukriya",
  main_remind: "Assalam o Alaikum {name}! Aap ka survey abhi mukammal nahi hua. Isi phone par ye link kholein, survey wahin se shuru hoga jahan chhora tha:\n{link}\nShuru se khule to number likhein: {phone}\nShukriya",
  main_restart: "Assalam o Alaikum {name}! Aap ka pichla survey mukammal nahi hua tha aur ab band ho chuka hai. Ye link khol kar survey dobara shuru se karein:\n{link}\nApna number aise likhein: {phone}\nShukriya",
  fu2: "Assalam o Alaikum {name}! Survey mein hissa lene ka shukriya. Ab 2 hafte baad ka mukhtasar follow-up survey (10 minute):\n{link}\nApna number aise likhein: {phone}\nMukammal karne par Rs 200 milenge. Shukriya",
  fu2_continue: "Assalam o Alaikum {name}! Aap ne 2 hafte wala follow-up survey shuru kiya tha ({pct} mukammal). Isi phone par ye link kholein, survey wahin se shuru hoga:\n{link}\nMukammal karne par Rs 200 milenge. Shukriya",
  fu2_again: "Assalam o Alaikum {name}! Aap ka 2 hafte wala follow-up survey mukammal nahi hua tha. Ye link khol kar dobara karein:\n{link}\nApna number aise likhein: {phone}\nMukammal karne par Rs 200 milenge. Shukriya",
  fu4: "Assalam o Alaikum {name}! Ye hamara aakhri mukhtasar follow-up survey hai (10 minute):\n{link}\nApna number aise likhein: {phone}\nMukammal karne par Rs 150 milenge. Shukriya",
  fu4_continue: "Assalam o Alaikum {name}! Aap ne aakhri follow-up survey shuru kiya tha ({pct} mukammal). Isi phone par ye link kholein, survey wahin se shuru hoga:\n{link}\nMukammal karne par Rs 150 milenge. Shukriya",
  fu4_again: "Assalam o Alaikum {name}! Aap ka aakhri follow-up survey mukammal nahi hua tha. Ye link khol kar dobara karein:\n{link}\nApna number aise likhein: {phone}\nMukammal karne par Rs 150 milenge. Shukriya",
  wait_next: "Assalam o Alaikum {name}! Hamare survey mein hissa lene ka bohat shukriya. Agla mukhtasar follow-up survey aap ko {date} ko bheja jayega.",
  check_number: "Assalam o Alaikum {name}! Follow-up survey mukammal karne ka shukriya. Hamein aap ka pehla (main) survey is number par nahi mila. Bataein pehla survey kis number se kiya tha, taake payment bheji ja sake. Shukriya",
  thanks: "Assalam o Alaikum {name}! Hamare tamam survey mukammal karne ka bohat shukriya. Aap ki raqam JazzCash ya EasyPaisa se bheji ja rahi hai.",
};
const FU_ACTIVE = ["due", "overdue", "in_progress", "stopped"];
/* finished: the 4-week survey is done (2-week done or missed), so nothing is left to do (team decision, 10 Nov).
   Enumerators see them only in the "Finished" tab, "Contacted today", the payment filters and search;
   ADMIN and PAY see them in every list. */
const finished = (p) => p.fu4_status === "done";
const daysSince = (d) => (d ? Math.round((Date.parse(today()) - Date.parse(d)) / 864e5) : -1);
/* red tag: the open follow-up whose due date passed more than late_days (3) days ago */
const lateWave = (p) => (p.action === "do_not_contact" ? "" :
  ["fu4", "fu2"].find((w) => FU_ACTIVE.includes(p[`${w}_status`]) && daysSince(p[`${w}_due`]) > (D.late_days ?? 3)) || "");
const payHold = (p) => [p.pay2, p.pay4].some((x) => x && x.status === "hold");
const payDue = (p) => (p.pay2 && p.pay2.status === "due") || (p.pay4 && p.pay4.status === "due");
/* PAY list order: the oldest payment still due first (its survey completion date) */
const payOrder = (p) => String([["pay2", p.fu2_date], ["pay4", p.fu4_date]].filter(([k]) => p[k] && p[k].status === "due")
  .map(([, d]) => d).sort()[0] || p.fu2_date || p.fu4_date || "");
const payPaid = (p) => (p.pay2 && p.pay2.status === "paid") || (p.pay4 && p.pay4.status === "paid");
const contactedToday = (p) => logsFor(p).some((l) => !String(l.outcome).startsWith("paid") && normDay(l.day || l.time) === today());
/* main tabs (always visible) and the extra filters in the "More…" menu */
const TABS = [
  ["today", (p) => p.call_today && !contactedToday(p), "To do today", "آج کا کام"],
  /* high priority (team decision, 14 Nov; set by update.py): the 2-week closes within 3 days, or the 2-week was
     missed and the person has answered before (or was never contacted), so the 4-week must not be missed too */
  ["hp", (p) => !!p.hp, "🔥 High priority", "🔥 اعلیٰ ترجیح"],
  ["followup", (p) => FU_ACTIVE.includes(p.fu2_status) || FU_ACTIVE.includes(p.fu4_status), "Follow-ups", "فالو اپ"],
  ["unfinished", (p) => ["in_progress", "stopped"].includes(p.main_status) || (p.compliance === "partial" && ["main_remind", "wait_main"].includes(p.action)), "Main not finished", "مرکزی نامکمل"],
  ["not_started", (p) => p.main_status === "not_started", "Not started", "شروع نہیں کیا"],
  ["contacted", contactedToday, "Contacted today", "آج رابطہ ہوا"],
  ["finished", finished, "✓ Finished", "✓ فالو اپ مکمل"],
];
const MORE = [
  ["all", () => true, "All", "سب"],
  ["late", (p) => !!lateWave(p), "Follow-up late (over 3 days)", "فالو اپ 3 دن سے زیادہ لیٹ"],
  ["full", (p) => p.compliance === "full", "Full compliance", "مکمل شرکت"],
  ["partial", (p) => p.compliance === "partial", "Partial compliance", "جزوی شرکت"],
  ["fu2done", (p) => p.fu2_status === "done", "2-week done", "2 ہفتے مکمل"],
  ["paydue", payDue, "Payment pending", "ادائیگی باقی"],
  ["paid", payPaid, "Paid", "ادائیگی ہو گئی"],
  ["payhold", payHold, "Payment on hold", "ادائیگی روکی گئی"],
  ["dnc", (p) => p.action === "do_not_contact", "Do not contact", "رابطہ نہ کریں"],
  ...[1, 2, 3, 4].map((k) => [`prio${k}`, (p) => p.priority === k, `Priority ${k}`, `ترجیح ${k}`]),
];
/* compliance in each of the three surveys (team request, 21 Nov), the same people the progress panel counts:
   main survey: full = finished it, partial = saw a video but did not finish; 2-week and 4-week: that main-survey
   compliance and the follow-up done. They sit in the tag menu with their counts; picked there, they list everyone
   who matches (finished people too), whatever tab was open. */
const COMP = [
  ["c_main_full", (p) => p.compliance === "full", "Main survey: full compliance", "مرکزی سروے: مکمل شرکت"],
  ["c_main_partial", (p) => p.compliance === "partial", "Main survey: partial compliance", "مرکزی سروے: جزوی شرکت"],
  ["c_fu2_full", (p) => p.compliance === "full" && p.fu2_status === "done", "2-week: full compliance", "2 ہفتے: مکمل شرکت"],
  ["c_fu2_partial", (p) => p.compliance === "partial" && p.fu2_status === "done", "2-week: partial compliance", "2 ہفتے: جزوی شرکت"],
  ["c_fu4_full", (p) => p.compliance === "full" && p.fu4_status === "done", "4-week: full compliance", "4 ہفتے: مکمل شرکت"],
  ["c_fu4_partial", (p) => p.compliance === "partial" && p.fu4_status === "done", "4-week: partial compliance", "4 ہفتے: جزوی شرکت"],
];
const compOf = (k) => COMP.find((c) => c[0] === k)[1];
const compTag = () => (isPay() ? null : COMP.find((c) => c[0] === $("#tagSel").value) || null);
const PAY_TABS = [         /* "All due" first: 2-week and 4-week payments in one list (and one CSV) */
  ["paydue", payDue, "All due", "تمام باقی"],
  ["pay2due", (p) => p.pay2.status === "due", "2-week due (PKR 200)", "2 ہفتے باقی (200)"],
  ["pay4due", (p) => p.pay4.status === "due", "4-week due (PKR 150)", "4 ہفتے باقی (150)"],
  ["paid", payPaid, "Paid", "ادا ہو گئی"],
  ["all", () => true, "All", "سب"],
];
/* an enumerator's lists leave out finished people, except these */
const SHOW_FINISHED = ["finished", "contacted", "paydue", "paid", "payhold"];
const inList = (k, f) => (isAdmin() || isPay() || SHOW_FINISHED.includes(k) ? f : (p) => f(p) && !finished(p));

/* ---------------------------------------------------------------- state */
let lang = store.get("ss_lang") || "en";
let D = null, AUTH = null;     // decrypted data; code + passphrase kept in memory for Refresh
let filter = "today", shown = PAGE, current = null, payCurrent = null;
const t = (k) => (T[lang][k] ?? T.en[k] ?? k);
const lbl = (row) => (lang === "ur" ? row[2] : row[1]);
const isPay = () => D && D.role === "pay";
const isAdmin = () => D && D.role === "admin";
const slotOf = (e) => (D.split || {})[e] || e;            // a split login (ENU06B) and its pair are one enumerator

/* ---------------------------------------------------------------- crypto */
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function decrypt(blob, pass) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(blob.salt), iterations: blob.iter, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(blob.iv) }, key, b64(blob.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* ---------------------------------------------------------------- language */
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-tp]").forEach((el) => { el.placeholder = t(el.dataset.tp); });
  document.querySelectorAll("[data-lang-toggle]").forEach((el) => { el.textContent = lang === "ur" ? "English" : "اردو"; });
  if (D) { fillSelects(); render(); }
}
document.querySelectorAll("[data-lang-toggle]").forEach((el) =>
  el.addEventListener("click", () => { lang = lang === "ur" ? "en" : "ur"; store.set("ss_lang", lang); applyLang(); }));

/* ---------------------------------------------------------------- login / refresh */
const codeSel = $("#codeSel");
function fillCodes(list) {
  const keep = codeSel.value;
  codeSel.innerHTML = "";
  list.forEach((c) => codeSel.add(new Option(
    c === "ADMIN" ? "ADMIN (research team)" : c === "PAY" ? "PAY (payments — CANE Technologies)" : c, c)));
  if (list.includes(keep)) codeSel.value = keep;
}
fillCodes(CODES);
/* the published login list (data/version.json) wins: a split login such as ENU06B appears without a code change */
fetch(`data/version.json?v=${Date.now()}`, { cache: "no-store" }).then((r) => r.json())
  .then((v) => { if (Array.isArray(v.codes) && v.codes.length) fillCodes(v.codes); }).catch(() => {});
async function loadData(code, pass) {
  const r = await fetch(`data/${code}.json.enc?v=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error("nodata");
  return decrypt(await r.json(), pass);
}
async function login(code, pass, remember) {
  $("#loginErr").hidden = true;
  $("#loginBtn").disabled = true;
  try {
    D = await loadData(code, pass);
    AUTH = { code, pass };
    if (remember) store.set("ss_auth", JSON.stringify({ code, pass })); else store.del("ss_auth");
    $("#login").hidden = true; $("#main").hidden = false;
    $("#whoCode").textContent = code; $("#genTime").textContent = D.generated;
    filter = isPay() ? "paydue" : "today";
    setupMain(); render();
    await flushPending(); await syncLive(false);
  } catch (e) {
    $("#loginErr").textContent = e.message === "nodata" ? t("noData") : t("badPass");
    $("#loginErr").hidden = false;
  } finally { $("#loginBtn").disabled = false; }
}
$("#loginBtn").addEventListener("click", () => login(codeSel.value, $("#pass").value.trim(), $("#remember").checked));
$("#pass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#loginBtn").click(); });
$("#logoutBtn").addEventListener("click", () => { store.del("ss_auth"); location.reload(); });
$("#refreshBtn").addEventListener("click", async () => {
  if (!AUTH) return;
  try { D = await loadData(AUTH.code, AUTH.pass); $("#genTime").textContent = D.generated; } catch (e) {}
  await flushPending(); await syncLive(true);
});

/* ---------------------------------------------------------------- live sync with the Google Sheet */
let lastSync = 0, syncing = false;
async function autoSync() {
  if (!D || !AUTH || document.hidden || syncing) return;
  syncing = true;
  try {
    try {      // a new push (new survey statuses) is picked up without reloading the page
      const v = await (await fetch(`data/version.json?v=${Date.now()}`, { cache: "no-store" })).json();
      if (v.generated && v.generated !== D.generated) { D = await loadData(AUTH.code, AUTH.pass); $("#genTime").textContent = D.generated; }
    } catch (e) {}
    await flushPending(); await syncLive(false);
  } finally { syncing = false; }
}
setInterval(autoSync, 120000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastSync > 60000) autoSync(); });
async function syncLive(announce) {
  const inData = new Set(D.people.flatMap((p) => (p.calls || []).map((c) => c.log_id)));
  setPending(pending().filter((l) => !inData.has(l.log_id)));     // already in the published data
  if (!D.apps_script_url) { render(); return; }
  try {
    const u = `${D.apps_script_url}?action=mine&code=${encodeURIComponent(D.code)}&token=${encodeURIComponent(D.log_token)}`;
    const r = await fetch(u, { cache: "no-store" });
    const j = await r.json();
    if (j.ok) {
      applyLive(j.rows || []);
      lastSync = Date.now();
      const n = new Date(); $("#liveTime").textContent = `· ${t("live")} ${pad(n.getHours())}:${pad(n.getMinutes())}`;
    }
    if (announce) toast(t("synced"));
  } catch (e) { if (announce) toast(t("syncFail")); }
  render();
}
function applyLive(rows) {
  const byPid = new Map(D.people.map((p) => [p.pid, p]));
  rows.sort((a, b) => String(a.time).localeCompare(String(b.time)));
  for (const r of rows) {
    const pid = String(r.participant_id).replace(/\.0$/, "").padStart(6, "0");
    const p = byPid.get(pid);
    if (!p) continue;
    // PAY sees what the person's own enumerator logged, as in its file: never a call from another list
    if (isPay() && (D.enumerators || []).includes(r.enumerator) && slotOf(r.enumerator) !== slotOf(p.enumerator)) continue;
    p.calls = p.calls || [];
    if (p.calls.some((c) => c.log_id === r.log_id)) continue;
    r.next_call = normDay(r.next_call); r.day = normDay(r.time);
    p.calls.push(r);
    applyOne(p, r);
  }
  const have = new Set(D.people.flatMap((p) => (p.calls || []).map((c) => c.log_id)));
  setPending(pending().filter((l) => !have.has(l.log_id)));
}
function applyOne(p, r) {    // what a new call / payment record changes on the card straight away
  const w = { paid_fu2: "pay2", paid_fu4: "pay4" }[r.outcome];
  if (w) {
    p[w] = { ...(p[w] || {}), status: "paid", date: normDay(r.time), ref: r.reference || "",
             method: r.method || (p[w] || {}).method || "", number: r.pay_number || (p[w] || {}).number || "",
             amount: r.amount || (p[w] || {}).amount };
    return;
  }
  p.n_calls = (p.n_calls || 0) + 1;
  if (normDay(r.time) === today()) p.call_today = false;
  const nc = normDay(r.next_call);
  if (nc) { p.next_call = nc; if (nc > today()) p.call_today = false; }
  const tg = String(r.tags || "").split(",").filter(Boolean);
  p.tags = [...new Set([...(p.tags || []), ...tg])];
  if (parts(r.outcome).includes("refused")) { p.action = "do_not_contact"; p.call_today = false; }
  if (parts(r.outcome).includes("wrong_number") || tg.includes("wrong_number")) p.call_today = false;
}

/* ---------------------------------------------------------------- pending records (offline-safe) */
const pendKey = () => `ss_pending_${D.code}`;
const pending = () => { try { return JSON.parse(store.get(pendKey()) || "[]"); } catch (e) { return []; } };
const setPending = (a) => store.set(pendKey(), JSON.stringify(a));
function logsFor(p) {
  const known = new Set((p.calls || []).map((c) => c.log_id));
  const extra = pending().filter((l) => l.participant_id === p.pid && !known.has(l.log_id)).map((l) => ({ ...l, _pending: true }));
  return [...(p.calls || []), ...extra];
}
async function sendLog(l) {
  if (!D.apps_script_url) return false;
  try {   // text/plain avoids a CORS pre-flight; Apps Script appends the row
    await fetch(D.apps_script_url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(l) });
    return true;
  } catch (e) { return false; }
}
async function flushPending() {
  const all = pending(); if (!all.length || !D.apps_script_url) return;
  const left = [];
  for (const l of all) { if (l._sent) { left.push(l); continue; } left.push((await sendLog(l)) ? { ...l, _sent: true } : l); }
  setPending(left);
}
window.addEventListener("online", () => D && flushPending());
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
async function record(p, fields, okMsg) {
  const l = { log_id: newId(), time: new Date().toISOString(), enumerator: D.code, token: D.log_token,
              owner: p.enumerator, participant_id: p.pid, ...fields };
  const ok = await sendLog(l);
  setPending([...pending(), { ...l, _sent: ok }]);
  applyOne(p, l);
  toast(ok ? okMsg : t("savedLocal"));
  render();
}

/* ---------------------------------------------------------------- main view */
function fillSelects() {
  const many = isAdmin() || isPay();
  const tagSel = $("#tagSel"), enuSel = $("#enuSel"), moreSel = $("#moreSel");
  const keepTag = tagSel.value, keepEnu = enuSel.value;
  tagSel.innerHTML = ""; tagSel.hidden = isPay();
  tagSel.add(new Option(t("allTags"), ""));
  TAGS.forEach((r) => tagSel.add(new Option(lbl(r), r[0])));
  const og = document.createElement("optgroup");          // compliance per survey: counts filled in by compCounts()
  og.label = t("compTags");
  COMP.forEach((c) => og.appendChild(new Option(lang === "ur" ? c[3] : c[2], c[0])));
  tagSel.appendChild(og);
  enuSel.hidden = !many; enuSel.innerHTML = "";
  if (many) { enuSel.add(new Option(t("allEnus"), "")); D.enumerators.forEach((e) => enuSel.add(new Option(e, e))); }
  tagSel.value = keepTag; enuSel.value = keepEnu;
  moreSel.hidden = isPay();
  moreSel.innerHTML = "";
  moreSel.add(new Option(t("moreFilters"), ""));
  MORE.forEach((m) => moreSel.add(new Option(lang === "ur" ? m[3] : m[2], m[0])));
  moreSel.value = MORE.some((m) => m[0] === filter) ? filter : "";
}
function setupMain() {
  fillSelects();
  ["#search", "#tagSel", "#enuSel"].forEach((s) => $(s).addEventListener("input", () => { shown = PAGE; render(); }));
  $("#moreSel").addEventListener("change", (e) => { if (e.target.value) { pick(e.target.value); render(); } });
  $("#moreBtn").onclick = () => { shown += PAGE; renderList(); };
  $("#exportBtn").onclick = () => (isPay() ? exportPay() : exportCsv());
  $("#exportLogsBtn").onclick = exportLogs;
}
function base() {
  const e = $("#enuSel").value;
  return D.people.filter((p) => !e || p.enumerator === e);
}
function render() {
  compCounts(); renderProgress(); renderStats(); renderAdmin();
  if (studyOf !== D) { studyOf = D; renderStudy(); }      // drawn again only when a new data file is loaded
  renderTabs(); renderList();
}
/* the compliance tags show how many people (of the chosen enumerator) each one lists */
function compCounts() {
  if (isPay()) return;
  const ps = base();
  $("#tagSel").querySelectorAll("optgroup option").forEach((o) => {
    const c = COMP.find((x) => x[0] === o.value);
    o.textContent = `${lang === "ur" ? c[3] : c[2]} (${ps.filter(c[1]).length.toLocaleString()})`;
  });
}

/* ---- progress to target: the same people through main, 2-week and 4-week (counted as the compliance tags) ---- */
function rounds(ps) {
  const c = (k) => ps.filter(compOf(k)).length;
  return [
    { key: "main", label: t("roundMain"), color: "var(--s1)", n: c("c_main_full"), extra: c("c_main_partial") },
    { key: "fu2", label: t("round2"), color: "var(--s2)", n: c("c_fu2_full"), extra: c("c_fu2_partial") },
    { key: "fu4", label: t("round4"), color: "var(--s3)", n: c("c_fu4_full"), extra: c("c_fu4_partial") },
  ];
}
function renderProgress() {
  const box = $("#progress");
  if (isPay()) { box.hidden = true; return; }
  box.hidden = false;
  const ps = base();
  // a login split in two (D.split, e.g. ENU06 + ENU06B) shares one enumerator's target
  const sel = isAdmin() ? $("#enuSel").value : "";
  const target = !isAdmin() ? (D.target || 320) : sel ? ((D.targets || {})[sel] || D.target || 320)
    : (D.target || 320) * D.enumerators.filter((e) => !(D.split || {})[e]).length;
  box.innerHTML = `<h3>${t("progress")} <span class="muted">${target.toLocaleString()} ${t("perRound")}</span></h3>
    <div class="prog">${rounds(ps).map((r) => {
      const pct = Math.min(100, (100 * r.n) / target);
      return `<div class="prow"><div class="top-line"><span class="lab"><i class="sw" style="background:${r.color}"></i>${r.label}</span>
        <span class="val">${r.n.toLocaleString()} <small>/ ${target.toLocaleString()} · ${pct.toFixed(0)}%</small></span></div>
        <div class="meter" role="img" aria-label="${r.label}: ${r.n} ${t("of")} ${target}"><span style="width:${pct.toFixed(1)}%;background:${r.color}"></span></div>
        ${r.extra ? `<div class="sub">${t("plusPartial").replace("{n}", r.extra)}</div>` : ""}</div>`;
    }).join("")}</div>${paySummary(ps)}`;
  box.querySelectorAll("[data-pf]").forEach((b) => b.onclick = () => { pick(b.dataset.pf); render();
    $("#chips").scrollIntoView({ behavior: "smooth", block: "start" }); });
}
function paySummary(ps) {
  let paidN = 0, paidSum = 0, dueN = 0, dueSum = 0;
  for (const p of ps) for (const k of ["pay2", "pay4"]) {
    const x = p[k]; if (!x) continue;
    if (x.status === "paid") { paidN++; paidSum += Number(x.amount || 0); }
    if (x.status === "due") { dueN++; dueSum += Number(x.amount || 0); }
  }
  return `<div class="paysum"><div class="paysum-title">${isAdmin() ? t("payAll") : t("payments")}</div>
    <button class="paychip ok" data-pf="paid">✓ ${t("paidN")}: <b>${paidN}</b> · ${t("pkr")} ${paidSum.toLocaleString()}</button>
    <button class="paychip warn" data-pf="paydue">⏳ ${t("dueN")}: <b>${dueN}</b> · ${t("pkr")} ${dueSum.toLocaleString()}</button></div>`;
}

/* ---- PAY tiles ---- */
const statCard = ([f, l, v]) =>
  `<button class="stat ${filter === f ? "hl" : ""}" data-f="${f}"><div class="n">${v}</div><div class="l">${l}</div></button>`;
function renderStats() {
  const box = $("#stats");
  if (!isPay()) { box.hidden = true; return; }
  box.hidden = false;
  const ps = base();
  const n = (f) => ps.filter(f).length;
  const sum = (k, st) => ps.filter((p) => p[k].status === st).reduce((s, p) => s + Number(p[k].amount || 0), 0);
  const paidOn = (d) => ps.reduce((s, p) => s + ["pay2", "pay4"].filter((k) => p[k].status === "paid" && p[k].date === d).length, 0);
  const cards = [
    ["pay2due", t("stat_pay2due"), `${n((p) => p.pay2.status === "due")} · ${t("pkr")} ${sum("pay2", "due").toLocaleString()}`],
    ["pay4due", t("stat_pay4due"), `${n((p) => p.pay4.status === "due")} · ${t("pkr")} ${sum("pay4", "due").toLocaleString()}`],
    ["paid", t("stat_paidtoday"), paidOn(today()).toLocaleString()],
    ["paid", t("stat_paidall"), `${ps.reduce((s, p) => s + ["pay2", "pay4"].filter((k) => p[k].status === "paid").length, 0)} · ${t("pkr")} ${(sum("pay2", "paid") + sum("pay4", "paid")).toLocaleString()}`],
  ];
  box.innerHTML = cards.map(statCard).join("");
  box.querySelectorAll(".stat").forEach((b) => b.onclick = () => { pick(b.dataset.f); render(); });
}

/* ---- ADMIN: chart by enumerator + collapsible details ---- */
function adminChart() {
  /* one group per enumerator: a split pair (ENU01 + ENU01B) is drawn together against the full target */
  const split = D.split || {}, tgt = D.target || 320;
  const E = D.enumerators.filter((e) => !split[e]);
  const data = E.map((e) => ({ e, parts: D.enumerators.filter((x) => (split[x] || x) === e),
    r: rounds(D.people.filter((p) => (split[p.enumerator] || p.enumerator) === e)) }));
  const ymax = Math.max(tgt, ...data.flatMap((d) => d.r.map((x) => x.n))) * 1.08;
  const W = 720, H = 260, m = { l: 34, r: 8, t: 14, b: 26 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b, gw = iw / E.length, bw = Math.min(16, (gw - 14) / 3);
  const y = (v) => m.t + ih - (v / ymax) * ih;
  const ticks = [0, 80, 160, 240, 320, 400, 480].filter((v) => v <= ymax);
  const bar = (x, v, color) => {         // 4px rounded top, square on the baseline
    const h = Math.max(0, y(0) - y(v)); if (!h) return "";
    const r = Math.min(4, h, bw / 2), y0 = y(0), y1 = y(v);
    return `<path d="M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + bw - r} Q${x + bw},${y1} ${x + bw},${y1 + r} V${y0} Z" fill="${color}"/>`;
  };
  let g = ticks.map((v) => `<line class="gridline" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("");
  data.forEach((d, i) => {
    const x0 = m.l + i * gw + (gw - (3 * bw + 4)) / 2;
    g += d.r.map((r, k) => bar(x0 + k * (bw + 2), r.n, r.color)).join("");
    g += `<text class="axis" x="${m.l + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle">${d.e.replace("ENU", "")}${d.parts.length > 1 ? "+B" : ""}</text>`;
    g += `<rect class="hit" data-i="${i}" x="${m.l + i * gw}" y="${m.t}" width="${gw}" height="${ih}"/>`;
  });
  g += `<line class="target" x1="${m.l}" x2="${W - m.r}" y1="${y(tgt)}" y2="${y(tgt)}"/>
        <text class="tlabel" x="${W - m.r}" y="${y(tgt) - 5}" text-anchor="end">${t("target")} ${tgt}</text>`;
  return { svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("byEnum")}">${g}</svg>`, data };
}
function renderAdmin() {
  const panel = $("#adminPanel");
  if (!isAdmin()) { panel.hidden = true; return; }
  panel.hidden = false;
  const ch = adminChart();
  const legend = rounds([]).map((r) => `<span><i class="sw" style="background:${r.color}"></i>${r.label}</span>`).join("");
  const rows = D.enumerators.map((e) => {
    const ps = D.people.filter((p) => p.enumerator === e);
    const c = (f) => ps.filter(f).length;
    const r = rounds(ps);
    const pays = (st) => ps.reduce((s, p) => s + ["pay2", "pay4"].filter((k) => p[k] && p[k].status === st).length, 0);
    const late = c((p) => !!lateWave(p));
    return `<tr><td>${e}</td><td>${ps.length}</td><td>${r[0].n} <span class="muted">+${r[0].extra}</span></td>
      <td>${r[1].n} <span class="muted">+${r[1].extra}</span></td><td>${r[2].n} <span class="muted">+${r[2].extra}</span></td>
      <td>${c((p) => FU_ACTIVE.includes(p.fu2_status) || FU_ACTIVE.includes(p.fu4_status))}${late ? ` <span class="late-txt">(${late} ${t("late")})</span>` : ""}</td>
      <td>${c((p) => p.call_today)}</td><td>${c((p) => !!p.hp)}</td><td>${pays("paid")} / ${pays("due")}</td>
      <td>${ps.reduce((s, p) => s + (p.n_calls || 0), 0)}</td><td>${c(contactedToday)}</td></tr>`;
  }).join("");
  const um = D.unmatched || [];
  const flags = [
    ["Completed main survey twice (pay once)", D.people.filter((p) => p.n_completed > 1).length],
    ["Shown a video in more than one attempt", D.people.filter((p) => p.n_video_attempts > 1).length],
    ["Declined consent / not interested", D.people.filter((p) => p.action === "do_not_contact").length],
    ["2-week missed", D.people.filter((p) => p.fu2_status === "missed").length],
    [t("unmatched"), um.length],
    ["Follow-up filled before the main survey (ignored)", (D.fu_before_main || []).length],
    ["Payment on hold (follow-up done, no main survey)", D.people.filter(payHold).length],
    ["Duplicate registrations merged", (D.merged || []).length],
  ];
  const holds = D.people.filter(payHold);
  panel.innerHTML = `<section class="panel chart"><h3>${t("byEnum")} <span class="muted">full compliance; partial in the table</span></h3>
      <div class="legend">${legend}<span><i class="sw" style="background:transparent;border-top:2px dashed var(--ink-2);height:0;width:14px;border-radius:0"></i>${t("target")} ${D.target || 320}</span></div>${ch.svg}</section>
    <details class="box"><summary>${t("details")}</summary><div class="admin-scroll"><table class="admin-table"><thead><tr>
      <th>Enumerator</th><th>People</th><th>Main (full +partial)</th><th>2-week</th><th>4-week</th><th>Follow-ups open</th>
      <th>To do today</th><th>High priority</th><th>Payments paid / due</th><th>Calls</th><th>Contacted today</th></tr></thead><tbody>${rows}</tbody></table></div></details>
    <details class="box"><summary>${t("checks")}</summary><div class="flags">${flags.map(([l, v]) => `<span class="b ${v ? "warn" : ""}">${l}: ${v}</span>`).join("")}</div>
      ${um.length ? `<ul class="small muted">${um.map((u) => `<li>${esc(u.wave)} · ${esc(u.date)} · typed: ${esc(u.phone_typed)} · ${esc(u.name)} · ${u.finished ? "finished" : "not finished"}</li>`).join("")}</ul>` : ""}
      ${(D.fu_before_main || []).length ? `<p class="small"><b>Follow-up before the main survey (ignored, not paid):</b> ${D.fu_before_main.map((x) => `${esc(x.pid)} (${esc(x.enumerator)}) · ${esc(x.wave)} · ${esc(x.date)}`).join(", ")}</p>` : ""}
      ${holds.length ? `<p class="small"><b>Payment on hold:</b> ${holds.map((p) => `${p.pid} (${p.enumerator})`).join(", ")}</p>` : ""}
      ${(D.merged || []).length ? `<p class="small"><b>Merged:</b> ${D.merged.map((m) => `${esc(m.pid)} → ${esc(m.into)}`).join(", ")}</p>` : ""}</details>`;
  const tip = $("#tip");
  panel.querySelectorAll(".hit").forEach((h) => {
    const d = ch.data[+h.dataset.i];
    h.addEventListener("mousemove", (ev) => {
      tip.innerHTML = `<b>${d.parts.join(" + ")}</b><br>${d.r.map((r) => `${r.label}: ${r.n} (+${r.extra} partial)`).join("<br>")}`;
      tip.hidden = false; tip.style.left = `${Math.min(ev.clientX + 12, innerWidth - 250)}px`; tip.style.top = `${ev.clientY + 12}px`;
    });
    h.addEventListener("mouseleave", () => { tip.hidden = true; });
  });
}

/* ---- ADMIN: participants by video and baseline balance across the videos (update.py -> balance.py) ----
   One row of sample buttons scopes both parts: saw a video / finished the main survey / 2-week done / 4-week
   done. Each person counts once, under the first video they reached. A video picked in the table (or a dot in
   the plot) is marked in every row of the plot. Video and characteristic names come with the data. */
let studyOf = null, stage = "saw", pickArm = -1;
const fmtP = (p) => (p == null ? "–" : p < 0.001 ? "<0.001" : p < 0.01 ? p.toFixed(3) : p.toFixed(2));
const signed = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2);
const vname = (v) => `${v.gender} · ${v.type} · ${v.frame}`;
const isSig = (p) => p != null && p < 0.05;
const otherVideos = (r, j) => (r.mean != null && r.m[j] != null && r.n > r.c[j] ? (r.mean * r.n - r.m[j] * r.c[j]) / (r.n - r.c[j]) : null);
const studyStage = () => D.balance.stages.find((s) => s.key === stage) || D.balance.stages[0];
function renderStudy() {
  const box = $("#studyPanel"), V = D && D.videos, BAL = D && D.balance;
  if (!isAdmin() || !Array.isArray(V) || !V.length || !BAL || !(BAL.stages || []).length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  const S = studyStage();
  stage = S.key;
  if (pickArm >= V.length) pickArm = -1;

  /* participants per video: messenger (gender, type) in rows, framing in columns */
  const lines = [], frames = [];
  V.forEach((v, j) => {
    let r = lines.find((x) => x.gender === v.gender && x.type === v.type);
    if (!r) lines.push(r = { gender: v.gender, type: v.type, cells: {} });
    r.cells[v.frame] = j;
    if (!frames.includes(v.frame)) frames.push(v.frame);
  });
  const n = (j) => V[j][S.key] || 0, sum = (js) => js.reduce((s, j) => s + (j == null ? 0 : n(j)), 0);
  const max = Math.max(1, ...V.map((v, j) => n(j)));
  const cell = (j) => {
    if (j == null) return "<td></td>";
    const v = V[j], k = n(j);
    const pct = S.key !== "saw" && v.saw ? `<small>${Math.round((100 * k) / v.saw)}%</small>` : "";
    const title = `${vname(v)}: saw it ${v.saw} · finished main ${v.main} · 2-week ${v.fu2} · 4-week ${v.fu4} · Sunni ${v.sunni}, Shia ${v.shia}, Non-sect ${v.nonsect}`;
    return `<td><button type="button" class="vc${j === pickArm ? " on" : ""}" data-j="${j}" aria-pressed="${j === pickArm}" title="${esc(title)}"
      style="background:color-mix(in srgb, var(--s1) ${Math.round((40 * k) / max)}%, var(--card))">${k.toLocaleString()}${pct}</button></td>`;
  };
  let body = "", lastG = "";
  for (const r of lines) {
    if (r.gender !== lastG) { body += `<tr class="vg"><th colspan="${frames.length + 2}">${esc(r.gender)} messenger</th></tr>`; lastG = r.gender; }
    body += `<tr><th>${esc(r.type)}</th>${frames.map((f) => cell(r.cells[f])).join("")}<td class="tot">${sum(frames.map((f) => r.cells[f])).toLocaleString()}</td></tr>`;
  }
  const grid = `<div class="admin-scroll"><table class="vtab"><thead><tr><th>Messenger</th>${frames.map((f) => `<th>${esc(f)}</th>`).join("")}<th>Total</th></tr></thead>
    <tbody>${body}</tbody><tfoot><tr><th>Total</th>${frames.map((f) => `<td>${sum(lines.map((r) => r.cells[f])).toLocaleString()}</td>`).join("")}
    <td>${sum(V.map((v, j) => j)).toLocaleString()}</td></tr></tfoot></table></div>`;

  /* balance: one row per characteristic, one dot per video (its mean minus the other videos', in SD) */
  const ext = Math.max(0, ...S.rows.map((r) => Math.max(Math.abs(r.lo || 0), Math.abs(r.hi || 0))));
  /* the axis: every dot and band fits (up to 2 SD); ticks a whole number of steps each side of 0 */
  const dmax = Math.max(0, ...S.rows.flatMap((r) => r.d.filter((x) => x != null).map(Math.abs)));
  const R = [0.5, 0.75, 1, 1.5, 2].find((x) => x >= Math.max(dmax * 1.05, ext * 1.15)) || 2;
  const step = R <= 0.75 ? 0.25 : 0.5, nStep = Math.round(R / step);
  const X = (d) => 50 + (50 * Math.max(-R, Math.min(R, d))) / R;
  const ticks = [];
  for (let k = -nStep; k <= nStep; k++) ticks.push(k * step);
  const tickLines = ticks.map((v) => `<i class="bal-t${v === 0 ? " z" : ""}" style="left:${X(v)}%"></i>`).join("");
  let plot = "", lastGroup = "";
  BAL.rows.forEach((def, i) => {
    const r = S.rows[i];
    if (!r) return;
    if (def.group !== lastGroup) { plot += `<div class="bal-g">${esc(def.group)}</div>`; lastGroup = def.group; }
    const rank = (j) => (j === pickArm ? 2 : isSig(r.p[j]) ? 1 : 0);       // picked and flagged dots on top
    const dots = r.d.map((d, j) => j).filter((j) => r.d[j] != null).sort((a, b) => rank(a) - rank(b))
      .map((j) => `<i class="dot${isSig(r.p[j]) ? " sig" : ""}${j === pickArm ? " sel" : ""}${Math.abs(r.d[j]) > R ? " out" : ""}" data-j="${j}" style="left:${X(r.d[j]).toFixed(2)}%"></i>`).join("");
    const band = r.lo != null && r.hi != null ? `<i class="bal-band" style="left:${X(r.lo).toFixed(2)}%;width:${(X(r.hi) - X(r.lo)).toFixed(2)}%"></i>` : "";
    const bad = isSig(r.p_joint);
    plot += `<span class="bal-l">${esc(def.label)}</span><span class="bal-s" data-r="${i}">${band}${tickLines}${dots}</span>
      <span class="bal-p${bad ? " bad" : ""}">${bad ? "⚠" : '<b class="okc">✓</b>'} ${fmtP(r.p_joint)}</span>`;
  });
  const tickLabel = (v) => (v === 0 ? "0" : signed(v).replace(/0$/, ""));
  const axis = `<span class="bal-x"></span><span class="bal-axis">${ticks.map((v, k) =>
    `<i class="${k === 0 ? "first" : k === ticks.length - 1 ? "last" : ""}" style="left:${X(v)}%">${tickLabel(v)}</i>`).join("")}</span><span></span>`;
  const head = `<span class="bal-x"></span><span class="bal-h"><span>← lower</span><span>difference (SD)</span><span>higher →</span></span><span class="bal-h r">joint p</span>`;
  const K = S.rows.filter((r) => r.p_joint != null).length, kBad = S.rows.filter((r) => isSig(r.p_joint)).length;
  const ps = pickArm < 0 ? [] : S.rows.map((r) => r.p[pickArm]).filter((p) => p != null);
  const picked = pickArm < 0 ? `<p class="small muted">Tap a video in the table, or a dot in the plot, to mark that video in every row.</p>`
    : `<p class="bal-sel"><i class="dot sel"></i><b>${esc(vname(V[pickArm]))}</b> · ${S.arm_n[pickArm]} people · ${ps.filter(isSig).length} of ${ps.length}
       characteristics differ at p &lt; 0.05 · all characteristics together: p = ${fmtP(S.arm_p[pickArm])} <button type="button" class="link small" data-clear>clear</button></p>`;
  const an = S.arm_n.filter((x) => x > 0);
  const open = store.get("ss_study_open") !== "0";
  box.innerHTML = `<details class="box study"${open ? " open" : ""}><summary>Videos: participants and baseline balance
      <span class="muted">· ${esc(S.label)}: ${S.n.toLocaleString()} people, ${Math.min(...an)}–${Math.max(...an)} per video ·
      ${kBad ? `⚠ ${kBad} of ${K} characteristics p &lt; 0.05` : "✓ no characteristic p &lt; 0.05"} · overall p = ${fmtP(S.p_all)}</span></summary>
    <div class="seg" role="group" aria-label="Sample">${BAL.stages.map((s) =>
      `<button type="button" data-st="${s.key}" aria-pressed="${s.key === S.key}">${esc(s.label)}<b>${s.n.toLocaleString()}</b></button>`).join("")}</div>
    <h4>Participants per video <span class="muted">${esc(S.label)}${S.key !== "saw" ? " · % = of those who saw that video" : ""}</span></h4>${grid}
    <p class="small muted">Each person counted once, under the first video they reached (consented). <button type="button" class="link small" data-csv="videos">Download per video (CSV)</button></p>
    <h4>Baseline balance across the ${V.length} videos <span class="muted">${esc(S.label)} · ${S.n.toLocaleString()} people</span></h4>
    <div class="legend"><span><i class="dot"></i>one video</span><span><i class="dot sig"></i>that video differs, p &lt; 0.05</span>
      <span><i class="band-sw"></i>95% range by chance (a video of average size)</span><span><i class="dot sel"></i>picked video</span></div>
    <div class="bal${pickArm >= 0 ? " picking" : ""}">${head}${plot}${axis}</div>${picked}
    <p class="small">Dots with p &lt; 0.05: <b>${S.n_sig}</b> of ${S.n_tests.toLocaleString()} (about ${Math.round(0.05 * S.n_tests)} expected by chance) ·
      characteristics with joint p &lt; 0.05: <b>${kBad}</b> of ${K} (about ${(0.05 * K).toFixed(1)} by chance) · all characteristics and videos together: <b>p = ${fmtP(S.p_all)}</b></p>
    <p class="small muted">Each dot is one video: its mean minus the mean of the other ${V.length - 1} videos, in standard deviations of this sample.
      Gray band: where 95% of such differences fall when the videos are assigned at random (for a video of average size; a smaller
      video varies more, so its own p decides its color). Joint p: are all ${V.length} video means equal?
      p-values from ${Number(BAL.B || 0).toLocaleString()} random re-assignments of the videos (randomization inference). Counts are asinh;
      indices are means of z-scores; games: only people shown the baseline games. <button type="button" class="link small" data-csv="balance">Download the balance table (CSV)</button></p></details>`;

  const det = box.querySelector("details");
  det.addEventListener("toggle", () => store.set("ss_study_open", det.open ? "1" : "0"));
  box.querySelectorAll("[data-st]").forEach((b) => b.onclick = () => {
    stage = b.dataset.st; renderStudy(); $(`#studyPanel [data-st="${stage}"]`)?.focus();
  });
  box.querySelectorAll(".vc").forEach((b) => b.onclick = () => pickVideo(+b.dataset.j, true));
  box.querySelector("[data-clear]")?.addEventListener("click", () => pickVideo(-1));
  box.querySelectorAll("[data-csv]").forEach((b) => b.onclick = () => studyCsv(b.dataset.csv));
  /* hover or tap: the nearest dot in that row */
  const bal = box.querySelector(".bal"), tip = $("#tip");
  const near = (ev) => {
    const s = ev.target.closest(".bal-s");
    if (!s) return null;
    const i = +s.dataset.r, r = S.rows[i], rc = s.getBoundingClientRect(), px = ev.clientX - rc.left;
    let best = -1, bd = Infinity;
    r.d.forEach((d, j) => {
      if (d == null) return;
      const dx = Math.abs((X(d) / 100) * rc.width - px);
      if (dx < bd || (dx === bd && j === pickArm)) { bd = dx; best = j; }
    });
    return { s, i, j: bd <= 12 ? best : -1 };
  };
  bal.addEventListener("pointermove", (ev) => {
    const h = near(ev);
    bal.querySelectorAll(".dot.hov").forEach((x) => x.classList.remove("hov"));
    if (!h || h.j < 0) { tip.hidden = true; return; }
    const def = BAL.rows[h.i], r = S.rows[h.i], j = h.j;
    h.s.querySelector(`.dot[data-j="${j}"]`)?.classList.add("hov");
    const f = (x) => (x == null ? "–" : def.kind === "share" ? `${Math.round(100 * x)}%` : x.toFixed(2));
    tip.innerHTML = `<b>${signed(r.d[j])} SD</b> · p = ${fmtP(r.p[j])}<br>${esc(vname(V[j]))}<br>${esc(def.label)}: ${f(r.m[j])} here,
      ${f(otherVideos(r, j))} in the other videos · ${r.c[j]} people`;
    tip.hidden = false; tip.style.left = `${Math.min(ev.clientX + 12, innerWidth - 250)}px`; tip.style.top = `${ev.clientY + 12}px`;
  });
  bal.addEventListener("pointerleave", () => { tip.hidden = true; bal.querySelectorAll(".dot.hov").forEach((x) => x.classList.remove("hov")); });
  bal.addEventListener("click", (ev) => { const h = near(ev); if (h && h.j >= 0) pickVideo(h.j); });
}
function pickVideo(j, focus) {
  pickArm = j === pickArm ? -1 : j;
  $("#tip").hidden = true;
  renderStudy();
  if (focus) $(`#studyPanel .vc[data-j="${j}"]`)?.focus();
}
function studyCsv(kind) {
  const V = D.videos, S = studyStage();
  if (kind === "videos") {
    download(`videos_${today()}.csv`, [["video", "messenger_gender", "messenger_type", "framing", "saw_video", "finished_main",
      "fu2_done", "fu4_done", "sunni", "shia", "non_sect"],
    ...V.map((v) => [v.block, v.gender, v.type, v.frame, v.saw, v.main, v.fu2, v.fu4, v.sunni, v.shia, v.nonsect])]);
    return;
  }
  const rows = [["sample", "group", "characteristic", "video", "n_video", "mean_video", "mean_all", "sd_all", "diff_sd",
    "p_video", "p_joint_characteristic", "p_video_all_characteristics"]];
  D.balance.rows.forEach((def, i) => {
    const r = S.rows[i];
    V.forEach((v, j) => rows.push([S.label, def.group, def.label, v.block, r.c[j], r.m[j], r.mean, r.sd, r.d[j], r.p[j], r.p_joint, S.arm_p[j]]));
  });
  download(`balance_${S.key}_${today()}.csv`, rows);
}

/* ---- tabs + list ---- */
function renderTabs() {
  const ps = base();
  const list = isPay() ? PAY_TABS : TABS;
  const nLate = isPay() ? 0 : ps.filter(lateWave).length;
  $("#chips").innerHTML = list.map(([k, f, en, ur]) =>
    `<button class="tab ${filter === k ? "on" : ""}" role="tab" data-k="${k}">${lang === "ur" ? ur : en}<span class="k">${ps.filter(inList(k, f)).length}</span>${k === "followup" && nLate ? `<span class="k late" title="${t("late")}">⚠ ${nLate}</span>` : ""}</button>`).join("");
  // no tab looks picked while searching or while a compliance tag lists everyone
  $("#chips").classList.toggle("searching", !!$("#search").value.trim() || !!compTag());
  $("#chips").querySelectorAll(".tab").forEach((b) => b.onclick = () => { pick(b.dataset.k); $("#moreSel").value = ""; render(); });
  const ms = $("#moreSel");
  const moreOn = !compTag() && MORE.some((m) => m[0] === filter);
  ms.classList.toggle("on", moreOn);
  if (!isPay()) ms.value = moreOn ? filter : "";
}
/* picking a tab, tile or filter shows that list, so it clears the search (a search looks through everyone)
   and a compliance tag (it lists everyone too) */
function pick(k) { filter = k; shown = PAGE; $("#search").value = ""; if (compTag()) $("#tagSel").value = ""; }
/* search: name, ID or any of the person's numbers, typed in any form (+92 345 2906335, 0345-2906335,
   Urdu digits). It looks through everyone, whatever tab or tag is selected: someone whose follow-up is
   done and who calls or messages again must still be found. */
const asciiDigits = (s) => String(s ?? "").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) & 15));
const digits = (s) => asciiDigits(s).replace(/\D/g, "");
function phoneQuery(q) {
  let d = digits(q);
  if (d.startsWith("0092")) d = d.slice(2);
  if (d.startsWith("92") && d.length >= 9) d = "0" + d.slice(2);
  return d.length >= 7 ? d : "";      // shorter digit runs are IDs (6 digits) or too short for a number
}
const squash = (s) => asciiDigits(s).toLowerCase().replace(/\s+/g, " ").trim();
function matches(p, q) {
  const nums = [p.phone, p.old_phone, ...(p.other_phones || []), (p.pay2 || {}).number, (p.pay4 || {}).number].filter(Boolean);
  if (squash(`${p.name} ${p.pid} ${nums.join(" ")}`).includes(squash(q))) return true;
  const d = phoneQuery(q);
  return !!d && nums.some((n) => digits(n).includes(d));
}
function filtered() {
  const list = isPay() ? PAY_TABS : [...TABS, ...MORE];
  const [k, f] = list.find((x) => x[0] === filter) || list[0];
  const q = $("#search").value.trim();
  const tag = isPay() ? "" : $("#tagSel").value;
  const ct = compTag();
  const rank = { fu4: 0, fu2: 1, check_number: 1, main_remind: 2, main_restart: 2, main_invite: 3 };
  const hpRank = { fu2_closing: 0, fu2_missed: 1 };     // high priority first: the 2-week closing soonest on top
  // search also looks in the other login of a split pair (someone who wrote to the other WhatsApp number)
  const ps = q ? [...base(), ...(D.pair_people || [])].filter((p) => matches(p, q))
    : ct ? base().filter(ct[1])                          // a compliance tag: everyone who matches, in any tab
    : base().filter(inList(k, f))
    .filter((p) => !tag || (p.tags || []).includes(tag) || pending().some((l) => l.participant_id === p.pid && (l.tags || "").includes(tag)));
  return ps.sort(isPay()
      ? (a, b) => payOrder(a).localeCompare(payOrder(b)) || a.pid.localeCompare(b.pid)
      : (a, b) => (hpRank[a.hp] ?? 9) - (hpRank[b.hp] ?? 9)
        || (a.hp === "fu2_closing" && b.hp === "fu2_closing" ? String(a.fu4_due).localeCompare(String(b.fu4_due)) : 0)
        || (rank[a.action] ?? 9) - (rank[b.action] ?? 9) || (a.priority || 9) - (b.priority || 9)   // priority 1 first
        || String(a.fu4_due || a.fu2_due).localeCompare(String(b.fu4_due || b.fu2_due)) || a.pid.localeCompare(b.pid));
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tone = (s) => ({ completed: "ok", done: "ok", paid: "ok", in_progress: "info", partial: "info", due: "warn",
  stopped: "warn", overdue: "bad", declined: "bad", missed: "bad", hold: "bad" }[s] || "");
function badge(label, s, extra = "") {
  if (!s || s === "not_eligible") return "";
  return `<span class="b ${tone(s)}">${label}: ${STATUS[lang][s] || s}${extra}</span>`;
}
function payBadge(label, pay) {
  if (!pay || pay.status === "not_due") return "";
  if (pay.status === "hold") return `<span class="b bad">${label}: ${t("payHold")}</span>`;
  return pay.status === "paid"
    ? `<span class="b ok">${label}: ${t("paid")} ✓</span>`
    : `<span class="b warn">${label}: ${t("payDue")}</span>`;
}
/* the WhatsApp / SMS message always matches the person's current state (also while waiting) */
function fillMessage(p, texts, name) {
  let key = "", link = "";
  const fuKey = (w) => w + ({ in_progress: "_continue", stopped: "_again" }[p[`${w}_status`]] || "");
  if (p.action === "check_number") key = "check_number";
  else if (FU_ACTIVE.includes(p.fu4_status)) { key = fuKey("fu4"); link = "fu4"; }
  else if (FU_ACTIVE.includes(p.fu2_status)) { key = fuKey("fu2"); link = "fu2"; }
  else if (p.main_status === "not_started") { key = "main_invite"; link = "main"; }
  else if (p.main_status === "in_progress" || (p.compliance === "partial" && ["main_remind", "wait_main"].includes(p.action))) { key = "main_remind"; link = "main"; }
  else if (p.main_status === "stopped") { key = "main_restart"; link = "main"; }
  else if (p.action === "all_done") key = "thanks";
  else if (p.compliance) key = "wait_next";
  const w = link === "fu4" ? "fu4" : "fu2";
  const nextDate = p.fu2_status === "not_yet" ? p.fu2_due : p.fu4_due;
  return (texts[key] || "").replace("{name}", name).replace(/\s+!/, "!").replace("{link}", (D.links || {})[link] || "")
    .replace("{phone}", p.phone).replace("{date}", nextDate || "").replace("{pct}", `${p[`${w}_progress`] || 0}%`);
}
const waMessage = (p) => fillMessage(p, MSG, p.name || "");
const waLink = (p) => `https://api.whatsapp.com/send?phone=92${p.phone.slice(1)}&text=${encodeURIComponent(waMessage(p))}`;
const gsmText = (s) => /^[A-Za-z0-9 \n!"#$%&'()*+,\-.\/:;<=>?@_]*$/.test(s);     // plain SMS letters only
function smsMessage(p) {
  const full = String(p.name || "").trim();
  for (const name of [full, full.split(/\s+/)[0], ""]) {        // full name, first name, no name
    const s = fillMessage(p, SMS, name);
    if (!name || (gsmText(s) && s.length <= 306)) return s;     // 306 characters = 2 SMS
  }
}
/* sms: link (Android: ?body=, iPhone: &body=) opens the phone's own Messages app with number and text filled in */
const smsLink = (p) => `sms:${p.phone}${/iPhone|iPad|iPod/.test(navigator.userAgent) ? "&" : "?"}body=${encodeURIComponent(smsMessage(p))}`;
function renderList() {
  const all = filtered();
  const items = all.slice(0, shown);
  $("#count").textContent = `${items.length.toLocaleString()} ${t("shown")} · ${all.length.toLocaleString()}` +
    ($("#search").value.trim() ? ` · ${t("searchAll")}` : compTag() ? ` · ${t("compAll")}` : "");
  $("#moreBtn").hidden = all.length <= shown;
  $("#list").innerHTML = items.map((p) => (isPay() ? payCard(p) : personCard(p))).join("");
  $("#list").querySelectorAll("[data-log]").forEach((b) => b.onclick = () => openLog(b.dataset.log));
  $("#list").querySelectorAll("[data-prio]").forEach((b) => b.onclick = () => toast(b.dataset.prio));
  $("#list").querySelectorAll("[data-pay]").forEach((b) => b.onclick = () => openPay(...b.dataset.pay.split("|")));
}
function histList(logs) {
  const when = (s) => { const d = new Date(s); return isNaN(d) ? String(s).slice(0, 16) : `${localDay(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  return logs.length ? `<ul>${logs.slice().reverse().map((l) => `<li>${esc(when(l.time))} · ${esc(l.enumerator)}${l.other_id ? ` (${esc(l.other_id)})` : ""} ·
    ${esc(parts(l.outcome).map((o) => lbl([...OUTCOMES, ...PAY_OUTCOMES].find((x) => x[0] === o) || [o, o, o])).join(" + "))}
    ${l.reference ? "· " + esc(l.reference) : ""}${l.note ? " · " + esc(l.note) : ""}${l._pending ? ` <i>(${t("pending")})</i>` : ""}</li>`).join("")}</ul>`
    : `<p>${t("noCalls")}</p>`;
}
function fuBadge(p, w, label) {
  const st = p[`${w}_status`];
  if (!st || st === "not_eligible") return "";
  const late = lateWave(p) === w;            // late: the due date in bold red
  const due = late ? `<b class="late-date">${p[`${w}_due`]}</b>` : p[`${w}_due`];
  let extra = "";
  if (["in_progress", "stopped"].includes(st)) extra = ` · ${p[`${w}_progress`] || 0}%${late ? ` · ${due}` : ""}`;
  else if (["due", "overdue", "not_yet"].includes(st)) extra = ` · ${due}`;
  return badge(label, st, extra);
}
/* follow-up priority 1-4 in front of the name; tap it to see what it means (ADMIN also sees the watch share).
   Enumerators see no number on finished people: nothing is left to prioritise. */
function prioBadge(p) {
  if (!p.priority || (!isAdmin() && finished(p))) return "";
  const tip = t(`prio${p.priority}`) + (isAdmin() && p.watch_pct != null ? ` · ${t("watched")} ${p.watch_pct}%` : "");
  return `<button type="button" class="prio p${p.priority}" data-prio="${esc(tip)}" title="${esc(tip)}">${p.priority}</button>`;
}
function personCard(p) {
  const logs = logsFor(p);
  const prog = ["in_progress", "stopped", "partial"].includes(p.main_status) ? ` · ${p.main_progress}%` : "";
  const canMsg = p.action !== "do_not_contact";
  const tags = [...new Set([...(p.tags || []), ...logs.filter((l) => l._pending).flatMap((l) => String(l.tags || "").split(",").filter(Boolean))])];
  const comp = p.compliance ? `<span class="b ${p.compliance === "full" ? "ok" : "info"} strong">${t(p.compliance)}</span>` : "";
  const mainB = p.compliance === "full" ? "" : badge(t("main"), p.main_status, prog);   // full compliance already says it
  const lw = lateWave(p);
  const lateB = lw ? `<span class="b late">⚠ ${t("lateTag").replace("{n}", daysSince(p[`${lw}_due`]))}</span>` : "";
  const newNo = p.old_phone ? ` <span class="b info" title="${esc(p.old_phone)}">${t("newNumber")}</span>` : "";
  const pairB = p.pair_login ? `<span class="b info strong">${esc(t("inPair").replace("{code}", p.enumerator))}</span>` : "";
  const hpB = !p.hp ? "" : `<span class="b hot">🔥 ${esc(p.hp === "fu2_closing"
    ? t("hpClosing").replace("{n}", Math.max(0, -daysSince(p.fu4_due))) : t("hpMissed"))}</span>`;
  return `<article class="card ${p.call_today && !contactedToday(p) ? "today" : ""} ${lw ? "late" : ""} ${p.hp ? "hot" : ""}">
    <div class="row1"><span class="nm">${prioBadge(p)}${esc(p.name) || "—"}</span>
      <span class="meta">${p.pid} · ${p.phone}${newNo}${isAdmin() ? " · " + p.enumerator : ""}</span></div>
    <div class="badges">${hpB}${pairB}${lateB}${comp}${mainB}${fuBadge(p, "fu2", t("w2"))}${fuBadge(p, "fu4", t("w4"))}
      ${payBadge(t("pay2"), p.pay2)}${payBadge(t("pay4"), p.pay4)}
</div>
    <div class="act">➜ <b>${ACTION[lang][p.action] || p.action}</b>${p.next_call ? ` · ${t("nextCallShort")}: ${p.next_call}` : ""}</div>
    ${tags.length ? `<div class="tagline">${tags.map((g) => `<span class="tg">${esc(lbl(TAGS.find((x) => x[0] === g) || [g, g, g]))}</span>`).join("")}</div>` : ""}
    <div class="btns">
      <a class="btn" href="tel:${p.phone}">📞 ${t("call")}</a>
      <a class="btn" ${canMsg ? `href="${waLink(p)}" target="_blank" rel="noopener"` : 'aria-disabled="true"'}>💬 ${t("wa")}</a>
      <a class="btn" ${canMsg ? `href="${esc(smsLink(p))}"` : 'aria-disabled="true"'}>✉️ ${t("sms")}</a>
      ${p.pair_login                            // the Apps Script accepts a call only from the person's own login
        ? `<span class="btn primary" aria-disabled="true">✎ ${esc(t("logInPair").replace("{code}", p.enumerator))}</span>`
        : `<button class="btn primary" data-log="${p.pid}">✎ ${t("log")}</button>`}
    </div>
    <details class="hist"><summary>${t("history")} (${logs.length})</summary>${histList(logs)}</details></article>`;
}
/* the notes an enumerator wrote in the history, e.g. a corrected account number or account title (PAY reads them) */
const enuNotes = (p) => logsFor(p).filter((l) => l.note && !String(l.outcome).startsWith("paid"));
function payCard(p) {
  const logs = logsFor(p);         // the whole history, as the person's enumerator sees it (team request, 8 Dec)
  const nNotes = enuNotes(p).length;
  const block = (w, label, doneDate) => {
    const pay = p[w];
    if (pay.status === "not_due") return "";
    const head = `<b>${label} — ${t("pkr")} ${esc(pay.amount)}</b> · ${t("completed")} ${esc(doneDate)}`;
    return pay.status === "paid"
      ? `<div class="paybox ok">${head}<br>${t("paid")} ✓ ${esc(pay.date)} · ${esc(pay.method)} ${esc(pay.number)} · ${esc(pay.ref)}</div>`
      : `<div class="paybox due">${head}<br>${esc(pay.method || "—")} · <span class="num">${esc(pay.number)}</span>
         <button class="btn primary sm" data-pay="${p.pid}|${w}">✓ ${t("markPaid")}</button></div>`;
  };
  return `<article class="card ${payDue(p) ? "today" : ""}">
    <div class="row1"><span class="nm">${esc(p.name) || "—"}</span><span class="meta">${p.pid} · ${p.phone} · ${p.enumerator}</span></div>
    ${[["pay2", t("pay2"), p.fu2_date], ["pay4", t("pay4"), p.fu4_date]]     // a payment still due above a paid one
      .sort((a, b) => (p[a[0]].status === "due" ? 0 : 1) - (p[b[0]].status === "due" ? 0 : 1)).map((x) => block(...x)).join("")}
    <details class="hist"><summary>${t("history")} (${logs.length})${nNotes ? ` · <b>📝 ${nNotes} ${t("notes")}</b>` : ""}</summary>${histList(logs)}</details></article>`;
}

/* ---------------------------------------------------------------- call-log dialog */
function openLog(pid) {
  current = D.people.find((p) => p.pid === pid);
  $("#logTitle").textContent = `${current.name || "—"} · ${current.pid}`;
  $("#logSub").textContent = ACTION[lang][current.action] || "";
  const group = (el, opts) => {
    el.innerHTML = opts.map((o) => `<button type="button" class="chip" data-v="${o[0]}">${lbl(o)}</button>`).join("");
    el.querySelectorAll(".chip").forEach((c) => c.onclick = () => {      // one per group, tap again to clear
      const on = c.classList.contains("on");
      el.querySelectorAll(".chip").forEach((x) => x.classList.remove("on"));
      if (!on) c.classList.add("on");
    });
  };
  group($("#waPick"), WA_OPTS);
  group($("#callPick"), CALL_OPTS);
  $("#tagPick").innerHTML = TAGS.map((r) => `<button type="button" class="chip" data-tag="${r[0]}">${lbl(r)}</button>`).join("");
  $("#tagPick").querySelectorAll(".chip").forEach((c) => c.onclick = () => c.classList.toggle("on"));
  $("#nextCall").value = ""; $("#note").value = "";
  $("#logDlg").showModal();
}
$("#logForm").addEventListener("submit", async (e) => {
  if (e.submitter && e.submitter.value !== "save") return;
  const picked = [...document.querySelectorAll("#waPick .chip.on, #callPick .chip.on")].map((c) => c.dataset.v);
  if (!picked.length) { e.preventDefault(); toast(t("pickOne")); return; }
  await record(current, {
    action: current.action, outcome: picked.join("+"),
    tags: [...$("#tagPick").querySelectorAll(".chip.on")].map((c) => c.dataset.tag).join(","),
    note: $("#note").value.trim().slice(0, 300), next_call: $("#nextCall").value,
  }, t("savedOnline"));
});

/* ---------------------------------------------------------------- payment dialog (PAY login) */
function openPay(pid, w) {
  payCurrent = { p: D.people.find((x) => x.pid === pid), w };
  const pay = payCurrent.p[w];
  $("#payTitle").textContent = `${payCurrent.p.name || "—"} · ${pid} · ${w === "pay2" ? t("pay2") : t("pay4")}`;
  $("#payMethod").value = pay.method || "JazzCash";
  $("#payNumber").value = pay.number || payCurrent.p.phone;
  $("#payAmount").value = pay.amount;
  $("#payRef").value = ""; $("#payNote").value = "";
  $("#payDlg").showModal();
}
$("#payForm").addEventListener("submit", async (e) => {
  if (e.submitter && e.submitter.value !== "save") return;
  if (!$("#payRef").value.trim()) { e.preventDefault(); toast(t("needRef")); return; }
  const { p, w } = payCurrent;
  await record(p, {
    action: "payment", outcome: w === "pay2" ? "paid_fu2" : "paid_fu4",
    amount: $("#payAmount").value, method: $("#payMethod").value, pay_number: $("#payNumber").value.trim(),
    reference: $("#payRef").value.trim().slice(0, 60), note: $("#payNote").value.trim().slice(0, 300),
  }, t("savedPay"));
});
function toast(m) { const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => el.hidden = true, 3000); }

/* ---------------------------------------------------------------- exports */
function download(name, rows) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportCsv() {
  const cols = ["pid", "enumerator", "name", "phone", "district", "province", "main_status", "main_progress", "main_done",
    "compliance", "priority", "fu2_status", "fu2_progress", "fu2_due", "fu4_status", "fu4_progress", "fu4_due", "action", "next_call", "n_calls"];
  download(`${D.code}_${(compTag() || ["list"])[0]}_${today()}.csv`, [[...cols, "pay_2week", "pay_4week"],
    ...filtered().map((p) => [...cols.map((c) => p[c]), (p.pay2 || {}).status, (p.pay4 || {}).status])]);
}
function exportPay() {
  const head = ["participant_id", "name", "wave", "amount_pkr", "method", "account_number", "survey_completed", "status",
    "paid_date", "reference", "enumerator", "enumerator_notes"];
  const rows = [];
  for (const p of filtered()) for (const [w, label, d] of [["pay2", "2-week", p.fu2_date], ["pay4", "4-week", p.fu4_date]]) {
    const pay = p[w];
    if (pay.status === "not_due") continue;
    if (filter === "paydue" && pay.status !== "due") continue;
    if (filter === "pay2due" && w !== "pay2") continue;
    if (filter === "pay4due" && w !== "pay4") continue;
    const notes = enuNotes(p).map((l) => `${normDay(l.day || l.time)} ${l.enumerator}: ${String(l.note).replace(/\s+/g, " ").trim()}`);
    rows.push([p.pid, p.name, label, pay.amount, pay.method, pay.number, d, pay.status, pay.date, pay.ref, p.enumerator,
      notes.join(" | ")]);
  }
  download(`payments_${filter}_${today()}.csv`, [head, ...rows]);
}
function exportLogs() {
  const cols = ["log_id", "time", "enumerator", "owner", "participant_id", "action", "outcome", "tags", "note", "next_call",
    "amount", "method", "pay_number", "reference"];
  download(`call_log_${D.code}_${today()}.csv`, [cols, ...pending().filter((l) => !l._sent).map((l) => cols.map((c) => l[c]))]);
}

/* ---------------------------------------------------------------- start */
applyLang();
(() => { try { const a = JSON.parse(store.get("ss_auth") || "null"); if (a) { codeSel.value = a.code; login(a.code, a.pass, true); } } catch (e) {} })();
