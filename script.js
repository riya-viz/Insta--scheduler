/* ===========================================================
   Insta Scheduler — plain JS, no build step.
   Data lives in localStorage under "posts".
   =========================================================== */

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let posts = [];
try { posts = JSON.parse(localStorage.getItem('posts') || '[]'); } catch (e) { posts = []; }

/* Videos are big. localStorage holds roughly 5 MB, so if a save fails we keep
   the post and drop the heavy file rather than losing the whole queue. */
function save() {
  try {
    localStorage.setItem('posts', JSON.stringify(posts));
    return true;
  } catch (e) {
    const heavy = posts.filter(p => p.src);
    if (!heavy.length) { toast('Could not save — browser storage is full'); return false; }
    heavy.forEach(p => { if (p.kind !== 'photo') { p.src = ''; p.dropped = true; } });
    try {
      localStorage.setItem('posts', JSON.stringify(posts));
      toast('Saved, but the video file was too large to keep in the browser');
      return true;
    } catch (e2) {
      posts.forEach(p => { p.src = ''; p.dropped = true; });
      try { localStorage.setItem('posts', JSON.stringify(posts)); } catch (e3) {}
      toast('Saved captions only — media was too large for browser storage');
      return false;
    }
  }
}

let tone = 'story';
let kind = 'photo';                          // photo | video | reel
let media = { src: '', type: '', name: '' }; // data URL of the chosen file
let calMonth = new Date();

const KINDS = {
  photo: { accept: 'image/*', label: 'Photo', pick: 'Choose an image', reel: false },
  video: { accept: 'video/*', label: 'Video', pick: 'Choose a video', reel: false },
  reel:  { accept: 'video/*', label: 'Reel video', pick: 'Choose a vertical video', reel: true }
};

/* ---------- caption writer ----------
   Five drafts per click, each 50-100 words. Swap these arrays for a real
   model call later: keep the {t} placeholder and nothing else changes.      */
