import '@fontsource-variable/outfit';
import '@fontsource-variable/instrument-sans';
import './style.css';

import arrow from '@phosphor-icons/core/assets/regular/arrow-right.svg?raw';
import arrowLeft from '@phosphor-icons/core/assets/regular/arrow-left.svg?raw';
import check from '@phosphor-icons/core/assets/regular/check.svg?raw';
import sound from '@phosphor-icons/core/assets/regular/speaker-high.svg?raw';
import play from '@phosphor-icons/core/assets/fill/play-fill.svg?raw';
import whatsapp from '@phosphor-icons/core/assets/regular/whatsapp-logo.svg?raw';
import waBrand from 'simple-icons/icons/whatsapp.svg?raw';
import lock from '@phosphor-icons/core/assets/regular/lock-simple.svg?raw';
import youtube from 'simple-icons/icons/youtube.svg?raw';
import instagram from 'simple-icons/icons/instagram.svg?raw';
import xLogo from 'simple-icons/icons/x.svg?raw';
// LinkedIn's mark is no longer shipped by simple-icons
const linkedin = '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>';

/* ===== Settings you can edit ===== */
// Every WhatsApp button opens a chat with the Daleel team. Each button sends its own first message.
const WHATSAPP_NUMBER = '971501305942'; // international format, digits only
const DEMO_TEXT = "Hi Daleel, I'd like to see a demo for my agency.";
const HIRE_TEXT = "Hi Daleel, I'd like to hire Daleel for my agency.";
const TALK_TEXT = 'Hi Daleel, I have a question.';
const CALL_TEXT = "Hi Daleel, I'd like a 15-minute video call to see Daleel live.";
const TEAM_HOURS = { days: [1, 2, 3, 4, 5], from: 9, to: 19 }; // Dubai time, Monday = 1: when "Online now" shows
// Free month: where the form's answers are saved. Web app address of server/lead-intake.gs (Google Apps Script),
// which writes to the "Free month requests" tab of the team's Google Sheet.
const LEAD_URL = 'https://script.google.com/macros/s/AKfycbz3jkVdYQCOlKB8p1cnV6ttgr8PEnA6J41hh5JkrOtmxs0KsM-baO0SfJi8w5DZK70/exec';
// Card step: Stripe publishable key (pk_test_… while testing, pk_live_… in production). It is public by design.
// Empty: no card step, the request is saved and the team sends the payment details on WhatsApp.
// The secret key never goes here: it lives in the Google script's properties (see server/lead-intake.gs).
const STRIPE_PK = '';
const GA4_ID = 'G-LM3SLQHJ9M'; // Google Analytics property that counts the conversion
const PRICE_USER = 1000; // AED per user per month, shown in the start form (the amount charged is the Stripe price)
const PRICE_LIST = 30000;
const PRICE_CASE = 18000;
/* ================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const aed = (n) => `AED ${fmt(n)}`;
window.dataLayer = window.dataLayer || [];
const track = (event, data) => window.dataLayer.push({ event, ...data });

/* icons (Phosphor) */
const ICONS = { arrow, 'arrow-left': arrowLeft, check, sound, play, whatsapp, lock, 'wa-brand': waBrand, linkedin, youtube, instagram, x: xLogo };
$$('[data-icon]').forEach((el) => {
  el.innerHTML = ICONS[el.dataset.icon] || '';
  el.setAttribute('aria-hidden', 'true');
  el.classList.add('ic');
});

/* WhatsApp links */
const wa = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
$$('.js-hire').forEach((a) => { a.href = wa(HIRE_TEXT); });
$$('.js-wa').forEach((a) => { a.href = wa(DEMO_TEXT); });
$$('.js-talk').forEach((a) => { a.href = wa(TALK_TEXT); });
$$('.js-videocall').forEach((a) => { a.href = wa(CALL_TEXT); });

/* Before a WhatsApp chat opens, a small window asks for the agency's name and puts it in the message.
   It catches every link to the Daleel number, on the three pages. The contact is only counted when the person
   confirms with "Send on WhatsApp": opening the window is not a contact. */
