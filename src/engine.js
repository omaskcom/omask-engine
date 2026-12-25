// Detection, masking and restoring. Pure functions, no DOM and no network,
// so the same file runs in the browser and in the Node tests.

const HAN = "\\u4e00-\\u9fa5";
const CJK = "\\u3005\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7a3"; // Han, kana and Hangul

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i];
    if (i % 2) d = d > 4 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

function ibanValid(value) {
  const s = value.replace(/ /g, "");
  if (s.length < 15) return false;
  let rem = 0;
  for (const c of s.slice(4) + s.slice(0, 4)) {
    const n = parseInt(c, 36);
    rem = (rem * (n > 9 ? 100 : 10) + n) % 97;
  }
  return rem === 1;
}

// The pattern can run into an upper-case word after the IBAN; drop trailing groups until it checks out.
function trimIban(value) {
  for (let v = value; v; v = v.includes(" ") ? v.slice(0, v.lastIndexOf(" ")) : "") {
    if (ibanValid(v)) return v;
  }
  return false;
}

function isIPv6(value) {
  if ((value.match(/:/g) || []).length < 2) return false;
  try {
    new URL(`http://[${value}]`);
    return true;
  } catch {
    return false;
  }
}

// Taiwan national ID: the letter stands for two digits, then a weighted sum must divide by 10.
function taiwanId(value) {
  const n = "ABCDEFGHJKLMNPQRSTUVXYWZIO".indexOf(value[0]) + 10;
  let sum = Math.floor(n / 10) + (n % 10) * 9 + Number(value[9]);
  for (let i = 1; i < 9; i++) sum += value[i] * (9 - i);
  return sum % 10 === 0;
}

const digitsOf = (s) => s.replace(/\D/g, "");
const validDate = (month, day) => month >= 1 && month <= 12 && day >= 1 && day <= 31;

// Japan My Number
function myNumber(d) {
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += d[10 - i] * (i < 6 ? i + 2 : i - 4);
  const rest = sum % 11;
  return Number(d[11]) === (rest <= 1 ? 0 : 11 - rest);
}

// India Aadhaar (Verhoeff check)
const times = (a, b) => (a < 5 ? (b < 5 ? (a + b) % 5 : ((a + b) % 5) + 5) : b < 5 ? ((a - b + 5) % 5) + 5 : (a - b + 5) % 5);
function aadhaar(d) {
  const step = [1, 5, 7, 6, 2, 8, 3, 0, 9, 4];
  let c = 0;
  [...d].reverse().forEach((ch, i) => {
    let n = Number(ch);
    for (let k = 0; k < i % 8; k++) n = step[n];
    c = times(c, n);
  });
  return c === 0 && d[0] > "1";
}

// Brazil CPF
function cpf(d) {
  if (/^(\d)\1+$/.test(d)) return false;
  return [9, 10].every((n) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += d[i] * (n + 1 - i);
    return ((sum * 10) % 11) % 10 === Number(d[n]);
  });
}

// Spain DNI and NIE
function dni(value) {
  const v = value.replace(/-/g, "");
  return "TRWAGMYFPDXBNJZSQVHLCKE"[Number(v.slice(0, -1).replace(/^[XYZ]/, (c) => "XYZ".indexOf(c))) % 23] === v.at(-1);
}

// France social security number
function nir(value) {
  const v = value.replace(/ /g, "").replace("2A", "19").replace("2B", "18");
  return 97 - (Number(v.slice(0, 13)) % 97) === Number(v.slice(13));
}

// Singapore NRIC and FIN: seven weighted digits decide the last letter, with a different table for each first letter.
function nric(value) {
  const v = value.toUpperCase();
  let sum = { S: 0, F: 0, T: 4, G: 4, M: 3 }[v[0]];
  [2, 7, 6, 5, 4, 3, 2].forEach((w, i) => (sum += w * v[i + 1]));
  return { S: "JZIHGFEDCBA", T: "JZIHGFEDCBA", F: "XWUTRQPNMLK", G: "XWUTRQPNMLK", M: "XWUTRQPNJLK" }[v[0]][sum % 11] === v[8];
}

// Malaysia MyKad: a birth date, then a place-of-birth code; the codes left out here were never given out.
function myKad(value) {
  const d = digitsOf(value);
  const place = +d.slice(6, 8);
  return validDate(+d.slice(2, 4), +d.slice(4, 6)) && place > 0 && place < 94 && !(place > 16 && place < 21) && ![69, 70, 73, 80, 81].includes(place);
}

