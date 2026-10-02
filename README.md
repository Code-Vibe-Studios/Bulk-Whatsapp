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