const lines = {
  story: [
    "Spent the whole evening on {t} and almost scrapped it twice. The first version was fine. Fine is the problem, because fine gets scrolled past without anyone noticing it existed. So I pulled it apart at midnight, kept the one piece I actually liked, and rebuilt everything else around it. What you are seeing is version six. Nobody ever sees versions one through five, which is probably why this work looks easier from the outside than it is.",
    "Three months ago {t} felt completely out of reach. I used to watch other people do it and quietly decide I was just not that kind of person. Turns out I had simply not done it badly enough times yet. Today it took under an hour and I did not open a single tutorial. Nothing magic happened in between. I kept showing up on the days it was boring. If you are in the boring part right now, stay there a little longer.",
    "Here is the part of {t} that nobody posts: the forty minutes I sat staring at the screen with no idea what I was doing. I made three bad decisions, undid every one of them, and ended up roughly where I started. Then one small thing clicked and the rest took twenty minutes. That is the real ratio. Most of this work is sitting with the confusion long enough for it to turn into something.",
    "{t} was supposed to be a quick experiment. It is now the thing I am most proud of this month. I did not plan it, nobody asked for it, and it almost did not happen because I nearly went to bed instead. There is a lesson buried in there about how the best ideas usually show up disguised as a distraction. Write down the small ones you get late at night. One of them is going to be worth something.",
    "I used to think people who were good at {t} were born with something I did not have. Then I started counting. Hundreds of attempts, most of them deleted, almost none of them shared with anyone. That is the whole secret and it is deeply unglamorous. This one took four tries. The next will probably take six. I stopped waiting to feel ready and started counting reps instead, and that changed more than any tip ever did."
  ],
  punchy: [
    "{t}. That is the whole post. No build-up, no three-part story, no asking you to comment a word so a link can be sent to you. If it is good it should hold on its own. Watch it twice if you want the details, because there is a lot hidden in the second half that most people miss the first time through. Then go and make something today instead of saving this and forgetting it exists.",
    "Stop scrolling. {t}, in under ten seconds. I timed it. Most people make this twice as complicated as it needs to be, add five steps nobody asked for, and then wonder why they never finish anything they start. Strip it back to one idea. One idea done properly beats five ideas done halfway, every single time, and it takes a fraction of the effort. Try it on your next one.",
    "This is {t} done right. Not perfect. Right. There is a difference, and chasing the first one will stop you ever shipping the second. I gave this an hour, called it finished, and moved on with my day. Six months ago the same thing would have taken me a week and still would not be posted anywhere. Speed is a skill. You build it by finishing things, not by planning them.",
    "{t}. One hour. Would have been a full day last year. Nothing changed except that I stopped redoing the opening ten seconds over and over again. The opening is not where the work is. Finish the whole thing first, then go back to it. You will be surprised how much of what you were agonising over stops mattering once the rest of it actually exists.",
    "No tutorial. No preset. No ten-step process you have to buy. Just {t} and a lot of deleting. The deleting is the part people leave out when they explain how they did it. Every good version of anything is what was left over after cutting what did not work. If you are stuck right now, you probably do not need to add something. You need to take something out."
  ],
  teaching: [
    "Something I wish someone had told me about {t}: start before it is ready and fix it on the way. I lost about a year waiting to feel qualified, and nobody was ever going to hand me that feeling. Here is what actually works. Pick the smallest version of the idea, finish it badly, then make the next one slightly better. Three rounds of that beats a month of research, every time.",
    "How {t} actually works, in three parts. First, decide what the single point is before you touch anything, and if you cannot say it in one sentence then it is not ready yet. Second, build everything to serve that point and cut whatever does not. Third, show it to someone who will be honest with you. Most people skip the first step, which is exactly why the third one hurts so much.",
    "Most people get {t} wrong at the very first step, and it is not the step you are thinking of. It is not the tools and it is not the technique. It is starting with what you want to make instead of who it is for. Flip the order. Decide who should care, then work backwards from there. The choices get easier, the second-guessing stops, and the thing you make is finally about something.",
    "Three mistakes I made with {t} so that you do not have to. One, I copied people whose situation looked nothing like mine and then wondered why none of it worked. Two, I kept adding instead of cutting, because adding feels like progress while cutting feels like loss. Three, I compared my first week to someone else's third year. Fixing that last one helped more than fixing the other two combined.",
    "If you are learning {t} right now, here is the shortcut nobody sells you. Do it badly, on purpose, ten times in a row. Not to get good, but to get the fear out of the way first. The skill arrives later and it arrives much faster once the blank screen has stopped frightening you. I spent months reading about this before doing any of it, and that reading taught me less than the first week of actually trying."
  ],
  playful: [
    "POV: you promised yourself an early night, and then {t} happened. It is now 1am. There are nineteen tabs open. I have renamed the same file four separate times. At no point did anyone ask me to do any of this, and at no point did I seriously consider stopping. If you have ever looked up and found the entire evening gone, we are the same kind of unwell and I would like us to be friends about it.",
    "Me, explaining {t} to anyone who makes eye contact with me for longer than two seconds. My family has heard this speech. The person at the counter has heard this speech. Not one of them has asked a single follow-up question and it has not slowed me down even slightly. Tag someone who has been subjected to your version of this. We should probably start a support group for the people around us.",
    "{t} said it would take ten minutes. {t} lied. Four hours later I have exactly one usable second and an entirely new personality. I would like to formally apologise to everyone who messaged me today, because I was not ignoring you, I was fighting for my life over a detail nobody will ever consciously notice. And yes, I would absolutely do the whole thing again tomorrow.",
    "Nobody: absolutely nobody: me at 2am redoing {t} for the fifth time because something about it felt half a second off. The worst part is that I was right. The second worst part is that I will never be able to explain to another human being why it mattered so much. If you know, you know. If you do not, please carry on enjoying your normal and well-adjusted life.",
    "Current status: completely convinced {t} is the best thing I have ever made. Status in four hours: convinced it is unwatchable and should be deleted. Status tomorrow morning: fine, actually. This cycle runs every single time without fail, so I have stopped trusting my own opinion within the first day of finishing anything. Post it anyway. Your judgement at 1am is not the one worth listening to."
  ]
};
const tags = {
  story: '#behindthescenes #creatorlife #makingof',
  punchy: '#reels #contentcreator #viral',
  teaching: '#tipsandtricks #learnwithme #creatortips',
  playful: '#relatable #creatorhumor #reelitfeelit'
};

const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length;