// Indonesia NIK: province, regency, district, then a birth date whose day is 40 higher for women.
function nik(d) {
  const day = +d.slice(6, 8);
  return /^(?:1[1-9]|21|3[1-6]|5[1-3]|6[1-5]|7[1-6]|8[12]|9[1-7])(?!00)\d\d(?!00)/.test(d) && validDate(+d.slice(8, 10), day > 40 ? day - 40 : day);
}

// Thailand: the thirteenth digit checks the first twelve.
function thaiId(value) {
  const d = digitsOf(value);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += d[i] * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(d[12]);
}

const digitCount = (s) => s.replace(/\D/g, "").length;

const KANA = "\\u3005\\u3040-\\u30ff\\u4e00-\\u9fff";
const LATIN_NAME = "\\p{Lu}[\\p{L}'’-]+(?:[ \\t](?:(?:da|de|do|dos|das|del|la|le|di|du|von|van|der|den|y|e)[ \\t]){0,2}\\p{Lu}[\\p{L}'’.-]*){0,4}";

// Up to three capitalised words that end in a lowercase letter, so "ChatGPT" and "IT" are not names.
const NAME_WORD = "\\p{Lu}[\\p{L}'’-]*\\p{Ll}(?![\\p{L}'’-])";
const NAME_WORDS = `${NAME_WORD}(?:[ \\t]${NAME_WORD}){0,2}`;

// Words that follow "Hi", "Dear" or a sign-off without being a person's name.
const NOT_NAME = new Set(`sir sirs madam madame team all everyone everybody there customer customers client clients hiring manager
  managers valued friend friends guys folks colleague colleagues support service sales admin member members partner partners user
  users reader readers committee board editor recruiter mom mum dad mother father sister brother grandma grandpa boss chat claude
  gemini copilot deepseek bard siri alexa assistant bot world mr mrs ms miss dr prof again back good morning afternoon evening
  thanks thank please the department office desk hr finance grüße gruß kollegen kolleginnen kunden damen herren leute freunde
  alle zusammen amigos todos equipe equipo tous amis monsieur señor señora senhor senhora cliente mundo welt monde diary google
  apple microsoft amazon openai corp inc ltd llc gmbh limited company group`.split(/\s+/));
const personName = (v) => !v.split(/[ \t]+/).some((w) => NOT_NAME.has(w.toLowerCase()));
// Japanese and Korean names before an honorific (田中さん, 山田様, 김민수님, 박지영 씨), minus roles and set phrases.
const JA_KANJI = "\\u3005\\u4e00-\\u9fff";
const JA_KATA = "\\u30a1-\\u30fa\\u30fc";
const JA_NOT_NAME = new Set(`店員 患者 社長 部長 課長 係長 次長 室長 所長 院長 会長 店長 専務 常務 取締役 先輩 後輩 担当 担当者 利用者 購入者
  会員 顧客 取引先 関係者 家族 両親 友人 隣人 大家 医者 看護師 運転手 業者 職人 大工 庭師 管理人 配達員 受付 先生 教授 校長 生徒
  学生 講師 駅員 警察 弁護士 税理士 社員 新人 上司 部下 同僚 各位 苦労 世話 馳走 旦那 女将 親方 師匠 大将 親分 祖父 祖母 叔父 叔母
  伯父 伯母 息子 子供 奥様 皇太子 天皇 王子 王女 契約者 申込者 応募者 参加者 出席者 当選者 受講者 来場者 投稿者 作者 筆者 読者
  視聴者 相談者 依頼者 発注者 受注者 送信者 差出人 受取人 宛先 先方 当方 本人 個人 他人 恋人 主人 大人 御中 貴社 弊社 皆 神 仏
  院生 留学生 卒業生 受験生 新入生 同級生 選手 歌手 助手 相手`.split(/\s+/));
const JA_NOT_KATA = new Set(`ママ パパ サンタ ドライバー スタッフ ユーザー メンバー オーナー マネージャー シェフ ナース ゲスト ファン チーム
  クライアント カスタマー オペレーター エンジニア デザイナー リーダー ボス ベビー キャスト モデル パート アルバイト バイト ホスト
  ガイド コーチ トレーナー ドクター サポート ショップ`.split(/\s+/));
