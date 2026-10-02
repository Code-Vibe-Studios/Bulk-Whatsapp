// Toolbar icon opens the sender page (or focuses it if already open).
async function openSender() {
  const url = chrome.runtime.getURL('app.html');
  // getContexts lists this extension's own open pages without needing the "tabs" permission
  const [ctx] = await chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [url] });
  if (ctx) {
    await chrome.tabs.update(ctx.tabId, { active: true });
    await chrome.windows.update(ctx.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
}
chrome.action.onClicked.addListener(openSender);

// A Web Store update has downloaded. Listening here stops Chrome from applying it mid-run;
// the sender page shows an "Update now" banner instead.
chrome.runtime.onUpdateAvailable.addListener(({ version }) => {
  chrome.storage.local.set({ bulkwaUpdate: version });
});

const newer = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
};

// Runs each time the extension starts, including right after "Update now" restarts it:
// reopen the sender if that is how we got here, and drop an update note that has been applied.
(async () => {
  const { bulkwaReopen, bulkwaUpdate } = await chrome.storage.local.get(['bulkwaReopen', 'bulkwaUpdate']);
  if (bulkwaUpdate && !newer(bulkwaUpdate, chrome.runtime.getManifest().version)) {
    await chrome.storage.local.remove('bulkwaUpdate');
  }
  if (bulkwaReopen) {
    await chrome.storage.local.remove(['bulkwaReopen', 'bulkwaUpdate']);
    openSender();
  }
})();
