// Subscription licence check through the Lemon Squeezy License API
// (https://docs.lemonsqueezy.com/api/license-api). No server of our own: the key is
// activated for this browser once, then re-validated every few hours. When the subscription
// ends, Lemon Squeezy expires the key and the sender locks.
//
// Exposes window.bulkwaLicense.ensureFresh(): resolves true when the sender may be used.
(() => {
  const CFG = window.BULKWA_CONFIG || {};
  const API = 'https://api.lemonsqueezy.com/v1/licenses/';
  const STORE_KEY = 'bulkwaLicense';
  const RECHECK_MS = 12 * 60 * 60 * 1000;      // validate online at most every 12 hours
  const OFFLINE_GRACE_MS = 3 * 24 * 60 * 60 * 1000; // keep working offline for 3 days
  const EXT = !!(window.chrome && chrome.storage && chrome.runtime && chrome.runtime.id);
  const configured = CFG.storeId != null;

  const $ = (id) => document.getElementById(id);
  let lic = null; // { key, instanceId, status, expiresAt, email, name, checkedAt }
  let active = false;

  // ---------- storage ----------
  const load = async () => (await chrome.storage.local.get(STORE_KEY))[STORE_KEY] || null;
  const save = async (v) => { lic = v; await chrome.storage.local.set({ [STORE_KEY]: v }); };
  const clear = async () => { lic = null; await chrome.storage.local.remove(STORE_KEY); };

  // ---------- API ----------
  async function call(action, params) {
    const res = await fetch(API + action, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });
    return res.json().catch(() => ({ error: `Unexpected response (${res.status})` }));
  }

  function belongsToUs(meta) {
    if (!meta || Number(meta.store_id) !== Number(CFG.storeId)) return false;
    const ids = (CFG.productIds || []).map(Number);
    return !ids.length || ids.includes(Number(meta.product_id));
  }

  function statusMessage(status) {
    if (status === 'expired') return 'Your subscription has ended. Renew it to keep using the sender.';
    if (status === 'disabled') return 'This licence key has been disabled.';
    if (status === 'inactive') return 'This licence key is not active yet.';
    return 'This licence key is not valid.';
  }

  function instanceName() {
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || 'browser';
    return `Bulk WhatsApp Sender — ${platform} — ${new Date().toISOString().slice(0, 10)}`;
  }

  async function activate(key) {
    const d = await call('activate', { license_key: key, instance_name: instanceName() });
    if (!d.activated) {
      const err = d.error || 'Could not activate this key.';
      throw new Error(/limit/i.test(err)
        ? 'This key is already active on the maximum number of browsers. Remove it from another browser first.'
        : err);
    }
    if (!belongsToUs(d.meta)) {
      await call('deactivate', { license_key: key, instance_id: d.instance.id }).catch(() => {});
      throw new Error('This key is not for Bulk WhatsApp Sender.');
    }
    if (d.license_key.status !== 'active') throw new Error(statusMessage(d.license_key.status));
    await save({
      key,
      instanceId: d.instance.id,
      status: d.license_key.status,
      expiresAt: d.license_key.expires_at,
      email: d.meta.customer_email,
      name: d.meta.customer_name,
      checkedAt: Date.now(),
    });
  }

  // Returns { ok, reason }. Network failures fall back to the offline grace period.
  async function validate() {
    let d;
    try {
      d = await call('validate', { license_key: lic.key, instance_id: lic.instanceId });
    } catch {
      const ok = Date.now() - lic.checkedAt < OFFLINE_GRACE_MS;
      return { ok, reason: ok ? '' : 'Could not reach the licence server. Connect to the internet and try again.' };
    }
    const status = d.license_key && d.license_key.status;
    if (d.valid && status === 'active' && belongsToUs(d.meta)) {
      await save({ ...lic, status, expiresAt: d.license_key.expires_at, checkedAt: Date.now() });
      return { ok: true };
    }
    if (status && status !== 'active') return { ok: false, reason: statusMessage(status) };
    if (d.error && /instance/i.test(d.error)) return { ok: false, reason: 'This browser was removed from your licence. Activate it again.', dropInstance: true };
    return { ok: false, reason: d.error || 'This licence key is not valid.' };
  }

  // ---------- UI ----------
  function render(reason) {
    document.body.classList.toggle('locked', !active);
    const line = $('license-line');
    if (!configured) {
      line.innerHTML = '<span class="warn-text">Licensing is off: set your Lemon Squeezy details in <code>config.js</code> before publishing.</span>';
      return;
    }
    if (active && lic) {
      line.textContent = '';
      line.append(`Subscription active${lic.email ? ` · ${lic.email}` : ''} · `);
      line.append(link('Manage subscription', CFG.manageUrl), ' · ');
      const remove = document.createElement('button');
      remove.className = 'link-button';
      remove.textContent = 'Remove from this browser';
      remove.addEventListener('click', removeFromBrowser);
      line.append(remove);
    } else {
      line.textContent = '';
    }
    $('license-error').textContent = reason || '';
    $('license-renew').hidden = !(lic && /ended|disabled/.test(reason || ''));
    if (!EXT) {
      $('license-error').textContent = 'Install the Bulk WhatsApp Sender extension and open it from its toolbar icon.';
      $('license-form').hidden = true;
    }
  }

  function link(text, href) {
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    return a;
  }

  async function removeFromBrowser() {
    if (!confirm('Remove the licence from this browser? You can activate it again on another one.')) return;
    try { await call('deactivate', { license_key: lic.key, instance_id: lic.instanceId }); } catch { /* offline: still forget it here */ }
    await clear();
    active = false;
    render('');
  }

  function wireForm() {
    if (CFG.checkoutUrl) $('license-buy').href = CFG.checkoutUrl; else $('license-buy').hidden = true;
    $('license-renew').href = CFG.manageUrl;
    $('license-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = $('license-key').value.trim();
      if (!key) return;
      const btn = $('license-activate');
      btn.disabled = true; btn.textContent = 'Checking…';
      try {
        await activate(key);
        active = true;
        render('');
      } catch (err) {
        render(err.message || 'Could not reach the licence server. Check your internet connection.');
      } finally {
        btn.disabled = false; btn.textContent = 'Activate';
      }
    });
  }

  // ---------- public ----------
  async function check(force) {
    if (!configured) { active = true; render(''); return true; }
    if (!EXT) { active = false; render(''); return false; }
    if (!lic) { active = false; render(''); return false; }
    if (!force && Date.now() - lic.checkedAt < RECHECK_MS) { active = true; render(''); return true; }
    const r = await validate();
    if (r.dropInstance) await save({ ...lic, instanceId: null });
    active = r.ok;
    if (!r.ok) $('license-key').value = lic.key;
    render(r.reason);
    return r.ok;
  }

  window.bulkwaLicense = {
    ensureFresh: () => check(false),
    isActive: () => active,
  };

  (async () => {
    wireForm();
    if (EXT && configured) lic = await load();
    // show cached state at once, then confirm online in the background
    await check(false);
    if (lic) check(true);
    setInterval(() => check(false), 60 * 60 * 1000);
  })();
})();