const jaName = (v) => {
  const w = v.replace(/[ 　]/g, "");
  return !JA_NOT_NAME.has(w) && !JA_NOT_KATA.has(w) && !/[者員屋師士長主手家客様]$|[同模仕異多有左斯]$/.test(w);
};
const KO_NOT_NAME = new Set(`고객 회원 선생 사장 부장 과장 차장 팀장 대리 주임 실장 이사 상무 전무 회장 대표 원장 소장 국장 처장 총장
  교수 교장 학장 기사 사모 아버 어머 할아버 할머 부모 조부모 아드 장모 장인 시어머 시아버 하느 하나 부처 예수 선배 후배 작가
  감독 매니저 학생 학부모 어르신 주인 여러 아저 아가 마음 직원 사원 팀원 의원 연구원 상담원 공무원 승무원 은행원 교직원 기자
  독자 손님 선수 코치 셰프 목사 신부 수녀 임금 공주 왕자 도련 사부 스승 멘토 리더 멤버 군수 관리 관리자 담당자 운영자 판매자
  구매자 사용자 이용자 신청자 참가자 보호자 작성자 질문자 시청자 구독자 개발자 작업자 책임자 대표자 수신자 발신자 가입자
  당첨자 응모자 지원자 후원자 기부자 투자자 고객센터 디자이너 엔지니어 유튜버 오라버 따님 사위 며느`.split(/\s+/));
const koName = (v) => !KO_NOT_NAME.has(v) && !/[장사생]$/.test(v);

const SIGN_OFF = "(?:(?:Best|Kind|Warm(?:est)?)[ \\t]+[Rr]egards|Regards|Best(?:[ \\t]+wishes)?|Thanks|Thank[ \\t]+you|Many[ \\t]+thanks|Cheers|Sincerely(?:[ \\t]+yours)?|Yours[ \\t]+(?:sincerely|truly)|Viele[ \\t]+Grüße|Liebe[ \\t]+Grüße|Beste[ \\t]+Grüße|Mit[ \\t]+freundlichen[ \\t]+Grüßen|Cordialement|Bien[ \\t]+à[ \\t]+vous|Saludos(?:[ \\t]+cordiales)?|Un[ \\t]+saludo|Atenciosamente|Abraços|Att)";

