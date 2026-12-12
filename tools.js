/* One app for the whole course: the Machine and the Design Lab tools open inside the book, full screen, under a
   bar with the way back and a tab for each tool. Only in this installable copy: the book on claude.ai cannot frame
   other sites. Uses the book's own globals (APPS, T, UNI, LANG, VIEW, setView, machineURL, renderLab, renderMachine).
   - A tool stays loaded while the student looks at another one, so no work is lost.
   - A tool that is not on screen is told that it is hidden, as in a background tab: the Field Advisor lets go of the
     microphone, and the Machine ends and sends an attempt in progress, exactly as when the student changes tab. */
(function () {
  'use strict';
  var BOOK = 'Cd4iRrSW691vtB2RRGgpXw', NOT_TOOLS = ['ec-ee-space', 'professor-nuno-corticos'];
  var ALLOW = 'camera; microphone; geolocation; fullscreen; clipboard-read; clipboard-write; accelerometer; gyroscope; magnetometer; ambient-light-sensor; autoplay; web-share; screen-wake-lock';
  var W = {
    pt: { back: '← Manual', bar: 'Ferramentas do curso', win: 'Abrir em janela própria', load: 'A abrir…',
      slow: 'Está a demorar. Verifique a ligação à internet ou abra a ferramenta em janela própria (↗).',
      leave: 'Tem uma tentativa a decorrer na Máquina. Se sair agora, a tentativa termina e é enviada. Sair?',
      machineBody: 'Abre aqui mesmo, para a sua universidade. Escreva o seu nome, escolha o grupo e a aula e carregue em Prosseguir.' },
    en: { back: '← Course Book', bar: 'Course tools', win: 'Open in its own window', load: 'Opening…',
      slow: 'This is taking a while. Check the internet connection, or open the tool in its own window (↗).',
      leave: 'You have an attempt in progress in the Machine. If you leave now, it ends and is sent. Leave?',
      machineBody: 'It opens right here, for your university. Type your name, choose your group and the lecture, then press Proceed.' }
  };
  function w() { return W[LANG === 'pt' ? 'pt' : 'en']; }

  var css = document.createElement('style');
  css.textContent =
    '#tools{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:.85rem;padding-top:env(safe-area-inset-top,0px)}' +
    '#tools.off{visibility:hidden;pointer-events:none}' +
    '#tools .tb{display:flex;align-items:center;gap:.5rem;padding:.4rem .6rem;border-bottom:1px solid var(--rule);background:var(--nav);flex:none}' +
    '#tools .tb button,#tools .tb a{font:inherit;color:inherit;text-decoration:none;white-space:nowrap;border:1px solid transparent;border-radius:5px;background:none;padding:.45rem .7rem;cursor:pointer;flex:none}' +
    '#tools .tb button:hover,#tools .tb a:hover{border-color:var(--rule)}#tools .tb :focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
    '#tools .tback{background:var(--panel)!important;border-color:var(--rule)!important;font-weight:600!important}' +
    '#tools .tabs{display:flex;gap:.2rem;overflow-x:auto;flex:1;min-width:0;scrollbar-width:none}#tools .tabs::-webkit-scrollbar{display:none}' +
    '#tools .tabs [aria-current]{background:var(--accent);color:var(--bg);font-weight:600}' +
    '#tools .tf{position:relative;flex:1;min-height:0}#tools iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}' +
    '#tools iframe.off{visibility:hidden;pointer-events:none}#tools .tl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:2rem;color:var(--muted)}' +
    '#v-machine::after{content:none!important}html.in-tool{overflow:hidden}.lab-cta:not([data-out]) [aria-hidden],.lab-cta:not([data-out]) .sr{display:none}@media print{#tools.off{display:none}}';
  document.head.appendChild(css);

  var box = document.createElement('section');
  box.id = 'tools'; box.className = 'off'; box.inert = true;
  box.innerHTML = '<nav class="tb"><button type="button" class="tback"></button><div class="tabs"></div><a class="twin" target="_blank" rel="noopener">↗</a></nav><div class="tf"><p class="tl" role="status"></p></div>';
  document.body.appendChild(box);
  var back = box.querySelector('.tback'), tabs = box.querySelector('.tabs'), win = box.querySelector('.twin'), host = box.querySelector('.tf'), note = box.querySelector('.tl');
  var frames = {}, cur = null, slowT = 0;

  /* The key of a tool is its repository; '' for any other address. */
  function keyOf(href) {
    try {
      var u = new URL(href, location.href), seg = u.pathname.split('/')[1] || '';
      if (u.hostname === 'ncorticos.github.io' && seg && NOT_TOOLS.indexOf(seg) < 0) return seg;
      if (u.hostname === 'cfcduarte363.github.io' && seg === 'climate-advisor') return seg;
    } catch (e) {}
    return '';
  }
  function list() {
    var pl = UNI === 'warsaw';
    return [{ name: T[LANG].machine, url: machineURL() }].concat(APPS.map(function (a) {
      return { name: (pl && a.pl && a.plName) || a.name, url: (pl && a.pl) || a.url };
    }));
  }
  function doc(k) { try { return frames[k].el.contentDocument; } catch (e) { return null; } }   /* null for another site */
  function live(k) { try { return !!frames[k].el.contentWindow.liveAttempt(); } catch (e) { return false; } }

  function tell(k) { var d = doc(k); if (d) try { d.dispatchEvent(new d.defaultView.Event('visibilitychange')); } catch (e) {} }
  function hook(k) {
    var d = doc(k), v = d && d.defaultView;
    if (!d || !v || d.__ecee || d.URL === 'about:blank') return;
    d.__ecee = true;
    Object.defineProperty(d, 'visibilityState', { configurable: true, get: function () { return cur === k ? document.visibilityState : 'hidden'; } });
    Object.defineProperty(d, 'hidden', { configurable: true, get: function () { return cur === k ? document.hidden : true; } });
    /* Links between the tools, and back to the book, stay inside the app. */
    d.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return;
      if (route(a.href, k)) e.preventDefault();
    });
    var open = v.open;
    v.open = function (u) { return u && route(String(u), k) ? v : open.apply(v, arguments); };
  }
  function route(href, from) {
    if (/^https:\/\/claude\.ai\//.test(href) && href.indexOf(BOOK) > 0) { if (leave()) setView('theory', true); return true; }
    var k = keyOf(href);
    if (/^ec-ee-machine/.test(k) && /\/lab\.html/.test(href)) { if (leave()) setView('lab', true); return true; }
    if (!k || k === from) return false;
    openTool(href); return true;
  }

  function paint() {
    var t = w(), ls = list();
    back.textContent = t.back; tabs.setAttribute('aria-label', t.bar); box.setAttribute('aria-label', t.bar);
    win.title = t.win; win.setAttribute('aria-label', t.win);
    if (cur) win.href = frames[cur].url;
    if (cur && !ls.some(function (x) { return keyOf(x.url) === cur; })) ls.push({ name: frames[cur].name || cur, url: frames[cur].url });
    tabs.textContent = '';
    ls.forEach(function (x) {
      var k = keyOf(x.url), a = document.createElement('a');
      a.href = x.url; a.textContent = x.name + (k ? '' : ' ↗');
      if (!k) { a.target = '_blank'; a.rel = 'noopener'; }
      if (k && k === cur) { a.setAttribute('aria-current', 'page'); setTimeout(function () { a.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 0); }
      tabs.appendChild(a);
    });
  }
  function rest(on) { Array.prototype.forEach.call(document.body.children, function (c) { if (c !== box && c.tagName !== 'SCRIPT') c.inert = on; }); }
  function mayLeave() { return !cur || !live(cur) || confirm(w().leave); }

  function show(k) {
    var was = cur; cur = k;
    Object.keys(frames).forEach(function (x) { frames[x].el.classList.toggle('off', x !== k); frames[x].el.inert = x !== k; });
    box.classList.toggle('off', !k); box.inert = !k; rest(!!k);
    document.documentElement.classList.toggle('in-tool', !!k);
    if (was && was !== k) tell(was);
    if (k) { paint(); if (was !== k) tell(k); }
  }
  function openTool(url) {
    var k = keyOf(url), f = frames[k];
    if (!k || (cur && cur !== k && !mayLeave())) return;
    var first = !cur;
    if (!f) {
      f = frames[k] = { el: document.createElement('iframe'), url: url, ready: false };
      var it = list().filter(function (x) { return keyOf(x.url) === k; })[0];
      f.name = it ? it.name : k.replace(/-(pt|pl)$/, '').replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      f.el.title = f.name; f.el.allow = ALLOW; f.el.allowFullscreen = true;
      f.el.addEventListener('load', function () { f.ready = true; note.textContent = ''; hook(k); });
      f.el.src = url; host.appendChild(f.el);
    } else if (f.url !== url && !live(k)) { f.url = url; f.el.src = url; }
    note.textContent = f.ready ? '' : w().load;
    clearTimeout(slowT); slowT = setTimeout(function () { if (cur === k && !f.ready) note.textContent = w().slow; }, 12000);
    show(k);
    if (first) { try { history.pushState({ tool: 1 }, '', location.href); } catch (e) {} back.focus(); }
  }
  /* Back to the book. The phone's back button does the same (popstate). */
  function leave() { if (!cur) return true; if (!mayLeave()) return false; show(null); if (history.state && history.state.tool) history.replaceState(null, '', location.href); return true; }
  back.addEventListener('click', leave);
  window.addEventListener('popstate', function () {
    if (!cur) return;
    if (mayLeave()) show(null); else { try { history.pushState({ tool: 1 }, '', location.href); } catch (e) {} }
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a === win) return;
    if (keyOf(a.href)) { e.preventDefault(); openTool(a.href); }
  });
  window.addEventListener('beforeunload', function (e) { if (Object.keys(frames).some(live)) { e.preventDefault(); e.returnValue = ''; } });

  /* Wording of the book's own cards: the tools no longer open in a new tab. */
  ['pt', 'en'].forEach(function (l) { T[l].machineBody = W[l].machineBody; });
  function mark() {
    Array.prototype.forEach.call(document.querySelectorAll('.lab-cta'), function (a) { if (!keyOf(a.href)) a.setAttribute('data-out', ''); });
  }
  ['renderLab', 'renderMachine'].forEach(function (n) { var f = window[n]; window[n] = function () { f.apply(this, arguments); mark(); }; });
  if (VIEW === 'lab') renderLab(); else if (VIEW === 'machine') renderMachine();
})();
