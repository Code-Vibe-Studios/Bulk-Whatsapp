// Runs inside WhatsApp Web. Only acts on chats opened by the Bulk WhatsApp Sender page:
// before opening a chat, the sender stores the number in extension storage, and only a chat
// for that number (opened within 2 minutes) is sent. Nothing is added to the link or message,
// and normal WhatsApp Web use is left alone.
(() => {
  // read now: WhatsApp rewrites the URL to "/" once it loads
  const phone = new URLSearchParams(location.search).get('phone') || '';
  if (!phone) return;

  chrome.storage.local.get('bulkwaPending').then(({ bulkwaPending: p }) => {
    if (!p || p.phone !== phone || Date.now() - p.at > 120000) return;
    chrome.storage.local.remove('bulkwaPending');
    autoSend();
  });

  function autoSend() {
    const TIMEOUT_MS = 60000;
    const started = Date.now();
    let phase = 'waiting'; // waiting -> clicked -> done
    let clickedAt = 0;
    let toastEl = null;

    function toast(text, color) {
      if (!document.body) return;
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.style.cssText =
          'position:fixed;z-index:2147483647;top:12px;left:50%;transform:translateX(-50%);' +
          'padding:8px 14px;border-radius:8px;font:600 14px system-ui,sans-serif;color:#fff;' +
          'box-shadow:0 2px 10px rgba(0,0,0,.3);pointer-events:none';
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = text;
      toastEl.style.background = color;
    }

    function report(status, detail) {
      phase = 'done';
      clearInterval(timer);
      toast(
        status === 'sent' ? `Bulk sender: sent to +${phone}` : `Bulk sender: NOT sent to +${phone} (${detail})`,
        status === 'sent' ? '#1e8e3e' : '#c62828'
      );
      const msg = { source: 'bulk-wa', status, phone, detail };
      try { chrome.runtime.sendMessage(msg).catch(() => {}); } catch (_) { /* extension reloaded */ }
      try { if (window.opener) window.opener.postMessage(msg, '*'); } catch (_) { /* link cut by WhatsApp */ }
    }

    const composer = () =>
      document.querySelector('footer div[contenteditable="true"]') ||
      document.querySelector('div[contenteditable="true"][data-tab="10"]');

    function sendButton() {
      const direct = document.querySelector('footer button[aria-label="Send"], button[aria-label="Send"]');
      if (direct) return direct;
      const icon = document.querySelector(
        'footer span[data-icon="send"], footer span[data-icon="wds-ic-send-filled"], footer span[data-icon*="send"]'
      );
      return icon ? icon.closest('button, [role="button"]') || icon : null;
    }

    function invalidNumberDialog() {
      const d = document.querySelector('[role="dialog"], div[data-animate-modal-popup="true"]');
      return d && /invalid|not on whatsapp|isn.t on whatsapp/i.test(d.textContent) ? d : null;
    }

    function pressEnter(el) {
      el.focus();
      for (const type of ['keydown', 'keypress', 'keyup']) {
        el.dispatchEvent(new KeyboardEvent(type, {
          key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true,
        }));
      }
    }

    function tick() {
      if (phase === 'done') return;
      if (Date.now() - started > TIMEOUT_MS) return report('failed', 'timed out');
      if (invalidNumberDialog()) return report('failed', 'number is not on WhatsApp');

      const box = composer();
      const hasText = box && box.textContent.trim().length > 0;

      if (phase === 'waiting') {
        toast(`Bulk sender: loading chat for +${phone}…`, '#1565c0');
        if (!hasText) return; // chat or pre-filled text not ready yet
        const btn = sendButton();
        if (btn) btn.click(); else pressEnter(box);
        phase = 'clicked';
        clickedAt = Date.now();
        return;
      }

      if (phase === 'clicked') {
        if (!hasText) return report('sent');
        // Still there after 3s: try Enter once more, then keep waiting until the timeout.
        if (Date.now() - clickedAt > 3000 && box) {
          const btn = sendButton();
          if (btn) btn.click(); else pressEnter(box);
          clickedAt = Date.now();
        }
      }
    }

    const timer = setInterval(tick, 500);
  }
})();