(() => {
  const KEEP = 'daleel_agency'; // the agency name, kept for the visit so it is typed once
  const isDaleelChat = (a) => {
    const href = a.getAttribute('href') || '';
    return /wa\.me\/|whatsapp\.com\/send|^whatsapp:/.test(href) && href.includes(WHATSAPP_NUMBER) && a.id !== 'sendwa' && !a.classList.contains('wa-send');
  };
  const textOf = (href) => new URLSearchParams(href.split('?')[1] || '').get('text') || TALK_TEXT;
  const withText = (href, text) => {
    const [base, query] = href.split('?');
    const q = new URLSearchParams(query || '');
    q.set('text', text);
    return `${base}?${q.toString().replace(/\+/g, '%20')}`;
  };
  // "Hi Daleel, I'd like a demo." -> "Hi Daleel, I'm with Betterhomes. I'd like a demo."
  const personalise = (text, agency) => {
    const m = text.match(/^(Hi Daleel(?: team)?[,!])\s*/);
    const rest = m ? text.slice(m[0].length) : text;
    return `${m ? m[1] : 'Hi Daleel,'} I'm with ${agency}. ${rest.charAt(0).toUpperCase()}${rest.slice(1)}`;
  };

  const box = document.createElement('dialog');
  box.className = 'wa-ask';
  box.setAttribute('aria-labelledby', 'wa-ask-h');
  box.innerHTML = `
    <form class="wa-ask-in" method="dialog" novalidate>
      <div class="wa-ask-top">
        <h2 id="wa-ask-h">One detail before we chat</h2>
        <button class="round terms-x" type="button" data-close aria-label="Close"><span></span><span></span></button>
      </div>
      <label class="fld" for="waAgency"><span>Your real estate agency</span>
        <input id="waAgency" type="text" autocomplete="organization" placeholder="Agency name" maxlength="80" required></label>
      <p class="error" role="alert" hidden>Please enter the name of your agency.</p>
      <div class="wa-bubble" aria-live="polite"><p></p><span>Your message</span></div>
      <a class="btn btn-wa btn-lg btn-wide wa-send" target="_blank" rel="noopener"><i class="ic" aria-hidden="true">${ICONS['wa-brand']}</i>Send on WhatsApp</a>
    </form>`;
  document.body.append(box);
  const field = $('#waAgency', box), err = $('.error', box), bubble = $('.wa-bubble p', box), go = $('.wa-send', box);
  let current = null; // { href, text, section, label }

  const esc = (t) => t.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const paint = () => {
    if (!current) return;
    const agency = field.value.trim().replace(/\s+/g, ' ');
    const ok = agency.length >= 2;
    const shown = personalise(current.text, ok ? agency : '\u0000');
    bubble.innerHTML = esc(shown).replace('\u0000', '<mark>your agency</mark>').replace(ok ? esc(agency) : '\u0001', `<mark class="set">${esc(agency)}</mark>`);
    go.href = ok ? withText(current.href, personalise(current.text, agency)) : '#';
    go.setAttribute('aria-disabled', ok ? 'false' : 'true');
    go.classList.toggle('is-off', !ok);
    if (ok) err.hidden = true;
    return ok;
  };
  const open = (a) => {
    const href = a.getAttribute('href');
    const section = a.closest('section, footer, header, .dock, .sheet, dialog');
    current = { href, text: textOf(href), section: section ? (section.id || section.className.split(' ')[0]) : 'page', label: (a.getAttribute('aria-label') || a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60) };
    go.dataset.section = current.section;
    go.dataset.label = current.label;
    try { if (!field.value) field.value = sessionStorage.getItem(KEEP) || ''; } catch { /* private mode */ }
    err.hidden = true;
    paint();
    if (box.showModal) box.showModal(); else box.setAttribute('open', '');
    field.focus();
    track('whatsapp_cta_click', { section: current.section, label: current.label }); // intent only, not a contact
  };
  const close = () => { if (box.open) box.close(); };

  // every link to the Daleel number opens the window instead of WhatsApp
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a');
    if (!a || !isDaleelChat(a)) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // nothing else may count this click as a contact: not the page's tracking, not a later listener
    open(a);
  }, true);

  field.addEventListener('input', paint);
  $('[data-close]', box).addEventListener('click', close);
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  $('form', box).addEventListener('submit', (e) => { e.preventDefault(); go.click(); }); // Enter in the field
  // the confirmed send: this is the contact
  go.addEventListener('click', (e) => {
    if (!paint()) { e.preventDefault(); err.hidden = false; field.focus(); return; }
    const agency = field.value.trim().replace(/\s+/g, ' ');
    try { sessionStorage.setItem(KEEP, agency); } catch { /* private mode */ }
    const co = $('#coName');
    if (co && !co.value) co.value = agency; // the start form asks for the same name
    track('whatsapp_message_sent', { section: current.section, label: current.label });
    // the agents' page has its own events, read by Tag Manager
    if (document.body.classList.contains('page-agent')) track(/video call/i.test(current.text) ? 'team_call_requested' : 'team_chat_clicked', { from: current.section });
    setTimeout(close, 150);
  });
})();

/* live demo section: team availability, and the call card (clip plays while on screen, the timer runs) */
if (!document.body.classList.contains('page-agent') && $('.tvc')) {
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const status = () => {
    const d = new Date(Date.now() + 4 * 3600e3); // Dubai is UTC+4
    const day = d.getUTCDay() || 7, h = d.getUTCHours() + d.getUTCMinutes() / 60;
    const work = (x) => TEAM_HOURS.days.includes(x);
    const from = `${String(TEAM_HOURS.from).padStart(2, '0')}:00`;
    if (work(day) && h >= TEAM_HOURS.from && h < TEAM_HOURS.to) return { on: true, text: 'Online now · we reply in minutes' };
    if (work(day) && h < TEAM_HOURS.from) return { on: false, text: `We reply today from ${from} (Dubai time)` };
    for (let k = 1; k <= 7; k++) {
      const x = ((day - 1 + k) % 7) + 1;
      if (work(x)) return { on: false, text: `We reply ${k === 1 ? 'tomorrow' : `on ${DAYS[x % 7]}`} from ${from} (Dubai time)` };
    }
    return { on: false, text: 'We reply as soon as we can' };
  };
  const paintStatus = () => {
    const st = status();
    $$('.js-status').forEach((el) => { el.classList.toggle('on', st.on); $('span', el).textContent = st.text; });
  };
  paintStatus();
  setInterval(paintStatus, 60000);
  const clip = $('#tvc-video'), clock = $('#tvc-t');
  let onScreen = false, sec = 0;
  new IntersectionObserver((es) => {
    onScreen = es[0].isIntersecting;
    if (reduce) return;
    if (onScreen) clip.play().catch(() => {}); else clip.pause();
  }, { threshold: 0.2 }).observe(clip);
  if (!reduce) setInterval(() => {
    if (!onScreen) return;
    sec += 1;
    clock.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }, 1000);
}


