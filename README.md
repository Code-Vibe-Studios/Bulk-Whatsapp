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
