# Security

## Reporting a problem

If you find a security problem in omask, such as a way for masked data to leave the device, a mark that restores to the wrong value, or a flaw in the website or extension, please email **support@omask.com** with "Security" in the subject. Do not open a public issue for it.

Please include what you found, how to reproduce it, and which version (website, or extension version from its menu). We will reply within 3 working days and tell you what we will do about it. Once it is fixed, we are happy to credit you, if you want.

A pattern the engine misses, such as an ID format it does not know, is not a security problem: please open an issue for it, with made-up data.

## What omask promises, and how to check it

- **Your text and images stay on your device.** The engine has no network code (see "Check it yourself" in the README). On omask.com, the browser enforces this through the page's Content Security Policy.
- **The extension does not collect anything.** It has no analytics and no server. Masked values are kept in your browser's local storage so that replies in old chats can still be restored; you can forget them at any time from the extension's menu.
- **Licence keys are checked offline.** An omask Pro key is a signed token that the extension and website check with a public key. No account and no lookup online.
- **The website counts visits without cookies.** omask.com records page views (path, country, referring site) on its own server, with no cookies and no third-party trackers. It never sees what you mask.

The full privacy policy is at <https://omask.com/privacy/>.