/* marketing analytics: the same dataLayer events as the live daleel.io, so the tags in the
   Google Tag Manager container (Google Analytics, TikTok, Meta) keep firing on the same triggers.
   The agents' page sends its own set from odysseus.js. */
if (!document.body.classList.contains('page-agent')) {
  const sec = (el) => { const x = el.closest('section, footer, header, .dock, .sheet'); return x ? (x.id || x.className.split(' ')[0] || x.tagName.toLowerCase()) : 'page'; };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  track('page_ready', { page: 'product', viewport: innerWidth < 720 ? 'mobile' : innerWidth < 1100 ? 'tablet' : 'desktop' });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a, button');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (a.matches('.navlinks a, .sheet nav a')) track('nav_click', { target: href });
    else if (a.classList.contains('btn')) track('cta_click', { label: label(a), section: sec(a), href });
    if (a.classList.contains('js-hire')) track('hire_click', { section: sec(a), label: label(a) });
    if (a.classList.contains('js-wa')) track('whatsapp_cta_click', { section: sec(a), label: label(a) });
    if (/^https?:/.test(href) && !href.includes(location.hostname)) {
      const h = new URL(href).hostname;
      const toWa = h.includes('whatsapp') || h.includes('wa.me');
      track(toWa ? 'whatsapp_link_click' : 'outbound_click', { href: toWa ? h : href, domain: h, section: a.dataset.section || sec(a), label: a.dataset.label || label(a) });
    }
    if (href.startsWith('mailto:')) track('email_link_click', { section: sec(a) });
  }, true);
  const seen = new Set();
  const views = new IntersectionObserver((es) => es.forEach((x) => {
    if (x.isIntersecting && !seen.has(x.target.id)) { seen.add(x.target.id); track('section_view', { section: x.target.id }); }
  }), { threshold: 0.35 });
  $$('section[id]').forEach((el) => views.observe(el));
  const marks = [25, 50, 75, 100];
  let next = 0;
  addEventListener('scroll', () => {
    const pct = ((scrollY + innerHeight) / document.documentElement.scrollHeight) * 100;
    while (next < marks.length && pct >= marks[next]) { track('scroll_depth', { percent: marks[next] }); next += 1; }
  }, { passive: true });
  [15, 30, 60, 120, 300].forEach((t) => setTimeout(() => { if (document.visibilityState === 'visible') track('engaged_time', { seconds: t }); }, t * 1000));
  const sliders = ['#c-br', '#c-cm', '#c-rt'].map((q) => $(q)).filter(Boolean);
  let used = false;
  sliders.forEach((el) => el.addEventListener('change', () => {
    if (!used) { used = true; track('calculator_used'); }
    track('calculator_values', { brokers: +$('#c-br').value, commission: +$('#c-cm').value, multiplier: +$('#c-rt').value });
  }));
}