// Values after "password:" that are code or config references, not secrets.
const NOT_SECRET =
  /^(?:string|number|boolean|null|none|nil|undefined|true|false|required|optional)$|^(?:\$[{(]|\{\{|<\w+>$|process\.env|os\.|env\.|\[[A-Z]+_\d+\])/i;

function cleanSecret(value) {
  const v = value.replace(/[,;.)\]}]+$/, "");
  return v.length >= 3 && !NOT_SECRET.test(v) && !NOT_SECRET.test(value) ? v : false;
}

/*
 * Each rule: [type, regex, refine?]
 * - If the regex has a capture group, only that group is masked, so labels stay readable.
 * - refine(value) returns false to reject, true to accept, or a shorter prefix to mask.
 * Earlier rules win when two match exactly the same text.
 */
const RULES = [
  ["SECRET", /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/dg],
  ["SECRET", /(?<![A-Za-z0-9])(?:sk-[\w-]{20,}|[spr]k_(?:live|test)_\w{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|gh[pousr]_\w{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|xox[abeoprs]-[\w-]{10,}|AIza[\w-]{35}|npm_\w{36}|hf_\w{30,}|LTAI\w{12,})/dg],
  ["SECRET", /(?<![\w-])eyJ[\w-]{8,}\.[\w-]+\.[\w-]*/dg],
  ["SECRET", /\b(?:Bearer|Basic)\s+([\w.~+/=-]{12,})/dgi],
  ["SECRET", /:\/\/([^\s:@/]{0,256}:[^\s@/]{1,256})@/dg],
  ["SECRET", /(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?key|token|private[_-]?key|密码|密碼|口令|密钥|密鑰|金鑰|パスワード|暗証番号|비밀번호|암호|passwort|kennwort|mot de passe|contraseña|senha)["']?\s*[:=：]\s*(?:"([^"\n]{3,})"|'([^'\n]{3,})'|([^\s"'，。、；]{3,}))/dgi, cleanSecret],
  ["SECRET", /(?:密码|密碼|口令|密钥|密鑰|金鑰)(?:是|为|為)\s*([\x21-\x7e]{4,})/dg, cleanSecret],
  ["SECRET", /(?:(?:パスワード|暗証番号)は|(?:비밀번호|암호)[는은])\s*([\x21-\x7e]{4,})/dg, cleanSecret],

  ["EMAIL", /(?<![\w.%+-])[\w.%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}/dg,
    (v) => !/^git@|\.(?:png|jpe?g|gif|webp|svg)$/i.test(v)],

  ["ID", /(?<!\d)[1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![\dA-Za-z])/dg],
  ["ID", /(?<![\d-])(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?![\d-])/dg],
  ["ID", /(?:护照|護照|passport)(?:号码|號碼|号|號| number| no\.?)?["']?\s*[:：]\s*["']?([A-Z0-9]{7,10})\b/dgi, (v) => /\d{5}/.test(v)],

  ["ID", /(?<![A-Za-z0-9])[A-Z]{1,2}\d{6}[(（][0-9A][)）]/dg], // Hong Kong
  ["ID", /(?<![A-Za-z0-9])[A-Z][1289]\d{8}(?![A-Za-z0-9])/dg, taiwanId],
  ["ID", /身[份分]?[证證](?:明文件)?(?:字[号號]|号码|號碼|号|號)?["']?\s*[:：]\s*["']?([A-Za-z]{1,2}\d{6,9}[A-Za-z]?)(?![A-Za-z0-9])/dg],

  ["ID", /(?<!\d)\d{4}([ -])\d{4}\1\d{4}(?![ -]?\d)/dg, (v) => myNumber(digitsOf(v)) || aadhaar(digitsOf(v)), true], // Japan, India
  ["ID", /(?<![A-Za-z0-9])[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/dg], // India PAN
  ["ID", /(?<![A-Za-z0-9])(?!BG|GB|NK|KN|TN|NT|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z] ?\d{2} ?\d{2} ?\d{2} ?[A-D](?![A-Za-z0-9])/dg], // UK
  ["ID", /(?<!\d)\d{6}-[1-8]\d{6}(?!\d)/dg, (v) => validDate(+v.slice(2, 4), +v.slice(4, 6))], // Korea
  ["ID", /(?<![\d.-])\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/dg], // Brazil CPF
  ["ID", /(?<![\d.-])\d{11}(?!\d)/dg, cpf],
  ["ID", /(?<![A-Z0-9])[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2}(?!\d)/dg], // Brazil CNPJ
  ["ID", /(?<![A-Za-z0-9])(?:\d{8}|[XYZ]-?\d{7})-?[A-Z](?![A-Za-z0-9])/dg, dni], // Spain
  ["ID", /(?<![A-Za-z0-9])[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d(?![A-Za-z0-9])/dg], // Mexico CURP
  ["ID", /(?<![A-Za-zÑ0-9&])[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}(?![A-Za-z0-9])/dg, // Mexico RFC
    (v) => validDate(+v.slice(-7, -5), +v.slice(-5, -3))],
  ["ID", /(?<!\d)[12] ?\d{2} ?\d{2} ?(?:\d{2}|2[AB]) ?\d{3} ?\d{3} ?\d{2}(?!\d)/dg, nir], // France
  ["ID", /(?<![A-Za-z0-9])\d{2} ?\d{6} ?[A-Z] ?\d{3}(?![A-Za-z0-9])/dg, // Germany social insurance
    (v) => { const d = v.replace(/ /g, ""); return validDate(+d.slice(4, 6), +d.slice(2, 4)); }],
  ["ID", /(?:マイナンバー|個人番号|旅券番号|パスポート番号|免許証番号|주민등록번호|여권번호|운전면허번호|사업자등록번호|[Ss]teuer-?(?:ID|[Nn]ummer)|[Ss]teueridentifikationsnummer|[Aa]usweisnummer|[Pp]ersonalausweis|[Rr]eisepass(?:nummer)?|[Pp]asseport|[Pp]asaporte|[Pp]assaporte|[Cc]arte d['’]identité|SIRET|SIREN|DNI|NIE|CURP|RFC|RG|CPF|CNPJ)(?: n[°º.]| número| numéro)?["']?\s*[:：]\s*["']?([A-Z0-9][A-Z0-9 ./-]{4,20}[A-Z0-9])(?![A-Za-z0-9])/dg,
    (v) => digitCount(v) >= 5],

  ["ID", /(?<![A-Za-z0-9])[STFGM]\d{7}[A-Z](?![A-Za-z0-9])/dgi, nric], // Singapore
  ["ID", /(?<![\d-])\d{6}-\d{2}-\d{4}(?![\d-])/dg, myKad], // Malaysia
  ["ID", /(?<![\d-])[1-8]([- ])\d{4}\1\d{5}\1\d{2}\1\d(?![\d-])/dg, thaiId, true], // Thailand; without separators only after a label
  // Thailand, Vietnam, Indonesia, Malaysia, the Philippines, Cambodia and Singapore: any number after its label.
  ["ID", /(?<!\p{L})(?:NRIC|MyKad|(?:IC|I\.C\.)(?= ?(?:[Nn]o|[Nn]umber|:))|[Kk]ad [Pp]engenalan|NIK|KTP|(?:[Nn]o(?:mor|\.)? )?[Pp]aspor|CCCD|CMND|[Cc]ăn cước(?: công dân)?|[Ss]ố định danh(?: cá nhân)?|[Hh]ộ chiếu|SSS|TIN|UMID|PhilHealth|PhilSys|PCN|เลข(?:ประจำตัว|ที่บัตร|บัตร)ประชาชน|บัตรประชาชน|(?:เลขที่)?หนังสือเดินทาง|អត្តសញ្ញាណប័ណ្ណ(?:សញ្ជាតិខ្មែរ)?|លិខិតឆ្លងដែន)(?: ?(?:[Nn]o\.?|[Nn]umber|[Nn]omor|số|លេខ|ID))?["']?\s*[:：៖]\s*["']?([A-Z]{0,3} ?\d[\d -]{4,20}[\dA-Z])(?![A-Za-z0-9])/dgu,
    (v) => digitCount(v) >= 6],

  ["CARD", /(?<!\d)(?:\d{13,19}|\d{4}([ -])\d{4}\1\d{4}\1\d{4}(?:\1\d{1,3})?|3\d{3}[ -]\d{6}[ -]\d{5})(?!\d)/dg,
    (v) => /^(?:[3-6]|2[2-7])/.test(v) && luhn(v.replace(/\D/g, "")), true],
  ["CARD", /(?:银行卡号?|卡号|银行账[号户]|銀行卡號?|卡號|銀行[帳賬][號戶]|口座番号|계좌번호|kontonummer|número de cuenta|numéro de compte|account (?:number|no\.?))["']?\s*[:：]\s*["']?(\d[\d -]{6,28}\d)/dgi],
  ["CARD", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/dg, trimIban],

  ["ID", /(?<!\d)\d{16}(?!\d)/dg, nik], // Indonesia, after the cards: a real card number stays a card

  ["PHONE", /(?<![\d.])(?:(?:\+|00)?86[- ]?)?1[3-9]\d(?:[- ]?\d{4}){2}(?!\d)/dg],
  ["PHONE", /(?<!\d)(?:\(0\d{2,3}\) ?|0\d{2,3}[- ])\d{7,8}(?!\d)/dg],
  ["PHONE", /(?<!\d)09\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/dg], // Taiwan mobile
  ["PHONE", /(?<!\d)(?:\(0\d{1,2}\) ?|0\d{1,2}-)\d{3,4}-?\d{4}(?!\d)/dg],
  ["PHONE", /(?:电话|電話|手机|手機|手提|携帯|전화|휴대폰|휴대전화|연락처|(?<![A-Za-z])(?:tel|phone|mobile|whatsapp|telefon|handy|mobil|rufnummer|téléphone|portable|teléfono|móvil|celular|telefone))(?:号码|號碼|番号|번호|号|號| number| no)?\.?["']?\s*[:：]\s*["']?(\(?\d[\d ()./-]{5,18}\d)(?!\d)/dgi,
    (v) => digitCount(v) >= 7 && digitCount(v) <= 13],
  ["PHONE", /(?<![\d.,/-])0[1-9]\d{0,3}(?:[ ./-]\d{2,8}){1,5}(?!\d)/dg, // national format in Japan, Korea and much of Europe
    (v) => digitCount(v) >= 9 && digitCount(v) <= 12 && !/^\d{2}([./-])\d{2}\1\d{4}/.test(v)],
  ["PHONE", /(?<!\d)0(?:[789]0\d{8}|1[016789]\d{7,8})(?!\d)/dg], // Japan and Korea mobile, no separators
  ["PHONE", /(?<!\d)(?:\(\d{2}\) ?9?\d{4}[- ]?\d{4}|\d{2} 9?\d{4}-\d{4})(?!\d)/dg], // Brazil
  ["PHONE", /(?<![\d.,] ?)[67]\d{2}(?: \d{3} \d{3}|(?: \d{2}){3})(?![\d,.]| \d)/dg], // Spain mobile
  ["PHONE", /(?<![\w+])\+\d{1,3}[ .-]?(?:\(\d{1,4}\)[ .-]?)?\d{1,4}(?:[ .-]?\d{2,4}){1,4}(?!\d)/dg,
    (v) => digitCount(v) >= 8 && digitCount(v) <= 15],
  ["PHONE", /(?<![\d.-])(?:1[ .-])?(?:\(\d{3}\) ?|\d{3}[.-])\d{3}[ .-]\d{4}(?![\d-])/dg],

  ["IP", /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\d|\.\d)/dg,
    (v) => !/^(?:127\.|0\.0\.0\.0|255\.)/.test(v)],
  ["IP", /(?<![\w:.])[0-9a-f:]{6,39}(?![\w:])/dgi, isIPv6],

  ["NAME", new RegExp(`(?:姓名|联系人|收件人|收货人|寄件人|申请人|负责人|法定代表人|经办人|患者|户名|聯絡人|聯繫人|收貨人|申請人|負責人|經辦人|戶名|病人|承租人|出租人|租客|租户|租戶|房东|房東|业主|業主|买方|賣方|买家|賣家|卖方|買方|委托人|委託人|投保人|被保险人|被保險人|借款人|担保人|擔保人)["”]?\\s*[:：]\\s*["“]?([${HAN}·]{2,4}?)(?=[^${HAN}·]|$|电话|手机|身份|性别|年龄|地址|邮箱|先生|女士|電話|手機|手提|身分|性別|年齡|電郵|郵箱|小姐)`, "dg")],
  ["NAME", /\b(?:[Ff]irst|[Ll]ast|[Ff]ull|[Cc]ustomer|[Pp]atient|[Cc]ontact|[Uu]ser)[ _]?[Nn]ame["']?\s*[:=]\s*["']?(\p{Lu}[\p{L}'’-]+(?:[ \t]\p{Lu}[\p{L}'’.-]*){0,3})/dgu],
  ["NAME", /\b(?:[Nn]ame|NAME|[Cc]ontact|[Pp]atient|[Cc]ustomer|[Aa]ttn|[Tt]enant|[Ll]andlord|[Aa]pplicant|[Cc]lient|[Rr]ecipient|[Ee]mployee|[Bb]orrower|[Gg]uarantor|[Pp]olicyholder|[Ii]nsured|[Bb]uyer|[Ss]eller|[Ss]tudent)["']?\s*[:=]\s*["']?(\p{Lu}[\p{L}'’-]+(?:[ \t]\p{Lu}[\p{L}'’.-]*){1,3})/dgu],
  ["NAME", new RegExp(`(?:氏名|お?名前|担当者名?|宛名|受取人|お客様名|顧客名|賃借人|賃貸人|借主|貸主|契約者名?|申込者名?|患者名?)["”]?\\s*[:：]\\s*["“]?([${KANA}]{1,6}?[ 　](?!電話|携帯|住所|メール|性別|年齢|生年)[${KANA}]{1,6}?|[${KANA}]{2,8}?)(?=様|さん|[^${KANA}]|$)`, "dg")],
  ["NAME", /(?:이름|성명|성함|고객명?|담당자명?|수신인|받는 ?사람|예금주|임차인|임대인|계약자|신청인|신청자|환자)["”]?\s*[:：]\s*["“]?([가-힣]{2,5}?)(?=님|씨|전화|연락처|주소|[^가-힣]|$)/dg],
  ["NAME", new RegExp(`(?<!\\p{L})(?:[Vv]orname|[Nn]achname|[Kk]unde|[Aa]nsprechpartner(?:in)?|[Nn]om(?: complet| de famille)?|[Pp]rénom|[Nn]ombre(?: completo| y apellidos)?|[Aa]pellidos?|[Nn]ome(?: completo)?|[Ss]obrenome|[Cc]liente|[Cc]ontacto|[Cc]ontato|[Mm]ieter(?:in)?|[Vv]ermieter(?:in)?|[Aa]ntragsteller(?:in)?|[Ee]mpfänger(?:in)?|[Pp]atient(?:in)?|[Ll]ocataire|[Bb]ailleur|[Cc]lient|[Dd]estinataire|[Dd]emandeur|[Ii]nquilino|[Aa]rrendatario|[Aa]rrendador|[Ll]ocatário|[Ll]ocador|[Ss]olicitante|[Dd]estinatário|[Dd]estinatario|[Pp]aciente)["']?\\s*[:=]\\s*["']?(${LATIN_NAME})`, "dgu")],
  ["NAME", new RegExp(`(?<!\\p{L})(?:Herrn?|Frau|Mme|Mlle|M\\.|Sra?\\.|Señora?)[ \\t]+(${LATIN_NAME})`, "dgu")],
  ["NAME", /\b(?:Mr|Mrs|Ms|Dr|Prof)\.?[ \t]+(\p{Lu}[\p{L}'’-]+(?:[ \t]\p{Lu}[\p{L}'’-]+){0,2})/dgu],
  // Names without a label: "my name is …", "Hi …," at the start of a line, and the line under a sign-off.
  ["NAME", new RegExp(`(?<!\\p{L})(?:[Mm]y[ \\t]+name(?:[ \\t]+is|'s|’s)|[Jj]e[ \\t]+m'appelle|[Jj]e[ \\t]+m’appelle|[Ii]ch[ \\t]+heiße|[Mm]ein[ \\t]+Name[ \\t]+ist|[Mm]e[ \\t]+llamo|[Mm]i[ \\t]+nombre[ \\t]+es|[Mm]eu[ \\t]+nome[ \\t]+é|[Mm]e[ \\t]+chamo)[ \\t]+(${NAME_WORDS})`, "dgu"), personName],
  ["NAME", new RegExp(`^[ \\t]*(?:Dear|Hi|Hello|Hey|Hallo|Liebe|Lieber|Bonjour|Cher|Chère|Hola|Querid[oa]|Estimad[oa]|Olá|Oi|Prezad[oa])[ \\t]+(${NAME_WORDS})(?=[ \\t]*(?:[,!:]|\\r?$))`, "dgmu"), personName],
  ["NAME", new RegExp(`^[ \\t]*${SIGN_OFF}[ \\t]*[,.!]?[ \\t]*\\r?\\n[ \\t]*(${NAME_WORDS})[ \\t]*(?=\\r?$)`, "dgmu"), personName],
  ["NAME", new RegExp(`(?<![${JA_KANJI}])([${JA_KANJI}]{2,4}|[${JA_KANJI}]{1,3}[ 　][${JA_KANJI}]{1,3})(?=さん|さま|様(?![子式々相])|氏(?=[はがのにをもとへ]|から|より))`, "dg"), jaName],
  ["NAME", new RegExp(`(?<![${JA_KATA}・])([${JA_KATA}]{2,10}(?:・[${JA_KATA}]{2,10})?)(?=さん|さま|様|氏(?=[はがのにをもとへ]|から|より))`, "dg"), jaName],
  ["NAME", /(?<![가-힣])([가-힣]{2,4})(?= ?(?:님|씨)(?:[^가-힣]|$|께|에게|한테|이|가|은|는|을|를|의|도|과|와|만|요|랑))/dg, koName],
  ["NAME", new RegExp(`(?:我叫|我的名字(?:是|叫))([${HAN}]{2,3})(?=[，,。.！!、；;\\s]|$)`, "dg"), (v) => !/^[了做过着他她你我它们]/.test(v)],

  ["ADDRESS", new RegExp(`(?<!邮箱|邮件|IP|IP |网络|钱包|链接|電郵|郵箱|郵件|網[絡路址]|錢包|連結|メール|메일|메일 |웹 |웹사이트 )(?:地址|住址|住所|所在地|お届け先|주소|배송지)["”]?\\s*[:：]\\s*["“]?([^\\n"”，。；;]{5,80}?)(?=[\\n"”，。；;]|$|\\s+[${CJK}]{2,6}[:：])`, "dg"),
    (v) => new RegExp(`[${CJK}]`).test(v)],
  ["ADDRESS", /〒\s?\d{3}-?\d{4}[^\n"”、。]{0,60}/dg],
  ["ADDRESS", /(?<!(?:mail|ip|mac|wallet|web)[ _-])\baddress["']?\s*[:=]\s*["']?(\d[^\n";@]{6,100})/dgi,
    (v) => /\d\S* +[A-Za-z]/.test(v)],
  ["ADDRESS", /(?<!(?:mail|ip|mac|web)[ _-]?)(?:anschrift|adresse|dirección|domicilio|endereço)["']?\s*[:=]\s*["']?([^\n";@]{6,100})/dgi,
    (v) => /\d/.test(v) && /\p{L} |\p{L},/u.test(v)],
];

export const TYPES = ["NAME", "PHONE", "EMAIL", "ID", "CARD", "ADDRESS", "SECRET", "IP", "CUSTOM"];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every occurrence of a literal string; Latin words only match whole, so "Ann" leaves "Annual" alone.
function occurrences(text, word, flags) {
  const head = /^[\p{Script=Latin}\d]/u.test(word) ? "(?<![\\p{Script=Latin}\\d])" : "";
  const tail = /[\p{Script=Latin}\d]$/u.test(word) ? "(?![\\p{Script=Latin}\\d])" : "";
  return [...text.matchAll(new RegExp(head + escapeRe(word) + tail, flags))].map((m) => [m.index, m.index + m[0].length]);
}

// knownNames: names found elsewhere, such as under a "Name" column of a spreadsheet; they are masked like any name.
export function detect(text, { types = TYPES, customWords = [], knownNames = [] } = {}) {
  const on = new Set(types);
  const spans = [];
  const names = new Set(on.has("NAME") ? knownNames.map((n) => n.trim()).filter(Boolean) : []);

  RULES.forEach(([type, re, refine, wholeMatch], rank) => {
    if (!on.has(type)) return;
    for (const m of text.matchAll(re)) {
      const group = wholeMatch ? 0 : Math.max(0, m.findIndex((g, i) => i > 0 && g !== undefined));
      const start = m.indices[group][0];
      let value = m[group];
      const verdict = refine ? refine(value) : true;
      if (!verdict) continue;
      if (typeof verdict === "string") value = verdict;
      spans.push({ start, end: start + value.length, type, rank });
      if (type === "NAME") names.add(value);
    }
  });

  // A name found once next to a label is masked everywhere it appears.
  for (const name of names) {
    for (const [start, end] of occurrences(text, name, "gu")) spans.push({ start, end, type: "NAME", rank: RULES.length });
  }
  if (on.has("CUSTOM")) {
    for (const word of new Set(customWords.map((w) => w.trim()).filter(Boolean))) {
      for (const [start, end] of occurrences(text, word, "giu")) spans.push({ start, end, type: "CUSTOM", rank: RULES.length + 1 });
    }
  }

  // Overlaps become one span covering both, so no fragment of either is left visible.
  spans.sort((a, b) => a.start - b.start || b.end - a.end || a.rank - b.rank);
  const merged = [];
  for (const s of spans) {
    const last = merged.at(-1);
    if (!last || s.start >= last.end) merged.push({ ...s });
    else if (s.end > last.end) {
      last.end = s.end;
      if (s.rank < last.rank) Object.assign(last, { type: s.type, rank: s.rank });
    }
  }
  return merged.map(({ start, end, type }) => ({ start, end, type, value: text.slice(start, end) }));
}

// The vault is the token <-> original value table. Keep it to restore text later.
export const emptyVault = () => ({ byValue: new Map(), byToken: new Map() });

/*
 * Returns the masked text, its segments for display, and a new vault that extends
 * the given one. The vault passed in is not changed.
 */
export function mask(text, { vault = emptyVault(), keep = new Set(), ...options } = {}) {
  const next = { byValue: new Map(vault.byValue), byToken: new Map(vault.byToken) };
  const counters = {};
  const segments = [];
  let pos = 0;

  const tokenFor = (type, value) => {
    const known = next.byValue.get(value);
    if (known) return known;
    let token;
    do {
      counters[type] = (counters[type] || 0) + 1;
      token = `[${type}_${counters[type]}]`;
    } while (next.byToken.has(token) || text.includes(token));
    next.byValue.set(value, token);
    next.byToken.set(token, value);
    return token;
  };

  for (const { start, end, type, value } of detect(text, options)) {
    if (start > pos) segments.push({ text: text.slice(pos, start) });
    const kept = keep.has(value);
    segments.push({ text: kept ? value : tokenFor(type, value), type, value, kept });
    pos = end;
  }
  if (pos < text.length) segments.push({ text: text.slice(pos) });
  return { text: segments.map((s) => s.text).join(""), segments, vault: next };
}

// Accepts the small changes chat models make to tokens: case, spaces, 【】 and Markdown escapes.
const TOKEN_RE = new RegExp(`\\\\?[\\[【]\\s*(${TYPES.join("|")})\\s*\\\\?[_ ]\\s*(\\d+)\\s*\\\\?[\\]】]`, "gi");

export function restore(text, vault) {
  let restored = 0;
  const unknown = new Set();
  const out = text.replace(TOKEN_RE, (whole, type, n) => {
    const value = vault.byToken.get(`[${type.toUpperCase()}_${+n}]`);
    if (value === undefined) {
      unknown.add(whole);
      return whole;
    }
    restored++;
    return value;
  });
  return { text: out, restored, unknown: [...unknown] };
}
