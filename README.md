# Bulk WhatsApp Sender

A single-page web tool: paste a list of WhatsApp numbers, write one message, and it opens a
chat for each number in turn (via `wa.me` links) with the message already filled in.

No server, no install, no WhatsApp API: just open `index.html` in a browser.

## Use it

1. Open `index.html` in Chrome, Edge or Firefox (double-click it, or host it on GitHub Pages).
2. Paste numbers, one per line. To add a name, put it after a comma: `9876543210, Ravi`.
   Numbers without a country code get the "Default country code" added.
3. Write the message. `{name}` is replaced with each contact's name.
4. Pick the delay between chats (3 s ≈ 100 numbers in 5 minutes) and click **Start**.
5. A WhatsApp tab opens and is reused for every number. In that tab, press **Enter** to send
   each message before the next chat loads.

Controls: **Pause/Resume**, **Open next now** (or press `N`), **Skip**, **Stop** (Start again
continues where you stopped), **Reset progress**.

## Auto-send (Chrome / Edge extension)

WhatsApp links only pre-fill a message. To have it sent automatically:

1. Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder of this project.
3. Log in at https://web.whatsapp.com with the number you want to send from.
4. In the sender page tick **Auto-send**, set 15–20 seconds between chats, and click **Start**.

The extension only acts on chats opened by this page (links carrying `#bulkwa-autosend`). It
waits for the message to appear in the chat box, presses Send, and checks the box cleared.
The table marks each number **sent** or **failed** (for example "number is not on WhatsApp")
when the browser keeps the page linked to the WhatsApp tab. Otherwise it shows **opened** and
the result is shown as a banner at the top of WhatsApp Web.

This automates WhatsApp Web, which WhatsApp does not officially support. Keep volumes low and
only message people who expect it. For large-scale or business sending, use the official
WhatsApp Business Platform (Cloud API).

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
- If the browser stops the page from controlling the WhatsApp tab (for example, you closed
  it), the run pauses and you click **Open next now** for each chat.
- Only message people who expect to hear from you. Bulk unsolicited messages can get a
  WhatsApp number banned.