/* hero: 3D scene + the three text beats */
const heroTrack = $('.hero-track');
const beats = $$('.beat');
const WINDOWS = [[-1, 0.13, 0.2], [0.3, 0.5, 0.58], [0.86, 2, 3]]; // [fade-in start, hold end, fade-out end]
function setBeats(p) {
  beats.forEach((el, i) => {
    const [a, b, c] = WINDOWS[i];
    const fin = i === 0 ? 1 : Math.min(1, Math.max(0, (p - a) / 0.07));
    const fout = 1 - Math.min(1, Math.max(0, (p - b) / (c - b)));
    const o = Math.min(fin, fout);
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translate3d(0, ${((1 - fin) * 18 - (1 - fout) * 18).toFixed(1)}px, 0)`;
    el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    if (i > 0) el.setAttribute('aria-hidden', o < 0.5 ? 'true' : 'false');
  });
  $('.hero-veil').style.opacity = (1 - Math.min(1, Math.max(0, (p - 0.1) / 0.2))).toFixed(3);
  document.body.classList.toggle('in-hero-deep', p > 0.2);
}
if (heroTrack) {
setBeats(0);
import('./heroSequence.js')
  .then(({ initHero }) => initHero({
    canvas: $('#city'),
    track: heroTrack,
    onProgress: setBeats,
    // the hero text shows once the first frame AND the fonts are there, so the headline never re-wraps on screen
    onReady: () => Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((res) => setTimeout(res, 1500))]).then(() => document.body.classList.add('hero-ready')),
  }))
  .then((api) => { window.__hero = api; })
  .catch((err) => {
    console.error('[daleel] 3D hero failed to start', err);
    document.body.classList.add('hero-failed');
  });
}

/* nav state */
const bar = $('#bar');
if (heroTrack) new IntersectionObserver((es) => bar.classList.toggle('solid', !es[0].isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe(heroTrack);

/* headlines rise line by line, like floors being stacked */
function splitWords(node) {
  [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(' '); return; }
        const w = document.createElement('span');
        w.className = 'w';
        const wi = document.createElement('span');
        wi.className = 'wi';
        wi.textContent = part;
        w.append(wi);
        frag.append(w);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) splitWords(n);
  });
}
const splits = $$('[data-split]');
function indexLines() {
  splits.forEach((el) => {
    let line = -1;
    let top = null;
    $$('.w', el).forEach((w) => {
      if (top === null || Math.abs(w.offsetTop - top) > 4) { line += 1; top = w.offsetTop; }
      w.style.setProperty('--l', line);
    });
  });
}
if (!reduce) {
  splits.forEach((el) => { el.setAttribute('aria-label', el.textContent); splitWords(el); el.classList.add('is-split'); });
  indexLines();
  document.fonts?.ready.then(indexLines);
  new ResizeObserver(indexLines).observe(document.body);
}

/* staggered groups: each child gets its index */
$$('[data-stagger]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
$$('.bento .cell').forEach((c, i) => c.style.setProperty('--i', i % 3));
$$('.vs > *').forEach((c, i) => c.style.setProperty('--i', i));

/* reveal on scroll */
if (reduce || !('IntersectionObserver' in window)) {
  $$('.reveal').forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal').forEach((el) => io.observe(el));
}

/* videos: play muted while on screen, pause when they leave */
function autoPlay(video) {
  let userPaused = false;
  let auto = false;
  video.muted = true;
  video.addEventListener('pause', () => { if (!auto && !video.ended) userPaused = true; auto = false; });
  video.addEventListener('play', () => { userPaused = false; });
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.5) {
      if (!userPaused && video.paused && !reduce) video.play().catch(() => {});
    } else if (!video.paused) { auto = true; video.pause(); }
  }), { threshold: [0, 0.5] }).observe(video);
}
const walk = $('#walkvid');
[walk, $('#demovid')].forEach((v) => v && autoPlay(v));
$('#soundBtn')?.addEventListener('click', () => {
  walk.muted = false;
  walk.currentTime = 0;
  walk.play().catch(() => {});
  walk.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  track('film_play_with_sound');
});

/* flow rail */
(() => {
const rail = $('#rail');
if (!rail) return;
const railBar = $('#railBar');
const stepW = () => $('.step', rail).getBoundingClientRect().width + 16;
$('#railNext').addEventListener('click', () => rail.scrollBy({ left: stepW() * 2, behavior: reduce ? 'auto' : 'smooth' }));
$('#railPrev').addEventListener('click', () => rail.scrollBy({ left: -stepW() * 2, behavior: reduce ? 'auto' : 'smooth' }));
const railProgress = () => {
  const max = rail.scrollWidth - rail.clientWidth;
  const k = max > 0 ? rail.scrollLeft / max : 1;
  const vis = rail.clientWidth / rail.scrollWidth;
  railBar.style.transform = `translateX(${(k * (1 - vis) * 100) / vis}%)`;
  railBar.style.width = `${vis * 100}%`;
  $('#railPrev').disabled = k < 0.01;
  $('#railNext').disabled = k > 0.99;
};
rail.addEventListener('scroll', railProgress, { passive: true });
new ResizeObserver(railProgress).observe(rail);
})();

/* calculator (same model as the current site: extra revenue = brokers x commission x multiplier) */
(() => {
  const br = $('#c-br'), cm = $('#c-cm'), rt = $('#c-rt'), cs = $('#c-case');
  if (!br) return;
  const MULT = [0.5, 1, 1.5, 2, 2.6, 3, 3.5, 4];
  let price = PRICE_LIST;
  const cur = {};
  const paint = (el) => el.style.setProperty('--p', `${((el.value - el.min) / (el.max - el.min)) * 100}%`);
  function tween(sel, to, f) {
    const el = $(sel);
    if (!el) return;
    const from = cur[sel] ?? to;
    cur[sel] = to;
    if (reduce || from === to) { el.textContent = f(to); return; }
    const t0 = performance.now();
    (function k(now) {
      const p = Math.min(1, (now - t0) / 380), e = 1 - (1 - p) ** 3;
      el.textContent = f(from + (to - from) * e);
      if (p < 1 && cur[sel] === to) requestAnimationFrame(k);
    })(t0);
  }
  function calc() {
    [br, cm, rt].forEach(paint);
    const b = +br.value, c = +cm.value, m = MULT[+rt.value];
    $('#c-br-o').textContent = b;
    $('#c-cm-o').textContent = aed(c);
    $('#c-rt-o').textContent = `×${m}`;
    const per = c * m, rev = b * per, net = rev - price;
    tween('#c-rev', rev, aed);
    tween('#c-dl', per, aed);
    tween('#c-net', net, (v) => (v < 0 ? '-' : '') + aed(Math.abs(v)));
    tween('#c-roi', rev / price, (v) => `${v.toFixed(1)}×`);
    const days = Math.max(1, Math.round((30 * price) / rev));
    $('#c-pay').textContent = net >= 0
      ? `Daleel pays for itself in about ${days} day${days > 1 ? 's' : ''}`
      : 'Below break-even: covered by the money-back guarantee';
    $('#c-year').innerHTML = net >= 0
      ? `Over 12 months: <b>${aed(net * 12)}</b> of extra profit, after Daleel.`
      : 'Below break-even at these numbers. Your first month is <b>100% refundable</b>.';
  }
  [br, cm, rt].forEach((el) => el.addEventListener('input', calc));
  cs.addEventListener('change', () => {
    price = cs.checked ? PRICE_CASE : PRICE_LIST;
    track('calculator_case_study', { on: cs.checked });
    calc();
  });
  calc();
})();

/* morning brief checklist */
(() => {
  const boxes = $$('#tasks input');
  const out = $('#taskCount');
  if (!out) return;
  const paint = () => {
    const n = boxes.filter((b) => b.checked).length;
    out.textContent = n === boxes.length ? 'All done. Daleel keeps following up.' : `${n} of ${boxes.length} done`;
  };
  boxes.forEach((b) => b.addEventListener('change', paint));
})();

/* floors: every section arrives as a floor, and a small tower on the side is built as you scroll */
(() => {
  const floors = $$('.floor');
  if (!floors.length) return;
  const NS = 'http://www.w3.org/2000/svg';
  const A = 20, B = 9, T = 5, STEP = 9, N = floors.length;
  const H = (N - 1) * STEP + 2 * B + T;
  // Direction of the tower. Top-down: the first section is the top floor and the lit floor goes down as the page
  // scrolls down. Add ?tower=up to the address to see the other way (first section at the bottom, the tower rises).
  const TOP_DOWN = new URLSearchParams(location.search).get('tower') !== 'up';
  const tower = document.createElement('nav');
  tower.className = 'tower';
  tower.setAttribute('aria-label', 'Page sections');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `-1 -16 ${2 * A + 2} ${H + 18}`);
  svg.setAttribute('width', 2 * A + 2);
  svg.setAttribute('height', H + 18);
  const label = document.createElement('span');
  label.className = 'tower-label';
  const plates = floors.map((sec, k) => {
    const y = (TOP_DOWN ? k : N - 1 - k) * STEP;
    const a = document.createElementNS(NS, 'a');
    a.setAttribute('href', `#${sec.id}`);
    a.setAttribute('aria-label', sec.dataset.floor);
    a.classList.add('plate');
    const g = document.createElementNS(NS, 'g');
    const poly = (cls, pts) => {
      const p = document.createElementNS(NS, 'polygon');
      p.setAttribute('class', cls);
      p.setAttribute('points', pts.map(([x, yy]) => `${x},${yy + y}`).join(' '));
      g.append(p);
    };
    poly('pl', [[0, B], [A, 2 * B], [A, 2 * B + T], [0, B + T]]);
    poly('pr', [[A, 2 * B], [2 * A, B], [2 * A, B + T], [A, 2 * B + T]]);
    poly('pt', [[A, 0], [2 * A, B], [A, 2 * B], [0, B]]);
    a.append(g);
    a.addEventListener('pointerenter', () => { label.textContent = sec.dataset.floor; label.style.top = `${y + 16 + B}px`; tower.classList.add('show-label'); });
    a.addEventListener('pointerleave', () => tower.classList.remove('show-label'));
    a.addEventListener('focus', () => { label.textContent = sec.dataset.floor; label.style.top = `${y + 16 + B}px`; tower.classList.add('show-label'); });
    a.addEventListener('blur', () => tower.classList.remove('show-label'));
    // upper floors are drawn over the ones below them
    if (TOP_DOWN) svg.prepend(a); else svg.append(a);
    return a;
  });
  tower.append(svg, label);
  document.body.append(tower);

  // the plates above each section look like something to press, so they are: a tap brings that section full screen
  floors.forEach((sec) => {
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'floor-go';
    go.tabIndex = -1; // keyboard users already have the menu and the tower
    go.setAttribute('aria-label', `Go to ${sec.dataset.floor}`);
    go.addEventListener('click', () => {
      scrollTo({ top: sec.getBoundingClientRect().top + scrollY, behavior: reduce ? 'auto' : 'smooth' });
      track('section_plate_tap', { section: sec.id });
    });
    sec.prepend(go);
  });

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => t * t * (3 - 2 * t);
  let lastY = -1, lastH = 0, current = -2;
  const stage = $('#filmStage');
  const bento = $('.bento');
  const cells = bento ? $$('.cell', bento) : [];
  let scrollPick = -1, hoverPick = -1, painted = -2;
  // phones: the grid is a pinned deck (see the stylesheet); the scroll through its track opens one tile at a time
  const deckTrack = $('.bento-track');
  const deckMq = matchMedia('(max-width: 640px)');
  const deckOn = () => !!deckTrack && deckMq.matches;
  const deckPin = () => parseFloat(getComputedStyle(bento).top) || 0;
  const paintCells = () => {
    const pick = hoverPick >= 0 ? hoverPick : scrollPick;
    if (pick === painted) return;
    painted = pick;
    cells.forEach((c, i) => c.classList.toggle('is-active', i === pick));
    dots.forEach((d, i) => d.classList.toggle('on', i === pick));
    // the tile that is put forward plays its animation from the start (the looping one is left running)
    const v = pick >= 0 && !reduce ? $('.cell-video:not([data-loop])', cells[pick]) : null;
    if (v) { v.currentTime = 0; v.play().catch(() => {}); }
  };
  cells.forEach((c, i) => {
    c.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hoverPick = i; paintCells(); } });
    // once a tile has landed, drop its entry delay so selection responds at once
    c.addEventListener('transitionend', (e) => { if (e.propertyName === 'opacity' && c.classList.contains('in')) c.classList.add('settled'); });
  });
  bento?.addEventListener('pointerleave', () => { hoverPick = -1; paintCells(); });
  // deck: six marks under the tile show which one is open
  const dots = [];
  if (deckTrack) {
    const row = document.createElement('div');
    row.className = 'deck-dots';
    row.setAttribute('aria-hidden', 'true');
    cells.forEach(() => { const d = document.createElement('i'); row.append(d); dots.push(d); });
    bento.append(row);
  }
  // a custom property is only written when its value changes (each write restyles the whole section)
  const vars = new WeakMap();
  const pressable = new WeakMap();
  const hiddenTile = new WeakMap();
  let deckPick = 0;
  const setVar = (el, name, value) => {
    let m = vars.get(el);
    if (!m) { m = {}; vars.set(el, m); }
    if (m[name] === value) return;
    m[name] = value;
    el.style.setProperty(name, value);
  };
  function tick() {
    requestAnimationFrame(tick);
    const y = scrollY, vh = innerHeight;
    if (y === lastY && vh === lastH) return;
    lastY = y; lastH = vh;
    // read every position first, then write: interleaving the two would force a layout per section
    const tops = floors.map((el) => el.getBoundingClientRect().top);
    const stTop = stage && !reduce ? stage.getBoundingClientRect().top : 0;
    const deck = deckOn();
    const br = bento && (!reduce || deck) ? bento.getBoundingClientRect() : null;
    const dk = deck ? { top: deckTrack.getBoundingClientRect().top, span: deckTrack.offsetHeight - bento.offsetHeight, pin: deckPin() } : null;
    const due = br ? cells.filter((c) => !c.classList.contains('in') && c.getBoundingClientRect().top - 80 < vh * 0.9) : [];
    let cur = -1;
    floors.forEach((el, i) => {
      const top = tops[i];
      if (top < vh * 0.55) cur = i;
      if (reduce) return;
      // plates grow as the section rises into view, then tuck away once it has landed
      const enter = ease(clamp((vh - top) / (vh * 0.45)));
      const tuck = ease(clamp((vh * 0.4 - top) / (vh * 0.3)));
      const plate = enter * (1 - tuck);
      setVar(el, '--plate', plate.toFixed(3));
      // the plates can only be pressed while they are on screen
      const on = plate > 0.3;
      if (on !== pressable.get(el)) { pressable.set(el, on); el.classList.toggle('plate-on', on); }
    });
    // the film opens from a card to the full width of the page
    if (!reduce && stage) setVar(stage, '--open', ease(clamp((vh * 0.96 - stTop) / (vh * 0.6))).toFixed(3));
    if (br) {
      // abilities: the tiles are selected one after the other while scrolling through them
      const inView = br.top < vh * 0.62 && br.bottom > vh * 0.38;
      // tiles are revealed from here (their hidden state is clipped, which an observer can miss)
      due.forEach((c) => c.classList.add('in'));
      if (dk) {
        // position in the deck, 0 to 5: each tile rests, then hands over to the next during the rest of its step
        const pos = clamp((dk.pin - dk.top) / Math.max(1, dk.span)) * (cells.length - 1);
        const step = Math.min(cells.length - 2, Math.floor(pos));
        const q = reduce ? Math.round(pos) : step + ease(clamp((pos - step - 0.3) / 0.6));
        cells.forEach((c, i) => {
          const d = Math.max(-1, Math.min(1, q - i));
          setVar(c, '--d', d.toFixed(3));
          const off = Math.abs(d) >= 1;
          if (off !== hiddenTile.get(c)) { hiddenTile.set(c, off); c.classList.toggle('is-off', off); }
        });
        deckPick = Math.round(q);
      }
      scrollPick = dk
        ? deckPick
        : inView ? Math.min(cells.length - 1, Math.floor(clamp((vh * 0.62 - br.top) / (br.height * 0.92)) * cells.length)) : -1;
      if (dk) hoverPick = -1;
      paintCells();
    }
    if (cur !== current) {
      current = cur;
      plates.forEach((p, i) => { p.classList.toggle('on', i <= cur); p.classList.toggle('now', i === cur); });
      tower.classList.toggle('visible', cur >= 0);
    }
  }
  requestAnimationFrame(tick);
})();

