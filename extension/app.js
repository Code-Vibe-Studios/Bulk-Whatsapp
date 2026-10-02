(() => {
  const $ = (id) => document.getElementById(id);
  const els = {
    numbers: $('numbers'), cc: $('cc'), dedupe: $('dedupe'), message: $('message'), footer: $('footer'),
    delay: $('delay'), mode: $('mode'), jitter: $('jitter'), autosend: $('autosend'),
    start: $('btn-start'), pause: $('btn-pause'), next: $('btn-next'),
    skip: $('btn-skip'), stop: $('btn-stop'), reset: $('btn-reset'),
    rows: $('rows'), notice: $('notice'), progress: $('progress'),
    sTotal: $('s-total'), sInvalid: $('s-invalid'), sDone: $('s-done'),
    sEta: $('s-eta'), sState: $('s-state'),
  };

  const STORE_KEY = 'bulk-wa-settings';
  const WIN_NAME = 'bulk_wa_sender';

  // ---------- persistence (per-browser convenience only) ----------
  const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } })();
  for (const k of ['numbers', 'cc', 'message', 'footer', 'delay', 'mode']) if (saved[k] != null) els[k].value = saved[k];
  for (const k of ['dedupe', 'jitter', 'autosend']) if (saved[k] != null) els[k].checked = saved[k];
  function persist() {
    const data = {};
    for (const k of ['numbers', 'cc', 'message', 'footer', 'delay', 'mode']) data[k] = els[k].value;
    for (const k of ['dedupe', 'jitter', 'autosend']) data[k] = els[k].checked;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch {}
  }

  // ---------- parsing ----------
  function normalize(raw, cc) {
    let digits = raw.replace(/[^\d+]/g, '');
    const hadPlus = digits.startsWith('+');
    digits = digits.replace(/\D/g, '');
    if (digits.startsWith('00')) return digits.slice(2);       // 00 international prefix
    if (hadPlus) return digits;
    if (cc && (digits.startsWith('0') || digits.length <= 10)) {
      return cc + digits.replace(/^0+/, '');
    }
    return digits;
  }

  function parseList() {
    const cc = els.cc.value.replace(/\D/g, '');
    const seen = new Set();
    const contacts = [];
    let invalid = 0;
    const lines = els.numbers.value.split(/\n/);
    for (let line of lines) {
      line = line.trim();
      if (!line) continue;
      // "number, name" on its own line, or several numbers separated by commas/semicolons
      const parts = line.split(/[,;\t]/).map((p) => p.trim()).filter(Boolean);
      const entries = parts.length === 2 && /[a-z]/i.test(parts[1])
        ? [{ raw: parts[0], name: parts[1] }]
        : parts.map((p) => ({ raw: p, name: '' }));
      for (const { raw, name } of entries) {
        const phone = normalize(raw, cc);
        const valid = /^\d{8,15}$/.test(phone);
        if (!valid) { invalid++; contacts.push({ raw, phone, name, status: 'invalid' }); continue; }
        if (els.dedupe.checked) { if (seen.has(phone)) continue; seen.add(phone); }
        contacts.push({ raw, phone, name, status: 'pending' });
      }
    }
    return { contacts, invalid };
  }

  function buildText(contact) {
    const body = els.message.value.replace(/\{name\}/gi, contact.name || '').replace(/[ \t]+([,.!?])/g, '$1').trimEnd();
    const footer = els.footer.value.trim();
    return footer ? `${body}\n\n${footer}` : body;
  }

  // 'auto' = WhatsApp Web, with the extension pressing Send
  const currentMode = () => (els.autosend.checked ? 'auto' : els.mode.value);

  function buildUrl(contact, mode) {
    const text = encodeURIComponent(buildText(contact));
    if (mode === 'auto') return `https://web.whatsapp.com/send?phone=${contact.phone}&text=${text}`;
    if (mode === 'web') return `https://web.whatsapp.com/send?phone=${contact.phone}&text=${text}`;
    if (mode === 'app') return `whatsapp://send?phone=${contact.phone}&text=${text}`;
    return `https://wa.me/${contact.phone}?text=${text}`;
  }

  // ---------- state ----------
  const state = {
    contacts: [], invalid: 0,
    running: false, paused: false, needsClick: false,
    index: 0, timer: null, watchdog: null, nextAt: 0, win: null, tabId: null, lockedMode: null, waitingFor: null,
  };

  const queue = () => state.contacts.filter((c) => c.status !== 'invalid');
  const HANDLED = ['opened', 'sent', 'failed', 'skipped'];
  const doneCount = () => state.contacts.filter((c) => HANDLED.includes(c.status)).length;

  function delayMs() {
    const base = Math.max(1, parseFloat(els.delay.value) || 3) * 1000;
    if (!els.jitter.checked) return base;
    return Math.round(base * (0.7 + Math.random() * 0.6));
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function notice(msg, kind = '') {
    els.notice.className = 'notice' + (msg ? ' show ' + kind : '');
    els.notice.innerHTML = msg || '';
  }

  // ---------- rendering ----------
  function render() {
    const q = queue();
    const done = doneCount();
    const remaining = q.length - done;
    const perSec = Math.max(1, parseFloat(els.delay.value) || 3);
    els.sTotal.textContent = q.length;
    els.sInvalid.textContent = state.invalid;
    els.sDone.textContent = done;
    els.sEta.textContent = remaining > 0 ? fmtDuration(remaining * perSec) : (q.length ? 'Done' : '—');
    els.progress.style.width = q.length ? (done / q.length * 100) + '%' : '0';

    let label = 'Idle';
    if (state.running && state.waitingFor && !state.paused) label = 'Sending…';
    else if (state.running && state.needsClick) label = 'Waiting for you — click "Open next now"';
    else if (state.running && state.paused) label = 'Paused';
    else if (state.running) label = 'Running';
    else if (q.length && done === q.length) label = 'Finished';
    els.sState.textContent = label;

    els.start.disabled = state.running;
    els.pause.disabled = !state.running || state.needsClick;
    els.pause.textContent = state.paused && !state.needsClick ? 'Resume' : 'Pause';
    els.next.disabled = !state.running;
    els.skip.disabled = !state.running;
    els.stop.disabled = !state.running;
    els.reset.disabled = state.running;
    if (EXT && !$('update-banner').hidden) $('btn-update').disabled = state.running;
    for (const el of [els.numbers, els.cc, els.dedupe, els.message, els.footer]) el.disabled = state.running;
    els.autosend.disabled = state.running || !EXT;
    els.mode.disabled = state.running || els.autosend.checked;

    const current = state.running ? q[state.index] : null;
    const frag = document.createDocumentFragment();
    state.contacts.forEach((c, i) => {
      const tr = document.createElement('tr');
      const isCurrent = c === current;
      if (isCurrent) tr.className = 'active';
      const statusText = c === state.waitingFor ? 'sending…'
        : isCurrent && c.status === 'pending'
          ? (state.paused || state.needsClick || state.waitingFor ? 'next' : `next in ${Math.max(0, Math.ceil((state.nextAt - Date.now()) / 1000))}s`)
          : c.status;
      const statusClass = (isCurrent && c.status === 'pending') || c === state.waitingFor ? 'st-current' : 'st-' + c.status;
      const cells = [String(i + 1), c.status === 'invalid' ? c.raw : '+' + c.phone, c.name, statusText];
      cells.forEach((t, j) => {
        const td = document.createElement('td');
        td.textContent = t;
        if (j === 3) td.className = statusClass;
        tr.appendChild(td);
      });
      const td = document.createElement('td');
      if (c.status !== 'invalid') {
        const a = document.createElement('a');
        a.href = buildUrl(c, state.lockedMode || currentMode());
        a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'open';
        a.addEventListener('click', () => { if (c.status === 'pending' && !state.running) { c.status = 'opened'; render(); } });
        td.appendChild(a);
      }
      tr.appendChild(td);
      frag.appendChild(tr);
    });
    els.rows.replaceChildren(frag);
    const active = els.rows.querySelector('tr.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  function refreshList() {
    if (state.running) return;
    // keep statuses for numbers already handled in this session
    const prev = new Map(state.contacts.map((c) => [c.phone, c.status]));
    const { contacts, invalid } = parseList();
    for (const c of contacts) {
      const s = prev.get(c.phone);
      if (c.status !== 'invalid' && HANDLED.includes(s)) c.status = s;
    }
    state.contacts = contacts;
    state.invalid = invalid;
    persist();
    render();
  }

  // ---------- sending loop ----------
  // Inside the extension (chrome-extension:// page) we can drive the WhatsApp tab directly.
  // A plain web page loses its handle on web.whatsapp.com after the first load, because
  // WhatsApp's pages cut the link to the tab that opened them.
  const EXT = !!(window.chrome && chrome.tabs && chrome.runtime && chrome.runtime.id);
  const REPORT_TIMEOUT_MS = 75000;

  async function openInExtTab(url) {
    try {
      if (state.tabId != null) { await chrome.tabs.update(state.tabId, { url }); return true; }
    } catch { state.tabId = null; } // tab was closed
    try {
      const [existing] = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
      const tab = existing
        ? await chrome.tabs.update(existing.id, { url, active: true })
        : await chrome.tabs.create({ url, active: true });
      state.tabId = tab.id;
      return true;
    } catch { return false; }
  }

  async function openUrl(url, fromClick) {
    if (state.lockedMode === 'app') {
      window.location.href = url; // custom protocol: launches the app, page stays put
      return true;
    }
    if (EXT) return openInExtTab(url);
    const win = state.win;
    if (win && !win.closed) {
      try { win.location.href = url; return true; } catch { /* fall through */ }
    }
    if (fromClick) {
      state.win = window.open(url, WIN_NAME);
      return !!state.win;
    }
    return false;
  }

  function advanceIndex() {
    const q = queue();
    while (state.index < q.length && q[state.index].status !== 'pending') state.index++;
    return state.index < q.length;
  }

  function finish() {
    clearTimeout(state.timer);
    clearTimeout(state.watchdog);
    state.running = false; state.paused = false; state.needsClick = false;
    state.lockedMode = null; state.waitingFor = null;
    const failed = state.contacts.filter((c) => c.status === 'failed').length;
    notice(failed
      ? `Finished. ${failed} message(s) failed — see the table.`
      : 'Finished. Check WhatsApp that the last message went out.', failed ? 'warn' : '');
    render();
  }

  function schedule(ms) {
    clearTimeout(state.timer);
    state.nextAt = Date.now() + ms;
    state.timer = setTimeout(() => step(false), ms);
  }

  // What to do after a chat has been opened (manual modes) or reported (auto-send).
  function continueAfter() {
    if (!advanceIndex()) { state.timer = setTimeout(finish, 1500); render(); return; }
    if (!state.paused && !state.needsClick) schedule(delayMs());
    render();
  }

  async function step(fromClick) {
    if (!state.running) return;
    if (!advanceIndex()) return finish();
    if (state.paused && !fromClick) return;

    const contact = queue()[state.index];
    clearTimeout(state.timer);
    if (state.lockedMode === 'auto' && EXT) {
      // tells the content script this chat is ours to send
      await chrome.storage.local.set({ bulkwaPending: { phone: contact.phone, at: Date.now() } });
    }
    const ok = await openUrl(buildUrl(contact, state.lockedMode), fromClick);
    if (!state.running) return;
    if (!ok) {
      state.needsClick = true;
      notice(
        EXT ? 'Could not open the WhatsApp tab. Click <b>Open next now</b> to try again.'
        : fromClick
          ? 'The browser blocked the WhatsApp window. Allow pop-ups for this page, then click <b>Open next now</b>.'
          : 'This page can no longer control the WhatsApp tab. Open the sender from the extension icon to avoid this, ' +
            'or click <b>Open next now</b> (or press <kbd>N</kbd>) for each chat.',
        'warn');
      render();
      return;
    }
    contact.status = 'opened';
    state.index++;
    if (state.needsClick) { state.needsClick = false; state.paused = false; notice(''); }

    if (state.lockedMode === 'auto' && EXT) {
      // wait for the content script to report sent/failed before moving on
      state.waitingFor = contact;
      clearTimeout(state.watchdog);
      state.watchdog = setTimeout(() => onReport({ phone: contact.phone, status: 'failed', detail: 'no response from the WhatsApp tab' }), REPORT_TIMEOUT_MS);
      render();
      return;
    }
    continueAfter();
  }

  function onReport(d) {
    const c = state.contacts.find((x) => x.phone === d.phone && x.status === 'opened');
    if (!c) return;
    c.status = d.status === 'sent' ? 'sent' : 'failed';
    if (c.status === 'failed') notice(`Not sent to +${c.phone}: ${d.detail || 'unknown error'}.`, 'warn');
    if (state.running && state.waitingFor === c) {
      state.waitingFor = null;
      clearTimeout(state.watchdog);
      continueAfter();
      return;
    }
    render();
  }

  async function start() {
    if (!(await window.bulkwaLicense.ensureFresh())) { notice('Your subscription needs attention — see above.', 'bad'); return; }
    refreshList();
    if (!els.message.value.trim()) { notice('Write a message first.', 'bad'); return; }
    if (!queue().length) { notice('Add at least one valid number.', 'bad'); return; }
    state.index = 0;
    if (!advanceIndex()) { notice('Every number in the list has already been handled. Click <b>Reset progress</b> to start over.', 'warn'); return; }
    state.lockedMode = currentMode();
    state.running = true; state.paused = false; state.needsClick = false; state.waitingFor = null;
    notice(state.lockedMode === 'app'
      ? 'Opening chats in the WhatsApp app. Press Enter in WhatsApp to send each one.'
      : state.lockedMode === 'auto'
        ? 'Auto-send is on. Leave the WhatsApp Web tab alone; each message is sent automatically.'
        : 'Opening chats in a WhatsApp tab. Switch to it and press Enter to send each message.');
    // Start is a real click, so the first window.open is allowed by pop-up blockers.
    step(true);
  }

  els.start.addEventListener('click', start);
  els.pause.addEventListener('click', () => {
    if (!state.running) return;
    state.paused = !state.paused;
    if (state.paused) clearTimeout(state.timer);
    else if (!state.waitingFor) schedule(500);
    render();
  });
  els.next.addEventListener('click', () => { clearTimeout(state.timer); clearTimeout(state.watchdog); state.waitingFor = null; step(true); });
  els.skip.addEventListener('click', () => {
    if (!advanceIndex()) return finish();
    queue()[state.index].status = 'skipped';
    state.index++;
    if (state.waitingFor) { render(); return; } // the pending report moves things on
    continueAfter();
  });
  els.stop.addEventListener('click', () => {
    clearTimeout(state.timer);
    clearTimeout(state.watchdog);
    state.running = false; state.paused = false; state.needsClick = false;
    state.lockedMode = null; state.waitingFor = null;
    notice('Stopped. Press Start to continue with the numbers not handled yet.');
    render();
  });
  els.reset.addEventListener('click', () => {
    for (const c of state.contacts) if (c.status !== 'invalid') c.status = 'pending';
    notice('');
    render();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'n' && state.running && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      e.preventDefault(); els.next.click();
    }
  });

  for (const el of [els.numbers, els.cc, els.message, els.footer]) el.addEventListener('input', refreshList);
  // status reports from the auto-send content script
  if (EXT) {
    chrome.runtime.onMessage.addListener((d) => { if (d && d.source === 'bulk-wa') onReport(d); });
  }
  window.addEventListener('message', (e) => {
    if (e.origin === 'https://web.whatsapp.com' && e.data && e.data.source === 'bulk-wa') onReport(e.data);
  });
  if (!EXT) {
    // auto-send needs the extension's tab control; see the tips section
    els.autosend.checked = false;
    els.autosend.disabled = true;
    els.autosend.parentElement.querySelector('.hint').innerHTML =
      '— install the extension and open the sender from its toolbar icon to enable this.';
  }

  for (const el of [els.dedupe, els.mode, els.delay, els.jitter, els.autosend]) el.addEventListener('change', () => { persist(); refreshList(); });

  // ---------- updates ----------
  // Installed from the Chrome Web Store, Chrome downloads new versions by itself; the
  // background script records one as ready (bulkwaUpdate) and we offer to apply it now.
  // Unpacked (developer) installs have no update_url and never auto-update.
  async function checkForUpdate() {
    if (!EXT) return;
    const manifest = chrome.runtime.getManifest();
    $('version').textContent = 'v' + manifest.version;
    if (!manifest.update_url) return;
    const { bulkwaUpdate } = await chrome.storage.local.get('bulkwaUpdate');
    if (bulkwaUpdate) return showUpdate(bulkwaUpdate);
    try {
      const r = await chrome.runtime.requestUpdateCheck();
      // the download finishes in the background, then onUpdateAvailable stores bulkwaUpdate
      if (r && r.status === 'update_available') $('version').textContent += ` (downloading v${r.version}…)`;
    } catch { /* throttled: Chrome allows only a few checks per hour */ }
  }

  function showUpdate(version) {
    $('update-text').textContent = `Version ${version} is ready.` +
      (state.running ? ' Finish or stop the current run, then update.' : '');
    $('btn-update').disabled = state.running;
    $('update-banner').hidden = false;
  }

  $('btn-update').addEventListener('click', async () => {
    if (state.running) return;
    persist();
    await chrome.storage.local.set({ bulkwaReopen: true }); // background reopens this page after updating
    chrome.runtime.reload();
  });

  if (EXT) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.bulkwaUpdate && changes.bulkwaUpdate.newValue) showUpdate(changes.bulkwaUpdate.newValue);
    });
    checkForUpdate();
    setInterval(checkForUpdate, 30 * 60 * 1000);
  }

  // live countdown in the table
  setInterval(() => { if (state.running && !state.paused && !state.needsClick) render(); }, 1000);

  refreshList();
})();
