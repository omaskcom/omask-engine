# omask-engine

The engine of [omask](https://omask.com). It finds personal data in text, such as names, phone numbers, ID numbers, emails, card numbers and keys, and swaps it for marks like `[NAME_1]` before the text reaches an AI chat. When the AI replies, it puts the real values back.

This is the same code that runs on omask.com and in the omask extension for Chrome, Edge and Firefox, published so anyone can check what it does. It has no dependencies and makes no network requests.

> **中文简介：** 这是 omask 的识别引擎。它会在文字发给 AI 之前，找出姓名、电话、证件号、邮箱、卡号和密钥，也认得从表格里复制出来的内容，换成 `[NAME_1]` 这类标记；AI 回复后再换回真实内容。omask.com 网站和 Chrome、Edge、Firefox 扩展用的就是这份代码。公开出来是为了让任何人都能核实：识别全部在你的设备上进行，不联网。

## Try it

- [Mask text before pasting it into AI](https://omask.com/) and restore the reply
- [Cover faces and private text in screenshots](https://omask.com/image/)
- [Mask Word, Excel, PowerPoint and PDF files](https://omask.com/file/)
- [See what can still be read in a redacted PDF](https://omask.com/check/)
- [Put a watermark on a copy of your ID](https://omask.com/watermark/)
- [Guides](https://omask.com/guides/): redacting a PDF before uploading it to ChatGPT, anonymising an Excel customer list, and more

All of them run in your browser; nothing you open is uploaded. This repository holds the text engine and the image covers. The code that reads files, checks redacted PDFs and draws watermarks is not in it.

## What it finds

| Mark | What | How |
|---|---|---|
| `EMAIL` | Email addresses | by format |
| `PHONE` | Phone numbers in international format (`+852 …`, `+1 …`), and national formats of mainland China, Taiwan, Japan, Korea, Brazil, Spain, much of Europe and North America | by format |
| `ID` | ID numbers: China resident ID (with its check digit), Hong Kong, Taiwan (with its checksum), Japan My Number, India Aadhaar and PAN, UK National Insurance, Korea resident registration, Brazil CPF and CNPJ, Spain DNI/NIE, Mexico CURP and RFC, France NIR, Germany social insurance, US SSN, Singapore NRIC and FIN, Malaysia MyKad, Indonesia NIK, Thai ID cards; numbers from Vietnam, the Philippines and Cambodia and passport numbers after a label | by format, with checksums where the format has one, or by label |
| `CARD` | Bank card numbers (Luhn check) and IBANs (mod-97 check) | by format |
| `SECRET` | Private keys, API keys of well-known services, and passwords after a label such as `password:`, or in a table cell with such a label | by format and label |
| `IP` | IPv4 and IPv6 addresses | by format |
| `NAME` | Names after a label such as `Name:`, `姓名：`, `氏名：`; after "my name is" and its German, French, Spanish, Portuguese and Chinese equivalents; after "Hi" or "Dear" at the start of a line; on the line under a sign-off such as "Best regards,"; before Japanese and Korean honorifics (田中さん, 山田様, 김민수님, 박지영 씨); in the cells of a table. Once found, every other mention in the text too | by label and context |
| `ADDRESS` | Addresses after a label, in the cells of a table, and right after `地址是`, `住所は` or `주소는` without a colon | by label |
| `CUSTOM` | Words you list yourself | exact match |

**Tables.** Cells copied from a spreadsheet, a web page or a document have no colon: the label stands in the cell beside the value, or at the top of its column. The engine finds such tables in pasted text by tabs, bars, wide gaps, commas under a line of headings, or one cell on each line, and the labels tell it which cells hold names, addresses, passwords, and phone or passport numbers. In a list of goods or files "Name" is not a person, so those cells stay as they are. [test/tables.test.js](test/tables.test.js) holds the cases, also those where nothing may be masked.

**What it can miss:** names and addresses in the middle of a sentence with no label or greeting. Read the masked text before you send it. omask.com also offers an optional name finder for ordinary sentences, a model that runs in your browser; it is not in this repository. Masking is not full anonymisation: job titles, dates and unusual details can still identify someone.

## Use

```js
import { mask, restore } from "./src/engine.js";

const masked = mask("Write to Jane Cooper at jane.cooper@example.com or call (415) 555-0132.\nName: Jane Cooper");
masked.text;
// Write to [NAME_1] at [EMAIL_1] or call [PHONE_1].
// Name: [NAME_1]

restore("Hi [NAME_1], we emailed [EMAIL_1].", masked.vault).text;
// Hi Jane Cooper, we emailed jane.cooper@example.com.
```

- `detect(text, { types, customWords, knownNames, sheet })` returns what was found: `{ start, end, type, value }`. `knownNames` are names the caller already knows, such as the values under a “Name” column of a spreadsheet; they are found wherever they appear. `sheet: true` says that the text was made from the tables of a file, where a “Name” column always holds names.
- `readTable(rows)` takes a table you already have as rows of cells and returns the values its labels give away: `{ row, col, start, end, type }`, with places inside the cells. Values known by their format alone, such as email addresses, are left to `detect`.
- `mask(text, { vault, keep, types, customWords })` returns `{ text, segments, vault }`. Pass the vault back in to keep marks stable across messages. Values in `keep` stay as they are.
- `restore(text, vault)` returns `{ text, restored, unknown }`. It tolerates the small changes chat models make to marks: case, spaces, `【】` and Markdown escapes.

`src/cover.js` is the image side: it builds the solid or random-pixel covers that omask.com writes over parts of a picture. The random "mosaic" never reads the picture, so there is nothing in it to decode.

## Check it yourself

**It makes no network requests.** Search the code: there is no `fetch`, `XMLHttpRequest`, `WebSocket`, `import()` of a URL or any other way out.

```sh
grep -nE "fetch|XMLHttpRequest|WebSocket|sendBeacon|https?://" src/*.js
```

The one line it finds builds `new URL("http://[…]")` only to check whether a string is a valid IPv6 address; nothing is requested.

**omask.com cannot send your text anywhere.** The text page is served with a Content Security Policy of `connect-src 'none'`, so the browser itself blocks any connection from it. Its optional name finder runs in two workers: one downloads the model from omask.com and is never given your text, the other reads the text and may connect to nothing. The image, file, PDF check and watermark pages allow `connect-src 'self'`, only to download their own helpers from omask.com (the face finder, the text reader for screenshots and scanned pages, and the PDF reader); they cannot reach any other server. You can see the policy in your browser's developer tools, under Network, in the page's response headers.

**The extension runs this exact file.** Each release here is tagged with the first extension version that has it: `v0.7.4` is the engine of extension 0.7.4, and `v0.7.0` that of 0.7.0 to 0.7.3. To compare, install the extension, check out the tag for its version, find its folder (on `chrome://extensions`, turn on Developer mode and note the ID; the folder is under your browser profile, in `Extensions/<ID>/<version>_0/`), then:

```sh
shasum -a 256 src/engine.js "<extension folder>/engine.js"
```

The two hashes should be the same. The extension asks only for the `storage` permission and runs only on the chat sites its manifest lists: ChatGPT, Claude, Gemini, DeepSeek, Grok, Perplexity, Kimi, Qwen, Qianwen, Doubao, Dola, Yuanbao, ChatGLM, Z.ai, Wenxin and MiniMax.

**Run the tests:**

```sh
npm test
```

Node.js 20 or later, nothing to install.

## Licence

GPL-3.0. See [LICENSE](LICENSE). You may read, run, change and share this code; if you ship it, or a changed version of it, in your own software, that software must be released under the GPL too.

omask.com also uses this code in omask Pro, its paid extension. As the copyright holder, omask can do that under separate terms.

## Contributing

Bug reports are very welcome, especially text the engine should have masked and did not, or masked when it should not have. Please open an issue with an example, using made-up data.

We do not accept pull requests for now, so that the code can keep being used in omask Pro. For security problems, see [SECURITY.md](SECURITY.md).