/* start form, in steps: 1) the WhatsApp number, 2) company, number of users and terms, 3) the card, saved on the
   page with Stripe (only when STRIPE_PK is set). Each step is saved to the team's sheet, so a number is kept even
   if the next step is left unfinished. The number only ever goes to that sheet and to Stripe's records of the
   subscription: never to analytics, never in an address, never stored in the browser. The same holds for the email. */
(() => {
  // campaign of the landing page, kept for the visit so it survives a change of page
  const KEY = 'daleel_campaign';
  try {
    const q = new URLSearchParams(location.search);
    const got = { source: q.get('utm_source') || '', medium: q.get('utm_medium') || '', campaign: q.get('utm_campaign') || '' };
    if (!sessionStorage.getItem(KEY) && (got.source || got.medium || got.campaign)) sessionStorage.setItem(KEY, JSON.stringify(got));
  } catch { /* private mode: the campaign is simply not kept */ }
  const campaign = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } };

  const form = $('#startForm');
  if (!form) return;
  function gtag() { window.dataLayer.push(arguments); } // eslint-disable-line prefer-rest-params
  // One event per step, sent to Google Analytics and left in the dataLayer for Tag Manager.
  // The WhatsApp number and the company name are never part of an event.
  const ga = (name, params = {}) => { track(`start_${name}`, params); gtag('event', name, { ...params, send_to: GA4_ID }); };
  const basket = (n) => ({
    currency: 'AED', value: n * PRICE_USER,
    items: [{ item_id: 'daleel_user_monthly', item_name: 'Daleel, per user per month', price: PRICE_USER, quantity: n }],
  });
  const steps = $$('.start-step', form);
  const input = $('#waNumber'), error = $('#waError');
  const company = $('#coName'), email = $('#coEmail'), users = $('#userCount'), terms = $('#termsOk'), moreError = $('#moreError');
  const done = $('.lead-done', form), fail = $('.lead-fail', form), trap = $('input[name="website"]', form);
  const clean = (v) => v.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  const valid = (v) => /^\+?\d{9,15}$/.test(v);
  let step = 1, number = '', sending = false, counted = false, signed = false, started = false, checkout = null;

  // with the card step, step 2 leads to the payment instead of ending the request
  if (STRIPE_PK) {
    $('span', $('button[type="submit"]', steps[1])).textContent = 'Continue to payment';
    $('#startFine').textContent = 'Next: your card, on a secure Stripe form.';
  }

  const show = (n) => {
    step = n;
    steps.forEach((el) => { el.hidden = +el.dataset.step !== n; });
    form.classList.toggle('is-step2', n > 1);
    fail.hidden = true;
  };
  const setError = (on) => { error.hidden = !on; input.setAttribute('aria-invalid', on ? 'true' : 'false'); form.classList.toggle('has-error', on); };
  const setMore = (msg) => { moreError.textContent = msg || ''; moreError.hidden = !msg; };
  const finish = (text) => { steps.forEach((el) => { el.hidden = true; }); form.classList.add('is-done'); if (text) done.textContent = text; done.hidden = false; fail.hidden = true; };
  const busy = (on) => {
    sending = on;
    const button = $('button[type="submit"]', steps[step - 1]);
    if (!button) return;
    const label = $('span', button);
    button.disabled = on;
    if (on) { button.dataset.idle = label.textContent; label.textContent = 'Sending…'; } else if (button.dataset.idle) label.textContent = button.dataset.idle;
  };
  // text/plain: Apps Script cannot answer the preflight that application/json would trigger
  const send = async (extra) => {
    const c = campaign();
    const data = {
      whatsapp: number, ...extra,
      page: location.origin + location.pathname,
      referrer: document.referrer,
      source: c.source || '', medium: c.medium || '', campaign: c.campaign || '',
      language: document.documentElement.lang || navigator.language || '',
      device: innerWidth < 720 ? 'mobile' : innerWidth < 1100 ? 'tablet' : 'desktop',
    };
    try {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 25000);
      const res = await fetch(LEAD_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), signal: stop.signal });
      clearTimeout(timer);
      return await res.json();
    } catch { return null; }
  };

  // number of users: a stepper between 1 and 500
  const count = () => Math.min(500, Math.max(1, Math.round(+users.value) || 1));
  const total = $('#userTotal');
  const paintTotal = () => { total.textContent = aed(count() * PRICE_USER); };
  // the number pulses when it goes up, and dips slightly when it goes down
  const ring = $('#userRing');
  const pulse = (dir) => { ring.classList.remove('up', 'down'); void ring.offsetWidth; ring.classList.add(dir); };
  $('#userLess').addEventListener('click', () => { const was = count(); users.value = Math.max(1, was - 1); paintTotal(); if (count() !== was) pulse('down'); });
  $('#userMore').addEventListener('click', () => { const was = count(); users.value = Math.min(500, was + 1); paintTotal(); if (count() !== was) pulse('up'); });
  users.addEventListener('input', paintTotal);
  users.addEventListener('change', () => { users.value = count(); paintTotal(); });
  paintTotal();

  // the card form, from Stripe, inside the page
  let stripeJs = null;
  const loadStripe = () => {
    stripeJs = stripeJs || new Promise((resolve, reject) => {
      if (window.Stripe) { resolve(); return; }
      const tag = document.createElement('script');
      tag.src = 'https://js.stripe.com/endive/stripe.js';
      tag.onload = resolve;
      tag.onerror = () => { stripeJs = null; reject(new Error('stripe.js')); };
      document.head.append(tag);
    });
    return stripeJs;
  };
  const closeCheckout = () => { try { checkout?.destroy(); } catch { /* already gone */ } checkout = null; };
  const openCheckout = async (secret, session, summary, n) => {
    await loadStripe();
    closeCheckout();
    $('#startSummary').textContent = summary;
    show(3);
    checkout = await window.Stripe(STRIPE_PK).createEmbeddedCheckoutPage({
      fetchClientSecret: async () => secret,
      onComplete: async () => {
        closeCheckout();
        finish("You're in! Your card is saved. We'll message you on WhatsApp to set you up.");
        // the script asks Stripe what was really paid: that amount is the one recorded, in the sheet and in analytics
        const paid = await send({ step: 3, session });
        const cart = basket(n);
        if (paid && paid.paid && typeof paid.amount === 'number') { cart.value = paid.amount; cart.currency = String(paid.currency || 'AED').toUpperCase(); }
        ga('purchase', { transaction_id: session, ...cart, users: n, payment_type: 'card' });
      },
    });
    checkout.mount('#checkout');
    ga('begin_checkout', { ...basket(n), users: n });
  };

  input.addEventListener('input', () => { if (!error.hidden && valid(clean(input.value))) setError(false); });
  input.addEventListener('input', () => { if (!started) { started = true; ga('form_start', { form_id: 'start', form_step: 1 }); } });
  $('#startEdit').addEventListener('click', () => { show(1); input.focus(); });
  $('#payEdit').addEventListener('click', () => { closeCheckout(); show(2); company.focus(); });
  [company, email, users, terms].forEach((el) => el.addEventListener('input', () => setMore('')));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || step === 3 || form.classList.contains('is-done')) return;
    if (trap && trap.value) { finish(); return; }
    if (step === 1) {
      number = clean(input.value);
      if (!valid(number)) { setError(true); input.focus(); ga('form_error', { form_id: 'start', form_step: 1, error: 'number' }); return; }
      setError(false);
      busy(true);
      const answer = await send({ step: 1 });
      busy(false);
      if (answer && answer.ok === true) {
        $('#startNumber').textContent = number;
        show(2);
        company.focus();
        if (!counted) { counted = true; ga('generate_lead', { method: 'whatsapp_form', form_id: 'start', form_step: 1 }); }
      } else if (answer && answer.error === 'number') { setError(true); input.focus(); ga('form_error', { form_id: 'start', form_step: 1, error: 'number' }); } else { fail.hidden = false; ga('form_error', { form_id: 'start', form_step: 1, error: 'server' }); }
      return;
    }
    const name = company.value.trim();
    const n = count();
    users.value = n;
    if (name.length < 2) { setMore('Please enter your company name.'); company.focus(); ga('form_error', { form_id: 'start', form_step: 2, error: 'company' }); return; }
    const mail = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { setMore('Please enter the email address your order should be sent to.'); email.focus(); ga('form_error', { form_id: 'start', form_step: 2, error: 'email' }); return; }
    if (!terms.checked) { setMore('Please confirm that you have read the Daleel Terms.'); terms.focus(); ga('form_error', { form_id: 'start', form_step: 2, error: 'terms' }); return; }
    setMore('');
    busy(true);
    const answer = await send({ step: 2, company: name, email: mail, users: n, payment: STRIPE_PK ? 'card' : 'bank_transfer', terms: 'accepted', terms_version: '1.0', checkout: STRIPE_PK ? 'embedded' : '' });
    busy(false);
    if (!answer || answer.ok !== true) { fail.hidden = false; ga('form_error', { form_id: 'start', form_step: 2, error: 'server' }); return; }
    // counted once: going back to change the number of users does not sign up twice
    if (!signed) { signed = true; ga('sign_up', { method: 'start_form', form_id: 'start', form_step: 2, users: n, currency: 'AED', value: n * PRICE_USER }); }
    if (STRIPE_PK && answer.client_secret) {
      try { await openCheckout(answer.client_secret, answer.session, `${name} · ${n} ${n === 1 ? 'user' : 'users'}`, n); return; } catch { closeCheckout(); ga('form_error', { form_id: 'start', form_step: 3, error: 'card_form' }); }
    }
    // no card step (not set up, or it could not load): the request is saved, the team follows up on WhatsApp
    finish();
  });

  // the terms open in a window, from the form
  const sheet = $('#terms');
  if (sheet && sheet.showModal) {
    $('#termsOpen').addEventListener('click', () => { sheet.showModal(); ga('view_terms', { form_id: 'start', form_step: 2 }); });
    $('#termsClose').addEventListener('click', () => sheet.close());
    sheet.addEventListener('click', (ev) => { if (ev.target === sheet) sheet.close(); }); // a click on the backdrop
  }
})();

