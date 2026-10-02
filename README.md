# Bulk WhatsApp Sender

A single-page web tool: paste a list of WhatsApp numbers, write one message, and it opens a
chat for each number in turn (via `wa.me` links) with the message already filled in.

No server and no WhatsApp API. The page lives in `extension/app.html`; `index.html` redirects to it.

## Use it

1. Open the sender: click the extension's toolbar icon (see Auto-send below), or open
   `index.html` in any browser for manual mode (you press Enter for each chat).
2. Paste numbers, one per line. To add a name, put it after a comma: `9876543210, Ravi`.
   Numbers without a country code get the "Default country code" added.
3. Write the message. `{name}` is replaced with each contact's name.
   The **Footer line** (default `#This_is_a_property_of_code_vibe_studios`) is added after a
   blank line at the end. Clear it to send without a footer.
4. Pick the delay between chats and click **Start**.
5. With auto-send, messages go out on their own. In manual mode, press **Enter** in the
   WhatsApp tab for each chat before the next one loads.

Controls: **Pause/Resume**, **Open next now** (or press `N`), **Skip**, **Stop** (Start again
continues where you stopped), **Reset progress**.

## Auto-send (Chrome / Edge extension)

WhatsApp links only pre-fill a message, and WhatsApp Web cuts the link to any web page that
opens it, so a plain page cannot keep moving its tab from chat to chat. The extension in
`extension/` handles both: it drives the WhatsApp Web tab itself and presses Send.

1. Download this repository and open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**, click **Load unpacked**, choose the `extension` folder.
   After pulling an update, click the reload icon on the extension card.
3. Pin the extension (puzzle-piece menu) and click its icon. This opens the sender page.
4. Log in at https://web.whatsapp.com with the number you want to send from.
5. Tick **Auto-send** and click **Start**.

Your open WhatsApp Web tab is reused. For each number the extension opens the chat, waits
for the message to appear, presses Send, confirms the box cleared, and only then moves to the
next number after the "seconds between chats" pause. The table shows **sent** or **failed**
(for example "number is not on WhatsApp"). Send is only pressed in chats this page opened.

This automates WhatsApp Web, which WhatsApp does not officially support. Keep volumes low and
only message people who expect it. For large-scale or business sending, use the official
WhatsApp Business Platform (Cloud API).

## Subscription (Lemon Squeezy)

The sender only works with an active subscription. Customers buy through your Lemon Squeezy
checkout, receive a licence key by email, and paste it into the sender once. The extension
checks the key with Lemon Squeezy directly (no server needed):

- It re-checks every 12 hours. When a subscription is cancelled and runs out, or payments
  fail, Lemon Squeezy expires the key and the sender locks with a **Renew** link.
- Without internet it keeps working for up to 3 days since the last successful check.
- Keys from other stores or products are rejected. Each key works on as many browsers as the
  product's activation limit; customers can free one with **Remove from this browser**.

### Seller setup

1. Create a store at https://lemonsqueezy.com and a **subscription** product (monthly
   and/or yearly price).
2. On the product, turn on **Generate license keys** and set the activation limit (how many
   browsers one subscription can use, e.g. 1 or 2). Don't give the key its own fixed length:
   for subscription products Lemon Squeezy expires the key when the subscription ends.
3. Fill in `extension/config.js`: `storeId` (Settings → Stores), `productIds` (the product's
   ID) and `checkoutUrl` (the product's Share link).
4. Raise the version and publish (below). The publish Action refuses to publish while
   `storeId` is empty, so a free build can't reach customers by accident.

While `storeId` is empty, licensing is off and the sender shows a "Licensing is off" note.
Use that for your own testing.

The check runs inside the customer's browser, so a technical user could edit their copy to
skip it. That's the trade-off for not running a server; it stops normal customers, which is
what matters at this scale.

## Updates and publishing

Extensions loaded with **Load unpacked** never update themselves. To ship updates to customers
without them downloading anything, publish the extension to the Chrome Web Store (it can be
**Unlisted**, so only people with the link can find it). Then:

- Chrome downloads new versions in the background.
- The sender page shows **"Version x is ready. Update now"**. One click restarts the extension
  on the new version and reopens the sender with the customer's numbers and message kept.
  The button is disabled while a run is in progress.

### One-time setup

1. Create a Chrome Web Store developer account (one-time $5 fee):
   https://chrome.google.com/webstore/devconsole
2. Build the zip with `./scripts/package-extension.sh` (or download the `extension` artifact
   from the "Publish extension" GitHub Action) and upload it as a new item. Fill in the store
   listing and privacy tab (the extension sends only the licence key to Lemon Squeezy), set visibility to **Unlisted**,
   and submit for review. Note the extension ID.
3. Create Chrome Web Store API credentials (client ID, client secret, refresh token). The
   steps are at https://github.com/fregante/chrome-webstore-upload-keys
4. In GitHub: Settings → Secrets and variables → Actions, add `CWS_EXTENSION_ID`,
   `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`.
5. Customers install once from the store link (and remove any unpacked copy).

### Releasing an update

1. Change the code and raise `"version"` in `extension/manifest.json` (e.g. 1.3.0 → 1.3.1).
2. Merge to `main`. The **Publish extension** action uploads and publishes it.
3. After the store review (often hours, sometimes a few days), customers see **Update now**.

Pushes that don't change the version only build the zip; nothing is published.

## Open-with modes

| Mode | What happens |
|------|--------------|
| wa.me link | Opens `https://wa.me/<number>?text=...` (default) |
| WhatsApp Web (direct) | Opens `web.whatsapp.com/send?...`, which skips the wa.me "Continue to chat" page. Log in to WhatsApp Web first. |
| WhatsApp desktop app | Opens `whatsapp://send?...` in the installed app. Allow the browser prompt ("Always allow"). |

## Limitations

- WhatsApp click-to-chat links **cannot send a message on their own**. Each message has to
  be sent by pressing Enter/Send in WhatsApp. The tool automates opening each chat with the
  text filled in.
- Allow pop-ups for the page if the browser blocks the WhatsApp tab.
- Without the extension, WhatsApp Web stops the page from moving its tab after the first
  chat, so the run pauses and you click **Open next now** for each chat.
- Only message people who expect to hear from you. Bulk unsolicited messages can get a
  WhatsApp number banned.