function writeCaption() {
  const topic = $('topic').value.trim();
  if (!topic) { toast('Add a topic first'); $('topic').focus(); return; }

  const drafts = lines[tone].map(t => t.replaceAll('{t}', topic) + '\n\n' + tags[tone]);
  const list = $('optList');

  list.innerHTML = drafts.map((d, i) => `
    <button class="opt" data-i="${i}">
      <span class="opt-meta"><span>Draft ${i + 1} &middot; ${wordCount(d.split('\n\n')[0])} words</span>
      <span class="use">Use this</span></span>
      <p>${escapeHtml(d.split('\n\n')[0])}</p>
    </button>`).join('');

  $('options').hidden = false;
  if (!reduced) [...list.children].forEach((el, i) => {
    el.classList.add('in');
    el.style.animationDelay = (i * 45) + 'ms';
  });

  list.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    list.querySelectorAll('.opt').forEach(o => o.classList.toggle('is-picked', o === b));
    typeIn(drafts[Number(b.dataset.i)]);
  });
}

/* fills the caption box, typing it out so the change is visible */
function typeIn(text) {
  const box = $('caption');
  if (reduced) { box.value = text; sync(); return; }
  box.value = '';
  let i = 0;
  clearInterval(typeIn.tick);
  typeIn.tick = setInterval(() => {
    i = Math.min(text.length, i + 7);
    box.value = text.slice(0, i);
    sync();
    if (i >= text.length) clearInterval(typeIn.tick);
  }, 16);
}

/* ---------- live preview ---------- */
function sync() {
  const text = $('caption').value;
  $('pvCaption').textContent = text || 'Start typing and watch it land here.';
  $('meter').textContent = `${text.length} / 2200`;
  $('pvWhen').textContent = ($('date').value && $('time').value)
    ? niceDate($('date').value) + ', ' + niceTime($('time').value)
    : 'draft';
}

function setKind(next) {
  kind = next;
  const k = KINDS[kind];
  $('file').accept = k.accept;
  $('mediaLabel').textContent = k.label;
  $('shot').classList.toggle('reel', k.reel);

  // a photo and a video are different files, so clear the old one on a switch
  const wasVideo = media.type.startsWith('video');
  if (media.src && wasVideo !== (kind !== 'photo')) clearMedia();
  else if (!media.src) {
    $('dropText').textContent = k.pick;
    $('shot').innerHTML = `<span class="shot-empty">Your ${kind === 'photo' ? 'photo' : 'video'} lands here</span>`;
  }
}

function clearMedia() {
  media = { src: '', type: '', name: '' };
  $('shot').innerHTML = `<span class="shot-empty">Your ${kind === 'photo' ? 'photo' : 'video'} lands here</span>`;
  $('shot').style.backgroundImage = '';
  $('dropText').textContent = KINDS[kind].pick;
}

function setMedia(src, name, type) {
  media = { src, name, type };
  const shot = $('shot');
  shot.style.backgroundImage = '';
  shot.innerHTML = type.startsWith('video')
    ? `<video src="${src}" autoplay muted loop playsinline></video>`
    : `<img src="${src}" alt="">`;
  $('dropText').textContent = name + ' — click to replace';
}

/* ---------- scheduling ---------- */
function schedule() {
  const caption = $('caption').value.trim();
  const date = $('date').value, time = $('time').value;
  if (!caption) { toast('Write a caption first'); $('caption').focus(); return; }
  if (!date || !time) { toast('Pick a date and time'); return; }

  posts.push({ id: Date.now(), caption, date, time, kind, src: media.src, type: media.type });
  posts.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const ok = save();

  $('caption').value = '';
  $('topic').value = '';
  $('options').hidden = true;
  clearMedia();
  sync();
  renderQueue();
  renderCal();
  if (ok) toast('Scheduled for ' + niceDate(date) + ', ' + niceTime(time));
}

function remove(id, el) {
  el.classList.add('leave');
  const done = () => { posts = posts.filter(p => p.id !== id); save(); renderQueue(); renderCal(); };
  reduced ? done() : setTimeout(done, 220);
}

/* ---------- renders ---------- */
function thumbFor(p) {
  if (p.src && (p.type || '').startsWith('video'))
    return `<div class="thumb"><video src="${p.src}" muted playsinline preload="metadata"></video><span class="play"></span></div>`;
  if (p.src)
    return `<div class="thumb" style="background-image:url(${p.src})"></div>`;
  return `<div class="thumb">${p.kind !== 'photo' ? '<span class="play"></span>' : ''}</div>`;
}