/* small screens: menu sheet and action dock */
(() => {
  const btn = document.querySelector('#menuBtn');
  const sheet = document.querySelector('#sheet');
  const dock = document.querySelector('#dock');
  if (!btn || !sheet || !dock) return;
  const setMenu = (open) => {
    sheet.hidden = false;
    requestAnimationFrame(() => document.body.classList.toggle('menu-open', open));
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (!open) setTimeout(() => { if (!document.body.classList.contains('menu-open')) sheet.hidden = true; }, 450);
  };
  btn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); btn.focus(); }
  });
  matchMedia('(min-width: 941px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  // the dock shows once the hero is passed, and steps aside where the page already offers the same action
  const state = { hero: true, start: false, contact: false };
  const paint = () => {
    const on = !state.hero && !state.start && !state.contact;
    dock.classList.toggle('on', on);
    dock.setAttribute('aria-hidden', on ? 'false' : 'true');
    dock.querySelectorAll('a').forEach((a) => { a.tabIndex = on ? 0 : -1; });
  };
  const watch = (el, key, margin) => new IntersectionObserver((es) => { state[key] = es[0].isIntersecting; paint(); }, { rootMargin: margin }).observe(el);
  const first = (...sels) => sels.map((q) => document.querySelector(q)).find(Boolean);
  const spots = [[first('.hero-track', '#top'), 'hero', '-40% 0px 0px 0px'], [first('#startForm', '#signer'), 'start', '0px'], [first('#contact .row', '#go .row'), 'contact', '0px']];
  spots.forEach(([el, key, margin]) => { if (el) watch(el, key, margin); });
})();

/* liquid glass: a soft highlight follows the pointer across each glass surface */
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
  document.querySelectorAll('.glass').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      el.style.setProperty('--lit', '1');
    });
    el.addEventListener('pointerleave', () => el.style.setProperty('--lit', '0'));
  });
}

/* FAQ page: a link to one question (#what-is-daleel) opens that answer */
(() => {
  const openTarget = () => {
    const el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView(); }
  };
  if (document.querySelector('.faq-page')) { openTarget(); addEventListener('hashchange', openTarget); }
})();

/* abilities: a tile's animation plays each time the tile is put forward (by the scroll or the pointer), then rests
   on its last frame: see paintCells. The languages tile loops while it is on screen. Reduced motion: the poster only. */
(() => {
  const loops = $$('.cell-video[data-loop]');
  if (!loops.length || reduce) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ target: v, isIntersecting }) => {
      if (isIntersecting) { v.loop = true; v.play().catch(() => {}); } else v.pause();
    });
  }, { threshold: 0.4 });
  loops.forEach((v) => io.observe(v));
})();