function renderQueue(filterDate) {
  const box = $('queue');
  const list = filterDate ? posts.filter(p => p.date === filterDate) : posts;
  $('railCount').textContent = posts.length;

  $('queueSub').textContent = !posts.length
    ? 'Nothing scheduled yet. Write something in Compose.'
    : filterDate
      ? `${list.length} post${list.length === 1 ? '' : 's'} on ${niceDate(filterDate)}. Switch to Calendar to clear the filter.`
      : `${posts.length} post${posts.length === 1 ? '' : 's'} waiting. The orange one goes out next.`;

  if (!list.length) { box.innerHTML = '<p class="empty">Nothing here.</p>'; return; }

  box.innerHTML = list.map((p, i) => `
    <article class="card ${i === 0 && !filterDate ? 'next' : ''}">
      ${thumbFor(p)}
      <div class="card-body">
        <div class="card-when">
          <b>${niceDate(p.date)}</b> ${niceTime(p.time)}
          <span class="kind">${p.kind === 'reel' ? 'Reel' : p.kind === 'video' ? 'Video' : 'Photo'}</span>
          ${i === 0 && !filterDate ? '<span class="tag">next up</span>' : ''}
        </div>
        <p class="card-text">${escapeHtml(p.caption)}</p>
      </div>
      <button class="kill" data-id="${p.id}">Remove</button>
    </article>`).join('');

  if (!reduced) [...box.children].forEach((el, i) => {
    el.classList.add('enter');
    el.style.animationDelay = (i * 35) + 'ms';
  });

  box.querySelectorAll('.kill').forEach(b =>
    b.onclick = () => remove(Number(b.dataset.id), b.closest('.card')));
}

function renderCal() {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  $('calTitle').textContent = calMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const first = new Date(y, m, 1).getDay();
  const lead = (first + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const todayKey = key(new Date());

  let html = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    .map(d => `<div class="dow">${d}</div>`).join('');
  html += '<div class="day blank"></div>'.repeat(lead);

  for (let d = 1; d <= days; d++) {
    const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const has = posts.some(p => p.date === k);
    html += `<button class="day ${has ? 'has' : ''} ${k === todayKey ? 'today' : ''}" data-date="${k}">
      ${d}${has ? '<span class="dot"></span>' : ''}</button>`;
  }
  $('cal').innerHTML = html;

  $('cal').querySelectorAll('.day[data-date]').forEach(b => b.onclick = () => {
    renderQueue(b.dataset.date);
    show('queue');
  });
}

/* ---------- helpers ---------- */
const key = (d) => d.toISOString().slice(0, 10);
const niceDate = (s) => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
function niceTime(t) {
  const [h, mi] = t.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  return `${((h + 11) % 12) + 1}:${String(mi).padStart(2, '0')} ${ap}`;
}
const escapeHtml = (s) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2800);
}

function show(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('is-on', v.id === 'view-' + view));
  document.querySelectorAll('.rail-btn').forEach(b => b.classList.toggle('is-active', b.dataset.view === view));
  if (view === 'compose' && !reduced) {
    const ph = $('phone');
    ph.classList.remove('develop');
    void ph.offsetWidth;
    ph.classList.add('develop');
  }
}

/* ---------- wiring ---------- */
document.querySelectorAll('.rail-btn').forEach(b => b.onclick = () => {
  if (b.dataset.view === 'queue') renderQueue();
  show(b.dataset.view);
});

$('tones').onclick = (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  $('tones').querySelectorAll('.chip').forEach(c => c.classList.toggle('is-on', c === chip));
  tone = chip.dataset.tone;
};

$('kinds').onclick = (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  $('kinds').querySelectorAll('.chip').forEach(c => c.classList.toggle('is-on', c === chip));
  setKind(chip.dataset.kind);
};

$('write').onclick = writeCaption;
$('schedule').onclick = schedule;
$('caption').oninput = sync;
$('date').onchange = sync;
$('time').onchange = sync;

$('drop').onclick = () => $('file').click();
$('drop').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } };
$('file').onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 25 * 1024 * 1024) toast('Large file — it may not fit in browser storage');
  const r = new FileReader();
  r.onload = () => setMedia(r.result, f.name, f.type);
  r.readAsDataURL(f);
};

$('prevM').onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); renderCal(); };
$('nextM').onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); renderCal(); };

/* ---------- start ---------- */
$('date').value = key(new Date());
setKind('photo');
sync();
renderQueue();
renderCal();
if (!reduced) $('phone').classList.add('develop');