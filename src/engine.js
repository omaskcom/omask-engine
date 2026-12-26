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
const LATIN_NAME = "\\p{Lu}[\\p{L}'’-]+(?: (?:(?:da|de|do|dos|das|del|la|le|di|du|von|van|der|den|y|e) ){0,2}\\p{Lu}[\\p{L}'’.-]*){0,4}";

// Up to three capitalised words that end in a lowercase letter, so "ChatGPT" and "IT" are not names.
const NAME_WORD = "\\p{Lu}[\\p{L}'’-]*\\p{Ll}(?![\\p{L}'’-])";
const NAME_WORDS = `${NAME_WORD}(?: ${NAME_WORD}){0,2}`;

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

const PLACE = /[省市区區县縣镇鎮乡鄉村都道府県町].*(?!第)[\u3040-\u30ff\u4e00-\u9fff] ?\d+ ?(?:[号號弄番丁]|-\d)|[가-힣][시도군구] .*[가-힣](?:로|길|동) ?\d/;

/*
 * Each rule: [type, regex, refine?]
 * - If the regex has a capture group, only that group is masked, so labels stay readable.
 * - refine(value) returns false to reject, true to accept, or a shorter prefix to mask.
 * Earlier rules win when two match exactly the same text.
 */
// A word after "password" that is one: letters with digits or signs in it, no date or size.
const spokenSecret = (v) => {
  const value = v.replace(/[.!?):\]]+$/, (end) => (/^[.!?]{2,}|^!$/.test(end) ? end : ""));
  return value.length > 5 && /[A-Za-z]/.test(value) && /[\d#@!$%^&*+=]/.test(value) && !/^\d+[-–]?(?:st|nd|rd|th|am|pm|x|[kmgt]b|\p{L}{3,})$/iu.test(value) && !/^[\w.+-]+@[\w-]+\.|:\/\/|[<>(){}|]/.test(value) ? value : false;
};
const RULES = [
  ["SECRET", /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/dg],
  ["SECRET", /(?<![A-Za-z0-9])(?:sk-[\w-]{20,}|[spr]k_(?:live|test)_\w{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|gh[pousr]_\w{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|xox[abeoprs]-[\w-]{10,}|AIza[\w-]{35}|npm_\w{36}|hf_\w{30,}|LTAI\w{12,})/dg],
  ["SECRET", /(?<![\w-])eyJ[\w-]{8,}\.[\w-]+\.[\w-]*/dg],
  ["SECRET", /\b(?:Bearer|Basic)\s+([\w.~+/=-]{12,})/dgi],
  ["SECRET", /:\/\/([^\s:@/]{0,256}:[^\s@/]{1,256})@/dg],
  ["SECRET", /(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?key|token|private[_-]?key|密码|密碼|口令|密钥|密鑰|金鑰|パスワード|暗証番号|비밀번호|암호|passwort|kennwort|mot de passe|contraseña|senha)["']?\s*[:=：]\s*(?:"([^"\n]{3,})"|'([^'\n]{3,})'|([^\s"'，。、；]{3,}))/dgi, cleanSecret],
  // In a sentence: "the wifi password for the training room is Kettle-Mango-31", "gate code 4471#", curl -u admin:secret
  ["SECRET", /(?<![\w-])(?:password|passwd|passcode|passphrase|pwd)(?: (?:for|to|of|on)(?: [\w'’.-]+){1,5}?)?(?: is(?: now)?| was| ?[=:]|,|\?)?(?: (?:it['’]?s|it is|now|still|set to|changed to|reset to|issued:?))? ["'“‘]?((?=[^\s"'“”‘’,;]*[A-Za-z])(?=[^\s"'“”‘’,;]*[\d#@!$%^&*+=])[^\s"'“”‘’,;]{6,64})/dgi, spokenSecret],
  ["SECRET", /(?<![\w-])(?:PIN|(?:pin|pass|access|gate|door|entry|lock ?box|alarm|security|safe|key ?pad|voicemail|wi-?fi|garage) ?code|passcode|key ?pad)(?: (?:for|to|of|on)(?: [\w'’.-]+){1,4}?)?,?(?: which)?(?: is(?: now)?| was| ?[=:]|\?)?(?: (?:it['’]?s|now|still))? ["'“‘]?([#*]?\d{4,10}[#*]?)(?![\w-])/dgi],
  ["SECRET", /(?<![\w-])curl [^\n]{0,400}?(?:-u|--user)[ =]?["']?([^\s:"']{1,64}:(?!(?:pass(?:word|wd)?|pwd|secret|token|key)(?![\w-]))[^\s"']{3,})/dg],
  ["SECRET", /(?<![A-Za-z])pass(?:phrase|code)?["']?\s*[:=]\s*["']([^"'\n]{4,})["']/dgi, cleanSecret], // const pass = "…"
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
  // sort code 20-45-18, account 31926819; routing number 111000025
  ["CARD", /(?<![\p{L}\d])sort ?code(?: (?:is|no\.?|number))?["']?\s*[:=]?\s*["']?(\d{2}([- ]?)\d{2}\2\d{2})(?!\d)/dgiu],
  ["CARD", /(?<![\p{L}\d])(?:(?:account|acct\.?|a\/c|routing)(?: ?(?:numbers?|no\.?|#))?|ABA|BSB)(?: is)?["']?\s*[:=]?\s*["']?(\d{3}-\d{3}|\d{7,12})(?![\d-])/dgiu],
  ["CARD", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/dg, trimIban],

  ["ID", /(?<!\d)\d{16}(?!\d)/dg, nik], // Indonesia, after the cards: a real card number stays a card

  ["PHONE", /(?<![\d.])(?:(?:\+|00)?86[- ]?)?1[3-9]\d(?:[- ]?\d{4}){2}(?!\d)/dg],
  ["PHONE", /(?<!\d)(?:\(0\d{2,3}\) ?|0\d{2,3}[- ])\d{7,8}(?!\d)/dg],
  ["PHONE", /(?<!\d)09\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/dg], // Taiwan mobile
  ["PHONE", /(?<!\d)(?:\(0\d{1,2}\) ?|0\d{1,2}-)\d{3,4}-?\d{4}(?!\d)/dg],
  ["PHONE", /(?:电话|電話|手机|手機|手提|座机|座機|联系方式|聯絡方式|聯繫方式|携帯|連絡先|전화|휴대폰|휴대전화|연락처|(?<![A-Za-z])(?:tel|phone|mobile|whatsapp|telefon|handy|mobil|rufnummer|téléphone|portable|teléfono|móvil|celular|telefone))(?:号码|號碼|番号|번호|号|號| number| no)?\.?["']?\s*[:：]\s*["']?(\(?\d[\d ()./-]{5,18}\d)(?!\d)/dgi,
    (v) => digitCount(v) >= 7 && digitCount(v) <= 13],
  ["PHONE", /(?<![\d.,/-])0[1-9]\d{0,3}(?:[ ./-]\d{2,8}){1,5}(?!\d)/dg, // national format in Japan, Korea and much of Europe
    (v) => digitCount(v) >= 9 && digitCount(v) <= 12 && !/^\d{2}([./-])\d{2}\1\d{4}/.test(v)],
  ["PHONE", /(?<!\d)0(?:[789]0\d{8}|1[016789]\d{7,8})(?!\d)/dg], // Japan and Korea mobile, no separators
  ["PHONE", /(?<!\d)(?:\(\d{2}\) ?9?\d{4}[- ]?\d{4}|\d{2} 9?\d{4}-\d{4})(?!\d)/dg], // Brazil
  ["PHONE", /(?<![\d.,] ?)[67]\d{2}(?: \d{3} \d{3}|(?: \d{2}){3})(?![\d,.]| \d)/dg], // Spain mobile
  ["PHONE", /(?<![\w+])\+\d{1,3}[ .-]?(?:\(\d{1,4}\)[ .-]?)?\d{1,4}(?:[ .-]?\d{2,4}){1,4}(?!\d)/dg,
    (v) => digitCount(v) >= 8 && digitCount(v) <= 15],
  ["PHONE", /(?<![\d.-])(?:1[ .-])?(?:\(\d{3}\) ?|\d{3}[.-])\d{3}[ .-]\d{4}(?![\d-])/dg],
  // US numbers with spaces only after a word for it: "her number is 312 555 0165"
  ["PHONE", /(?<!\p{L})(?:numbers?|phone|cell|mobile|call|text|reach|ring|tel|whatsapp|dial|contact|cell)(?: \p{L}+){0,4}?[ :]+((?:1 )?[2-9]\d{2} \d{3} \d{4})(?![\d-]| \d)/dgiu],

  ["IP", /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\d|\.\d)/dg,
    (v) => !/^(?:127\.|0\.0\.0\.0|255\.)/.test(v)],
  ["IP", /(?<![\w:.])[0-9a-f:]{6,39}(?![\w:])/dgi, isIPv6],

  ["NAME", new RegExp(`(?:姓名|联系人|收件人|收货人|寄件人|申请人|负责人|法定代表人|经办人|患者|户名|聯絡人|聯繫人|收貨人|申請人|負責人|經辦人|戶名|病人|承租人|出租人|租客|租户|租戶|房东|房東|业主|業主|买方|賣方|买家|賣家|卖方|買方|委托人|委託人|投保人|被保险人|被保險人|借款人|担保人|擔保人)["”]?\\s*[:：]\\s*["“]?([${HAN}·]{2,4}?)(?=[^${HAN}·]|$|电话|手机|身份|性别|年龄|地址|邮箱|先生|女士|電話|手機|手提|身分|性別|年齡|電郵|郵箱|小姐)`, "dg")],
  ["NAME", /\b(?:[Ff]irst|[Ll]ast|[Ff]ull|[Cc]ustomer|[Pp]atient|[Cc]ontact|[Uu]ser)[ _]?[Nn]ame["']?\s*[:=]\s*["']?(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’.-]*){0,3})/dgu],
  ["NAME", /\b(?:[Nn]ame|NAME|[Cc]ontact|[Pp]atient|[Cc]ustomer|[Aa]ttn|[Tt]enant|[Ll]andlord|[Aa]pplicant|[Cc]lient|[Rr]ecipient|[Ee]mployee|[Bb]orrower|[Gg]uarantor|[Pp]olicyholder|[Ii]nsured|[Bb]uyer|[Ss]eller|[Ss]tudent)["']?\s*[:=]\s*["']?(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’.-]*){1,3})/dgu],
  ["NAME", new RegExp(`(?:氏名|お?名前|担当者名?|宛名|受取人|お客様名|顧客名|賃借人|賃貸人|借主|貸主|契約者名?|申込者名?|患者名?)["”]?\\s*[:：]\\s*["“]?([${KANA}]{1,6}?[ 　](?!電話|携帯|住所|メール|性別|年齢|生年)[${KANA}]{1,6}?|[${KANA}]{2,8}?)(?=様|さん|[^${KANA}]|$)`, "dg")],
  ["NAME", /(?:이름|성명|성함|고객명?|담당자명?|수신인|받는 ?사람|예금주|임차인|임대인|계약자|신청인|신청자|환자)["”]?\s*[:：]\s*["“]?([가-힣]{2,5}?)(?=님|씨|전화|연락처|주소|[^가-힣]|$)/dg],
  ["NAME", new RegExp(`(?<!\\p{L})(?:[Vv]orname|[Nn]achname|[Kk]unde|[Aa]nsprechpartner(?:in)?|[Nn]om(?: complet| de famille)?|[Pp]rénom|[Nn]ombre(?: completo| y apellidos)?|[Aa]pellidos?|[Nn]ome(?: completo)?|[Ss]obrenome|[Cc]liente|[Cc]ontacto|[Cc]ontato|[Mm]ieter(?:in)?|[Vv]ermieter(?:in)?|[Aa]ntragsteller(?:in)?|[Ee]mpfänger(?:in)?|[Pp]atient(?:in)?|[Ll]ocataire|[Bb]ailleur|[Cc]lient|[Dd]estinataire|[Dd]emandeur|[Ii]nquilino|[Aa]rrendatario|[Aa]rrendador|[Ll]ocatário|[Ll]ocador|[Ss]olicitante|[Dd]estinatário|[Dd]estinatario|[Pp]aciente)["']?\\s*[:=]\\s*["']?(${LATIN_NAME})`, "dgu")],
  ["NAME", new RegExp(`(?<!\\p{L})(?:Herrn?|Frau|Mme|Mlle|M\\.|Sra?\\.|Señora?)[ \\t]+(${LATIN_NAME})`, "dgu")],
  ["NAME", /\b(?:Mr|Mrs|Ms|Dr|Prof)\.?[ \t]+(?!(?:Martens?|Pepper|Seuss|Who|Strange|Dre|Phil|Oz|No|Evil|Watson|Jekyll|Hyde|Doom|Dolittle|Zhivago|Frankenstein|Darcy|Bean|Clean|Robot|Beast|Bingley|Rochester|Potato|Monopoly|Miyagi|Spock|Rogers|Coffee|Muscle|Magoo|Burns|Doubtfire|Dalloway|Butterworth|Claus|Bennet|Robinson|Beaver)(?!\p{L}))(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){0,2})/dgu],
  // Names without a label: "my name is …", "Hi …," at the start of a line, and the line under a sign-off.
  ["NAME", new RegExp(`(?<!\\p{L})(?:[Mm]y[ \\t]+name(?:[ \\t]+is|'s|’s)|[Jj]e[ \\t]+m'appelle|[Jj]e[ \\t]+m’appelle|[Ii]ch[ \\t]+heiße|[Mm]ein[ \\t]+Name[ \\t]+ist|[Mm]e[ \\t]+llamo|[Mm]i[ \\t]+nombre[ \\t]+es|[Mm]eu[ \\t]+nome[ \\t]+é|[Mm]e[ \\t]+chamo)[ \\t]+(${NAME_WORDS})`, "dgu"), personName],
  ["NAME", new RegExp(`^[ \\t]*(?:Dear|Hi|Hello|Hey|Hallo|Liebe|Lieber|Bonjour|Cher|Chère|Hola|Querid[oa]|Estimad[oa]|Olá|Oi|Prezad[oa])[ \\t]+(${NAME_WORDS})(?=[ \\t]*(?:[,!:]|\\r?$))`, "dgmu"), personName],
  ["NAME", new RegExp(`^[ \\t]*${SIGN_OFF}[ \\t]*[,.!]?[ \\t]*\\r?\\n[ \\t]*(${NAME_WORDS})[ \\t]*(?=\\r?$)`, "dgmu"), personName],
  ["NAME", new RegExp(`(?<![${JA_KANJI}])([${JA_KANJI}]{2,4}|[${JA_KANJI}]{1,3}[ 　][${JA_KANJI}]{1,3})(?=さん|さま|様(?![子式々相])|氏(?=[はがのにをもとへ]|から|より))`, "dg"), jaName],
  ["NAME", new RegExp(`(?<![${JA_KATA}・])([${JA_KATA}]{2,10}(?:・[${JA_KATA}]{2,10})?)(?=さん|さま|様|氏(?=[はがのにをもとへ]|から|より))`, "dg"), jaName],
  ["NAME", /(?<![가-힣])([가-힣]{2,4})(?= ?(?:님|씨)(?:[^가-힣]|$|께|에게|한테|이|가|은|는|을|를|의|도|과|와|만|요|랑))/dg, koName],
  // A label and a name with only a space between them, as on identity cards and in notes: common family names only.
  ["NAME", new RegExp(`(?:姓名|名字|联系人|聯絡人|聯繫人|收件人|收货人|收貨人|寄件人|申请人|申請人|负责人|負責人|经办人|經辦人|户名|戶名|法定代表人)[ 　]+([${HAN}]{2,4}?)(?=[^${HAN}·]|$|电话|手机|身份|性别|年龄|地址|邮箱|先生|女士|電話|手機|手提|身分|性別|年齡|電郵|郵箱|小姐)`, "dg"), (v) => zhName(v)],
  ["NAME", new RegExp(`(?:氏名|お名前)[ 　]+([${KANA}]{2,8}?|[${KANA}]{1,4}[ 　][${KANA}]{1,4}?)(?=様|さん|[^${KANA}]|$)`, "dg"), (v) => JA_NAME.test(v) && looksLikeName(v)],
  ["NAME", /(?:이름|성명|성함) +([가-힣]{3,4}?)(?=님|씨|[^가-힣]|$)/dg, (v) => looksLikeName(v)],
  ["NAME", new RegExp(`(?:我叫|我的名字(?:是|叫))([${HAN}]{2,3})(?=[，,。.！!、；;\\s]|$)`, "dg"), (v) => !/^[了做过着他她你我它们]/.test(v)],

  ["ADDRESS", new RegExp(`(?<!邮箱|邮件|IP|IP |网络|钱包|链接|電郵|郵箱|郵件|網[絡路址]|錢包|連結|メール|메일|메일 |웹 |웹사이트 )(?:地址|住址|住所|所在地|お届け先|주소|배송지)["”]?\\s*[:：]\\s*["“]?([^\\n\\t"”，。；;]{5,80}?)(?=[\\n\\t"”，。；;]|$|\\s+[${CJK}]{2,6}[:：])`, "dg"),
    (v) => new RegExp(`[${CJK}]`).test(v)],
  // With only a space or a word between them, as on identity cards and in chats: the names of places and a number must follow.
  ["ADDRESS", /(?<!邮箱|邮件|IP|IP |网络|钱包|链接|電郵|郵箱|郵件|網[絡路址]|錢包|連結|メール|메일|메일 |웹 |웹사이트 )(?:地址|住址|住所|주소)(?:[ \u3000]{1,4}|是|为|為|は|는 ?|은 ?)?([\u3040-\u30ff\u4e00-\u9fff가-힣][^\n\t"”，,。、；;]{5,60})/dg,
    (v) => PLACE.test(v) && v.match(/^.*\d(?: ?(?:[号號弄室楼樓栋棟幢层層房户戶番층호동]|单元|單元|丁目)+(?:之[一二三四五六七八九十\d]+)?)?/)[0]],
  // {"line2": "Lot 22", "zip": "83835"}
  ["ADDRESS", /["'](?:(?:address|addr|street)[ _-]?(?:line)?[ _-]?\d?|line[ _-]?[1-3]|street[ _-]?(?:address|name|number))["']\s*:\s*["']((?=[^"'\n]*\d)[^"'\n]{2,100})["']/dgi],
  ["ADDRESS", /(?<![A-Za-z])(?:zip(?:[ _-]?code)?|post(?:al)?[ _-]?code)["']?\s*[:=]\s*["']?(?=[A-Z0-9 -]*\d)([A-Z0-9][A-Z0-9 -]{2,9}[A-Z0-9])(?![A-Za-z0-9])/dgi],
  ["ADDRESS", /〒\s?\d{3}-?\d{4}[^\n\t"”、。]{0,60}/dg],
  ["ADDRESS", /(?<!(?:mail|ip|mac|wallet|web)[ _-])\baddress["']?\s*[:=]\s*["']?(\d[^\n\t";@]{6,100})/dgi,
    (v) => /\d\S* +[A-Za-z]/.test(v)],
  ["ADDRESS", /(?<!(?:mail|ip|mac|web)[ _-]?)(?:anschrift|adresse|dirección|domicilio|endereço)["']?\s*[:=]\s*["']?([^\n\t";@]{6,100})/dgi,
    (v) => /\d/.test(v) && /\p{L} |\p{L},/u.test(v)],
];

// Printed forms stretch short labels to one width: 姓　名, 電　話, 住　所.
const STRETCHED = /姓名|氏名|名前|户名|戶名|电话|電話|手机|手機|携帯|地址|住址|住所|密码|密碼|护照|護照|卡号|卡號|성명|주소|전화/g;
for (const rule of RULES) rule[1] = new RegExp(rule[1].source.replace(STRETCHED, (w) => `${w[0]}[ \\u3000]*${w[1]}`), rule[1].flags);

/*
 * Tables. Copied from a spreadsheet, a document or a web page, a label and its value stand in two cells: between them is a
 * tab, a bar, a comma, a wide gap or a line break, and no colon. The label is to the left of its value, or above a whole
 * column. readTable() finds what the labels say about the other cells: detect() calls it for text, office.js for files.
 * First the labels, in the languages of the website and a few more; a cell counts only when the label is all it holds.
 */
const cells = (list) => new RegExp(`^(?:${list.trim().split(/\s*\n\s*/).join("|")})$`, "iu");

// A person, whatever is written there.
const PERSON_CELL = cells(`
  (?:客[户戶]|[顾顧]客|[员員]工|[职職]工|[学學]生|[学學][员員]|教[师師]|老[师師]|家[长長]|患者|病人|[会會成][员員]|[乘旅]客|[业業]主|司[机機]|候[选選]人|[联聯][系絡繫]人|收[件货貨]人|[负負][责責]人|申[请請]人|中文|英文|真[实實]|本人|父[亲親]|母[亲親]|配偶|法人)?(?:姓名|名字|全名)
  姓|名|姓氏|[户戶]名|曾用名|(?:[紧緊]急|第[一二]|[备備]用|主要|客[户戶]|公司)?[联聯][系络絡繫]人|收[件货貨][人者]|[寄发發]件[人者]|申[请請]人|[负負][责責]人|[经經][办辦手]人|法定代表人|法人代表|[承出]租人|委[托託]人|投保人|被保[险險]人|受益人|借款人|[担擔]保人|[监監][护護]人|持卡人|[开開][户戶]人|[户戶]主|[签簽]收人|[审審][核批]人|[填制製]表人|[证證]明人|[见見][证證]人|代理人|被?授[权權]人|登[记記]人
  (?:full|first|last|middle|given|family|legal|maiden|preferred|contact)[ _-]?names?|surname|forename|contact person|next of kin|emergency contact|names? and surnames?
  (?:customer|client|patient|employee|staff|worker|tenant|landlord|applicant|student|pupil|teacher|parent|guardian|member|guest|visitor|passenger|recipient|borrower|guarantor|buyer|seller|insured|policy ?holder|card ?holder|account ?holder|beneficiary|candidate|attendee|participant|driver|owner|manager|agent|person|spouse|child|father|mother|doctor|supervisor|sender|receiver|your)(?:['’]?s)?[ _-]?(?:(?:full|first|last)[ _-]?)?names?
  names? of (?:the |your )?(?:customer|client|patient|employee|student|tenant|applicant|insured|child|parent|guardian|(?:account|policy|card) ?holder)
  [ご御]?(?:お客様|顧客|契約者|申込者|申請者|患者|社員|従業員|生徒|学生|会員|利用者|代表者|保護者|担当者|受取人|緊急連絡先)?(?:氏名|お名前|御名前)|フルネーム|ふりがな|フリガナ|宛名|受取人|借主|貸主|賃借人|賃貸人|被保険者|世帯主|責任者
  (?:お客様|顧客|契約者|申込者|申請者|患者|社員|従業員|生徒|会員|利用者|代表者|保護者|担当者)名|契約者|申込者|申請者|患者|代表者|保護者|担当者
  성명|성함|(?:고객|직원|사원|학생|회원|환자|담당자|계약자|신청자|대표자|보호자) ?(?:명|이름|성명)|담당자|수신인|수령인|받는 ?사람|보내는 ?사람|예금주|임차인|임대인|계약자|신청[인자]|환자|대표자|보호자
  (?:vor|nach|zu|familien|geburts|kunden|mitarbeiter|patienten|schüler|teilnehmer|mieter|empfänger)name|vor- und (?:nach|zu)name|(?:nach)?name(?:,| und) ?vorname|vollständiger name|name de[sr] (?:kunden|mieters|patienten|kindes|mitarbeiters|antragstellers|kontoinhabers|versicherten|schülers)
  (?:ansprechpartner|kontoinhaber|karteninhaber|sachbearbeiter)(?:in)?|notfallkontakt
  prénoms?|noms? complets?|noms?(?:,| et| &) ?prénoms?|prénoms?(?:,| et| &) ?noms?|nom (?:de famille|de naissance|d['’]usage)|nom d(?:u |e la |e l['’])(?:client|patient|salarié|employé|locataire|titulaire|élève|contact|bailleur|demandeur|assuré|enfant)e?|personne à contacter|titulaire du compte
  apellidos?(?: [pm]aterno)?|nombres|(?:primer|segundo) (?:nombre|apellido)|nombre completo|nombres?(?:,| y) ?apellidos?|apellidos?(?:,| y) ?nombres?|nombre del? (?:la )?(?:cliente|paciente|empleado|alumno|titular|contacto|inquilino|solicitante|beneficiario|trabajador|asegurado)|persona de contacto|titular de la cuenta
  sobrenomes?|nome completo|(?:primeiro|último) nome|nome e sobrenome|nome d[aeo] (?:cliente|paciente|funcionári[ao]|alun[ao]|titular|contato|inquilin[ao]|mãe|pai|responsável|beneficiári[ao]|segurad[ao])|pessoa de contato|titular da conta
  họ (?:và )?tên|nama (?:lengkap|penuh)|ชื่อ ?-? ?(?:นาม)?สกุล|គោត្តនាម ?-? ?(?:និង)? ?នាម`);
// A person or a company; in a menu or a manual, neither.
const ROLE_CELL = cells(`
  客[户戶](?:名[称稱])?|[顾顧]客|用[户戶]|[会會][员員]|[员員]工|[学學]生|[经經]理|患者|病人|房[东東]|租[客户戶]|[业業]主|[买買卖賣][方家]|[甲乙丙]方|司[机機]|教[师師]|老[师師]|[医醫]生|家[长長]|候[选選]人|嘉[宾賓]|[讲講][师師]|[队隊組组][长長]|班主任|作者|父[亲親]|母[亲親]|配偶|お客様|顧客|担当|고객|회원|직원|학생
  customer|client|contact|patient|tenant|landlord|applicant|recipient|borrower|guarantor|insured|policy ?holder|card ?holder|account ?holder|beneficiary|candidate|attendee|passenger|guardian|employee|student|owner|manager|assignee|member|person|buyer|seller|driver|agent|teacher|staff|guest|participant|doctor|spouse|sender|receiver|author|supervisor|bill to|ship to|sold to|attn\\.?|attention
  kund(?:e|in)|kontakt|(?:mieter|vermieter|antragsteller|empfänger|absender|patient|mitarbeiter|teilnehmer|schüler|fahrer|versicherungsnehmer)(?:in)?
  cliente?|patiente?|locataire|bailleur|destinataire|expéditeur|demandeur|titulaire|salariée?|employée?|bénéficiaire|assurée?|élève|responsable
  contacto|contato|inquilin[oa]|arrendatari[oa]|arrendador|locatári[oa]|locador|solicitante|destinat[aá]ri[oa]|remitente|remetente|paciente|titular|emplead[oa]|funcionári[oa]|beneficiári[oa]|beneficiari[oa]|asegurad[oa]|segurad[oa]|alumn[oa]|alun[oa]|estudiante|estudante|responsável`);
// A name, of a person or of a thing: the rest of the table decides.
const NAME_CELL = cells("names?|名前|이름|nom|nombre|nome|nama|tên|ชื่อ|ឈ្មោះ");
// Labels that come with people.
const PERSONAL_CELL = cells(`
  (?:[联聯][系絡繫]|家庭|[办辦]公|公司|固定|移[动動]|手[机機]|[紧緊]急|住宅)*(?:[电電][话話]|手[机機]|手提|座[机機])(?:[号號][码碼]?)?|[联聯][系絡繫]方式|微信[号號]?|qq[号號]?|[邮郵]箱|[电電][邮郵子]|[电電]子[邮郵][箱件](?:地址)?|性[别別]|年[龄齡]|出生(?:日期|年月日?|地)|生日|民族|籍[贯貫]|[国國]籍
  (?:身[份分][证證]|[证證]件|[护護]照|[学學]生[证證]|[驾駕][驶駛][证證])(?:[号號][码碼]?|字[号號])?|公民身份号码|工[号號]|[学學][号號]|[员員]工[编編][号號]|部[门門]|[职職][务務位称稱]|[岗崗]位|工[资資]|薪[资資水]|[月年]薪|班[级級]|年[级級]|[学學][历歷]|婚姻[状狀][况況]|血型
  (?:(?:home|work|office|mobile|cell|contact|daytime|primary|emergency) )?(?:phones?|tel|telephone|mobile|cell)(?: ?(?:number|no\\.?|#))?|whatsapp|wechat|(?:(?:work|home|personal|contact|customer) )?e-?mails?(?: address)?|gender|sex|age|birth ?(?:day|date)|date of birth|dob|nationality|ssn|(?:passport|national id|id card)(?: ?(?:number|no\\.?))?
  (?:employee|student|patient|staff|member)[ _-]?(?:id|no\\.?|number)|job title|department|dept\\.?|salary|wage|blood type|marital status|occupation
  (?:電話|携帯(?:電話)?|連絡先|勤務先電話)(?:番号)?|メール(?:アドレス)?|年齢|生年月日|誕生日|部署|所属|役職|社員番号|学籍番号|会員番号|給与|続柄|職業
  전화(?: ?번호)?|휴대폰(?: ?번호)?|휴대전화|핸드폰|연락처|이메일|메일|성별|나이|연령|생년월일|생일|국적|부서|직급|직책|직위|사번|학번|급여|주민등록번호|여권번호|직업
  telefon(?:nummer)?|handy(?:nummer)?|mobil(?:nummer|telefon)?|rufnummer|e-?mail-?adresse|geschlecht|geburts(?:datum|tag|ort)|staatsangehörigkeit|abteilung|personalnummer|gehalt|beruf
  (?:numéro de |n° de )?(?:téléphone|portable)|tél\\.?|courriel|adresse (?:e-?mail|électronique)|sexe|âge|(?:date|lieu) de naissance|nationalité|matricule|salaire|profession
  (?:número de )?(?:teléfono|móvil|celular|telefone)|correo(?: electrónico)?|sexo|género|gênero|edad|idade|(?:fecha|lugar) de nacimiento|(?:data|local) de nascimento|nacionali[dt]ad|nacionalidade|departamento|salario|salário|sueldo|dni|nie|curp|rfc|cpf|rg
  số điện thoại|ngày sinh|nomor (?:telepon|hp)|alamat|địa chỉ|เบอร์โทร(?:ศัพท์)?|ที่อยู่|លេខទូរស័ព្ទ|អាសយដ្ឋាន`);
const ADDRESS_CELL = cells(`
  [\\p{Script=Han}]{0,6}(?:地址|住址|住所|所在地)|お届け先|[가-힣 ]{0,6}(?:주소|배송지)
  (?:[a-z]+ ){0,2}address(?: ?(?:line ?)?\\d)?|street|[\\p{L} -]{0,16}(?:adresse|anschrift)|stra(?:ß|ss)e(?: ?(?:,|\\/|und) ?haus(?:nummer|nr\\.?))?
  adresse (?:postale|personnelle|complète|de (?:livraison|facturation)|d(?:u|e la|e l['’]) ?[\\p{L}]{2,20})|rue|calle|rua|alamat|địa chỉ|ที่อยู่|អាសយដ្ឋាន
  (?:dirección|domicilio)(?: (?:postal|fiscal|particular|de (?:envío|entrega|facturación|residencia)|del? [\\p{L} ]{2,20}))?|endereço(?: (?:residencial|comercial|completo|de (?:entrega|cobrança)|d[oa] [\\p{L} ]{2,20}))?`);
const NOT_ADDRESS = /mail|[邮郵电電]|メール|메일|\b(?:ip|mac|web|wallet|url|link|site|server|memory|contract|base|start|internet)\b|[网網]|[钱錢]包|[链鏈]|correo|électronique/i;
// Labels that come with goods, files and settings: next to one of these, "Name" is not a person.
const THING_CELL = cells(`
  [\\p{Script=Han}]{0,6}(?:[单單][价價位]|[价價]格|[数數]量|[库庫]存|[规規]格|型[号號]|尺寸|[颜顏]色|重量|品牌|[产產商]品|[货貨][号號]|材[质質]|版本|[类類]型|默[认認]值|描述|[说說]明)
  (?:(?:unit|total|sale|list|net|gross|retail) )?price|qty|quantity|(?:in )?stock|sku|model|size|weight|dimensions|colou?r|brand|product|item|version|file(?: ?(?:name|size|type))?|path|url|(?:data ?)?type|default(?: value)?|description|required|parameter|property|attribute|option|argument|column|syntax|format|usage|method|function|class|command|unit|cost|operator|symbol|keyword|flag|variable|constant|event|module|package|library|plugin|endpoint|header|schema|returns?|meaning|purpose|explanation|since|values?|material|platform|licen[cs]e
  [\\p{Script=Han}\\p{Script=Katakana}ー]{0,6}(?:単価|価格|数量|在庫|規格|型番|サイズ|色|重量|ブランド|商品|製品|商品名|製品名|品番|バージョン|種類|型|既定値|デフォルト|説明|単位)|[가-힣 ]{0,6}(?:단가|가격|수량|재고|규격|모델명?|크기|색상|무게|브랜드|[상제]품명?|버전|유형|타입|기본값|설명|단위)
  (?:einzel|stück|gesamt|verkaufs)?preis|menge|anzahl|bestand|artikel(?:nummer|name)?|modell|größe|farbe|gewicht|marke|produkt(?:name)?|(?:daten)?typ|standard(?:wert)?|beschreibung|einheit
  prix(?: unitaire| total)?|quantité|qté|référence|modèle|taille|couleur|poids|marque|produit|article|type|par défaut|unité
  precio(?: unitario| total)?|cantidad|existencias|referencia|modelo|talla|tamaño|peso|marca|producto|artículo|versión|tipo|por defecto|descripción|unidad|preço(?: unitário| total)?|quantidade|qtde?\\.?|estoque|referência|tamanho|cor|produto|versão|padrão|descrição|unidade`);
// Any other heading.
const HEADING_CELL = cells(`
  [\\p{Script=Han}A-Za-z]{0,8}(?:[时時][间間]|日期|金[额額]|[号號][码碼]?|[编編][号號]|方式|名[称稱]|成[绩績]|分[数數]|[状狀][态態况況]|[类類][别別]|[备備][注註考]|情[况況]|[结結]果|[内內]容|意[见見]|[签簽][名字]|[盖蓋]章|[关關][系係]|[邮郵][编編]|[账帳][号號户戶]|[开開][户戶]行|[进進]度|[余餘][额額]|[合总總小][计計]|[总總][额額]|平均|排名|照片|[头頭]像|附件|[链鏈][接結]|[网網]址|[来來]源|[标標][题題]|[优優]先[级級]|周期|比例|程度|面貌|部位|[诊診][断斷]|症[状狀]|序[号號]?)
  (?:所[在属屬]|工作|任[职職]|[开開]票|[付收]款|[开開][户戶]|[毕畢][业業]|就[读讀]|出[发發生]|目的)?(?:公司|[学學]校|院校|[学學]院|[银銀]行|城市|省份|[国國]家|地[区區]|[区區]域)|[专專][业業]|[项項]目|任[务務]|[计計][划劃]|用[户戶]名|登[录錄]名|昵[称稱]|特[长長]|[爱愛]好|班次|[车車]牌[号號]?|房[号號]|房[间間][号號]|[组組][别別]?|[级級][别別]|等[级級]|[国國]名|都道府県|郵便番号
  no\\.?|#|id|key|value|kind|status|state|code|date|time|year|month|day|amount|fee|total|sum|count|units|notes?|comments?|remarks?|details|summary|subject|category|group|grade|level|rank|score|marks|result|priority|progress|due|start|end|from|to|by|title|position|role|team|city|town|county|country|region|province|zip|postcode|company|organi[sz]ation|school|university|project|task|order|invoice|payment|balance|currency|bank|account|username|user ?name|user|login|link|website|source|field|example|host|port|ip|os|browser|language|services?
  (?:[\\p{L}\\d'’&/#.]+[ _-]){1,3}(?:number|no\\.?|id|date|time|type|status|code|amount|total|quantity|description|title|url|address|key|value|notes?|details|account|currency|category|percentage)
  (?:project|product|company|file|item|event|course|brand|school|bank|business|host|domain|table|column|field) name
  [\\p{Script=Han}\\p{Script=Katakana}\\p{Script=Hiragana}ー]{0,8}(?:番号|日時|日付|時刻|年月日|種別|区分|金額|個数|合計|小計|平均|状態|備考|内容|件名|会社名?|項目|科目|得点|点数|順位|国名|都市|開始日|終了日|期限|優先度|進捗|結果|ステータス|ユーザー名|アカウント)
  [가-힣 ]{0,8}(?:번호|일자|날짜|시간|일시|기간|기한|구분|종류|금액|개수|합계|소계|평균|총액|상태|비고|메모|내용|제목|회사명?|항목|과목|성적|점수|순위|국가|도시|지역|소속|전공|학과|학년|업무|결과|우선순위|아이디|사용자명|계정|인원)
  [\\p{L}-]{0,24}(?:nummer|nr\\.?|datum|uhrzeit|betrag|bezeichnung|bemerkung(?:en)?|notiz(?:en)?|kommentar)|firma|unternehmen|postleitzahl|plz|wohnort|ort|stadt|land|benutzername|summe|gesamt|art|priorität|zeit
  (?:numéro|n°|date|code|montant|statut|état|remarques?|commentaires?|objet|ville|pays|société|entreprise|projet|identifiant|catégorie|priorité|heure|durée|service|poste|fonction)(?: d(?:e|u|es|e la|e l['’]|['’]) ?[\\p{L}'’ ]{2,24})?
  (?:número|n\\.?º|fecha|código|importe|monto|estado|observaciones|comentarios?|notas?|asunto|ciudad|país|empresa|proyecto|usuario|categoría|prioridad|hora|duración|puesto|cargo|data|valor|observações|comentários?|assunto|cidade|projeto|usuário|categoria|prioridade|duração|função|matrícula)(?: d(?:e|el|e la|o|a|os|as) [\\p{L} ]{2,24})?`);
// What often stands in a cell and is neither a label nor a name.
const VALUE_CELL = cells(`
  [男女是否有]|[汉漢]族?|[已未]婚|正常|完成|未完成|通[过過]|男性|女性|はい|いいえ|남성?|여성?|예|아니오
  文本|字符串|[数數]字|整[数數]|布[尔爾][值型]?|[必选選]填|必[须需]|可[选選]|默[认認]|下拉|[单單][选選]|多[选選]|文字列|[数整]値|真偽値|必須|任意|텍스트|문자열|숫자|정수|필수|선택
  male|female|[mfxyn]|yes|no|true|false|on|off|ok|string|str|text|(?:big|small|tiny)?int(?:eger)?|number|float|double|decimal|bool(?:ean)?|object|array|enum|json|blob|uuid|date ?time|timestamp|n?(?:var)?char(?:\\(\\d+\\))?|optional|mandatory|active|inactive|pending|approved|rejected|open|closed|paid|unpaid|done|new|draft|pass(?:ed)?|fail(?:ed)?|single|married|(?:full|part)[- ]time|enabled|disabled|hidden|edit|change|update|delete|remove|show|hide|view|copy|save|cancel|reset|search|vacant
  männlich|weiblich|ja|nein|homme|femme|oui|non|hombre|mujer|sí|homem|mulher|sim|não`);
const EMPTY_CELL = /^(?:[\s.…\-–—_/\\*•#:=+>]*|无|無|没有|暂无|暫無|未知|不详|不詳|不明|同上|なし|無し|未定|없음|미정|동일|n\/?a|nil|null|none|unknown|tbd|tba|same as above|idem|ditto|keine?|aucune?|ninguno|nenhum)$/i;
// Asks for the value or describes it.
const PROMPT = /请|請|[输輸]入|[选選][择擇]|填[写寫]|入力|選択|입력|선택|(?<!\p{L})(?:enter|your|please|select|choose|type|example|e\.g|required|here|add|upload|click|the|this|of|for|with|name|names|email|phone|number|string|ihre?n?|bitte|votre|veuillez|introduzca|digite)(?!\p{L})/iu;
const SECRET_CELL = /(?:^|[\s_-]|[\p{L}])(?:(password|passwd|pwd|passcode|密[码碼]|口令|パスワード|暗証番号|비밀번호|암호|passwort|kennwort|mot de passe|contraseña|senha)|secret|(?:api|access|private|secret)[ _-]?key|token|密[钥鑰]|金鑰)$/iu;

// Common family names, for the places where the label alone does not make a name.
const ZH_FAMILY = "王李张張刘劉陈陳杨楊黄黃赵趙吴吳周徐孙孫马馬朱胡郭何高林罗羅郑鄭梁谢謝宋唐许許韩韓冯馮邓鄧曹彭曾肖蕭萧田董袁潘于蒋蔣蔡余杜叶葉程苏蘇魏吕呂丁任沈姚卢盧姜崔钟鍾谭譚陆陸汪范金石廖贾賈夏韦韋付傅方白邹鄒孟熊秦邱江尹薛闫閻段雷侯龙龍史陶黎贺賀顾顧毛郝龚龔邵万萬钱錢严嚴覃武戴莫孔汤湯温溫康施文牛樊葛邢安齐齊易乔喬伍庞龐颜顏倪庄莊聂聶章鲁魯岳翟殷詹申欧歐耿关關兰蘭焦俞左柳甘祝包宁寧尚符舒阮柯纪紀梅童凌毕畢季裴霍涂苗谷盛曲翁冉骆駱蓝藍路游辛靳柴蒙鲍鮑华華喻祁蒲洪赖賴常向项項管丘冼蔺谌燕郁奚楚荆屠廉匡芦邝鄺湛麻鞠裘房滕屈饶饒牟艾尤穆卓古吉简簡麦麥褚娄婁窦竇戚岑景宫宮费費卜冷晏席卫衛柏宗瞿桂佟臧闵閔苟邬鄔卞姬仇栾欒隋刁沙荣榮巫寇桑郎甄丛仲虞敖巩佘池";
const ZH_FAMILY_2 = "欧阳|歐陽|司[马馬徒]|上官|诸葛|諸葛|[东東]方|皇甫|尉[迟遲]|公[孙孫]|慕容|令狐|夏侯|端木|南[宫宮]|西[门門]";
const ZH_NAME = new RegExp(`^(?:(?:${ZH_FAMILY_2})[${HAN}]{1,2}|[${ZH_FAMILY}][${HAN}]{1,2}|[${HAN}]{1,6}(?:[·•][${HAN}]{1,8}){1,3})$`);
// Other words that begin with one of those characters, or end in what a person or an office is called.
const ZH_NOT_NAME = /^(?:周[一二三四五六日末期边边报年岁]|高[级級中低考度端温压校层血烧等管新]|金[额額牌色融属]|方[便式法向案面]|[万萬]元|安[排全装静徽]|文[化件字号本档员凭]|[温溫]度|江[苏西]|白[班色天血酒]|黄[色金疸山]|余额|任[务務职職何意教]|程[度序]|马[上来]|[张張][数數]|许[可多]|于是|何[时处]|石油|毛[利重]|钱[包款]|严[重格]|康复|武汉|包[装裹含括邮]|左[右侧]|宁[波夏]|章[节程]|沈阳|桂林|谷歌|苗族|[简簡][介历歷称稱单体]|范[围例]|[顾顧][客问問]|段落|陆续|夏季|季[度节]|尚未|曾[用经]|申[请請报]|司机|游[客戏]|施工|冷[冻藏]|[关關][于於系係键闭]|华[东南北中]|路[线由]|古代|房[号间型屋东]|费用|席位|温馨|叶子|庄园|盛行|祝福|史料|白名|华为|毕业|[温常徐郑梅柳]州|江[门阴]|黄[山石冈]|安[庆阳]|宁德|金华|岳阳|曲阜|周口|秦皇岛|马鞍山|石家庄|武昌|常[见用规年住务数识量温委]|向[上下前后左右导着来量]|[项項]目|管[理道制辖家]|麻[烦辣醉将]|燕[窝麦]|洪[水灾流]|荆州|楚[国河]|芦[苇荟]|屠[宰夫])|(?:族|者|[员員]工|人[员員数數]|部[门門]?|公司|[单單]位|[组組]|班|室|科|中心|[医醫]院|[学學][校院]|大[学學]|[银銀]行|工程[师師]|[经經]理|主任|老[师師]|[医醫]生|先生|女士|小姐)$/;
const JA_NAME = new RegExp(`^(?:佐藤|鈴木|高橋|田中|伊藤|渡[辺邊邉部]|山[本田口崎下内中]|中[村島野川山田西]|小[林川野島山松]|加藤|吉[田川村岡]|佐々木|松[本田井尾岡]|井上|木[村下]|[斎斉齋齊]藤|清水|池田|橋本|阿部|石[川井田原]|前田|岡[田本]|長谷川|藤[田井原本]|[後近遠工安]藤|村[上田]|青木|坂本|福[田島]|[太大]田|西[村田川]|金子|三浦|原田|竹内|田[村口]|和田|森[田本]?|上[田野]|内田|柴田|酒井|宮[崎本]|横山|高[木田野]|安田|大[野塚西橋]|谷口|今井|増田|丸山|杉[山本]|新井|平[野田]|河野|野[口村]|武田|千葉|菅原|岩[崎田]|久保田?|佐野|菊[地池]|市川|古川|島田|水野|桜井|飯田|北村|五十嵐|川[口崎上]|服部|土屋|本田|樋口|秋山|永井|馬場|浜田|[星矢浅]野|大久保)[ 　]?[${KANA}]{1,4}$`);
const KO_NAME = /^(?:남궁|황보|제갈|사공|선우|독고|[김이박최정강조윤장임한오서신권황안송류유홍전고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국]) ?[가-힣]{1,2}$/;
const LATIN_FULL_NAME = new RegExp(`^(?=.*[ ,])${LATIN_NAME.replace("(?: ", "(?:,? ")}$`, "u");
const OTHER_NAME = /^(?=.*[\p{Script=Khmer}\p{Script=Thai}\p{Script=Lao}\p{Script=Myanmar}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}])[\p{L}\p{M}]+(?:[ .'’-]+[\p{L}\p{M}]+){1,4}$/u;

const ONE_NAME = /^(?:\p{Lu}\p{Ll}+(?:['’-]\p{Lu}?\p{Ll}+)?|[\u4e00-\u9fff]{2,4}|[가-힣]{2,4})$/u;

const HAN_GAP = new RegExp(`([${CJK}])[ \\u3000]+(?=[${CJK}])`, "g");
const zhName = (v) => ZH_NAME.test(v) && !ZH_NOT_NAME.test(v) && !HEADING_CELL.test(v) && !PERSONAL_CELL.test(v);
function looksLikeName(v) {
  const tight = v.replace(HAN_GAP, "$1");
  return zhName(tight) || (JA_NAME.test(v) && jaName(v)) || (KO_NAME.test(v) && koName(v)) || ((LATIN_FULL_NAME.test(v) || OTHER_NAME.test(v)) && personName(v) && !PROMPT.test(v));
}
// Next to a label that can only mean a person, any few words are a name. column: they stand under a heading, where whole sentences are rare.
function couldBeName(v, column) {
  if (v.length > 40 || !/\p{L}/u.test(v) || /^第[\d一二三四五六七八九十百]+/.test(v) || /[\d@/\\<>{}[\]()=;:!?。，；：！？_|"]/.test(v) || PROMPT.test(v)) return false;
  const words = v.split(/[\s·•]+/), size = words.join("").length;
  if (column) return words.length <= 6;
  if (/^[\u4e00-\u9fff\s·•]+$/.test(v)) return size <= (/[·•]/.test(v) ? 15 : 5);
  if (/^[\u3040-\u30ff\u4e00-\u9fff\s·•]+$/.test(v)) return size <= 10;
  if (/^[가-힣\s]+$/.test(v)) return size <= 6;
  return words.length <= (/\p{Lu}|[^\p{Script=Latin}\s'’.-]/u.test(v) ? 6 : 3);
}

// The names in one cell: all of it, or its parts when it holds several people, a phone number or a remark in brackets.
function namesIn(cell, sure, column) {
  const v = cell.trim().replace(/(?:[\s,，:：]*（[^()（）]*[)）]|\s\([^()（）]*[)）]|[\s,，:：]*[(（+]{0,2}\d[\d\s()（）+-]{5,})$/, "");
  const parts = v.split(/\s*[、，；;/／\n\u2028]\s*|\s*&\s*|\s+(?:and|und|et|y|e)\s+/).flatMap((p) => (/^\S+ .*, \S+ /.test(p) ? p.split(/,\s*/) : [p]));
  return parts.filter((p) => p && !EMPTY_CELL.test(p) && !labelKind(p) && (looksLikeName(p) || (sure && couldBeName(p, column))));
}

// A label without its number, colon, star, remark in brackets and stretched spaces.
const bare = (cell) => cell.trim().replace(/^(?:[*＊•·▪●○◆■□–—-]+\s*|[(（]?\d{1,2}[.、)）]\s*|[①-⑳]\s*)+/u, "").replace(/[\s*＊:：]+$/, "")
  .replace(/\s*[(（[［【][^()（）[\]［］【】]*[)）\]］】]$/, "").replace(HAN_GAP, "$1").trim();
const KINDS = [["secret", SECRET_CELL], ["person", PERSON_CELL], ["role", ROLE_CELL], ["name", NAME_CELL], ["personal", PERSONAL_CELL], ["thing", THING_CELL], ["heading", HEADING_CELL]];
const oneKind = (h) => (isAddressLabel(h) ? "personal" : KINDS.find(([, re]) => re.test(h))?.[0] ?? "");
const TWO_LANGUAGES = new RegExp(`\\s*[/／]\\s*|(?<=[${CJK}])\\s*(?=[A-Za-z])|(?<=[A-Za-z.])\\s*(?=[${CJK}])`);
function labelKind(cell) {
  if (cell.length > 60) return "";
  const h = bare(cell);
  if (VALUE_CELL.test(h)) return "value";
  if (!h || h.length > 48 || /[=;{}<>\\"。，！？]|\.\p{L}|\p{L}\(/u.test(h) || h.split(/\s+/).length > 6) return "";
  const kind = oneKind(h);
  if (kind || !TWO_LANGUAGES.test(h)) return kind;
  const both = h.split(TWO_LANGUAGES).map(oneKind); // 姓名 / Name
  return both.every(Boolean) ? ["secret", "person", "role", "name", "personal", "thing", "heading", "value"].find((k) => both.includes(k)) : "";
}

// Some programs copy a table with one cell on each line: first all the headings, then row after row. When two or more labels
// follow each other and the lines after them fit the labels again and again, the rows are put back together.
function flattened(grid) {
  const out = [], label = (r) => r < grid.length && isLabel(grid[r][0]);
  // How many rows fit when the headings are the `columns` lines before `to`?
  const fits = (to, columns) => {
    let rows = 0, points = 0;
    for (; to + (rows + 1) * columns <= grid.length; rows++) {
      let row = 0;
      for (let c = 0; c < columns && row >= 0; c++) {
        const { text, kind } = grid[to + rows * columns + c][0], { text: heading, kind: of } = grid[to - columns + c][0], digits = digitCount(text);
        if (label(to + rows * columns + c)) row = -1;
        else if (["person", "role", "name"].includes(of)) row = digits > 2 || text.includes("@") || text.length > 40 ? -1 : row + (looksLikeName(text) ? (/[a-z]/i.test(text) ? 1 : 2) : ONE_NAME.test(text) ? 1 : 0);
        else if (of === "personal") row += digits > 4 || text.includes("@") || kind === "value" || (isAddressLabel(bare(heading)) && isAddress(text, true)) ? 1 : 0;
        else row += /^\d{1,6}$/.test(text) ? 1 : 0;
      }
      if (row < 1) break;
      points += row;
    }
    return { columns, rows, points };
  };
  for (let start = 0, to; start < grid.length; start = Math.max(start + 1, to)) {
    to = start;
    while (label(to)) to++;
    if (to - start < 2) continue;
    // A title above the headings may be a label as well: "Staff", then "Name", "Phone".
    let best = fits(to, to - start);
    for (let skip = 1; skip < 3 && to - start - skip > 1; skip++) { const other = fits(to, to - start - skip); if (other.points > best.points) best = other; }
    const { columns, rows, points } = best;
    if (rows && points > 1) { out.push({ start: to - columns, columns, rows }); to += rows * columns; }
  }
  return out;
}
const NO_CELL = { text: "", kind: "" };
const isLabel = (cell) => cell.kind !== "" && cell.kind !== "value";

/*
 * rows: a table as text, one array of cells for each row. Returns [{ row, col, start, end, type }], places inside the cells.
 * loose: the rows are lines of ordinary text, so only clear cases count. head: a row that is known to hold the headings.
 * sheet: the table is a real one, from a file.
 */
export function readTable(rows, { loose = false, head = -1, sheet = false } = {}) {
  const found = [], seen = new Map();
  const grid = rows.map((row) => row.map((raw) => {
    const text = raw.trim();
    if (!text || EMPTY_CELL.test(text)) return NO_CELL;
    let kind = seen.get(text);
    if (kind === undefined) seen.set(text, (kind = labelKind(text)));
    return { text, kind };
  }));
  const at = (r, c) => grid[r]?.[c] ?? NO_CELL;
  // "No" is an answer, but before other headings it stands above the numbers of the rows.
  for (const row of grid) if (/^no$/i.test(row[0]?.text) && isLabel(row[1] ?? NO_CELL)) row[0].kind = "heading";
  const facts = grid.map((row) => {
    const n = { filled: 0, labels: 0, people: 0, things: 0, values: 0, data: false };
    for (const { text, kind } of row) {
      if (!text) continue;
      n.filled++;
      if (kind === "value") n.values++;
      else if (kind) n.labels++;
      else if (text.includes("@") || digitCount(text) > 4) n.data = true;
      if (kind === "person" || kind === "personal") n.people++;
      if (kind === "thing") n.things++;
    }
    return n;
  });
  // A row of headings: two labels or more, over half of the row, and no data. Where some cells are no known labels, they are other
  // headings, or the values of a form; then the next row has a label under the label.
  const heads = grid.map((row, r) => {
    const n = facts[r];
    if (r === head) return true;
    if (loose || n.data || n.values || n.labels < 2 || n.labels * 2 <= n.filled) return false;
    if (n.labels === n.filled) return true;
    let next = r + 1;
    while (next < grid.length && !facts[next].filled) next++;
    if (next === grid.length) return false;
    for (let c = 0, before = -1; c < row.length; c++) {
      if (!row[c].text) continue;
      if (!row[c].kind && before >= 0 && isLabel(at(next, before))) return false;
      before = isLabel(row[c]) ? c : -1;
    }
    return true;
  });

  const add = (row, col, type, value = rows[row][col].trim()) => {
    const start = rows[row][col].indexOf(value);
    if (start >= 0) found.push({ row, col, start, end: start + value.length, type });
    else add(row, col, type);
  };
  const addNames = (r, c, sure, column) => {
    const { text, kind } = at(r, c), odd = column && sure && ["heading", "thing"].includes(kind) && ZH_NAME.test(text) && !ZH_NOT_NAME.test(text); // 陈序, 张号
    const names = odd ? [text] : text && !kind && text.length <= 200 ? namesIn(text, sure, column) : [];
    for (const name of names) add(r, c, "NAME", name);
    return names.length > 0;
  };
  // Letters only are a password in a table, but not in the lines of a page.
  const addSecret = (r, c, sure) => {
    const v = at(r, c).text;
    if (at(r, c).kind || !/^[\x21-\x7e]{3,128}$/.test(v) || /^(?:\[|[*•x·.-]+$)/i.test(v) || !cleanSecret(v)) return false;
    if (!(sure && (!loose || /[^A-Za-z._-]/.test(v))) && !(v.length >= 8 && /\d/.test(v) && /[A-Za-z]/.test(v))) return false;
    add(r, c, "SECRET");
    return true;
  };
  // Phone, passport and account numbers that only their label gives away go through the rules above as "label: value".
  const lines = [], addresses = new Map(); // under each heading for addresses: the rows with something that looks like one
  const addLabelled = (label, r, c, top = -1) => {
    const { text: v, kind } = at(r, c);
    if (!v || kind || v.length > 200 || label.length > 60 || digitCount(label) > 4) return;
    const name = bare(label);
    if (isAddressLabel(name)) {
      if (!isAddress(v, loose)) return;
      add(r, c, "ADDRESS");
      if (top < 0) return;
      const key = `${top} ${c}`;
      if (!addresses.has(key)) addresses.set(key, { c, first: grid[top].findIndex((cell, k) => k !== c && cell.text), hits: new Set() });
      addresses.get(key).hits.add(r);
    }
    else if (digitCount(v) > 3) lines.push({ label: name, v: v.replace(/\s+/g, " "), r, c });
  };

  if (loose) for (const { start, columns, rows: n } of flattened(grid)) {
    const table = Array.from({ length: n + 1 }, (_, i) => rows.slice(start + i * columns, start + (i + 1) * columns).map(([c]) => c));
    for (const f of readTable(table, { head: 0 })) found.push({ ...f, row: start + f.row * columns + f.col, col: 0 });
  }

  let top = -1; // the row whose headings hold for the rows below it
  grid.forEach((row, r) => {
    if (heads[r]) top = r;
    row.forEach((cell, c) => {
      if (!cell.text) return;
      if (top >= 0 && r > top && at(top, c).text) addLabelled(at(top, c).text, r, c, top);
      // The value to the right, past the empty cells of a form, unless a label stands there.
      let right = c + 1;
      while (right < c + 4 && right < row.length && !at(r, right).text) right++;
      const beside = !heads[r] && at(r, right).text && !at(r, right).kind ? right : -1;
      if (beside > 0) addLabelled(cell.text, r, beside);
      else if (top < 0 && !at(r, right).text && digitCount(cell.text) < 4) { // under the label, one value or a list of numbers
        let d = r + 1;
        do addLabelled(cell.text, d, c); while (digitCount(at(d, c).text) > 3 && ++d < grid.length);
      }

      if (cell.kind === "secret") {
        const sure = SECRET_CELL.exec(bare(cell.text))?.[1] !== undefined;
        if (heads[r]) { for (let d = r + 1; d < grid.length && !heads[d]; d++) addSecret(d, c, sure); }
        else if (beside < 0 || !addSecret(r, beside, sure)) { for (let d = r + 1; addSecret(d, c, sure); d++); }
      }
      if (!["person", "role", "name"].includes(cell.kind)) return;
      // What is this table about? The other labels in the row, and those above and below, tell.
      const near = [-2, -1, 1, 2].some((d) => ["person", "personal"].includes(at(r + d, c).kind));
      const people = near || facts[r].people > (cell.kind === "person" ? 1 : 0);
      const things = facts[r].things > 0 || (top >= 0 && facts[top].things > 0);
      if (cell.kind === "name" && !people && things) return;
      const sure = people || (!loose && (cell.kind === "person" || (sheet && (cell.kind === "role" || heads[r]))));
      if (heads[r]) {
        let end = r + 1, filled = 0, hits = 0;
        for (; end < grid.length && !heads[end]; end++) if (at(end, c).text && !at(end, c).kind) { filled++; if (!sure && (looksLikeName(at(end, c).text) || ONE_NAME.test(at(end, c).text))) hits++; }
        const mostly = hits * 2 >= filled; // under "Name", what most of the cells look like decides
        if (sure || mostly || cell.kind === "role") for (let d = r + 1; d < end; d++) addNames(d, c, sure || mostly, true);
        return;
      }
      const below = at(r + 1, c), form = !below.text || isLabel(below);
      if (beside > 0) {
        let left = c - 1;
        while (left >= 0 && !at(r, left).text) left--;
        const heading = cell.kind === "name" && !form && left >= 0 && !isLabel(at(r, left)); // "Operator | Name | URL Encoded"
        if (!heading) addNames(r, beside, sure && form);
      }
      if (form || top >= 0) return;
      // A list under one label. A single line of ordinary text below "Contact" may be anything, but not a Chinese or Japanese name.
      const list = [];
      for (let d = r + 1; at(d, c).text && !at(d, c).kind && !heads[d] && couldBeName(at(d, c).text); d++) list.push(d);
      if (loose && cell.kind === "role" && !people && !/[\u3040-\u9fff\uac00-\ud7a3]/.test(below.text)) return;
      const hits = list.filter((d) => looksLikeName(at(d, c).text)).length, mostly = hits > 1 && hits * 2 >= list.length;
      if (!list.length || (beside < 0 && !mostly)) addNames(r + 1, c, sure && !(loose && list.length > 1));
      for (const d of list) if (!addNames(d, c, mostly && cell.kind === "person") && !mostly) break;
    });
  });

  // An address may run over several lines of its cell, and only some of them look like one: the lines beside those belong to it. They
  // are known by the empty cell in the first column.
  for (const { c, first, hits } of addresses.values()) for (const step of [1, -1]) for (const from of hits) {
    const goes = (r) => r >= 0 && r < grid.length && !heads[r] && !hits.has(r) && at(r, c).text && !at(r, c).kind && !(at(r, first).text && at(r - step, first).text);
    for (let r = from + step; goes(r); r += step) add(r, c, "ADDRESS");
  }

  if (lines.length) {
    const starts = [];
    let joined = "";
    for (const { label, v } of lines) { starts.push(joined.length); joined += `${label}: ${v}\n`; }
    for (const [type, re, refine, wholeMatch] of RULES) {
      if (wholeMatch || !["ID", "CARD", "PHONE"].includes(type)) continue;
      let i = 0;
      for (const m of joined.matchAll(re)) {
        const value = m.find((g, n) => n > 0 && g !== undefined);
        if (value === undefined) continue; // needs no label: found in the text itself
        while (i + 1 < lines.length && starts[i + 1] <= m.index) i++;
        const verdict = refine ? refine(value) : true;
        if (verdict) add(lines[i].r, lines[i].c, type, typeof verdict === "string" ? verdict : value);
      }
    }
  }
  return found;
}
const isAddressLabel = (label) => ADDRESS_CELL.test(label) && !NOT_ADDRESS.test(label);
// A number next to a capitalised word, or the words for a city, a street, a house. In a real table less will do.
const isAddress = (v, strict) => v.length > 4 && !/@|^(?:0x|https?:|\d+(?:\.\d+){3})/.test(v) && !PROMPT.test(v)
  && (HAN_ADDRESS.test(v) || /\d\S*[ ,]+(?:\p{L}+[ ,]+)?\p{Lu}|\p{Lu}[\p{L}.]+[ ,]+(?:\p{L}+ )?[#№]?\d/u.test(v)
    || (!strict && (/[^\x00-\x7f]{5}/.test(v) || (/\d/.test(v) && /\p{L}{2}/u.test(v) && /[\s,]/.test(v)))));
const HAN_ADDRESS = /[\u4e00-\u9fff]{2,}(?:省|市|[区區]|[县縣]|[镇鎮]|[乡鄉]|村|[街道路巷弄][^\s]*\d|[号號楼樓])|[都道府県市区町村].*[\d０-９]|[가-힣]+(?:로|길|동) ?\d|[가-힣]+[시도] [가-힣]+[구군시]/;

/*
 * The tables in a text: lines with tabs, bars, wide gaps, or commas under a line of headings. The lines between them are read
 * as a table of one column (loose), as when a page is copied cell by cell. Rows are arrays of { text, start }.
 */
function* tablesIn(text) {
  let rows = [], sort = "", head = -1, comma = ",", width = 0, last = null, line = 0;
  const cut = (s, start, re) => {
    const out = [];
    let from = 0;
    for (const m of s.matchAll(re)) { out.push({ text: s.slice(from, m.index), start: start + from }); from = m.index + m[0].length; }
    out.push({ text: s.slice(from), start: start + from });
    return out;
  };
  // Fields of a CSV line; a field in quotes may hold the separator.
  const fields = (s, start, sep) => {
    const out = [];
    let from = 0, quoted = false;
    for (let i = 0; i <= s.length; i++) {
      if (s[i] === '"') quoted = !quoted;
      if (i < s.length && (quoted || s[i] !== sep)) continue;
      out.push({ text: s.slice(from, i), start: start + from });
      from = i + 1;
    }
    return out;
  };
  const unquote = (cell) => {
    const m = cell.text.match(/^(\s*")([\s\S]*)"\s*$/);
    return m ? { text: m[2], start: cell.start + m[1].length } : cell;
  };
  const done = () => {
    const table = { rows, loose: sort === "line", head };
    if (sort !== "line") last = { sort, first: rows[0], line };
    rows = []; sort = ""; head = -1;
    return table;
  };
  for (let start = 0, end; start < text.length; start = end + 1) {
    end = text.indexOf("\n", start);
    if (end < 0) end = text.length;
    let s = text.slice(start, end);
    line++;
    // A spreadsheet cell with a line break inside is copied in quotes.
    if (s.includes('"') && (s.includes("\t") || sort === "comma") && OPEN_QUOTE.test(s)) {
      for (let k = 0, e = end; k < 8 && e < text.length; k++) {
        e = text.indexOf("\n", e + 1);
        if (e < 0) e = text.length;
        if (!OPEN_QUOTE.test(text.slice(start, e))) { end = e; s = text.slice(start, e); break; }
      }
    }
    if (!s.trim()) { // ends a table, but not a page copied cell by cell
      if (rows.length && sort !== "line" && !s.includes("\t")) yield done();
      continue;
    }
    if (isRuler(s)) { if (rows.length === 1 && sort !== "line") head = 0; continue; }
    let next = "", row;
    if (s.includes("\t")) { next = "tab"; row = cut(s, start, /\t/g).map(unquote); }
    else if (s.includes("|") && !s.includes("||")) {
      row = cut(s, start, /\|/g);
      if (sort === "bar" || row.length > 2 || row.some((c) => labelKind(c.text))) next = "bar";
    } else if (sort === "comma") {
      row = fields(s, start, comma).map(unquote);
      if (row.length >= width) next = "comma";
    }
    if (!next && s.length < 400 && /[,;]/.test(s)) {
      const sep = s.includes(";") ? ";" : ",";
      row = fields(s, start, sep).map(unquote);
      const labels = row.filter((c) => labelKind(c.text)).length;
      if (labels > 1 && labels * 2 > row.length) {
        if (rows.length) yield done();
        next = "comma"; comma = sep; width = row.length; head = 0;
      }
    }
    if (!next) {
      const bold = s.length < 400 && s.match(BOLD_LABEL); // **Name:** Lina Sok
      if (bold) { next = "bold"; row = [{ text: bold[2], start: start + bold[1].length }, { text: bold[4], start: start + s.length - bold[4].length }]; }
      else if (/\S {2,}\S/.test(s)) { next = "gap"; row = cut(s, start, / {2,}/g).filter((c) => c.text); }
      else { next = "line"; row = [{ text: s, start }]; }
    }
    if (next !== sort && rows.length) yield done();
    // A line between two parts of a table: the headings above it still hold.
    if (!rows.length && next !== "line" && last?.sort === next && line - last.line < 5 && last.first.length === row.length && headings(last.first) && !headings(row)) rows.push(last.first);
    sort = next;
    rows.push(row);
  }
  if (rows.length) yield done();
}
const headings = (row) => {
  const filled = row.filter((c) => c.text.trim()), labels = filled.filter((c) => isLabel({ kind: labelKind(c.text) })).length;
  return labels > 1 && labels * 2 > filled.length;
};
const OPEN_QUOTE = /(?:^|[\t,;]) *"(?:[^"]|"")*$/;
const isRuler = (s) => /[-=]{2}/.test(s) && /^[\s*#/>|:+=-]+$/.test(s);
const BOLD_LABEL = /^(\s*(?:[-*+•]\s+|\d{1,2}[.)]\s+)?(?:\*\*|__))([^*_]{1,48}?)(\s*[:：]?(?:\*\*|__)\s*[:：]?\s*)(\S.*)$/;

/*
 * English text without labels: "I live at 118 Maple Avenue, Springfield, IL 62704", "Marcus Webb called".
 * An address is known by the way it is written in the United States, the United Kingdom, Canada and Australia: a number, the name of
 * a street, a word such as Avenue, then the town with its state and code. A person is known by the first name: the common ones are
 * listed further down. Names that are also ordinary words, places or brands (Mark, Grace, Austin) count only with something else
 * that points to a person. Everything here works on plain text and on one line at a time.
 */
// The letters of Latin, Greek and Cyrillic instead of every letter there is: a long pattern is ready ten times sooner.
const LETTERS = { L: "A-Za-zÀ-ÖØ-öø-ɏḀ-ỿͰ-ϿЀ-ӿ", Lu: "A-ZÀ-ÖØ-ÞĀ-ɏḀ-ỿΆ-ΫЀ-Я", Ll: "a-zß-öø-ɏḀ-ỿά-ώа-ӿ", N: "\\d", M: "\\u0300-\\u036f" };
const pattern = (source, flags) => {
  let inside = false; // [ … ]
  return new RegExp(source.replace(/\\p\{(\w+)\}|\\.|[[\]]/g, (found, name) => {
    if (name) return inside ? LETTERS[name] : `[${LETTERS[name]}]`;
    if (found.length === 1) inside = found === "[";
    return found;
  }), flags.replace("u", ""));
};
const cased = (list) => list.trim().split(/\s+/).flatMap((w) => [w, w.toUpperCase(), w.toLowerCase()]).join("|");
const STATES = `A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|P[AR]|RI|S[CD]|T[NX]|UT|V[AIT]|W[AIVY]`;
const STATE_NAMES = `Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New (?:Hampshire|Jersey|Mexico|York)|(?:North|South) (?:Carolina|Dakota)|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|Tennessee|Texas|Utah|Vermont|(?:West )?Virginia|Washington|Wisconsin|Wyoming`;
const PROVINCES = `AB|BC|MB|N[BLSTU]|ON|PEI?|QC|SK|YT|Alberta|British Columbia|Manitoba|New Brunswick|Nova Scotia|Ontario|Qu[eé]bec|Saskatchewan`;
const AUSTRALIAN = `NSW|VIC|Vic|QLD|Qld|SA|WA|TAS|Tas|ACT|NT|New South Wales|Victoria|Queensland|South Australia|Western Australia|Tasmania`;
// The letters a British postcode can begin with.
const UK_AREAS = `A[BL]|B[ABDHLNRST]?|C[ABFHMORTVW]|D[ADEGHLNTY]|E[CHNX]?|F[KY]|G[LUY]?|H[ADGPRSUX]|I[GMPV]|JE|K[ATWY]|L[ADELNSU]?|M[EKL]?|N[EGNPRW]?|O[LX]|P[AEHLOR]|R[GHM]|S[AEGKLMNOPRSTWY]?|T[ADFNQRSW]|UB|W[ACDFNRSV]?|YO|ZE`;
const UK_CODE = `(?:${UK_AREAS})\\d[\\dA-HJKPSTUW]? ?\\d[ABD-HJLNP-UW-Z]{2}(?![\\p{L}\\d])`;
const US_CODE = `(?:${STATES}|${STATE_NAMES})\\.?,? ?\\d{5}(?:-\\d{4})?(?![\\d-]|[.,]\\d)`;
const CANADA_CODE = `(?:${PROVINCES})\\.?,? [ABCEGHJ-NPRSTVXY]\\d[ABCEGHJ-NPRSTV-Z][ -]?\\d[ABCEGHJ-NPRSTV-Z]\\d(?![\\p{L}\\d])`;
const AUSTRALIA_CODE = `(?:${AUSTRALIAN}),? \\d{4}(?![\\p{L}\\d-]|[.,]\\d)`;
const CODE = `(?:${US_CODE}|${CANADA_CODE}|${AUSTRALIA_CODE}|${UK_CODE})`;
const TOWN_WORD = "(?:(?:St|Ft|Mt)\\.|\\p{Lu}[\\p{L}'’-]+)";
const TOWN = `${TOWN_WORD}(?: (?:(?:upon|on|under|by|in|the|of|le|la|de|du|next|and) ){0,2}${TOWN_WORD}){0,3}`;
const COUNTRY = "(?:USA|U\\.S\\.A\\.|US|United States(?: of America)?|UK|U\\.K\\.|United Kingdom|Great Britain|England|Scotland|Wales|Northern Ireland|Canada|Australia|New Zealand|Ireland)(?![\\p{L}])";
const NUMBER = "(?<![\\p{L}\\d_.$€£¥/@+-]|\\d[:,])\\d{1,5}(?:[A-Za-z](?!\\p{L})|[-–/]\\d{1,5}[A-Za-z]?(?!\\p{L})| 1/2)?";
const ORDINAL = "\\d{1,3}(?:st|nd|rd|th|ST|ND|RD|TH)";
const STREET_WORD = `(?:\\p{Lu}[\\p{L}'’-]*\\.?|${ORDINAL})`;
// Followed by {0,3} and the like: the first word, then more of them.
const STREET_NAME = `${STREET_WORD}(?: (?:(?:of|the|de|la|le|del|du|des|y|yr|an|na|on|upon|in|by|under|and|&) ){0,2}${STREET_WORD})`;
const SIDE = "(?: (?:N|S|E|W|NE|NW|SE|SW|North|South|East|West|Northwest|Northeast|Southwest|Southeast)(?:\\.|(?![\\p{L}\\d'’])))?";
const DOOR = "(?:\\d[\\dA-Za-z-]{0,5}|[A-Za-z]-?\\d{0,4})(?![\\p{L}\\d])";
const UNIT = `(?:(?:${cased("Apt Apartment Suite Ste Unit Floor Fl Room Rm Flat Bldg Building Lot Level PMB")})\\.? ?(?:#|No\\.? ?)?${DOOR}|# ?${DOOR}|${ORDINAL} [Ff](?:loor|l\\.?))`;
const UNITS = `(?:,? ${UNIT}){0,2}`;
const HOUSE = "(?:(?:\\p{Lu}[\\p{L}'’-]+ ){1,3}(?:House|Court|Building|Buildings|Mansions?|Tower|Towers|Lodge|Heights|Apartments|Cottage|Hall|Mill|Wharf|Point|Place|Studios|Works|Farm|Centre|Center),? )?";
const FLAT = `(?:(?:${ORDINAL} [Ff]loor,? |(?:${cased("Flat Apt Apartment Unit Suite Room Level Studio")})\\.? ?#?(?:${DOOR},? )?)${HOUSE})?`;
// Words that end the name of a street, and words that end other names as well (Google Drive, Supreme Court).
const STREET = cased("Street St Avenue Ave Av Boulevard Blvd Lane Ln Road Rd Terrace Crescent Cres Parkway Pkwy Highway Hwy Mews Turnpike Causeway Expressway Esplanade");
const STREET_TOO = cased("Drive Dr Court Ct Place Pl Way Square Sq Circle Cir Row Walk Hill Park Close Trail Trl Loop Plaza View Rise Path Run Pass Point Quay Wharf Green End Alley Grove Gardens Gdns Parade Heights Ridge Crossing Bend Cove Landing Commons Yard Villas Terr Ter Fields Field Meadows Meadow Croft Gate Mount Vale Orchard Chase Bank Reach Hollow Knoll Vista Pike Creek Glen Mead Lea");
const AFTER_TOWN = "(?=\\s*(?:[.,;:!?)\\]\"”|<]|$|\\r?\\n|\\s(?:and|or|at|on|by|for|from|in|to|until|since|with|near|where|which|before|after|today|tomorrow|next|this|if|because|when|while|but|so|as|the|my|we|I)(?!\\p{L})))";
const TOWN_AND_CODE = `(?:,? ${TOWN})?(?:, ${TOWN}){0,3},? ${CODE}(?:,? ${COUNTRY})?`;
const TAIL = `(?:${TOWN_AND_CODE}|, ${TOWN} (?:\\d{5}|(?!19|20)\\d{4})(?!\\d)|, ${TOWN}(?:, ${TOWN})?,? (?:${STATES}|${STATE_NAMES}|${PROVINCES}|${AUSTRALIAN})(?![\\p{L}\\d'’])(?:,? ${COUNTRY})?|, ${TOWN}(?:, ${COUNTRY})?${AFTER_TOWN})?`;
const ENDS = "(?![\\p{L}\\d'’])\\.?";
const ADDRESSES = [
  // a number and a few words before a town with its code: 1 Infinite Loop, Cupertino, CA 95014
  pattern(`${FLAT}${NUMBER},? ${STREET_NAME}{0,4}${UNITS}${TOWN_AND_CODE}`, "dgmu"),
  pattern(`(?<flat>${FLAT})(?<number>${NUMBER}) (?:(?<name>${STREET_NAME}{0,3}?) (?:${STREET})${ENDS}|(?<other>${STREET_NAME}{0,3}?) (?:${STREET_TOO})(?: (?:${STREET_TOO}|${STREET})(?![\\p{L}\\d'’]))?${ENDS})(?<side>${SIDE})(?<unit>${UNITS})(?<tail>${TAIL})`, "dgmu"),
  pattern(`${FLAT}${NUMBER} (?:(?:N|S|E|W|North|South|East|West)\\.? )?(?:Broadway(?!\\p{L})|(?:(?:US|U\\.S\\.|State|County|Old|Interstate) )?(?:${cased("Highway Hwy Route Rte Road")}) \\d{1,4}[A-Z]?(?![\\p{L}\\d])|US-\\d{1,3}|Avenue (?:of the Americas|[A-Z](?!\\p{L})))${SIDE}${UNITS}${TAIL}`, "dgmu"),
  pattern(`(?<!\\p{L})(?:[Pp]\\.? ?[Oo]\\.?|[Pp]ost [Oo]ffice) ?(?:Box|BOX|box) #?\\d{1,6}[A-Z]?(?![\\p{L}\\d])${TAIL}`, "dgmu"),
  // a town and its code, as on the second line of an envelope
  pattern(`(?<![\\p{L}\\d'’-])${TOWN},? (?:${US_CODE}|${CANADA_CODE}|${AUSTRALIA_CODE})(?:,? ${COUNTRY})?`, "dgu"),
  pattern(`(?<![\\p{L}\\d'’-])(?:${TOWN}, ){0,5}${TOWN},? ${UK_CODE}(?:,? ${COUNTRY})?`, "dgu"),
  // typed in a hurry: 118 maple ave, springfield il 62704
  pattern(`(?<![\\p{L}\\d_.$€£/@+-])\\d{1,5}(?: [a-z\\d'.-]+){1,5},? (?:(?:apt|apartment|unit|suite|ste|#)\\.? ?\\w{1,5},? )?(?:[a-z'.-]+ ){0,3}?[a-z'.-]+,? (?:${STATES}),? \\d{5}(?:-\\d{4})?(?!\\d)`, "dgi"),
  pattern(`(?<=(?:^|[^\\p{L}])(?:(?:at|on|to|near|outside|from|for|of|and|with|its|it's|it’s|is|@)|liv(?:e|es|ing|ed) (?:at|on)|address(?: is|:)|(?:mov(?:e|ed|ing)|deliver(?:ed)?|ship(?:ped)?|send|sent|mail(?:ed)?|come|coming|drive|got?|went)(?: \\p{L}+)?(?: over)? to|located at|(?:me|us|you|him|her|them|party|house|be|is|are|am|'m|’m|im|was) at|stay(?:ing|s|ed)? at|home at|property at|flat at|apartment at) )\\d{1,5}[a-z]?(?: (?!(?:the|a|an|of|or|and|to|in|on|more|other|new|busy|main|big|small|long|quiet|different|separate|closed|miles?|minutes?|mins?|hours?|days?|blocks?|feet|met(?:er|re)s?|km|cars?|lanes?|people|down|up|off|along|across|from|per|stop|stops|at|for|with|is|are|was|were|have|has|will|can|do|did|that|this|as|by|if|then|than|so|but|it|we|you|they|he|she|i|my|our|your|his|her|their|mins?|lines?|trams?|bus|buses|times|pieces|kinds?|types?|sets?)(?!\\p{L}))[\\p{L}'’.-]+){1,3} (?:${STREET}|drive|dr|court|ct|place|pl|way|circle|cir|close|grove|gardens|trail|loop|square|hill|walk|row)(?![\\p{L}\\d'’])(?:,? (?:apt|apartment|unit|suite|ste|#|flat)\\.? ?\\w{1,5})?(?:(?:,? [a-z'’-]+){0,3},? ${UK_CODE})?`, "dgiu"),
];
const UK_ALONE = pattern(`(?<![\\p{L}\\d_./+-])(?:${UK_AREAS})\\d[\\dA-HJKPSTUW]? \\d(?!GB|TB|PB|HZ|FT|LB|PX|PT|PS|AH|WH|NS|US|TH|(?<=1)ST|(?<=2)ND|(?<=3)RD)[ABD-HJLNP-UW-Z]{2}(?![\\p{L}\\d_/+-])`, "dgu");
const MONTHS = "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
const NOT_A_NUMBER = pattern(`(?<!\\p{L})(?:Top|top|first|last|next|other|another|past|these|those|all|nearly|than|of the|Chapter|Section|Figure|Table|Step|Part|Page|Version|Phase|(?:${MONTHS})\\.?) $`, "u");
const YEAR_BEFORE = pattern(`(?<!\\p{L})(?:[Ii]n|[Ss]ince|[Bb]y|[Uu]ntil|[Ff]rom|[Dd]uring|[Bb]efore|[Aa]fter|[Oo]f|[Tt]he|[Ee]arly|[Ll]ate|[Mm]id|and|(?:${MONTHS})\\.?,?|\\d,) $`, "u");
const PLACE_BEFORE = /(?:^|[\n,:;(|\t"“>[])[ \t]*(?:[-*•] )?$|(?<!\p{L})(?:at|@|address|property|house|home|flat|apartment|office|store|resid(?:es?|ing) (?:at|of)|of|to|from|on|near|outside|is|it's|it’s|and|visit|for|attend(?:s|ed|ing)?|inspect(?:s|ed|ing)?|view(?:s|ed|ing)?|leav(?:e|es|ing)|left|vacat(?:e|es|ed|ing)|enter(?:s|ed|ing)?|rent(?:s|ed|ing)?|sell(?:s|ing)?|sold|buy(?:s|ing)?|bought|own(?:s|ed)?|clean(?:s|ed|ing)?|paint(?:s|ed|ing)?|opposite|behind|passed|via) $|[-–—] $/u;
const SURELY_BEFORE = /(?<!\p{L})(?:[Aa]t|@|address|property|[Rr]e|house|home|flat|apartment) $/u;
const COMPASS = pattern(`^(?:N|S|E|W|NE|NW|SE|SW)\\.? |(?:^| )${ORDINAL}$`, "u");
const UNIT_LINE = pattern(`^[ \\t>]*(${UNIT})[ \\t]*,?[ \\t]*\\r?$`, "dgmiu");
// Known to everybody.
const FAMOUS_ADDRESS = /^(?:221B Baker|10 Downing|1600 Pennsylvania|4 Privet|742 Evergreen|42 Wallaby|1313 Mockingbird|12 Grimmauld)/i;
const PLACE_AFTER = /^\s*(?:$|[\n,.;:)|\]<"”!?]|(?:and|or|at|on|by|for|from|in|to|until|since|with|near|where|which|before|after|today|tomorrow|next|this|if|because|when|while|but|so|as|is|was|has|will|needs|just)(?!\p{L}))/u;
const NOT_STREET = /(?:^| )(?:Google|World|Central|Blood|Power|Phone|Investment|National|Golden|River|Hard|Flash|Thumb|USB|Disk|Tape|SSD|HDD|Test|Pen|Supreme|High|Federal|District|Appeals?|County|Crown|Circuit|Superior|Tennis|Basketball|Squash|Badminton|Volleyball|Food|National|State|Theme|Water|Car|Truck|Amusement|Business|Retail|Industrial|Science|Technology|Trailer|Skate|First|Second|Third|1st|2nd|3rd|Last|Next|Market|Work|Safe|Right|Wrong|Only|Best|Better|Own|One|Two|Three|Either|Any|No|Each|Every|Full|Inner|Vicious|Trading|Front|Back|Middle|Starting|Selling|Data|Call|Job|Boarding|Season|Day|Dry|Trial|Print|Bull|Ski|Free|Easy|Hard|Long|Short|Quick|Different|New|Other|Same|Great|Big|Of|The|A|An|My|Your|Our|And|Or|For|To|In|On|By|With)$/i;

// What a text must hold for each pattern above: a quick look first, since the long patterns take a moment to get ready.
const STREETS = new RegExp(`[A-Za-z.\\d] (?:${STREET}|${STREET_TOO})(?![\\p{L}\\d'’])`, "u");
const CODES = /(?:\p{L}|\.),? ?\d{4,5}(?!\d)|[A-Z]\d[\dA-Z]?[ -]?\d[A-Z]/u;
const NEEDS = [CODES, STREETS, /Broadway|Highway|HIGHWAY|highway|H[wW][yY]|hwy|R(?:ou)?te|ROUTE|RTE|r(?:ou)?te|R(?:oa|OA)[dD]|road|US-|Avenue/, /box/i, CODES, CODES, /[a-z.],? \d{5}(?!\d)/i, /\d/];

// Places of the addresses in the text, as [start, end].
function addressesIn(text) {
  const found = [];
  if (!/\d/.test(text)) return found;
  ADDRESSES.forEach((re, i) => {
    if (!NEEDS[i].test(text)) return;
    for (const m of text.matchAll(re)) {
      let start = m.index, end = start + m[0].length;
      if (FAMOUS_ADDRESS.test(m[0])) continue;
      if (i === 1) {
        const { flat, number, name, other, unit, tail } = m.groups, before = text.slice(Math.max(0, start - 40), start), proof = flat || unit || tail;
        if (!proof && (NOT_A_NUMBER.test(before) || (/^(?:19|20)\d\d$/.test(number) && YEAR_BEFORE.test(before)))) continue;
        if (!proof && name && /^(?:The|A|My|Your|Our) /.test(name)) continue;
        const rest = text.slice(m[0].endsWith(".") ? end - 1 : end, end + 14), sure = proof || (other && COMPASS.test(other)) || (SURELY_BEFORE.test(before) && !/^ \p{Lu}/u.test(rest));
        if (other && (NOT_STREET.test(other) || (!sure && !(PLACE_BEFORE.test(before) && PLACE_AFTER.test(rest))))) continue;
      }
      if (i === 6 && !/ (?:st|street|ave?|avenue|rd|road|ln|lane|dr|drive|blvd|boulevard|ct|court|way|pl|place|ter|terrace|cir|circle|pkwy|parkway|hwy|highway|trl|trail|loop|apt|unit|suite|#)(?![a-z])/i.test(m[0])) continue;
      while (/[\s,.]/.test(text[end - 1]) && !/(?<!\p{L})(?:St|Rd|Ave|Dr|Ln|Blvd|Ct|N|S|E|W)\.$/iu.test(text.slice(Math.max(start, end - 6), end))) end--;
      found.push([start, end]);
    }
  });
  for (const m of text.matchAll(UK_ALONE)) found.push([m.index, m.index + m[0].length]);
  // "Apt 5C" on a line of its own, above or below the street
  if (found.length) for (const m of text.matchAll(UNIT_LINE)) {
    const [start, end] = m.indices[1], above = text.slice(0, start).trimEnd().replace(/,$/, "").length, below = end + (text.slice(end, end + 40).match(/^[\s,]*/)?.[0].length ?? 0);
    if (found.some(([a, b]) => b === above || b === above + 1 || a === below)) found.push([start, end]);
  }
  return found;
}

// People. FIRST and LAST: names that are hardly anything else. The other two lists: names that are words, places or brands as well.
const [FIRST, FIRST_TOO, LAST, LAST_TOO, NOT_PERSON] = [1, 2, 4, 8, 16];
// Read when the first text comes, so that a page opens as fast as without them.
const lazily = (make) => { let made; const all = () => (made ??= make()); return { all, get: (key) => all().get(key), has: (key) => all().has(key) }; };
const WORDS = lazily(() => {
  const map = new Map();
  for (const [bit, list] of [[FIRST, `
  aaliyah aaron abbas abby abdallah abdirahman abdulaziz abdulkadir abdulla abdullah abdulrahman abebe abeer abeiku abena
  abenaa abhishek abigail abimbola abiola abraham absalom abuya achieng adaeze adalberto adalynn adam adanna adaora addison
  adebayo adebisi adebola adedayo adeel adekunle adel adela adele adeleke adelheid adelina adeline adelita ademir ademola
  adenike adeola adeolu aderonke adesola adetokunbo adewale adham adhiambo adi adib adina aditi aditya adjoa adnan adom adonis
  adria adrian adriana adrienne adwoa aeron afaf afia afua afzal agata agatha agathe agnes agnieszka agostino agustin agustina
  ahlam ahmad ahmed ahmet ahsan aida aidan aiden aiko aileen ailsa aimee aine aisha aishah aishwarya aisling aisyah aiyana
  ajay ajoke akash akbar akeem akello akemi akhtar akiko akinola akintunde akinyi akira akosua akoth akram aksana aksel akshay
  akua akumbo akwasi alaa alain alaina alan alana alanna alannah alasdair alastair albert alberto albie albina alden aldo
  aleah alec aleena alegra alejandra alejandro aleksandar aleksander aleksandr aleksandra alena alessandra alessandro alessia
  alethea alex alexander alexandra alexandre alexandrea alexandru alexei alexey alexis alfie alfonso alfonzo alfred alfreda
  alfredo ali alianna alice alicia alina alison alistair aliya aliyah aliza allan allegra allen allie allison allyson almaz
  alois alondra alonso alper alphonse alphonso alton alva alvaro alvin alvina alyson alyssa alyssia amahle amaka amal amalia
  amalie aman amanda amara amari amaris amaya ambrogio amelia amelie amer amina aminata amir amira amit amiya amma ammar amobi
  amol amos amrita amy amya ana anabel anabella anais analia anamaria ananya anas anastasia anastasios anat anatole anatolii
  anatoly anca anders andi andre andrea andreas andreea andrei andreina andres andrew andrey andrii andrzej andy aneta anette
  anezka angela angelica angelika angelina angelo angharad angie aniela anika anil anirudh anisa anish anissa anita anitra
  aniya anja anjali anjana anke ankit ankur ann anna annabel annabelle annabeth annalisa annalise anne annegret annelies
  anneliese annelise annemarie annetta annette annie annika annmarie anoop anouk ansel anson anthea anthony antoine antoinette
  anton antone antonella antonia antonino antonio antony antwan anuli anushka anwar anya anyango aoi aoife aparajita aparna
  apiyo arabella araceli aracely araminta arash aravind archibald archie ardith areli ariadna ariane arianna arianne aric
  ariella arielle arif arinze arisha arjan arjun arlen arlene arlette arlie arlin arlo arman armand armando armen armin
  arnaldo arnaud arndt arne arnel arni arno arnold arpad arron arseny artem arthur artie artur arturo arun arunima arvid arvin
  arvind arwa aryan asa asad asami asger asha ashanti ashely asher ashish ashleen ashleigh ashley ashling ashok ashton
  ashutosh ashwin asif asiya aslihan asma asmaa astrid atieno atif ato attila attilio aubree aubrey aubrie aude audra audrey
  audrina augustin augustus aurelia aurelie aurelien aurelio austen ava avery avi avinash avis aviv awais awuor axel axelle
  ayaan ayabonga ayaka ayana ayanda ayane ayanna ayden aydin ayelet ayesha ayla ayman aymen ayo ayodele ayoola ayotunde ayse
  aysegul ayub azaria azhar aziz aziza azra azubuike azucena azza baaba babajide babak babalwa babatunde badr bailee bakr
  bamidele bandile bankole baptiste barak barb barbara barbra baris barkha barnaby barrett barry bartek bartholomew bartlomiej
  bartosz basak basem bashir basia basile basma bassam bastian bastien batool batuhan bayo bea beata beatrice beatrix beatriz
  becca becky behnam behrouz bekele belinda ben bendik benedetta benedetto benedict benedicte benedikt benita benito benjamin
  benji bennie benny benoit benson bente berenice berit berk berna bernadette bernard bernardo bernd bernhard bernice bernie
  bert bertha bertie bertil bertram bertrand bess bessie beth bethan bethany betsey betsy bette bettina betty betul beulah bev
  beverley beverly bex bharat bharati bhavesh bhavya bheki bianca bilal bilqis bimpe binh birger birgit birte bisi bjork bjorn
  blaise bob bobbi bobbie bobby bodil bodo bogdan bohdan bolanle bongani bongiwe bonita bonnie bopha boris borislav bowen
  boyce boyd brad braden bradley bradly braeden brandan branden brandi brandie brandon branson brantley braxton brayden
  breanna breanne brenda brendan brenden brendon brenna brennan brent brenton brett breyer bria brian briana brianna brice
  bridget bridgette bridie briella brigham brigid brigit brigitte brionna britney britt britta brittany brittney britton
  broderick brody bron bronagh bronislaw bronson bronte bronwyn brooks bruce bruno bryan bryanna bryce bryn brynlee brynn
  bryon bryson budi buford buhle bukky bukola bulent bunmi burak burkhard bushra busisiwe busra byron caden cael cagla cagri
  caiden caio caitlin caitlyn caius cale caleb calin calista calla callie callista callum calvin cameron cami camila camilla
  camille camron camryn canan candace candice candida candis caoimhe capucine cara caren carey cari carissa carl carla
  carleigh carlena carlene carlo carlos carlotta carlton carly carlyle carmel carmela carmella carmelo carmen carol carola
  carolann carole caroline carolyn caron carri carrie carrol carroll carsten carsyn caryn carys casandra casimir cason caspar
  casper cassandra cassidy cassie cassius catarina caterina cath cathal catherine cathleen cathryn cathy catriona cayden cayla
  cecelia cecil cecile cecilia cecily cedric celena celia celina celine cemal cemil cengiz cephas ceren cerys cesar cesare
  ceyda cezary chadwick chaim chaitanya chana chandan channing chantal chantel chantelle chanthou charis charlee charleen
  charlene charles charley charlie charline charmaine chas chasity chauncey chaz chebet chelsey chelsie chepkemoi cheptoo
  cherelle cheri cherie cherise cherono cherrelle cheryl chet cheyenne chiamaka chiara chibuike chibuzo chidera chidi chidimma
  chidinma chidozie chika chike chimamanda chinedu chinelo chinenye chinonso chinua chinwe chioma chiyo chloe chris chrissie
  chrissy christa christal christel christena christene christer christi christiane christina christine christoph christophe
  christopher christos chrystal chukwudi chukwuemeka chukwuma ciara ciaran cicely cici ciera cihan cillian cinda cindi cindy
  cinzia cj clair claire clara clare clarence clarice clarissa claud claudette claudia claudine claudio claudius claus clayton
  cleiton clemence clementine cletus clifford clifton clinton clodagh clovis clyde coby cody colby coleen coleman colette
  colin colleen collin colm colten colton columba conall conan concetta conchita connie connor conor conrad constance
  constantin cora corbin cordelia cordell coretta corey cori corin corina corine corinna corinne corliss cormac cornelia
  cornelius cornell corrado corrine cortney cory cosima cosmin cosmo costanza courtney craig cressida crispin cristal cristian
  cristiano cristina cristobal cullen cuong curt curtis cynthia cyril cyrus czeslaw dafydd dagmar daiki daisuke dallin damaris
  damian damiano damien damilola damion damir damla damon dan dana dandre dane dangelo dani danial danica daniel daniela
  daniele daniella danielle danika danilo danita daniya danna danny danuta danyel daphne daquan dara dararith darcy daria
  darian dariel dariela darin dario darius dariusz darko darla darleen darlene darnell daron darrel darrell darren darrin
  darrius darron darryl darshan darshana daryl dasha dashawn dave davey davi davian david davide davina davion davon dawit
  dawna dawson dax dayna dayo deana deandra deandre deangelo deann deanna deanne dearbhla deb debbie debi deborah debra debs
  declan dedrick deena deepa deepak deepika defne deidra deidre deirdre deja dejan delaney delbert delfina delilah delmar
  delois delores delphine delyth demarcus demario demetria demetrius dena denice denis denisa denise denisse deniz dennis
  denny deola deon deondre derek derick derik dermot derrick derya des deshawn desiree desislava desmond dessie destin
  destinee detlev devan devante deven devi devika devonte devyn dewayne dewey dewi dewitt dewunmi dexter dhruv diana diandra
  diane diann dianna dianne didem didier diego dieter dietmar dietrich dilara dilek dilip dillan dillon dimitar dimitra
  dimitri dimitris dina dinah dinesh dino dion dionne dirk divya dmitri dmitry doina dolores domenica domenico dominga domingo
  dominic dominick dominik dominika dominique domonique dona donal donald donatella donato donavan donell donghyun donna
  donnell donnie donny donovan donte doran doreen dorian dorin dorinda doris dorit dorota dorotea dorothea dorothee dorothy
  dorsey dorthy dottie doug dougal douggie dougie douglas dov doyle dragan drazen dru drusilla duane duc dudu dulce dumisani
  duncan dunstan durga durgesh dusan dustin dwain dwayne dwight dylan dymphna eamon eamonn earlene earline eartha ebba ebele
  ebenezer ebru ebuka ece eda eddie eddy edet edgar edgardo edie edison edith edmond edmund edna edoardo edsel edson eduard
  eduardo edvard edward edwin edwina edyta efe effie efraim efrain efrat efren efua egidio egil egon ehab eileen eilidh eily
  eimear einar einat eirik eirini eitan eithne ejike ekene ekow ekua elad elaina elaine elana elba elbert elden eldon eleanor
  eleanora eleftheria elena eleni eleonora eleuterio elfriede eli elia elian eliana eliane elias elicia elida elif elijah elin
  elina elinor elisa elisabet elisabeth elise eliseo elisha eliska elissa eliza elizabet elizabeth elke ella ellen ellery elli
  ellie ellinor elliot elliott ellis ellyn elma elmer elmo elna elodie elois eloisa eloise elon elora eloy elsa elsie elske
  elspeth elton eluned elva elvin elvira elvis elwin elwood elyse elyssa eman emanuel emanuele emeka emelia emelie emely
  ememobong emenike emerson emiko emil emile emilee emilia emiliano emilie emilio emily emma emmaline emmanuel emmeline emmett
  emmy emory emrah emre emyr enda enes engelbert enid enitan ennis eno enoch enola enos enrico enrique enya enzo eoghan eoin
  ephraim ercan erdem erez erhan erhard eric erica erich erick ericka erik erika erin eris erkan erlend erma ernest ernestina
  ernestine ernesto ernie ernst erol errol ertugrul ervin erwin esben eshe esi esme esmeralda esperanza esra esraa essie esta
  esteban estefania estela estella estelle ester esther estrella etan ethan ethel ethelyn etienne etta ettore euan eudora
  eugene eugenia eugenie eugenio eula eulalia euna eunice eunji eusebio eva evan evander evangelina evangeline evangelos
  evelin evelina evelyn evelyne everard everett everly everton evette evgenia evgeniya evgeny evie evonne evren ewa ewan ewen
  eyal ezekiel ezequiel ezgi ezinne ezra fabian fabiano fabien fabienne fabio fabiola fabrice fabrizio fadel fadi fadumo fahad
  fahd faheem fahim faisal faiza faizan fallon fannie fanny farah fares farhad farhan farhana farid farida faris farooq farouk
  farrah farrell farrukh farzad farzaneh fatema fatemah fatih fatima fatma fatou fatoumata faustina faustino fausto favour
  fawad fawzia faye fayez faysal federica federico felecia felice felicia feliciano felicitas felicity felipe felix felton
  femi fenella ferdinand ferdinando ferenc fergal fergus ferhat feride fermin fernanda fernando feroz feyi ffion fidel fidelma
  fiifi filip filipe filippa filippo filiz filomena findlay finlay finley finn finnegan finnian fiona fionn fionnuala fiorella
  fitz fitzgerald flavia flavio flo flor florencia florencio florentina florian florrie flossie floyd flynn folake folarin
  folasade fonda forrest fouad fran frances francesca francesco franchesca francine francis francisca francisco franck franco
  francois francoise frankie franklyn frans frantisek franz franziska fraser frauke fred freda freddie freddy frederic
  frederica frederick frederik fredric fredrick fredrik fredrika freida freya frida frieda friederike friedhelm friedrich
  frits fritz frode fulton fumiko funke funmi funmilayo furqan gabe gabi gabor gabriel gabriela gabriele gabriella gabrielle
  gaelle gaetan gaetano gail galen galina galit gamze ganesh ganiyu gareth garett garfield gargi garrett garrick garry gary
  gaston gaurav gautier gav gavin gavrila gayatri gayle gaynor gbenga gbolahan gearoid geert genaro genevieve gennaro geno
  genowefa geoff geoffery geoffrey geordie george georges georgette georgi georgiana georgianna georgie georgina georgios
  gerald geraldine geralyn gerard gerardo gerda gerhard geri gerlinde gernot gerri gerrit gerry gert gertie gertraud gertrude
  ghada ghassan ghazal gheorghe ghislain gia giacomo giada gian giancarlo gianfranco giang gianluca gianluigi gianmarco gianna
  gianni gianpaolo gideon gigi gil gila gilbert gilberto gilda giles gilles gillian gilson gina ginette ginevra gino giorgia
  giorgio giorgos giovana giovanna giovanni girish gisela gisele giselle gita gitta gitte giulia giuliana giuliano giulio
  giuseppe giuseppina gizem gladys glenda glenn glenna glennis glenys glyn glynis glynn godfrey gokhan gokul golda goldie
  golnaz gonzalo gopal goran gordana gordon gosia gottfried govind gracia graciela grady graeme graham grainne grayson grazia
  graziella grazyna greer greg gregg gregor gregoria gregorio gregory greta gretchen grete gretel griffith grigori griselda
  grisha grover grzegorz gudmundur gudrun guenter guido guillaume guillermo guinevere gulay gulsen gunilla gunnar gunther
  gunvor gurkan gurpreet gus gustav gustave gustavo guus gwen gwenaelle gwenda gwendolen gwendoline gwendolyn gwilym gwyn
  gwyneth gwynne habib habiba hadassah hadeel haden hadi hadiza hafiz hafsa haifa hailee hailey haim haitham hakan hakeem hala
  haley halil halima halina halle hallie hamad hameed hamid hamish hammond hampton hamza hana hanaa hanako hanan hanane hande
  hani hania hanif hank hanna hannah hannelore hannes hanno hans hao harald hardeep hardik harinder haris harish harith harjit
  harjot harlan harleen harley harlow harman harmeet harold haroon harpal harpreet harriet harriett harris harrison harry
  harsha harshad hartwig haruka haruki harun haruna haruto harvey hasan haseeb hashim hasina hassan hatem hatice hattie haya
  hayat haydee hayden hayes haylee hayleigh hayley hazem haziq heba hedda hedley hedwig heena hege heidi heike heiner heino
  heinrich heinz helen helene helga helge helio hellen helmut hema hemant hendra hendrik hendrix henley henri henrietta
  henriette henrik henrique henry henryk herbert heriberto herman hermann hermine herminia hermione hernan hershel herve
  hester hettie hetty hiba hideki hideo hien hieu hikari hilal hilario hilary hilda hildegard hillary himanshu hinata hiram
  hiro hiroki hiroko hiroshi hiroyuki hirut hisashi hisham hitesh hitomi hjalmar hlengiwe hoa hoang hoda hodan holger hollie
  hollis honoka honora horace horacio horst hortencia hortense hortensia hosam hosea hossam howard howell howie hristo hubert
  hubertus huda huey hugh hughie hulda hulya huma humaira humayun humberto humphrey huong husam huseyin husna hussain hussein
  huw hyejin hyman hyunwoo iain ian ianthe iara ibrahim ibtihal ibtisam icarus ida idalia idan ido idowu idrees idris ieuan
  ifan ifeanyi ifeoma iffat ifrah iftikhar ifunanya ignacio ignacy ignatius ignazio igor ihab ihsan ijeoma ike ikechukwu
  ikenna ikram ila ilan ilana ilaria ileana ilene ilham ilhan iliana ilias ilker illya ilona ilse ilya ilyas imad iman imani
  imelda imogen imogene imran imtiaz ina inam inas inbal inder inderjit indira indra ines inez inga inge ingeborg inger ingmar
  ingrid inigo iniobong inna inocencio intisar ioan ioana ioanna ioannis iola iolanda iona ipek iqbal iqra iraida irene irfan
  iria irina irit irma irmtraud irshad irvin irving irwin iryna isa isabel isabela isabella isabelle isadora isadore isaiah
  isaias isha ishaan ishbel ishita ishmael isiah isidora isidro ismael ismail isobel isolde isra israa issa issac issam istvan
  itamar itay itsuki itunu itzel itzhak itziar iva ivan ivana ivanka ivanna ivano ivar ives ivette ivica ivo ivonne ivor iván
  iwan iwona iyabo iyanna izabela izabella izzie izzy jabari jabulani jacalyn jace jacek jacinda jacinta jacinto jackeline
  jackie jacklyn jaclyn jacob jacoby jacqueline jacquelyn jacques jacqui jad jada jaden jadon jadwiga jael jafar jagdish
  jagger jagjit jago jagoda jai jaida jaideep jaiden jaime jair jairo jake jakob jakub jalal jaleel jalen jalil jaliyah jamal
  jamar jamarcus jamari jameel jameela jamel james jamey jami jamie jamila jamison jana janae janaki jandira jane janeen janel
  janell janelle janene janessa janet janetta janette janey janice janie janiece janine janis janiya janna jannette janos
  janusz jaqueline jared jarmo jaron jaroslav jarred jarrett jarrod jarvis jase jasleen jasmeet jasmin jasmit jason jaspreet
  jaswinder jatin javier javon jawad jax jaxon jaxson jaya jayanti jayda jayden jaye jayesh jayla jaylen jaylin jaylon jayne
  jayson jazlyn jazmin jazmine jeanette jeanie jeanine jeanna jeanne jeannette jeannie jeannine jeb jed jedediah jedidiah jeff
  jefferey jefferson jeffery jeffrey jeffry jelena jemima jemma jen jenelle jenifer jenn jenna jenni jennie jennifer jenny
  jens jepchirchir jeptoo jerald jeremiah jeremias jeremie jeremy jeri jericho jermaine jeroen jerome jerri jerrica jerrod
  jerrold jerry jerzy jesper jesse jessica jessie jessika jesus jethro jett jewell jez jhun jia jide jigar jignesh jihoon
  jihye jill jillian jim jimena jimmie jimmy jin jinny jiri jiro jisoo jitendra jitka jiwoo jiyoung joachim joan joana joann
  joanna joanne joannie joao joaquim joaquin joaquín jocelyn jocelyne jochen jodi jodie jody joe joel joelle joellen joey
  johan johann johanna johannes john johnathan johnathon johnie johnnie johnny johnpaul joko jolanta joleen jolene jolie jomar
  jomo jon jonah jonas jonathan jonathon joni jonna jonnie jonny jorg jorge jorgen jorja jorn jorunn jose josef josefa
  josefina joseph josephine josette josh joshua josiah josiane josias josie josip joss jostein josue joud jourdan jovan jovani
  jovelyn joyce juan juana juanita juanma judah judas judd judi judie judith judson judy juergen juha juhani juhi jules julian
  juliana julianna julianne julie julien juliet julieta juliette julio julissa julius juma jumana jumoke junaid jungkook junko
  jurgen jussara justin justina justine justus justyna jutta juwan jyoti jyotsna kaan kaare kabir kacey kaci kade kadek kaden
  kadijah kadin kadir kaede kaelyn kagiso kai kaia kaija kaila kailash kailey kaitlin kaitlyn kaito kaja kajal kala kaleb
  kaleem kalen kaley kalia kalina kalle kallie kalpana kalvin kalyn kamal kamari kamaria kamau kambiz kameron kami kamil
  kamila kamilah kamille kamlesh kamran kanako kanchan kandace kandice kandy kane kanya kaori kapil kara karan karanga kareem
  karel karen kari karim karima karin karina karine karis karishma karissa kariuki karl karla karlee karlheinz karli karlie
  karly karolina karoline karolyn karren karri karrie karson karsten karthik karthika kartik karyn kasandra kasey kash kashif
  kashish kasia kaspar kasper kassandra kassidy kassie kat katalin katarina katarzyna kate katelin katelyn katelynn katerina
  katey kath katharina katharine katherine katheryn kathi kathie kathleen kathrin kathryn kathy kati katia katie katina katja
  katlego katlyn katrin katrina katrine katsuya katy katya kaushik kavita kavitha kavya kaya kayden kaye kayla kaylah kaylee
  kayleigh kaylen kaylin kayode kaz kazimierz kazimir kazuhiro kazuki kazuko kazuo kazuya keagan keanu keara keaton keegan
  keely keenan keerthi kehinde kei keiko keira keisha keisuke keita keith kelechi kelis kellen keller kelley kelli kellie
  kelly kelsey kelsie kelton kemi ken kenan kendal kendra kendrick kenia kenichi kenisha kenji kenna kennedi kenneth kenny
  kenta kentaro kenton kenyatta kenyon kenzie keon kera kerem keren keri kerri kerrie kerrin kerry kerstin kesha keshia ketan
  keturah ketut kev kevin kgosi khadeeja khadija khadijah khaled khalid khalida khalil khanh khanyi khanyisile khawla khaya
  khloe khurram khushi kian kiana kiara kiefer kiera kieran kieron kierra kiersten kifah kiki kiley kilian kim kimani kimber
  kimberlee kimberley kimberlie kimberly kimbra kimora kina kinga kinsley kinyua kinza kipchoge kiprop kiptum kiran kirby kiri
  kiril kirill kirsi kirsten kirstie kirstin kirsty kirti kisha kishore kizzy kjell klaas klara klaudia klaus knox knut kobi
  kobina kody kofi kohei koji kojo kolade kole komal konrad konstantin kora koray korbin korey kori kornel kortney kory kosal
  kostas kostya kosuke kourtney kouta krasimir kresimir kris krishna krista kristal kristan kristen kristi kristian kristie
  kristin kristina kristine kristofer kristoffer kristopher kristyn kristyna krisztina kriti kritika krystal krystina krystle
  krystyna krzysztof kuba kuldeep kulwinder kumiko kunal kunle kurt kurtis kwabena kwadwo kwaku kwame kwasi kweku kwesi kya
  kyla kyle kylee kyleigh kyler kylie kym kyoko kyra kyran kyriakos kyrie kyrylo kyungsoo lacey lachlan laci lacie ladislav
  laetitia laila lainey laith lakeisha lakisha lakshman lakshmi lalit lalita lamont landen landon landry lanita lanre lara
  laraine larisa larissa larry lars lashawn lashonda lasonya lasse laszlo latanya latasha latifa latisha latonya latoya
  latrice laura laure laureen lauren laurence laurent lauretta lauri laurie laurine lauryn lavanya laverne lavinia lavon
  lavonne lawanda lawrence lawson laxmi layan layla layne layth layton lazaro lazarus leah leandra leandro leann leanna leanne
  leatrice leeann leela leen leena leia leif leighton leila leilani lekan lela leland lemuel lena lenard lenka lennart lennie
  lennon lennox lenora lenore leo leola leon leona leonard leonardo leonel leonid leonidas leonie leonor leonora leopold
  leopoldo leora leota lerato leroy lesley leslie lesly lessie lester leszek leta letha leticia letitia letizia lettie levent
  levi lew lewis lex lexi lexie leyla lia liam lian liana lianna lianne liban libby lida lidia lieselotte liesl lila lili
  lilia lilian liliana liliane lilith lilla lillian lilliana lillianna lillie lilly limor lina linda lindi lindiwe lindsay
  lindsey lindy linette ling linh linnea lino linus lionel lior liora liron lisa lisbeth lise lisette lissa lissette lita
  litzy liv livia livio livvy liz liza lizbeth lizeth lizette lizzie lizzy ljubica llewellyn lloyd lochlan logan loic lois
  lokesh lola lolade lolita londiwe lonna lonnie lonny lora loraine loralee loredana loren lorena lorene lorenz lorenzo
  loretta lori lorie lorin lorna lorraine lorri lorrie lothar lotta lotte louella louie louis louisa louise louvenia lovisa
  lowell luan luana luann lubna lubomir luc luca lucas lucca lucia lucian luciana luciano lucie lucien lucienne lucila lucile
  lucille lucinda lucius lucrecia lucretia lucy lucyna ludmila ludmilla ludo ludovic ludovica ludwig luella luigi luis luisa
  luise luiz luiza lujain luka lukas lukasz luke lula lungile lupita lurdes luther lutz luz lwazi lydia lyla lyn lynda lyndon
  lyndsay lyndsey lynette lynn lynne lynnette lynsey lyra lysander lyubov lyudmila maame maarten maayan mabel mable macey maci
  mackenzie macy madan maddalena maddie maddison maddox madeleine madeline madelyn madge madhav madhavi madhu madhuri madonna
  mads maegan maelle maeve magali magda magdalena magdalene magdolna maggie magnus mahalia mahdi mahendra maher mahesh mahir
  mahira mahmoud mahnoor maho mahsa mai maia maimuna maina maira mairead maisie maisy maja majed majid makayla makena makoto
  malachi malachy malak malcolm malee malgorzata malia malik malika malina malinda malini malka mallory malti malvina mamie
  mamta manami manasi mandeep mandisa mandla mandy manfred mangala manish manisha manjit manju manjula manny manoj manon
  manpreet mansi mansoor manuel manuela marc marcel marcela marceline marcelino marcella marcelle marcello marcellus marcelo
  marci marcia marcie marcin marco marcos marcus marcy mareike marek maren margaret margareta margarete margarita margaux
  margery margherita margie margit margo margot margret margrethe margrit marguerita mari maria mariah mariam marian mariana
  mariane mariangela marianna marianne mariano maribel maribeth maricel maricela marie mariel mariella marielle marietta
  marija marijke marika mariko marilena marilou marilyn marin mario marion marisa mariska marisol marissa marit marites
  maritza marius mariusz marjan marjolein marjorie marjory marketa markku marko markus marla marlena marlene marley marli
  marlo marlowe marlyn marnie marquita marsha marta martha marthe marti martin martina martine marty martyn martyna marva
  marvin marwa marwan mary maryam maryann maryanne marybeth maryellen maryjane marylou marzena marzia masahiro masaki masako
  masao masato masha masood massimiliano massimo matej mateo mateusz mathew mathias mathieu mathilda mathilde mathis matias
  matilda matilde matt matteo matthew matthias matthieu mattie matvey maud maude maureen maurice mauricio maurizio mauro mavis
  maxime maximilian maximiliano maximillian maximo maxine mayank maybelle mayra maysa mayu mayumi mazen mbali mckayla mckenna
  mckenzie mckinley meagan mechthild meena meenakshi meera meg megan megha meghan megumi mehdi mehmet mehrdad mehreen mehul
  mehwish mei meike meirav mekhi mel melania melanie melba melek melih melina melinda melisa melissa mellie meltem melvin
  melvyn merav mercedez meredith meriel merrick merrill merritt mert mervin meryem meryl mesut metin mette mfon mhairi mia
  micaela micah michael michaela michal michalina micheal michel michela michele michelle michiko mick mickie midori
  mieczyslaw miguel mihaela mihai mihir mihnea mika mikael mikaela mikaila mikayla mike mikel mikey mikhail mikkel mikolaj
  mila mildred milena miley milford milica milind milla millard millicent millie milly milos miloslav mimi min-jun mindy minh
  minho minji minjun minna minoru minseo mio mira miranda mireille mirek mirela mirella mireya miriam mirjana mirko miroslav
  misael misaki mischa misha misti mitali mitch mitchel mitchell mithun mitsuru mitzi miyuki modupe moe mogens mohamed
  mohammad mohammed mohan mohit moira moises mojisola mollie molly momoko mona monica monika monique montgomery montserrat
  moraa morag moran morenike morgana morgane moriah moritz morley morris morten mortimer morton morven moses moshe mostafa
  moti mounir moussa moustafa mpho mridula mrinal mthunzi muaz mubarak mudassar muge muhammad muhammed muireann mujahid mukesh
  mukhtar mukta mukul muna munira munish muntaser murad murali murat murdo muriel murilo murray murtaza musa musab mushtaq
  mustafa muthoni mutua muzaffar mwangi mwende mya myah mycah myfanwy mykhailo mykola myra myriam myrna myron mysti naama
  nabeel nabil nabila nada nadav nadeem nadege nader nadezda nadezhda nadhirah nadia nadim nadine nadiya nadja nadya naeem
  nafisa nafula nahid nahla naila naima naina najib najma najwa naledi nalini namita namrata nanami nanci nancy nandi nandini
  nandita nanette naoki naoko naomi naomie naoto narcisa narciso narendra naresh nargis nasim nasimiyu nasir nasreen nasrin
  nasser nassim natalee natali natalia natalie nataliya nataly natalya natasa natasha natasja nate nathalia nathalie nathan
  nathanael nathanial nathaniel natsuki nattapong navdeep naveed naveen navid navjot navneet nawal nayef nayeli nazia nazir
  nazli ndidi neal necati neda neelam neeraj neeta neetu neha nehemiah neide neil nelda nell nelle nellie nelly nena nenad
  nereida nerys nesrin nessa nestor neta nettie nevaeh nevena neville nevin ngoc ngozi ngugi nhlanhla nhung nia niall niamh
  nic nicanor nichol nicholas nichole nicki nickolas nico nicol nicola nicolas nicole nicoletta nicolette nida nidhi niels
  nigel niharika nihat nii nik nika nikhil niki nikita nikki niklas niko nikodem nikola nikolai nikolas nikolaus nikos nila
  nilda niles nilesh nilgun niloufar nils nilton nimisha nimrod nina nino ninon nir niraj nirav nirmal nirmala nisha nishant
  nita nitin nitya nitzan nivedita nixon nizar njeri njoki njoroge nkechi nkem nkiru nkosinathi nnamdi nneka nnenna noa noah
  noam nobuhle nobuo noe noel noelia noemi noha nokuthula nokwanda nola nolan nolwazi noman nomsa nomthandazo nomvula nona
  nonhlanhla nonso noor noora nora norah norbert norberto noreen noriko norman norris nosipho nouf nouman nour noura noxolo
  nthabiseng ntombi nuala numan nuno nunzia nur nuray nurit nurul nusrat nwando nya nyah nyambura nyasia nyla nyokabi oana
  oanh obafemi obaid obi obinna obioma oceane ochieng octavian octavio odalys oddvar odell odera odette odhiambo odile odin
  odion odunayo odysseus ofelia ofir ofra oge ogechi ohad oisin oivind okan okechukwu okey okoth oksana ola olabisi olabode
  oladele oladipo olaf olafur olajide olamide olanrewaju olatunde olayinka oleg oleh oleksandr olena olga olha olieno olin
  oliver olivia olivier ollie olu olufemi olufunke olumide olusegun oluwaseun oluwaseyi oluwatobi olwen omaima omar omari
  omarion omer omid omolara omondi omotola omri ondrej onur onyango onyeka onyinye ophelia ophira opiyo oralia orazio oren
  orest orhan oriana orit orla orlaith orly orna ornella orson orval orville osagie osama osaze oskar osman osnat osvaldo
  oswald oswaldo otakar otavio otieno otis ottavio ottmar otto ouma ovidiu owain owen oya oyin oystein oz ozan ozge ozgur
  ozlem ozzie pablo padma padmaja padraig paige palesa pallavi paloma pam pamela panagiotis pankaj paola paolo paras parminder
  parth parul parvati parveen pascale pasquale patric patrice patricia patricio patrick patrizia patrycja patsy patti paul
  paula pauletta paulette paulina pauline paulo pavel pavithra pavla pavlina pavlo pavol pawan pawel paxton payal payam payton
  pearlie pearline pedro pekka pelin penelope percival percy perla pernille perrine pete peter petronella petros petru petya
  phalla phil philip philipp philippa philippe phillip phillis philomena phindile phineas phoebe phuc phuong phyllis piaras
  pierluigi piero pierre piers pieter pietro pilar pinar piotr pippa pirjo pisey piyush plamen pnina pooja poonam porfirio
  pouya prabha prabhakar prachi pradeep pradip pragya prakash pramila pramod pranav pranay pranjal prasad prasanna prashant
  prateek pratibha pratik praveen pravin preben preeti prem prerna priscila priscilla pritam prithvi priti priya priyanka
  przemyslaw punam puneet purnima pushpa putri putu qais qamar qasim queenie quentin quinten quintin quinton quynh rabab rabia
  rabih rachael racheal rachel rachelle rachid rachna radek radha radhika radmila radomir radoslaw radovan radu rae raed
  raegan raelynn raf rafael rafaela rafal rafat rafe raffaele raffaella rafferty rafi rafiq raghad raghav raghu ragnar rahim
  rahma rahul raimondo raimund raina rainer raisa raj rajan rajat rajeev rajendra rajesh rajinder rajiv rajkumar rajni raju
  rakesh ralf ralph rama ramadan raman ramesh ramez ramin ramiro ramla ramon ramona ramsay ramsey ramy ranbir randal randall
  randi randolph ranee rani rania raniya raniyah ranjan ranjit ranveer ranya raoul raphael raphaela raquel rares rasha rashad
  rasheed rasheeda rasheedat rashid rashida rashmi rasmus ratana rauf raul ravi ravinder ravindra rayan raymond raymundo rayna
  rayne rayyan razan razia razvan reanna reba rebecca rebekah recep reece reena rees refilwe regan reggie reginald rehab rehan
  rei reiko reinaldo reiner reinhard reinhold rekha remi remington remus remy rena renae renata renate renato rene renee
  renita reno renu renuka renzo reshma reta retta reuben reva revathi rey reyna reynaldo reza rhea rheanna rhett rhian
  rhiannon rhoda rhodri rhona rhonda rhydian rhys ria riad rian ricarda ricardo riccardo richa richard richelle rick rickey
  ricki rickie ricky rico rida rie rigoberto rihanna rika riko rina riona rishabh rishi rita ritchie ritesh rithy ritika ritu
  ritva riya rizky rizwan roald robbie robby robert roberta roberto robyn rocco rochelle rocio roddy rodel roderick rodger
  rodney rodolfo rodrick rodrigo rogelio roger rohan rohini rohit roisin rola roland rolanda rolando rolf rollo roma romain
  romana romano romeo romilly romina romolo rona ronald ronaldo ronan ronda ronen ronin ronit ronja ronna ronnie roosevelt
  rori ros rosalba rosalee rosalie rosalind rosalinda rosaline rosalyn rosamund rosana rosanna rosanne rosaria rosaura rosco
  roscoe roseann roseanna roseanne roselyn roselyne rosemarie rosendo rosetta roshan roshni rosie rosina roslyn ross rossella
  roswitha rotem rotimi rowena rowland roxana roxane roxanna roxanne roxie roy roya roz roza ruairi ruari ruba ruben rubin
  rubina ruchika rudi rudolf rudolfo rudolph rudy rufai ruggero rukaya rukhsana rukmini rupal rupert rupinder ruqayyah ruslan
  russel russell rustam ruta ruth ruthann ruthie ryan ryann ryder ryker rylan ryland rylee rylie ryo ryoko ryosuke ryota saad
  saanvi saba sabah sabeen sabina sabine sabir sabra sabrin sabrina sacha sachiko sachin sadaf sadia sadie sadiq saeed safa
  safiya safwan sagar sahar sahil saif saima saira sajid sajjad saki sakina salah salam saleem saleh salha saliha salim sallie
  sally salma salman salome salvador salvatore salwa sam samah samantha samar samara samarth sameer sameera samer sami samia
  samiha samina samir samira samiya sammie sammy samnang sampath samuel samuele sana sanaa sandeep sandhya sandi sandie sandor
  sandra sandrine sandro sanele sanford sangeeta sanja sanjana sanjay sanjeev sanjiv sanket santana santino santos santosh
  saoirse sapna sara sarah sarai saray sarfraz sarika sarina sarita saroj sarwar sasha saskia satinder satish satoko satoshi
  satya saundra saurabh savanah saverio savina savita savitri sawsan sayed sayuri schuyler scot scott scottie scotty seamus
  sean seanna seb sebastian sebastiano sebastien seda sedat seema segun selah selena selene selim selina selma sena senad
  seo-yeon seojun sepideh seppo serafina serap serdar serena sergei sergey sergio serhat seth seun seungmin severin severine
  severus sevgi sevim seyi seymour shabnam shadi shae shafaq shafiq shagufta shahbaz shaheed shaheen shahid shahnaz shahram
  shahzad shai shailesh shaimaa shaina shaista shakeel shakir shakira shakur shalini shalonda shameka shamika shamim shams
  shamus shana shanae shanda shane shani shania shanice shanika shankar shannan shannon shante shantel shanti shaquille sharad
  sharda shari sharif sharifa sharla sharlene sharmaine sharmila sharon sharonda sharron sharyn shashank shashi shasta shaun
  shauna shaunna shavon shawanda shawn shawna shayla shaylee shayna shayne shaz shazia sheba sheema sheena shefali shehnaz
  shehzad sheila shelbie shelby sheldon shelia shelley shelli shellie shelton sheree shereen sheri sheridan sherif sherilyn
  sherine sherita sherlyn sherman sheron sherri sherrie sherron sherwin sherwood sheryl shigeru shikha shila shilpa shinji
  shira shireen shirin shirley shiva shivam shivangi shivani shizuka shlomit shlomo shmuel shoaib shobha shola shona shoshana
  shradha shreya shreyas shruti shubham shumaila shunsuke shweta shyam shyla sian siavash sibel sibongile sibusiso sibylle sid
  siddharth sidney sidra siegfried sigal sigmund signe sigourney sigrid sigrun silas silja silke silvana silvano silvester
  silvia silvie silvio silviu simeon simisola simon simona simone simonetta simphiwe simran sinan sindre sinead siobhan
  siphiwe sipho siriporn sirpa siti siyabonga sizwe skyla skyler slawomir sloane smadar sneha snezana sobia sofie sofus sohaib
  sohail soheil sokha sokun solange soledad solene solveig somchai somsak sonal sonali sonam sondra sondre sonia sonja sonu
  sonya soophia sooyoung sophea sophia sophie soraia soraya sorcha soren sota sothea sourabh soyeon sparsh spiros sridhar
  srikanth srinivas srinivasan sriram stacey staci stacia stacie stacy stan stanford stanimir stanislav stanislaw stanley
  stanton stavros stefan stefani stefania stefanie stefano steffen steffi stelian stelios stellan stepan steph stephan
  stephane stephania stephanie stephany stephen stephon steve steven stevie stewart stian stina struan stuart sture suad
  subhash suchitra sudarshan sudeep sudha sudhakar sudhir suha suhail suhaila sujata sujatha sukhbir sukhdeep sukhjit
  sukhwinder suki sukie sulaiman suleiman suleman suleyman sullivan suma suman sumaya sumera sumit summayah sunaina sunghoon
  sunil sunita supriya suraj surendra suresh surinder surjit surya susan susana susanna susannah susanne sushant sushil
  sushila sushma susie susilo suzan suzana suzann suzanna suzanne suze suzette suzie suzy svante svea svein sven svenja sverre
  svetlana svitlana swantje swapna swapnil swati syafiq sybil syd syed sylvain sylvester sylvia sylvie sylwia symone synne
  synnove syreeta szymon taariq tabatha tabitha tadashi tadeusz tadhg taehyung taha tahir tahira taiwo takafumi takahiro
  takako takashi takeshi takuma takumi takuya tal talal talat talha tali talia talib talita taliyah tallulah talya tamar
  tamara tamas tameka tamer tamera tami tamia tamika tammara tammi tammie tammy tamra tamsin tamsyn tamzin tanguy tania tanika
  tanisha tanja tanmay tanuja tanveer tanya tanzila tara taraji tarek tareq tariq tariro tarja taro tarquin tarun taryn tasha
  tasneem tasnim tatiana tatiane tatjana tatsuya tatyana tauseef tavares tavon tawfiq taya tayla tayo tayyab tayyaba teagan
  teague tebogo ted teemu teena tegan teguh tejal tejas temeka temi temitope tendai tenley teodor teodora teodoro terence
  teresa terese teresita teri terje terrance terrell terrence terri terrie terry tesfaye tessa tessie tetsuya thabang thabiso
  thabo thad thaddeus thais thalia thamer thandeka thandi thandiwe thando thanos thao theda thelma themba thembi theo theodora
  theodore theresa therese theron thiago thibault thibaut thierry thilo thokozani thom thomas thomasina thomasine thora
  thorsten thulani thurman thuy tia tiago tiana tianna tibor tien tiernan tierney tiffani tigist tihomir tiina tijana tilda
  tillie tilly tim timmy timo timofey timothy timur tina tineke titilayo tito titus tiziana tiziano tobey tobi tobiah tobias
  tobin toby tod todd todor tokunbo tolga tolulope tom tomas tomasz tomer tomi tommaso tommie tommy tomohiro tomoko tomoya
  toni tonia tonie tonya topher torbjorn torin torsten tosha toshiro tosin tove toya toyin tracey traci tracie tracy traian
  trang travis travon trayvon tre treena tremaine tressa trev trevor tricia trina trish trisha tristan tristen tristian
  tristram trond trudie trudy truls trumaine truman trupti trystan tshepiso tshepo tsubasa tuan tugba tulay tullio tumelo
  tuncay tunde turid tushar tuyet twila twyla tyler tyra tyree tyreek tyrell tyrese tyrone tyson tzipora uche uchechi uchenna
  uday ugo ugochi ugur ujjwal uju ulf ulises ulrich ulrika ulrike ulyana uma umair umama umang umar umberto umer umesh umit
  ummi umut una upendra uri urmila ursula usama uschi usha usman uta ute utkarsh uttam uwe uzma uzo uzoma vaclav vada vaibhav
  vaishali vaishnavi valarie valdir valentin valentina valentino valentyna valeria valerie valerio valery vanda vandana
  vanderlei vanesa vanessa vangelis vani vania vanya varsha varun varvara vasant vasco vasil vasiliki vasily vasudha vaughan
  vaughn veasna veda veena vegard veit velda velia velimir velma venetia venkat venkatesh vera verena vern verna vernon
  veronica veronika veronique veselin vesna vibeke vibha vicente vicki vickie vicky victoire vida vidal vidar vidhi vidya
  vijay vijaya vik vikas vikki vikram vikrant viktor viktoria viktoriya vilhelm ville vimal vimala vina vinay vince vincent
  vincenza vincenzo vineet vineeta vinh vinicius vinita vinnie vinny vinod violeta violetta vipin vipul viraj virat virender
  virgie virgil virgilio virginie vishal vishnu vishwanath viswanathan vitaly vito vitoria vittoria vittorio viv vivek viveka
  vivian viviana viviane vivien vivienne vlad vladimir vladislav vladlena vojtech volkan volker volkmar vonda vonnie vusi
  vuthy vuyo waad wael wafa wafula waheed wahyu waithera wajid waldemar waleed walid wallace wallis walt walter walther wambui
  wanda wangari wanjiku wanjiru waqar waqas warrick wasim wasiu waweru wayan waylon wayne weldon wen wenche wendell wendi
  wendy wenona werner wesley whitney wichai wiebke wieslaw wilbert wilbur wilda wiley wilford wilfred wilfredo wilfrid
  wilfried wilhelm wilhelmina wilhelmine wilkie willard willem willemijn william willie willis wilma wilmer wilton winfred
  winifred winnifred winona winston wioletta witold wladyslaw wojciech wolfgang woodrow wouter wyn wynne wynona wynton xander
  xaver xavi xavier xenia xiaoming ximena xinyi xiomara xochitl xolani xuan xzavier yaa yaaba yaara yadira yael yago yahia
  yahir yahya yair yamini yamuna yana yanira yaniv yann yannick yannis yanti yaqub yara yaretzi yaritza yaron yaroslav yasaman
  yaseen yasemin yash yashoda yasin yasir yasmin yasmina yasmine yasser yasuhiro yasuko yavuz yazan yazid yazmin yegor yehuda
  yehudit yejin yelena yemi yesenia yesim yetunde yevgeni yevgenia yevgeny yevhen yewande yiannis yinka yitzhak yngve yoav
  yochanan yoel yogesh yohan yoko yolanda yolande yolonda yonas yong yoni yoram yosef yoshi yoshiko yossi yosuke younes
  youngjae yousra youssef youssra yousuf yui yuichi yuji yuka yuki yukiko yuko yulia yuliya yumi yuna yunus yuri yusuf yusuke
  yuta yuto yuval yuvraj yvan yves yvette yvie yvonne zac zach zachariah zachary zachery zack zackary zadie zafar zafer zaheer
  zahid zahida zahir zahra zaid zain zainab zaira zaire zak zakaria zakariya zaki zakiya zakiyah zander zandile zanele zaria
  zariah zarina zayden zayn zaynab zayne zdenka zeb zeba zebedee zebulon zechariah zeeshan zehra zeinab zeke zelda zeljko
  zelma zena zenaida zev zeynep zia zina zinaida zinhle zita ziva zlata zlatko zodwa zoe zoey zofia zohaib zohar zohra zola
  zoltan zora zoran zowie zoya zsofia zubair zulema zulfikar zulfiqar zulkifli zuzana zygmunt`], [FIRST_TOO, `
  abel ada alba alexa aline alma amani amber ambrose angel angus april archer arden aria ariel armani art ash asia aspen aster
  athena august augusta aurora austin autumn aviva baby bailey bar barney basil baxter beau belen bella belle bennett beryl
  bibi bill billy blaine blair blake blanca blanche blossom bodhi boston brady brandy bree briar bristol brock brook brooke
  brooklyn bruna bud buddy buffy bunny burt burton buster cade cadence cairo cal cam can candy carolina carter cartier cary
  casey cash cass cassia catalina celeste chad chance chandler chandra chanel charity charlotte chase chastity chelsea cherish
  chester chip christian christy chuck clark claude clay clement cleo cliff clint clive cole consuelo cooper coral cortez cruz
  crystal daisy dakota dale dallas dalton dante darwin dawn dean dee deep del delia della delta demi denver desire destiny
  devin devon diamond dick dixie dolly dom don dora dot dotty drake drew dudley duke dusty earl easton ebony ed eden elle
  emerald emery eve faith fay fern fletcher fleur flora florence ford forest foster fox frank franklin freeman gage gal garret
  garrison garth gay gemma gena gene genesis geneva georgia gift ginger ginny glen gloria glory grace gracie grant griff
  griffin guadalupe guy hadley hal hamilton harmony harper harsh hazel heath heather hector helena henna herb hilton hobart
  holden holly homer honey honor hope houston hudson hugo hunter hyacinth india indigo ira iris isaac isla israel ivory ivy
  jack jackson jade jan jasmine jasper jay jean jenkins jess jewel jo jock jordan journey joy jude julia jun june juno justice
  kali kamala karma kay kelvin kendall kennedy kent kenya kermit kia kimi kingsley kingston kip kirk kit kitty kobe koko kola
  lacy lamar lana lance lane laurel lea lee leigh len lenny levy liberty lily lin lincoln london lottie lou lourdes lucero
  lucky luna lupe lyle lyric mac macarena mack madison mae magnolia maha mara marguerite marigold marina mark marlin marlon
  marquis marshall mason maura maverick max maxim maxwell may maya mead meadow melody mercedes mercy merle merlin merry mickey
  milan miles milo milton mina minerva minnie miracle missy misty mo monroe montana monte monty morgan mungo murphy myles
  myrtle nadir nan napoleon nash nat ned nelson neo neve newton nguyen nick nicky noble noelle norm norma nova oakley octavia
  odessa olive opal orion orlando oscar otter paddy paisley palmer pandora pansy paris parker pascal pat patience patty pax
  paz peach pearl peg peggy penny peregrine perry petal petra peyton phoenix pia pierce pip piper pixie polly poppy porter
  portia precious presley preston price primrose prince princess prudence quincy quinn rain raja raleigh ram ran rana randy
  raven ray raya reagan reed reese regina reid rex rich richie riley rio river rob robin rocky rod roman ron roni rory rosa
  rosalia rosario rose rosemary rowan royal royce ruby rue rufus russ rusty rye sade saffron sage sakura sal samson sander
  sandy santiago saul savanna savannah sawyer scarlet scarlett serenity serge shade shah shaw shay shea shelly sherry shiloh
  shun siena sienna sierra silver sissy skip sky skye skylar slade sloan sofia sol sola soleil solomon sonny spencer star
  stella sterling stirling stone storm stormy sue sultan summer sunny sunshine sutton sydney tad tai taj talon tam tana tanner
  tate tatum taylor teddy temperance tess tex thea thor tiara tiffany tiger timber tony tope tory trent trenton trey trinity
  trip tripp troy tucker turner ty unity val valencia valentine van vance velvet venus verity vesta vic victor victoria vienna
  viola violet virginia wade wale walker wally ward warren webster wes weston wiktoria will willa willow wilson windy winnie
  winter wolf wolfram woody wren wyatt xena yaw york zane zara zion`], [LAST, `
  aagaard aalto aas aasen abad abara abbott abdallah abdelrahman abdi abdul abdullah abdulrahman abend abera abercrombie
  abernathy abernethy abiodun abrahamsson abramowitz abrams abreu abubakar acevedo acheampong achebe ackerman acosta acuna
  adamczyk adams adamski addison addo adebayo adegoke adekunle adel adeleke ademola adeola aderibigbe adesanya adewale adeyemi
  adeyemo adhikari adjei adkins adomako afolabi afriyie afshar agarwal agbaje aggarwal agu agudelo aguiar aguilar aguirre
  agyei agyeman aharon ahlberg ahlgren ahmad ahmed ahn ahonen aiello aigbe ainsworth aitken ajayi akande akbar akhtar akinola
  akintola akinwande akpan akram aksoy aktas akuffo alabi alam alarcon alavi albers albert albrecht albright alcott aldridge
  alekseev alemu alexander alexandrov alexopoulos alfaro alghamdi alharbi alhassan ali aliyu alkan allard allen alleyne
  allison allred alm almasri almgren alon alonso alqahtani alston altmann aluko alvarado alvarez alves amadi amador amankwah
  amaral amato amaya ames amin amoah amoako amorim ampofo amsalem amundsen anagnostou anand andersen anderson andersson ando
  andrade andre andreasen andreassen andreasson andreev andrews ang angeli angelini angelopoulos angelov angulo aning ankrah
  ansah ansari anstruther anthony antonelli antonescu antoniou antonov antonsen anttila antunes antwi anwar anyanwu aoki
  aponte appiah appleton aquino aragon arai aranda araujo arbuckle arce archibald arellano arenas arevalo arguello arias
  ariffin arikan armitage armstrong arnaud arndt arnesen arnold arora arredondo arriaga arrieta arrington arroyo arruda arshad
  arthur arvidsson aryee asamoah asano asante ashby ashcroft ashford ashkenazi ashley ashong ashworth aslam aslan assefa aston
  atallah atanasov atherton atkins atkinson atwater atwood aubert aubrey aubry auer avalos avci avendano avery avila awad
  awolowo axelsson ayala aydin aydogan ayele ayers ayodele ayoub ayres azevedo azikiwe aziz azizi azoulay babangida babar
  babcock babic baca bachmann backstrom baek baez bagley bahn bai bailey baines baird bairstow bajaj bak bakare bakke bakken
  bakker bakr balakrishnan balan balderas baldwin ballard ballesteros balogh balogun bancroft bandara banerjee bannatyne
  bannister bansal banuelos bao barahona barajas barakat baranov baranowski barbier barbosa barbu barnes barnett barnhart barr
  barraclough barrera barrett barrientos barrios barron barros bartels bartlett barton bartos bashir basnet bassett bassey
  bastos basu batchelor bates batista batra bauer baum baumann baumgartner baur bautista baxter bayram bazzi beasley beattie
  beauchamp beaulieu beauregard becerra bech becker beckett beckham beckmann bedi beecher begg begum behrens beil bejarano
  bekele bellamy bellini bello belov beltran belyaev benard benavides benayoun bendavid benedetti benes bengtsson benitez
  benjamin bennett benoit benson bento benton berger bergeron berggren bergman bergmann bergstrom berkovich berman bermudez
  bernal bernard bernardi bernhardt bernini bernstein berntsen bertelsen bertolini besson betancourt bettencourt bevan bezerra
  bhagat bharadwaj bhardwaj bhargava bhatia bhatt bhattacharya bhattacharyya bhattarai bianchi bickerton biddle bielecki
  bigelow bilal bilgin billings birkeland birnbaum birtwistle bissonnette biswas bitton bjerke bjerre bjerregaard bjorklund
  blackadder blackburn blackwell blackwood blair blakely blanchard blanchet blanco blankenship blanton blaszczyk blaylock
  blazek blazevic bledsoe blenkinsop blevins blomkvist blomqvist bloom blum blumenthal boadu boakye boateng boey bogdan
  bogdanov boggs bohm bohme bonde bondoc bonetti bonilla bonsu boone booth boothroyd borden borge borges borghi borisov borja
  borkowski bos bosch bosnjak boswell bosworth botello botha bottomley bouchard boucher boudreau bourne boutin boutros bouvier
  bowden bowen bowers bowles bowman boyce boyd boyer boyko boyle bozic bozkurt brackett bradbury braddock bradley bradshaw
  brady braga bragg braithwaite bramley bramwell branagh brandao brandt brannigan branson brantley braun brearley brennan
  breslin breuer briggs brinkley brinkmann brisson bristow brito britton broadbent brock brocklehurst brockman brodie brooks
  broughton brouwer browning brownlee brubaker bruce brun bruni brunner bruno bruun bryan bryant buchan buchanan buchholz
  buckley buckner bueno bui bullard bulut bunnag burch burdett burdette burgess burgos burke burkett burnett burnham burns
  burris burroughs busch bustamante bustos buthelezi butler butterfield butterworth byaruhanga byers bykov byrd byrne
  caballero cabral cabrera caceres cadogan cadwallader cadwell cafferty cahill cai caicedo cain cairns cakir caldeira calderon
  caldwell calhoun callahan calloway calma calvert calvo camacho camarena camargo cameron campbell campos cano cantrell cantu
  cao capps capstick caputo carbone cardenas cardoso cardwell carey carlsen carlson carlsson carmi carmody carmona carneiro
  caron carpenter carpentier carr carranza carrasco carrasquillo carreon carrillo carrington carroll carruthers carter
  cartwright caruso casas casey casillas casper cassidy castaneda castellanos castelli castellon castillo castrejon castro
  cattaneo caudill cavalcante cavalcanti cavalli cavanagh cavanaugh ceballos cedillo cele celik centeno cepeda cerda cermak
  cerny cervantes chacon chadha chadwick chaiyasit chakrabarti chakraborty chan chanda chandler chandra chandrasekaran chaney
  chang chapa chapman chappell charbonneau charles charoen charoensuk charpentier chatham chatterjee chaturvedi chaudhary
  chaudhry chaudhuri chauhan chavez chawla chea cheema chen cheng chepkoech chernov cheruiyot chesterton cheung chhim chhun
  chiang chiba chikwanda chikwanha chikwe childers childs chima chirwa chisholm chiu chiwenga chmielewski cho choe choi
  cholmondeley chong chopra chou choudhary choudhury chow chowdhury christ christensen christiansen christie christodoulou
  christoffersen chu chua chuang chueh chukwu chukwuma chung churchill cichocki cieslak cifuentes ciobanu cisneros claes
  claesson clancy clark clarke clausen claxton clayton clegg clements clifford clifton cloutier coates cobb cobbett coburn
  cochran cockburn coen coetzee coffey cohen cohn colbert colby coldwell coleman colgan collado collazo collier collingwood
  collins colombo colquhoun colunga colvin combs comerford compton comstock concepcion conde conklin conley conlon connaughton
  connelly conner connolly connor conrad conroy considine constantin constantinescu constantinou contreras conway coogan cooke
  cooley coombs cooney cooper copeland coppola corbett corbin corcoran cordeiro cordier cornell cornish cornwell coronado
  coronel correa correia corriveau cortes cortez cosentino coskun costantini costello coughlan coughlin coulter courtney
  coutinho couture covarrubias covington cowan coyle crabtree craddock craig crawford creighton crenshaw crespo crichton
  cristea cromwell cronin crosby crossley crowe crowell crowley crowther cruickshank cruz cuellar cuevas cui cullen cummings
  cummins cundall cung cunha cunningham curiel curley curran currie curtis cusack cushing cuthbert czarnecki czerwinski
  dabrowska dabrowski dagohoy daher dahl dahlberg dai dailey dalgleish dalrymple daly dalziel damgaard damico danforth daniel
  daniels danielsen danielsson danilov danjuma danso dantas darcy darko darwish dasgupta datta daugherty davalos davenport
  david davidsen davidson davies davila davis davydov dawes dawson dayan deangelis dearden deasy deavila decker deegan dejesus
  dejong dekker delacruz delafuente delahunty delaney delapaz delarosa delatorre deleon delgadillo delgado delosantos
  delosreyes delrio deluca demir demirci demirkan demissie dempsey deng denham denis denisov deniz dennis derosa desai
  desantis deschamps deshmukh deshpande desjardins deslauriers desmet desmond desrosiers desta devaney devaux devine devlin
  devos dewey dewhurst dewit dhawan dhillon diab diaz dickerson dickinson dickson diehl dietrich dietz diggs dijkstra dillard
  dillon dima dimaculangan dimitriou dimitrov dinapoli dineen dinesen dinh diniz dinu dion dippenaar dissanayake dittrich
  dixon djokovic djordjevic dlamini dmitriev doan dobbs dobre dobson docherty dodson dogan dogar doherty dolan dolezal
  domingues dominguez donaghy donahue donaldson donati donkor donnelly donovan doran dorsett dorsey dostal dou dougherty
  douglas dowling downey downing downs doyle dragomir drake driscoll drouin drummond drury drysdale duah duan duane duarte
  dube dubey dubois dubose duckworth duda dudek dudley duenas duffy dufour dugan duggan duguay duman dumas dumitrescu dumitru
  dumont dunbar duncan dunham dunlap dunleavy dunn duong duplessis dupree dupuis dupuy duran durand durcan durmus durrani
  dutoit dutta dutton dvorak dvorakova dwivedi dwyer dyer eagleton earnshaw eason eastman easton eastwood eaton eberhardt
  ebert ebrahimi eccles echeverria eckert economou edlund edmonds edmondson edri edusei edvardsen edwards egan egorov egwu
  ehlers eichhorn eide eisenberg ekberg eklund ekstrom ekwueme elamin elbaz eldridge eliassen eliasson eliyahu elizondo elkins
  ellery ellingsen ellington elliot elliott ellis ellison ellsworth elmasry elmore elsayed ely emami emeka emerson enache
  enahoro endo engel engelhardt engen engstrom enriquez entwistle epps epstein erasmus erdem erdogan erickson ericsson eriksen
  eriksson ernst erol erskine erwin escalante escamilla escobar escobedo escudero eskildsen eskola eslami esparza espinosa
  espinoza esposito esquivel esser essien estacio esteban estes esteves estrada etienne etim eubanks evangelista evans evensen
  everett everson ewing eynon eze ezeugo fabbri fabre fadel fagan fagbemi fahey fahmy fairbairn fairbanks fairchild fairclough
  fairfax faivre fajardo fakhoury falana falk fallon farah farahani faraj farhat faria farias farid faris farkas farley
  farnham farnsworth farquhar farquharson farrar farrell farrelly faruqi fashola faucher faulkner fayad featherstone fedorov
  feeney feher feinberg feinstein fekete feldman felix felton feng fenton fenwick ferguson fernandes fernandez fernando
  ferrara ferraro ferreira ferrell ferrer ferretti ferris fiala fiedler fielding fierro figueiredo figueroa filion filipovic
  filippov finan finch findlay finegan finke finkelstein finlay finlayson finley finn finnegan finnerty fiorentino fischer
  fitzgerald fitzpatrick fitzsimmons flaherty flanagan flannery fleming fletcher florea flores florez floyd flynn fogarty
  foley fonseca fontaine fontes forrester forsberg forster forsyth foss fourie fournier fowler frampton francis franco
  frandsen franke fransson franz fraser frazier frederick fredriksen fredriksson freeman freire freitag freitas french freund
  frey frias friberg friedman friedrich friis frimpong fritsch fritz frolov frye fuchs fuentes fujii fujimoto fujita fujiwara
  fukuda fulton fung furtado gabay gabrielsen gaffney gagne gagnon gaillard gaines gaitan gajewski galbraith galeano galicia
  galindo gallagher gallardo gallegos galli gallo galloway galvan galvin gamboa gandhi ganguly gannon gantt gao gaona garay
  garcia gardner garg garibay garner garnier garofalo garrett garrido garrison garrity garside garza gascoigne gaskell gaston
  gatchalian gathogo gatti gaudin gauthier gautier gauvin gavrilov gaytan geary gebhardt gebre gebremariam geddes geisler
  gendron geng gentry geoghegan georgescu georgiadis georgiev geraghty gerard gerlach gerritsen gethin ghani ghazali gheorghe
  ghorbani ghosh giang giannopoulos gibbons gibbs gibson giddens giese gifford giguere gil gilani gilbert gilchrist giles
  gilhooly gillet gilliam gillies gilligan gilman gilmore gilmour gilroy ginsberg ginsburg giordano giraldo girard giraud
  girma girouard gitau gittins giuliani gjerde gleason gledhill glenn glick glover glowacki glynn godbout godfrey godwin goff
  gokhale golan goldberg goldfarb goldman goldstein golubev gomes gomez gonzaga gonzales gonzalez gooch goode goodman goodwin
  goossens gopalakrishnan gopalan gorbachev gordon gorman gormley gorski goss gosselin goswami gough gould goyal grabowski
  gracia grady graf graham grainger granado granados grassi grasso greaves greco greenbaum greenberg greene greenhalgh
  greenwell greer gregersen gregg gregory gregson greig grenier grewal grgic grier griffin griffith griffiths griggs grigoriev
  grimes grimm groen grogan grosse grossman grover groves gruber guajardo guardado guay guerin guerra guerrero guevara guha
  guichard guidi guillaume guillen guillot guimaraes gulati gulbrandsen guler gumede gunawan gunawardena gundersen gunduz
  gunes gunnarsson gunther guo gupta gurung gusev gustafsson guthrie gutierrez guzman gwak gwilliam gwynne gyamfi gyasi
  haaland haapala haas haase habib habibi habimana hackett haddad hadley hagen hagstrom hahn haider haigh hailu haines
  hainsworth hajek hakala hakimi halabi halasz hald haldane hale haley halim halliwell halloran halpern halstead halvorsen
  hamad hamada hamalainen hamdan hamid hamlin hammond hammoud hampson hampton hamzah hancock hanley hanlon hannah hanrahan
  hansell hansen hanson haq haque hara harada harari harb hardin harding hardwick hargrave hargreaves hariri harkin harkins
  harland harlow harmon harms haro harper harrell harriman harrington harris harrison hart hartley hartman hartmann hartono
  hartwig harvey harwood hasegawa hashemi hashimi hashimoto hassan hassani hathaway hattori hatzis hauge haugen haughey
  haugland haupt havens havlicek hawkins hawley haworth hawthorne hayashi hayden hayes haynes hazan headley healey healy heath
  hebden hebert hecht hedegaard hedlund heffernan hegarty hegde hegedus hegge heikkila heikkinen heinonen heinrich heinze
  helgesen hellstrom helms hemingway hempel henao henderson hendricks hendrickson hendrickx hendriks hendrix heng henke henley
  hennessey hennig henriksen henriksson henriques henriquez henry hensley henson hentschel heo hepburn hepworth herath herbert
  herbst heredia herman hermann hermans hermansen hermansson hernandez herndon herrera herrmann herron hershkowitz herzog
  hesketh hess hesse hester hewitt heyes heywood hickman hicks hickson hidayat higginbotham higgins higham higuchi hildebrand
  hildebrandt hilliard hinchliffe hinds hines hinkle hinojosa hinton hinz hirano hirata hirsch hirst hirvonen hjorth hlavacek
  hoang hoban hobbs hobson hodge hodges hodgson hoekstra hofer hoffman hoffmann hofmann hogan hogg hohmann hojgaard holbrook
  holcomb holden holguin holley holliday hollingsworth hollis holloway holman holmberg holmen holmes holmgren holmstrom
  holopainen holroyd holst holt holtz holub holz honeycutt hoover hopkins hor horak horan hornby horowitz horrocks horton
  horvat horvath horvathova horwitz hoshino hossain hossein hosseini hou houle houlihan howard howarth howe howell howells
  howland hoyt hristov hruska hrytsenko hsiao hsieh hsu hua huang hubbard huber hubert huckabee huddleston hudson huerta huet
  huffman huggins hughes huisman hull humbert humphrey humphreys humphries hun hunter huntington huo huq hurd hurley hurst
  hurtado hussain hussaini hussein hussey hutchins hutchinson hutchison huttunen huynh hwang hynes hyvonen ibarra ibe ibekwe
  ibrahim ibrahimi idris iglesias igwe ihejirika iida ike ikeda ikpeazu ilagan ilic iliescu iliev illingworth ilyin imai
  immonen imrie inan ingham ingram inman innes inoue ioannidis ioannou ionescu iordache iqbal irani irby irvin isaacs isaacson
  isakov isaksen isaksson ishida ishihara ishii ishikawa isik ismail issa ito ivanova ivanovic ivarsson iversen iverson ivey
  iwasaki iwu iyengar iyer izquierdo jaafar jabbar jaber jablonski jacob jacobs jacobsen jacobson jacquet jadhav jafari jaffe
  jahn jaidee jaimes jain jaja jakobsen jakobsson jakubowski jalali jamal jamali jamil janik jankovic jankowska jankowski
  jansen janssen jansson janzen jaramillo jarvinen jarvis jasinski jasso javed jaworski jayaraman jayasinghe jayawardena
  jefferies jeffers jefferson jeffries jelinek jenkins jenks jennings jennison jensen jenssen jeon jeong jeppesen jespersen
  jessen jewell jha jia jiang jiao jimenez jin johannessen johannsen johansen johansson johns johnsen johnson johnsson
  johnston johnstone jokinen jolivet joly jonasson jones jonsson joo jorgensen joseph joshi jost joubert jovanovic jovic
  jowett joyce juarez judd juhasz juhl julien jung junge jurado juric justesen juul kabir kaczmarczyk kaczmarek kaczor kadam
  kadlec kagame kagan kahana kakkar kaland kalinin kalinowski kalu kamal kamali kamanga kamara kamath kamble kaminska kaminski
  kane kaneko kang kania kantor kapadia kapambwe kaplan kapoor kara karaca karagiannis karahan karakaya karam karamanlis karhu
  karim karimi kariuki karjalainen karki karl karlsen karlsson karnik karp karpov karppinen karunaratne kashyap kasprzak
  kassem katic kato katsaros katz kauffman kaufman kaul kaur kavanagh kawaguchi kawakami kawamura kazemi kazmi kazmierczak
  keane keaney kearney keating keaveney kebede kee keegan keenan keene keil keith kelemen keller kelley kelly kelso kemble
  kemp kendall kendrick kennedy kenney kenny kenyon keo keogh kerr kerrigan kershaw kersten kertesz keskin kessler kettunen
  keyes khadka khalaf khaled khalid khalil khan khanna khattak khawaja khem khieu kho khoo khoury khoza khuc kibaki kibet
  kidane kiely kiernan kieu kikuchi kilbride kilgore kilic kilpatrick kim kimani kimathi kimball kimble kimura kincaid
  kingsley kinnear kinney kinnunen kinoshita kinross kinsella kinsey kinyanjui kipchoge kiprono kiptoo kirby kirchner kirk
  kirkpatrick kirschner kiselev kittisak kivela kjaer kjaergaard kjeldsen klaus klausen klee klein kline kluge klymenko knapp
  knezevic knowlton knox knudsen knutsen koay kobayashi koc koch kocsis koech koenig koh kohler kohli koirala koivisto koizumi
  kojima kok kokkinos koksal kolar kolb kolev komarov komatsu kondo konig koning konovalov konrad konstantinou kopecky kopp
  korir korkmaz korolev koroleva koskela koskinen kostenko koster kostopoulos kovac kovacevic kovacic kovacova kovacs koval
  kovalenko kovalev kowalczyk kowalska kowalski kozlowska kozlowski krajewski kramer kratochvil kraus krause kravchenko
  kravchuk kravitz krawczyk krebs krejci kremer krishnamurthy krishnan kristensen kristiansen kristoffersen kriz kroger krogh
  krol kroll krueger kruger krupa kruse krylov kuang kubiak kubo kubota kucera kucharski kudo kudryavtsev kuek kuffour kuhl
  kuhn kuiper kulikov kumar kumi kunz kunze kuo kurniawan kuroda kurt kurz kusuma kuznetsova kwak kwarteng kwek kwiatkowski
  kwon kyriakou laakso laaksonen labelle labonte labuschagne lacey lachance lacroix lacson lafferty laffey lafleur lafontaine
  lafreniere lagman lahti laidlaw laitinen lajoie lakatos lakhani lal lalonde lalor lamarche lambert lammers lamont lamptey
  landa landeros landis landon landry langdon langer langford langley langlois langston lanier lanigan lankford lannigan
  lapierre lapointe laporte lappalainen lara larkin larose larouche larsen larson lasater lassen latham latif latimer latour
  lattimore lau lauer laurent lauridsen lauritsen laursen lavallee lavelle lavigne lavoie lawal lawler lawrence lawson lawton
  layton lazaridis leahy leary leavitt lebedev lebedeva leblanc lebowitz leclair leclerc leclercq lecomte ledbetter leduc lee
  leeson lefebvre lefevre lefrancois leggett legrand lehmann lehtinen lehtonen leibowitz leigh leinonen leite leiva lemaire
  lemaitre lemay lemieux lemmens lemoine lemus leng lenihan lennon lennox lentz lenz leonard leone leong leonov lepage
  leppanen lerma lerner leroux leroy lesage leslie lessard lestari lester letourneau leung levchenko leveque levesque levine
  levinson levy lewandowska lewandowski lewin lewis leyva li liang liao liddell lieberman liew lightfoot lightowler lilly lim
  limbu lin linares lind lindahl lindberg lindblom lindemann lindfors lindgren lindholm lindley lindner lindquist lindqvist
  lindsay lindsey lindstrom lipschitz lipscomb lisowski littlejohn littleton liu livesey livingston ljungberg llamas llanos
  llewellyn llewelyn lloyd locke lockhart lockwood lodhi loera lofgren loftus logan loh lohmann loiseau lomax lombardi
  lombardo lomeli london londono lonergan longbottom longfellow longo longoria lopez lorentzen lorenz lorenzo lorusso lott lou
  loughlin loughran lowell lowery lowney lowry loya lozada lozano lu lucas lucchese lucero ludwig lugo lui lujan lukac lukacs
  lukic lumley luna lund lundberg lunde lundgren lundin lundqvist lundstrom luo luong lupu lussier luther lutz luu lv lyle
  lyman lynch lyne lynn lyons lysenko lytvyn maas mabaso mabry mabuza macapagal macaraeg macdonald macedo machado macharia
  macias maciejewski mack mackay macken mackenzie mackey maclean macleod macpherson macrae maddison maddocks maddox madera
  madigan madonsela madsen madu maduka maeda maes maestas magalhaes magana magar magbanua maggio magno magnusson magsaysay
  maguire mah mahajan mahdi maher mahlangu mahmood mahmoudi mahon mahoney mai maia maier maina majeed majewski majid makarov
  makela makoni makowski makris maksimov malan maldonado malhotra malinowski malka mallory malloy malmberg malone maloney maly
  manalo mancini mancuso mandel mangubat manley mann manninen manning mannion manole manolis manrique mansoor mansor mansour
  mansson manzanares manzano mapfumo marais marasigan marchand marchenko marchetti marchi marciniak marcos marek mares mariani
  maric marie marini marino marinov marjanovic markham markov markovic markowski markussen marlow marlowe marquardt marquez
  marr marrero marroquin marrufo marsden marshall marston martens martensson martin martindale martinelli martinez martini
  martino martins martinsen martinsson marty maruyama marx masek maseko maslov masondo masood masri massey massicotte masson
  masuda mata matei mateo mathebula mathews mathewson mathiesen mathieu mathis mathisen mathur matic matos matousek matsuda
  matsui matsumoto matsuo matsuoka matsushita matthews mattila mattison mattsson matveev maude mauldin maurer maurice maxwell
  mayberry mayer mayfield mayhew maynard mayorga mayr mays mazibuko mazur mazurek mazurkiewicz mazza mbah mbatha mbeki mbugua
  mcaleer mcaleese mcallen mcallister mcardle mcarthur mcateer mcauley mcavoy mcbride mccabe mccafferty mccaffrey mccain
  mccall mccann mccarron mccarthy mccartney mccarty mcclain mcclellan mcclelland mccloskey mcclure mcconnell mcconville
  mccormack mccormick mccourt mccoy mccray mccrory mccullen mccullough mccusker mcdaid mcdaniel mcdermott mcdonagh mcdonald
  mcdowell mcelhinney mcelroy mcevoy mcfadden mcfarland mcgahan mcgarry mcgarvey mcgee mcgettigan mcgill mcginley mcginty
  mcglynn mcgoldrick mcgonagle mcgovern mcgowan mcgrath mcgregor mcguigan mcguinness mcguire mcgurk mchugh mcilroy mcinerney
  mcinnes mcintosh mcintyre mckay mckee mckeever mckenna mckenzie mckeown mckiernan mckinley mckinney mcknight mclaren
  mclaughlin mclean mcleod mcloughlin mcmahon mcmanus mcmenamin mcmillan mcmullan mcnally mcnamara mcneil mcneill mcnulty
  mcpherson mcquaid mcqueen mcquillan mcrae mcshane mcsweeney mctiernan mcveigh mcvey meade meaney meas medeiros medina
  medrano medvedev meehan meeks mehra mehrotra mehta meier meijer meintjes meissner mejia mekonnen melchor melendez melgar
  melis mello melnikov melnyk melo melton melville memon mena menard menchaca mendelsohn mendes mendez mendieta mendonca
  mendoza menezes menon mensah menzel menzies mercado mercer mercier meredith merkel merrick merrill merriman merritt
  merriweather mertens meszaros metcalf metcalfe metzger meunier meyer meyers meyerson meza mhlongo miao michael michaels
  michalak michalski michaud michels michelsen michiels micklethwaite middleton miettinen mijares mikhailov mikkelsen mikkola
  mikolajczyk milani millan miller milligan milosevic milton minami minhas minogue miranda mireles mironov mishra misra
  mitchell mitrovic miura miyamoto miyazaki mize mizuno mkhize mngomezulu mobley modi moen moffat moffett mofokeng mogensen
  moghaddam mohamed mohammad mohammadi mohammed mohanty mokoena moldovan molefe molina moller molloy molnar moloney momoh
  monaghan monahan moncrieff monnier monroe monroy monsalve montalvo montano monteiro montemayor montenegro montero montes
  montgomery monti montiel montoya mooney moore moorehead moorhouse mora moradi moraes morais morales moran moravec moreau
  morehead moreira moreland morelli moreno moretti morgan mori morimoto morita morley morozov morozova morra morrell morris
  morrison morrissey morrow mortensen mortimer morton moseley moser moses moskowitz mosley mostyn mota motaung motsepe moura
  mousa mousavi moussa mowat moyer moynihan mroz mthembu mthethwa mucha mueller muench mugabe mughal mugisha mugo muhammad
  mukamana mukanya mukherjee mukhopadhyay mulcahy muldoon mulholland mullan mullaney mullen muller mullins mulvaney mulvihill
  munguia munir muniz munk munoz munro munroe munteanu munyaradzi murad murakami murata murchison murdoch murdock murgatroyd
  murguia murillo murimi muriuki murphy murray murthy musa museveni mustafa mustonen mutai mutasa mutiso mutua muzenda mwai
  mwale mwamba mwangi mwansa mwaura myers myhre myklebust myles nabi nadar nadeau nader naess nagai nagata nagle nagy naidoo
  naidu nair nairn najera nakagawa nakajima nakamura nakano nakao nakashima nakato nakayama nambiar namukasa nance napier
  napolitano naqvi narang naranjo narayan narayanan narula narvaez nascimento naseer nasir nasr nassar nasution naughton
  naumann nava navarrete navarro navas navon navratil nawaz nayak nayar naylor nazari nazarov ndegwa ndlovu ndoro neagu neal
  neary nedelcu neely neeson neff negash negrete negri negron neira nel nelson nemec nemeth neri nesbitt nettles neubauer
  neumann nevarez neves neville nevin newberry newcomb newell newkirk newland newman newsom newsome ng ngcobo nghiem ngoc ngoh
  ngubane ngugi nguyen ngwenya nhan nhem niazi nicholls nichols nicholson nickerson nicolas nie nielsen niemann niemela niemi
  nieto nieves nikiforov nikitin nikolaev nikolaidis nikolaou nikolic nikolov nilsen nilsson ninh nishida nishikawa nishimura
  nissen nistor niu niven nixon niyonzima njoroge nkabinde nkansah nkomo nkosi nkrumah nkuna nkurunziza nnaji nnamani nobles
  noda noguchi nogueira noh nolan nolte nomura noonan noone noor noori norberg nordin norgaard noriega norman normand norodom
  norris norton norup norwood nou novais novak novakova novikov novikova novoa novotny nowak nowakowski nowicka nowicki ntuli
  nugent nugroho nunes nunez nurmi nussbaum nuttall nwachukwu nwankwo nweke nwokolo nwosu nxumalo nyarko nyathi nyberg nygaard
  nygard nyong nystrom oakes oakley oates obasanjo obeng oberg oberoi obi obiora obradovic obrien obyrne ocallaghan ocampo
  ocasio ochieng ochoa oconnell oconnor odell odhiambo odinga odom odonnell odonoghue odowd odriscoll odukoya odunsi odwyer
  offutt ofori ogawa ogbonna ogden ogilvie ogilvy oglesby ogola ogrady ogunbanjo ogundipe ohagan ohana ohara ohashi ohayon
  oishi ojala ojeda ojo ojukwu okada okafor okamoto okane okeefe okeke okello okereke okocha okoli okonkwo okoro okoth okoye
  okpara okuda oladipo olah olaniyan olatunji olaussen olawale oldroyd olds oleary olivares olivas oliveira oliver olivera
  olivier oliynyk olmos olofsson oloo olsen olson olsson olszewski olusegun olvera omahony omalley omar omondi omotoso oneal
  oneil oneill ong oni onions onishi ono ontiveros onuoha onwudiwe onyango onyeama ooi oosthuizen openshaw opiyo opoku oppong
  oprea orban ordonez oreilly orellana orji orlov ormerod ormond ornelas orourke orozco orta ortega ortiz osagie osakwe osborn
  osborne osei osgood osinachi osipov osorio ospina ostberg ostergaard ostrowski osullivan oswald ota otero othman otieno otis
  otoo otoole otsuka ott ottersen ouellet ouellette ouk ouma outhwaite overgaard overton owen owens owings owino owolabi owusu
  oyedepo oyelaran ozawa ozcan ozdemir ozer ozgur ozkan ozturk pabon pacheco pacino pacquiao padilla padmanabhan padron pagano
  pai paige paine paiva palacio palmer palmieri palsson palumbo panagopoulos panchenko pandey pandit panganiban pangilinan
  panicker pantelis pantoja papadakis papadimitriou papadopoulos papandreou papanikolaou papp paquette paredes parekh
  parenteau parikh parisi parker parkes parkhurst parmar parra parrish parrott parsons partida pascoe pasquier passos pastore
  pastrana patel paterson patil patino patnaik patrick patterson patton paulsen pavic pavlenko pavlidis pavlov pavlovic pawlak
  pawlowski paxton payne peabody peacock peake pearce pearlman pearson peck pedersen pedraza pedroza peeters peixoto
  pellegrini pellegrino pelletier peltonen pemberton pena penaloza pender pendleton peng penn pennington penry peoples perales
  peralta peraza percival percy perdue perea pereda pereira perera perez perkins perlman perreault perrin perrot perry persson
  pervez pesonen peters petersen peterson petersson petkov petrakis petrenko petridis petrov petrova petrovic pettersen
  pettersson pettigrew pettit petty pfeifer pfeiffer pham phan phelan phelps philipp philippe phillips phipps phongphan phua
  phung picard pichon pickens pickett pickles pienaar pierce pierson pietrzak pilkington pillai pillay pineda pinheiro pinkney
  pinsky pinzon piotrowski piras pires pitkanen pitt pittman pitts pizarro plante plascencia plourde pohl poirier pokharel
  pokorny polak polanco polat poli polishchuk polyakov pomeroy ponomarenko ponomarev poole poore popa popescu popova popovic
  popp porras porter portillo posada pospisil postma potts poudel poulain poulin poulsen powell powys pradhan prado prak
  pranoto prasad pratama prather pratt preda prendergast prescott pressley pretorius prevost prichard priestley prieto prins
  pritchard pritchett probert probst prochazka proctor prosser prothero proulx prudhomme pruett pruitt przybylski puckett
  puente puentes puga pugh pulido pullman punzalan purcell puri purnama putnam pyle qadir qasim qazi qi qian qiao qin qiu qu
  quach quah queiroz quek quezada quiambao quigley quijano quilligan quinlan quinn quinones quintana quintanilla quintero
  quirke quiroga quiroz qureshi rabbani rabin rabinovich rabinowitz racine racz radcliffe radebe rader radic radovanovic
  radtke radu rafferty rafiq raghavan rahimi rahman rahmani rai raina raines rainey rajagopalan rajan rajapaksa raju
  ramachandran ramakrishnan ramalho raman ramaphosa ramaswamy ramirez ramon ramos ramsay ramsbottom ramsden ramsey ranasinghe
  rancourt randall randhawa randolph rangel rankin rantala rantanen rao rasanen rashid rashidi rasmussen rastogi rathi rathore
  ratliff rattanakosin rauch raut ravn rawat rawlings rawls rawsthorne raymond raza razak reardon reddy redfern redman redmond
  reece reed rees reese reeves regan regev regnier rego rehman reich reichert reid reilly reimann reimer reiner reinhardt remy
  ren renard renaud rendon renfro renner rennie renteria resendez restrepo reuben reuter reyes reyna reynaud reynolds reynoso
  rezaei rezende reznik rheaume rhoades rhodes rhydderch rhys ricci richard richards richardson richer richey richter rickman
  ricks ridley riedel rieger rigby riggins riggs riis riley riojas riordan rios rioux ritchie ritter rivas rivera riviere
  rizvi rizwan rizzi rizzo roach roark robb robbins roberson roberts robertson robinson robitaille robledo robles robson rocha
  roche rochon rockwell rodarte rodas roder rodgers rodrigues rodriguez rodriquez rogers rohde rojas roldan rolland rollins
  romanenko romano romanov romeo romero romo rong rooney ros rosado rosales rosario rosas rosen rosenbaum rosenberg rosenfeld
  rosenthal rosetti ross rossetti rossi rossouw rostami roswell roth rothe rothman rothschild rothwell rotich rourke roussel
  routhier roux rowe rowland rowley roxburgh roybal roychowdhury royer royle ruan ruane rubenstein rubin rubinstein rubio
  rudenko rudolf rudolph ruelas ruggeri ruggiero ruiz rupert rupp rushton russell russo rusu rutkowski rutledge ruto ruud
  ruvalcaba ruzicka ryabov ryan ryu saad saavedra sabbagh sachdev sachs sadeghi sadiq sadowski saeed saeedi saelee saenz
  saetang safavi sagar saha sahin sahni sahoo saini saito sakai sakala sakamoto sakurai sala salah salameh salamon salas
  salazar salcedo salcido saldana saldivar salehi salgado salim salinas salman salminen salo salonen saltzman saluja salvatore
  samadi samaniego samarasinghe sami sampaio sampson samuel samuels samuelson samuelsson sanabria sanchez sandberg sande
  sanderson sandhu sandler sandor sandoval sandstrom sandu sandvik sanford sanghvi sanna sano santana santillan santoro santos
  santoso santoyo saputra sarabia sargent sarin sarmiento sarpong sarsfield sartori sarwar sasaki sastry sathe sather sato
  satterfield satterthwaite saucedo sauer saul saunders sauvage savard savchenko savchuk savic savoie savolainen sawicki
  sawyer saxena saxton sayed scanlon scarborough schade schaefer schaeffer schafer schaffer schechter schell scherer schiff
  schindler schipper schlegel schluter schmid schmidt schmitt schmitz schneider schneiders schofield scholl scholten scholz
  schott schou schouten schramm schreiber schroder schroeder schroter schubert schuler schuller schulman schulte schultz
  schultze schulz schumacher schumann schuster schutte schutz schwartz schwartzman schwarz scoggins scott scully seabra seaton
  seay sebastian seddon sedlacek seeger segal seguin segura sehgal seidman seifert seitz seixas sek sekhar sellers semenov
  senanayake seng sengupta seo seow seppala sepulveda sergeev serna serrano sethi sethuraman setiawan sevcik severino severson
  sewell sexton seymour shabalala shabangu shackleton shafer shaffer shafiq shah shaheen shahid shaked shanahan shanley
  shannon shao shapiro sharabi sharif sharifi sharkey sharma sharon sharpe shaw shea sheedy sheehan shehata sheikh sheikhi
  shelby sheldon shelley shelton shemesh shen shenoy shepard shepherd sheppard sherawat sherazi sheridan sherman sherpa shetty
  shevchuk shevlin shibata shields shiels shimada shimizu shimoni shimura shinde shinoda shipley shirley shittu shivakumar
  showalter shrestha shu shubin shukla shulman shultz shuttleworth sia sibal sibanda sibiya siddhu siddiqi siddique siddiqui
  sidebottom sideris sidhu sidorov siebert siegel siew sikes sikora sikorski silva silverberg silverman silverstein simatupang
  simek simic simmons simms simon simonet simonsen simonson simpson sims simsek sinclair singh sinha sipos siqueira siregar
  sison sisulu sithole sitompul sivertsen sizemore sjoberg sjogren sjostrom skaggs skelton skinner skoglund skov sloan smalley
  smallwood smeets smethurst smiley smith smits sng snider snowden snyder snyman soares sobczak sobieski sobolev sobolewski
  sobral soderberg soderstrom sodhi sofer sogaard sohn sokolova sokolowski solanki solano solberg solheim soliman solis
  solomon solorio solorzano solovyov soloway som sommer sommers soni sonmez soo sood sorensen sorenson soriano sorokin
  sorrentino sosa sotelo sothy soto soun sousa southall souza soyinka spanos spaulding spears spector speight spence spencer
  spielman spillane spitzer spivey spradlin sprague spurlock srinivas srisai srisuk srivastava ssemakula stacey stacy stadler
  stahl staley stallings stan stanciu stanfield stankiewicz stankovic stanley stansfield stanton stapleton starks starr
  stastny staton staunton stavrou stearns steele stefanescu steffen steffens steffensen stein steinbach steinberg steiner
  steinman steinmann stenberg stepanov stephan stephens stephenson stepien stevens stevenson stewart steyn stiles stinson
  stoddard stoian stoica stojanovic stokes stokke stoll storey stout stovall stoyanov strachan strandberg stratton straub
  streeter strickland strobel struthers strydom stuart stubbs stumpf sturgess sturgis suarez subramaniam subramanian sudirman
  sugawara sugden suggs sugimoto sugiyama suh suharto sukarno sukhov suksai suleiman sullivan summerfield sumulong sundaram
  sundberg sundqvist sundstrom suon suri surya suryadi susanto sutanto sutcliffe sutherland sutton suwan suwannarat suzuki
  svendsen svensson svoboda svobodova swaminathan swanepoel swann swanson swartz sweeney swenson swinton swords sydorenko syed
  sykes sykora sylvain symonds symonenko szabo szalai szczepaniak szekely szewczyk szilagyi szucs szulc szymanska szymanski
  szymczak tabata tabatabai tada tadesse tadic taguchi taheri tahir taiwo takacs takada takagi takahashi takano takeda
  takemura takenaka tamang tamura tanaka tandon taneja tang tangen tangney tani taniguchi tanjung tannenbaum tarasov tardif
  tariq tarver tas tasci tate tattersall tatum tavares taylor teague tefera teh tehrani teitelbaum teixeira tejada tejeda
  tekin tekle teles tellez tello tembo templeton tendulkar tennant tennyson tep ternstrom terrazas terrell terry teshome
  tessier tetteh thach thackeray thakkar tham thapa thapar thayer theberge theodorou theriault therrien thibault thibodeau
  thiel thiele thierry thieu thigpen thistlethwaite thoma thomassen thompson thomsen thomson thongchai thorne thornhill
  thornton thorsen threlfall thurman thurston thwaites thygesen tian tibbs tichy tidwell tierney tikhonov tillman timm
  timmermans timmons timofeev timoney tinubu tiong tipton tirado tith titov tiwari tkach tkachenko tkachuk tobias tobin todd
  todorov todorovic toh toivonen tolbert tolentino toler tolliver toma tomaszewski tomczak tomic tomita tomlinson tompkins
  toney toolan toomey toprak torgersen torok torres torrez toscano tosi toth tougas towns townsend tracy trammell tran trapp
  travers travis treadwell trejo tremblay trent trevelyan trevino trevizo trieu trimble trindade trinh tripp trivedi trottier
  trudeau trujillo truman truong tsai tsang tseng tshabalala tsipras tso tsuchiya tsuda tsui tsvetkov tubbs tucker tugade
  tulloch tully tumusiime tuncer tunnicliffe tuominen turan turcotte turetsky turner turunen tuttle tveit twomey tyagi tyler
  tymoshenko tynan tyrrell tyson tzimas uchida udeh ueda ueno ugwu ulloa ullrich ulrich ulvund umali umeda umeh ung unger
  ungureanu upadhyay updike upshaw upton urbaniak urbanski uribe urquhart urrutia ushakov usman utley utomo uwimana uysal uzor
  uzun vacek vachon vaidya vaillancourt vainio vaisanen vaknin valadez valdes valdez valdivia valente valentin valentini
  valenzuela valerio valladares valle vallejo vallet vanburen vandam vandenberg vanderberg vandermeer vanderwal vandyk vandyke
  vanhorn vanleeuwen vann varela varga vargas vargha varghese varley varma vartiainen vasile vasilescu vasilev vasiliev
  vasquez vasseur vasylenko vaughan vaughn vavra vaz veenstra veilleux velarde velasco velasquez velazquez velez veloso
  venable venables venegas venkataraman venkatesan venkatesh ventura verdier verduzco veres verhoeven verma vermaak vermeer
  vermeulen vernon verreault vesa vesely vestergaard vetter viana vickers vickery vidal vidovic vieira vien viera vik viklund
  vilakazi viljoen villadsen villagomez villagran villalba villalobos villalpando villanueva villareal villarreal villasenor
  villegas villeneuve vincent vincze vines vinogradov vinson vinther viramontes virtanen visagie visser vitale vitali vlachos
  vlasov vlcek vo vogel vogt voicu voigt voisin volk volkova vollmer volpe vorobyov voronov vorster vos voss vu vukovic vuong
  vyas wachter wada waddell wadhwa wadsworth wafula wagener wagner wahab waheed wainwright waite walczak waldo waldron walia
  walker walkers wallace wallen wallin walls walmsley walpole walsh walter walters walther walton wang wanjiku wardlaw wardle
  wardrop warfield warner warren washburn wasilewski wasserman watanabe waterhouse watkins watson watts wayne weatherford
  weatherspoon weaver webb weber webster weems weerasinghe wei weigel weigl weinberg weinberger weiner weinert weinreb
  weinstein weintraub weis weiser weisman weiss weitzman wekesa welch weldon weller welles wemyss wendell wendt weng wentworth
  werner wesley wessels westbrook westfall westphal wetzel wexler whaley wheatley wheeler whelan whipple whitaker whitcomb
  whitehead whitfield whitlock whitman whitmore whitney whitson whitt whittaker whittington whitworth wibowo wickham
  wickramasinghe widdowson widodo wieczorek wiedemann wiegand wieland wiese wiggins wigglesworth wijaya wikstrom wilbur wilcox
  wilczynski wiley wilhelm wilke wilkerson wilkes wilkins wilkinson willard willems willett williams williamson willingham
  willis willoughby wills wilson wimmer wingate winkler winn winslow winstead winterbottom winther wiredu wirth wishart
  wisniewska wisniewski witherspoon witkowski witt witte wittmann wloch wlodarczyk wogan wojciechowska wojciechowski wojcik
  wolde woldemariam wolf wolfe wolff womack womersley wong wongsa wongsakul woodall woodard woodbury woodhouse woodley woodson
  woodward woolf wooten worley worthington wouters wozniacki wozniak wright wrobel wroblewski wu wulf wulff wunderlich wyatt
  wyman wynne wysocki xaba xavier xia xiang xiao xie xin xing xiong xu xue yaacob yadav yakovlev yalcin yamada yamaguchi
  yamamoto yamanaka yamasaki yamashita yamauchi yamazaki yambao yancey yanez yang yano yao yarbrough yarrow yasin yates yavuz
  ybarra yeager yeboah yegorov yellin yem yeoh yeom yeow yepez yildirim yildiz yilmaz yim ying yoder yohannes yokoyama yong
  yoo yoon yorath yordanov yos yosef yoshida yoshikawa yoshimura yost youn youngblood younis yousaf yousef youssef yu
  yudhoyono yue yuksel yun yusof yusuf zahedi zaidi zaitsev zajac zakharov zakrzewski zalewski zamani zambrano zamir zamora
  zand zanetti zapata zarate zavala zaveri zawadzki zelaya zelensky zeller zeman zeng zepeda zervas zewde zhai zhan zhang zhao
  zheng zhong zhou zhu zhuang zhukov zhuo zia ziegler zielinska zilberman zimmer zimmerman zinchenko zivkovic zou zucker
  zuckerman zulu zungu zuniga zuo zvobgo zwane`], [LAST_TOO, `
  adler agha ahluwalia alba alderman amini amir archer ashraf austin babu baker ball banks bannerman baran barber barclay
  barker barlow barnard baron barry barth bass bateman bayer bean beard beaumont beck bedford belcher bell bellows bender
  benedict bentley berg berry bertram best bhandari bhat bingham birch bird birmingham bishop black blake blue bock boden
  bolton bond booker borg born bose bow bowie bradford branch bravo brewer brewster bridgeman bridges bright brighton brink
  bristol bronson brown brunet buck bullock burnside burton bush butt camp canning cannon cantor cardinal cardona carlisle
  carlton carnegie carney carrera carrion carson carver case castle cha chai chambers chance chase cherry chevalier chien chin
  christian church clay clement cline clinton clough coelho coker cole colin collet colon constable conte cook cordova corona
  corral costa cotton cousin cox crandall crane crockett croft crook cross crouch crum culver curry cutler dale dalton dang
  dao darby das day dayton deacon dean dell denton dexter dias dickens ding dodd dodge dong dooley dorn dowd draper du duff
  duke dunes dunne durham dyson earl elder emery england english espino fan fang farina farmer farrow fay fei fell ferrari
  field fields fink fiore firth fish fisher fishman fitch fleury flint flood flowers forbes ford forest forrest fortune foster
  fox frank franklin freedman frost fry fu fuller furlong gable gage gain gale gamble gamer gardener garland garnett garvey
  gates gay geiger george germain gill gillespie glass goddard goel gold golden goldsmith gong good gore goto granger grant
  graves gray green greenfield greenwood grey gross grove gu guan gul ha hakim hall hamilton hamm hammer han hand hanif hanna
  hao hardy harman harp hasan haskell hastings hatch hatcher hatfield hawk hayward head heck heinz held heller hennessy
  herring hickey hidalgo hill hills hilton ho holder holiday holland holm honda hong hood hooker hooks hooper hope hopper horn
  horne horner houghton house houser houston hoyle hu huff hummel hunt hurt hyde ireland irvine irving ivory jackson jagger
  james jameson jean jenkin joiner jolly jordan joy judge kahn kaiser kan kapur kawasaki kay keen kellogg kent kern key keys
  khalifa khatib kidd kildare kiley kilkenny killeen king kirkland kirsch knight knoll knowles kohl kong kraft kulkarni lac
  lacy laguna lai laird lake lam lama lamb lan lancaster landau lane lang lange law lawless lay lazar leach leal lean lei
  leighton lemon leon levin lew lie lien lift lima lincoln linder ling link lira lister little lo lock loke long look lord
  love lovelace lovell loving low lowe lyon ma mace macmillan madden madrid major maki malik mallet man mansfield mao maple
  marble marin marion marks marques marsh mask mason maven may mayo mayor mcdonnell mcgraw mead meadows medellin mercedes
  merchant merck mercury merino messenger messer messina miles mills milner minor mir mirza mistry mitra mo mohr moll montague
  moody moon morse moss mott mu muir mulligan naik nam napoleon napoli nash newton ngo ni nice noble noel nordstrom north
  ocean oldham oliphant orlando orr osaka otto ou oviedo pace pack packard pagan page paik painter palacios palma palomino pan
  pang parent paris parish park parkinson parks partridge pate paul peel penny pepper perron pickering pickle pierre pike ping
  pinto piper pitman plaza plummer poh polk pollack pollard pollock pope porsche portman posey post potter powers prada pray
  prentice pressman preston price prince pringle provost pryor purdy quick quintal rada rain rains raja rana ranger ransom ray
  read redding reis renault rey rice rich richmond rico riddle rincon rivers robin robinet rock roe roger roman root roper
  rose rowan roy royal rucker rudd rush rutherford ryder sage sailor salem salerno salter sam samson sander sanders sands sang
  santacruz santiago savage schiller schilling schreiner schwab sears segovia self sell sen sergeant settle sevilla shade
  shaikh shalom sharp shearer sheffield shell sheng sheriff sherwood shi shin shine shipman shoemaker short siemens sierra
  silver singer singleton sky slade slater slattery slaughter small smart snell snow sok song south spark sparks sparrow speed
  speer spicer spiegel spooner spring springer squire stafford stam stanford star stark stay steel steer sterling stern
  stillman stock stockton stone stoner storm story strain strauss street stringer strong stroud sturgeon su sultan summers
  sumner sun sung swain swan sweet swift swing sylvester taft taha tai tal talbot tan tanner tay tell temple teng thacker thai
  thakur thatcher thaw thomas thong thorn thorpe tiger tilley to toft toledo tong toro tower trace trotter trout tu tudor tung
  turk turnbull tutor tyre underhill underwood urban usher vail vale valencia valentine vance vanderbilt vang vega venter vera
  vigil villa vine wade wagon waiter wakefield walden wall wan ward ware washington waterman waters watt waxman webber wee
  weed weeks weir wellington wells wen west wharton wheat white whiting whitlow whitten wick wild wilde wilder willey win
  winchester windsor winfield winston winter winters wise won wood woodcock woodruff woods woody word worth wrigley wynn xi
  yan yap yarn yin york young yuan zaman zaragoza`], [NOT_PERSON, `
  deutsche bahn bundesbank volkswagen museu teatro banco plaza praça
  gully gorge ridge hollow loch cove isle abbey arms tavern pub bakery pier wharf quay mosque synagogue orchard vineyard mine quarry dam reservoir aquarium courthouse jail barracks dune swamp moor volcano glacier reef lagoon estuary strait floor zip zipcode postcode postal shipto billto lot line reviewed-by signed-off-by acked-by tested-by co-authored-by reported-by
  acer adding adidas aetna affirm aiding airbnb airbus airtel alibaba aliexpress allianz allstate amazon amd angular anthropic
  asana asus audi aws axa azure bailing banning barclays bayer bbc bidding binance binding bing bitbucket bitcoin biting bixby
  bloomberg bmw brave budweiser building calendly canning canva chatgpt chevrolet cia cigna cisco citibank citing cloudflare
  cnn coca coinbase cola comcast confluence copilot cortana costco craigslist danone datadog debian deepseek deliveroo dell
  dhl dining discord disney django dmv docker docusign dominos doordash dropbox duckduckgo during dvla easyjet ebay
  elasticsearch emirates ending epa ethereum etsy eu evernote expedia fbi fda fedex fedora feeding ferrari figma firebase
  flask fortnite ftse gaming gcp geico gemini gitlab gmail godaddy gojek gradle grafana grok grubhub gsk gucci hailing hasbro
  heineken heroku hiding hmrc holding hotmail hsbc huawei hubspot hulu humana hunting hyatt hyundai ibm ikea imf instagram
  intel intercom ios irs jio jira kafka keras klarna kubernetes landing laravel lazada lego lenovo lexus lining lloyds
  lufthansa lyft macos mailchimp mailing marriott marvel mattel maven mazda mcdonalds medicaid medicare meeting mending merck
  minecraft mining mistral moderna mongodb monzo motorola mysql naming nasa nasdaq nato natwest nestle netflix nhs nike nikkei
  nintendo nissan nodejs nokia novartis npm numpy nvidia onedrive openai oppo pandas panting paramount paypal paytm pending
  pepsi pepsico perplexity pfizer piling pinterest pixar porsche postgres postgresql prada primark prometheus puma pytorch
  qantas qualcomm quickbooks qwen rails reddit redfin redis reebok renting reuters revolut riding rightmove roblox rolex
  ruling ryanair sailing sainsburys salesforce samsung sanofi santander sending sephora sharepoint shein sheraton shopee
  siding siri skype slack snapchat sony splunk squarespace starbucks stripe subaru supabase svelte tailing taming taobao
  telegram temu tensorflow terraform tesco tesla tether tiktok tiling timing toyota trello trulia trustpilot twitch twitter
  uae uber ubuntu uk unesco unicef unilever ups usa usps venmo vercel verizon vite vivo vodafone volkswagen volvo vue walmart
  warning webex webpack whatsapp wix wordpress wto xbox xero xfinity xiaomi yahoo yelp youtube zapier zelle zendesk zillow
  zoopla
  accept accompanied accordingly accountant accuse accused achieve acknowledge acquire across activate actor actress actually
  adapt added additionally addressee adjust administer admiral admire admit admitted adopt adopted advance advertise advise
  affect afford afterwards agree aim align allocate almost along already alter although ambassador amend among analyse analyze
  angry annotate announce another anticipate anywhere apologise apologize apparently appear appellant applicant apply appoint
  appointed appreciate apprentice approach approve approved approver approximately architect argue arrange arrest arrested
  arrive artist asks assemble assert assess assigned assignee assist assisted assume assure ate athlete attached attack attend
  attendee attorney attract auditor aunt authenticate authorise authorize automate avoid await awake bad bailed bake ban
  banker barista barrister bartender basically bathe beat become beforehand beg began begin begins begun behave behind believe
  belong beloved benchmark bend beneficiary beside besides bet beyond bid bind bite blame bless blow boil bookkeeper boost
  born borrow borrower bother bought bounce bouncer boxer boyfriend brainstorm brake breaks breathe brew bribe brilliant bring
  broadcast broke broken brother brought browse bubble bump bundle buried burn burst bury butcher buy buys calculate calibrate
  called calm came cancel canceled cancelled candidate cardholder carry carve cashier cast catch categorise categorize cause
  celebrate ceo certainly cfo chairperson chairwoman charge charged cheat cheer chew choose chooses chop chose chosen
  circulate cite claimant classmate cleaner clear clearly climb clip clone closed cofounder collaborate collapse colleague
  collect colonel combine comes commissioner commit communicate commute compare compete compile complain completed comply
  compose composer compute conceal concentrate condense conductor confirm confirmed confuse congratulate congressman
  congresswoman consequently consider consist consolidate constrain construct consult consume contacted contain continue
  contrast contribute conversely convey convicted convince coo cooperate cope correct cost councillor councilman counsellor
  counselor coworker crack crawl criticise criticize crop crush cry cto curate cure currently customise customize cut dad
  damage dancer dare dated deceased decide declare decline decorate decorator decrease decrypt deduct deduplicate defend
  defendant defender define definitely defrost delay delegate delivered demonstrate dentist depart depend deploy deprecate
  derive describe deserve despite destroy detect detective determine develop devise diagnose diagnosed dial dice dictate died
  differentiate dig digitise dim dip directed disagree disappear disapprove discard discharged disclose disconnect discover
  discuss dislike dismiss dismissed dispose dispute distinguish distribute dive divide divorced doing donate doubt download
  drafted drag drain draw drawn draws drift drill driven drives drove duchess earn ease eat eaten eats echo edited educate
  elaborate elect elected electrician emailed embed embrace emphasise emphasize employ enclose encounter encourage endorse
  endure enforce engage engaged enhance enjoy enlarge enlist enough enrol enroll enrolled ensure entertain enumerate equip
  erase escalate escape escorted especially establish established evaluate even eventually ever everywhere evidently examine
  exceed excellent except exclude execute exist expect expedite expire explain explore expose extend facilitate fail fallen
  familiarise fasten favor fear feel feels fell felt few fiance fiancee finalise finalize finds finish firstly fisherman fix
  fixed flash flatmate flatten flew flip flow flown fly forget forgive forgot forgotten former formulate fortunately fostered
  fought found founded founder freelancer freeze friend frown froze fulfil fulfill furnish furthermore gain gardener gather
  gauge gave generally gets girlfriend give given gives glue goalkeeper godfather godmother goes gone got govern grab
  granddaughter grandfather grandma grandmother grandpa grandson grasp greet grew grind grip grow grown guarantor guardian
  guess guys halt handle hang happen harden hate haul heal hear heard hears hence hesitate hid hidden hide highlight hike hint
  hired hit hold holds honestly housemate hover hr hug humanise humanize hurry hurt husband ignore illustrate imagine imam
  imply impose impress improve improvise incorporate infer influence inherit initialise initiate inject injured inquire
  inspect inspire instruct insured integrate intend interact intern interpret interrupt interviewed interviewee interviewer
  introduce invent invest investigate invite invited involve involved isolate issued itemise itemize iterate join joke
  journalist juggle jump keep keeps kept kick kid kill kiss knead kneel knew knit knock knows lack lad laid landlady largely
  lass lastly laugh lay leads lean leap leave leaves lecturer led lend lender lent lessee lessor leverage liaise librarian
  lick lie lieutenant lift listed literally localise locate look loosen lose loses lovely luckily made mainly maintain makes
  man manage managed married marry mask maximise maximize maybe mayor mean means meant meanwhile measure mechanic meet meets
  melt memorise memorize mentioned merged messaged met midfielder midwife migrate mimic minimise minimize mitigate mix mock
  moderate moreover mostly motivate much multiply mum musician mute nail named narrow navigate near nearly neighbour neither
  nephew nevertheless niece nod nominate nonetheless normalise normalize normally noted nowhere nurture obey observe obtain
  occur often omit onboard onto opened operate optimise optimize ordered organise organiser organize organizer orient
  originally others otherwise outline outsource overcome overlook override oversee overwrite owe owned painter pair paralegal
  parallelise paramedic participant participate particularly partly pass pastor pause payee payer pays peel penalise perceive
  perhaps personally persuade petitioner pharmacist phoned photocopy photograph photographer phrase physician pick pin ping
  pitch plaintiff plead plot plug plumber poet poke policyholder poor populate possess posted postpone pour practise praise
  pray preach precede precisely predict prefer preheat prepare prepared prescribed preserve pretend prevent preview priest
  printed prioritise prioritize probe proceed procure produced producer promote promoted prompt pronounce proofread propose
  protect protest prototype proud prove provide prune psychologist publish punish pupil push put quit quite rabbi raise rang
  rarely rather reach react reads realise realize reassign reassure reboot rebuild recall receive recently receptionist recite
  reckon recognise recognize recommend reconcile reconsider recorded recover recreate recruit recycle redact redeem redesign
  redo reduce refactor refer referee referred refine reflect reformat refresh refunded refuse regard regret reheat rejected
  rejoin relate relax released relocate rely remain remind removed render renew renovate reopen reorder reorganise reorganize
  rep repeat rephrase replicate reported reporter represent representative represented reproduce requested requester requestor
  reschedule researcher resemble reset reside resign resist resize resolve resolved respect respond respondent rest restart
  restate restore restrict restructure retain retake rethink retire retired retrain retry returned reuse reveal reverend
  revert reviewed reviewer revise revisit revoke reward rewind rewrite rid ridden rinse rise risen rode roommate rotate
  roughly rub ruin rung sad sadly sailor salesperson sang sanitise sanitize sank sat says scan scare scheduled scientist
  scrape scratch scream scroll scrub secondly seek seem seen sees seize seldom sell sells senator sends sent sentenced
  separate sergeant serve settle sew shake sharpen shave shed sheriff shine shipped shock shoot shorten shout shred shrink
  shrug shuffle shut signed similarly simmer simulate sing sink sip sister sit skate skim slap slept slip smell smile snap
  sneak sneeze snooze soak sold soldier solicitor solve sometimes somewhere son soon sort spark speak speaks specifically
  spell spend spends spent spill spin split spoil spoke spoken spouse sprinkle squash squeeze stain standardise standardize
  stare stay steal steer stepfather stepmother steward stewardess stick stir stitch stole stolen stood strengthen stretch
  striker struck struggle stuff submit submitted subscribe subsequently subtract succeed suck suffer suggest sum summarise
  summarize sunk superintendent supervisor supplier suppose suppress surely surf surgeon surround suspect suspend suspended
  swallow swam swap swear sweat sweep swell swept swim swimmer swing swung sync synchronise synchronize synthesise synthesize
  tabulate tackle taken takes talk tally tap taste taught teach teammate tear tease teenager tell tells tempt tenant tend
  terminate texted thaw therapist therefore think thinks thirdly thought threw throughout throw thrown thus tick tighten
  toggle told tolerate took tow toward towards trace trader trainee transcribe translate treasurer treat trigger trim trouble
  troubleshoot tug tune tutor tweak tweet twice twist typically umpire unarchive unblock uncle understand understood undertake
  undo unfold unfortunately unify uninstall unite unlike unload unlock unplug unsubscribe untie unveil unwrap upgrade upload
  upon urge usually utilise utilize vacate vacuum validate vary versus veto vicar vice visited visualise visualize vouch
  waiter waitress wake wander want wanted warden wear weave weigh went wet whatever whenever whereas wherever whether whisk
  whisper whistle whoever whom widowed wife win wind wins wipe withdraw witnessed woke won wonderful wore worn worry wound
  wreck wrestler writes wrote yank yawn yell yield zoom
  sons bros brothers daughters partners associates pros
  olá hola bonjour bonsoir salut ciao hallo hej moi merci gracias obrigado obrigada grazie danke cher chère estimado estimada querido querida caro liebe lieber oi buongiorno buenos buenas guten everyone everybody nobody none tbd tbc several staff anonymous pending unknown
  crude yum java
  a about above absolute abstract academy accelerate access account accounting accounts acknowledged acorn act action actions
  active activity add addendum additional address addresses adjustment admin administration administrative administrator adobe
  advanced adventure advertisement advice advisor advisory affairs after again against age agency agenda agent agents
  agreement ahead aid air airline airlines airport alarm album alert algorithm aliasing all alliance allocations allow
  allowance alpha alpine also alt always am amendment american an analysis analyst analytics and android animal animation
  anniversary annual answer answers any anyway apache apartment apartments app appeal append appendix apple appliance
  application appointment appraisal approval apps april apropos architecture archive archives are area arena arg arguments
  arithmetic arm armchair army around array arrays article artistic arts as asian ask asked assembly asset assets assign
  assignments assistance assistant associate association assurance asynchronous at athletic attach attacks attempt attention
  attn attribute attributes auction audio audit auditorium august australian authentication author authority auto availability
  available avenue award awards awesome back backend background backscatter backup backward bacon bag baking balance balanced
  balcony ballet ballroom band bank banking banner bar barbecue barn base baseball based basement bash basic basics basin
  basket basketball bath bathroom battery battle bay bcc be beach beacon beans bear beauty because bed bedroom beef been beer
  before behaviour being below benefit benefits between beverage bible big bike binaries binary binding bindings binmode
  birthday biscuit bistro bit bla blend blob block blog board boat body boiler bone bonus book booking books bookstore boolean
  boot boston both bottle bottleneck boulder boulevard boundary bowl box boy boys bracketed brain brand brass bread break
  breakfast brewery brick bridge briefing british brochure broker bronze browsers brush bsd btree budget buffer buffering
  buffers buffet bug bugs build builder building builds builtin builtins bulk bulletin bundler bureau burger bus business but
  butter button buyer by byte bytes cabin cabinet cable cache caching cafe cafeteria cake calculator calendar call calls camel
  camera camp campaign campus can canada canadian canal cancer candle candy cannot canvas canyon cap cape capital captain
  capture car card cards care career careers cargo carp carpet cart case casino cat catalog catalogs catalogue category
  cathedral cave cc ceiling cell cement cemetery center central centre century cereal ceremony certificate certification chain
  chair chairman challenge chamber champion championship championships change changed changelog changes channel chapel chapter
  character characters chart charter chat check checking checklist checkout cheese chicken chief child children chili chinese
  chocolate choice christmas chrome chromium church cinema ciphers circle circuit circus citizen city civic civil claim claims
  clamp class classes classic classifier classroom clause clean cleaning clerk click client clients climate clinic clock
  cloning close closing closure cloud club cluster co coach coast cocktail cocoa code coded codes coding coffee coin cold
  collate collection college colony color colorado colour column combat combined come comedy comfort comic comics command
  commander commands comment comments commerce commercial commission committee commodity common commons communications
  community company comparison compatible competition compilation compiled compiler compilers complaint complete completion
  complex complexity compliance component compound comprehensive compress compression computer computing concept concert
  conclusion concrete condition conditional conditioner conditions conduct conference confidential config configuration
  configure conformance congestion congress connect connection consent conservation console consortium const constants
  constraint constraints construction constructs consultant consulting consumer contact content contents contest context
  contract contractor contributed contribution contributor contributors control convention conversions convert cookbook cookie
  cookies cooking cool coordinate coordinator copies copper copy copying copyright cor core corn corner corp corporate
  corporation corpus cosmetics cottage could council counseling count counter country counts county coupon courier course
  court courtyard cover cradle craft crash cream create creating creation creative credit creek crew cricket crime criminal
  crisis criteria crown cruise cryptography culture cup currency current curriculum cursor curve custom customer customers
  cute cycle cygwin daemon daily dairy dance darkness dashboard data database datagram date daughter day days deal dealer dear
  debate debt debug debugger debugging december decimal decision deck declaration decoding deep deer default defence defense
  definition definitions deflate delegation delete deleted delimiters deliver delivery demand demo density dental deny
  department departure deport deposit deprecated deprecations deputy derivative description desert design designer desk
  desktop dessert destination destinations detail details detection detector determination developer development device dhr
  diagnostics diagram dialog diary dictionary did diet differences different digest digital dining dinner diploma dir direct
  direction directions directives directly director directory disable disaster discount discovery discussion disease dish disk
  disks dispatch display displays distinguished distribution district diversity dividend division do dock docs doctor document
  documentation documents does dog dollar dolls domain domestic done door double dough dovecot down draft dragon drama drawing
  dream dress drink drive driver drivers driving drop dry dual due dump duplex duplicate during dust dutch duty dynamic each
  earlier early earth east easter eastern easy economic economics economy edge edit editing edition editor education effect
  egg eggs eight either election electric electrical electronic electronics element elementary elements elephant elevator
  eleven eliminate elite elliptic emacs email embassy embedding emergency emotion empire employee employees employer
  employment empty enable encode encoding encodings encrypt encrypted encryption end energy engine engineer engineering
  english enhancement enhancements enqueue enter enterprise enterprises entertainment entity entrance entries entry envelope
  environment environmental environments ephemeral epson equipment equity error errors escapes essay essential estate estimate
  european evening event events every everyone everything evidence exactly exam examination example examples exceeded
  excellence exception exchange exclusive execution executive exercise exhibition existing exit expand expansion expansions
  expense expenses experience expert explorer expo export exported exporter express expression expressions extended extension
  extensions extra extract extraction eye fabric face facebook facilities facility factory faculty failure fair fall falls
  false family fantasy farm farmers fashion fast father faults favorite fax fcntl feature features february federal federation
  fee feed feedback fees festival fetch fiber fiction fifth fifty fight figure file filehandles filename files fill film
  filter filtering filters final finally finance financial find finder findings fine finishing finite fire firefox first
  fishing fit fitness five fixes flag flags flat fleet flight float floor floral florist flour flower flush focus fold follow
  font foo foobar food foot football footer for force forecast foreign foreword fork form format formats formatting forms
  formula fort forty forum forward foundation fountain four fourth frame framework frameworks franchise frau free freight
  french fresh friday fried friendly friends from front frozen fruit fuel full fun function functions fund funding funds
  funeral furniture further future gallery game games gaming gamma garage garden gardens garlic gas gate gatekeeper gateway
  gathering gem general generate generation generator generic geneve genius german get getting giant gift gigabytes girl girls
  git github global glossary glossy gnu go goal goals golf goods google gourmet government governor grade grain gram grammar
  grand granting grape graph graphics grass great greek greeter gregorian grid grill grocery ground group groups growth grunt
  guarantee guard guest guests guidance guide guidelines guild guitar gulf gym habitat had half hall ham handbook handling
  happy harbor harbour hardware harness harvest has hash hashes have hazard he head header headers heading headquarters health
  healthcare hearing heart heat heating heavy height heights hello helmet help her here heritage hero herr hey hfsc hi
  hierarchical high higher highlighting highway hints hire his history hockey holdings holy home homes honey honour hop
  horizontal horror horse hospital hospitality host hostel hosting hot hotel hour hours house housing how however howto human
  humanities hundred hybrid hyphens i ice icon id idea ident identification identifier identity if image images impact import
  imports improved improvements in inc incident include income incompatible increase incremental indent index india indian
  indicate industrial industries industry infantry inflate info inform information informs infrastructure inheritance initial
  initialization initialize initiative injury ink inn innovation inquiry insert inserts inside inspection inspector install
  installable installation installed instance instead institute institution instruction instructions instructor insurance
  integer integers integrated integration integrity intelligence interaction interactive interactively interchange interest
  interface interfaces interim interior intermediate internal internals international internet interpreter interval interview
  into introduction inventory investment investments investor invitation invocation invoice iron is island islands issue
  issuer issues it italian item items its jacket jam january japanese java javascript jazz jewelry job jobs jog joliet journal
  juice july junction june junior jury just karma key keymaps keywords kids kilobyte kilobytes king kingdom kitchen know
  knowledge known lab label labor laboratory labour labs ladies lady lake lambda lamp land landing landlord lane language
  laptop large laser last late later latest launch laundry law lawn laws lawyer layer layers layout lazy lead leader leaders
  leadership league learn learning lease leather lecture left legacy legal legend leisure length less lesson lessons let
  letter letters level levels lexical liability liberal liberty libraries library licence license licensor life lifestyle
  light lighting like likewise lime limit limitations limited line linear linen lines linkedin linux lion liquid list listen
  listing lists literal literature little live living llama llc llp load loadable loan loans lobby local locale localize
  location locking lodge log logging login logistics logo long longs lookup loop loops loss lost lot lotion lottery lounge
  lower loyalty ltd luck lunar lunch luxury mac mach machine machinery macros madame magazine magic mail mailer main
  maintenance make makefile makefiles mall management manager managers managing manipulation manor manpage manual manufacturer
  manufacturing many map mapping mappings mar marathon march margins marine maritime market marketing marketplace markets
  marriage martian mass master masters match matches matching material materials math mathematics matter mattress maximum may
  me meal meaning meat medal media medical medication medicine medium meeting meetings mega megabyte megabytes member members
  membership memorandum memorial memory men mental menu menus merchandise merge merger message messages meta metal meter
  method methods metro mevr mexican michigan microsoft microwave middle midnight might military milk mill million milter mind
  mineral mini minidump minimal mining minister ministry mint minute minutes mirror mirrored miss mission mister mlle mme
  mobile mode model models modern modes modification modifier modifiers modify module modules moment monday money monitor
  monitoring monitors monsieur monster month monthly monument moral more morning mortgage most motel mother motif motion motor
  motorcycle mount mountain mountains mouse move movement movie movies mr mrs ms multicast multiple museum mushroom music
  musical must mustard mutual my mystery name names naming nation national native nature naval navy need negotiate negotiation
  neighbor neon nest net network networking networks neural neutral never new newlines news newsletter newspaper next night
  nine nineteen ninety no node noise none nor normal normalization north northeast northern northwest not notation note
  notebook notes notice notification notifications novel november now nth nuclear number numeric nurse nursery nursing nut
  nutrition nuts oak object observation occupation ocean october of off offer offers office officer official oil oki old
  olympic olympics on once one ones onion online only opaque open opening opera operating operation operations operator
  operators opinion optical optimization option optional optionally options or oracle orange orchestra order orders organic
  organisation organization orientation oriented original originating orthodox other our out outdoor outlet outlook output
  outside oven over overnight overtime overview own owner pacific package packaging pad page pages paid pain paint painting
  palace panel paper parade paradise parameter parameters parenthesized park parking parliament parse part partner parts party
  passage passenger passport password past pasta paste pastry patch patent path paths patient patients patio pattern patterns
  pay payment payments payroll peace peak peanut pear pen penalty pension people per perfect perforce perform performance
  performing period perl perls permanent permissions permit personal personnel pest pet petroleum pets pharmacy phase phases
  philharmonic phone photo photography physical physics piano picnic pico picture pie pilot pine pink pioneer pipe pipes pizza
  place plack plain plan plane planet planning plans plant plants plastic plate platform platforms platinum play player
  players playground playoffs plaza please pledge plenty plugin plugins plumbing plus pocket pod podcast poetry point points
  poison pole police policies policy polish political politics poll pond pool pop popular population pork port portability
  portable portfolio portrait ports portuguese pose position positive posix post postal poster postfix postmaster postscreen
  postscript potato pottery poultry powder power practical practice pragmata prayer precedence precision predicates
  preferences prefix prefixes premier premium preprocessor present presentation presets president press pressure pretty price
  prices pricing primary prime prince princess principal print printer printers printing prints priority prison privacy
  private prize pro problem problems proc procedure process processing processors produce product production products
  professional professor profile profiles profit program programmable programme programmer programmers programming programs
  progress project projects promise promotion proof properties property proposal prospect protection protein protocol
  protocols provider province proxy pseudo pty public publication publications publishing pudding pull pump pumpkin punch
  purchase purchases purge purple purpose pushed puzzle python quality quarter quarterly queen query question questions queue
  queueing queues quick quiet quiz quote quotes quoting race racing radiation radio rail railroad railway rainbow ran ranch
  random range rank rapid rare raster rate rates ratio re read readable reader reading readline ready real reality really
  realty reason receipt receipts received reception recipe recipient recipients recognition recognizer record recording
  records recovery recreation recruitment rectangles red redirect reduction reference references referral reflection reform
  refrigerator refund regards regex regexp region regional register registered registration registry regular regulation
  regulations rehabilitation reject relations relaxed release relief remember remote removal remove rename renewal rent rental
  repair repetitions replace replacement reply replying report reporting reports republic request requests require required
  requirement requirements research reservation reservations reserve reserved residence residential resolution resort resource
  resources response responsibility responsible restaurant restoration restrictions result results resume retail retirement
  retrieve return revenue reverse review reviews revocation revolution rewards rewriting ribbon ride rifle right rights ring
  risk river road roast robot rocket role roll romance roof room rooms roots rope rotated rough round route router routes
  routine routines routing row royal rubber rug rule rules run runner running runs runtime rural russian safari safe safety
  said sail saint salad salary sale sales salmon salon salt samba same sample san sanctuary sand sandwich santa satellite
  satisfaction satisfy saturday sauce sausage save saved saving savings saw say scale schedule scheduler schedulers
  scholarship school schools science sciences scientific scope score scottish screen screening scribe script scripts scrolling
  sculpture sea seafood seal search searches season seasonal seat second secondary secrecy secret secretary section sections
  sector secure securities security sed see seed select selection selective seller selling semantics semaphores semester
  seminar senate send sender senders sendmail senior sensor sentence separator september sequences serial series serious
  server service services session sessions set sets settings settlement setup seven seventh señor señora shader shadow shall
  shape share shared shares sharing she sheet shells shelter shield shift ship shipping shoe shoes shop shopping shops shore
  shortest shot should show shower shrimp shuttle side sides sign signal signature signor signora silence silk simple
  simplified since single sir site sites six sixth size sizes skating sketch ski skia skill skills skin sleep slice slide slim
  slot slow smart smoke smooth snack so soap soccer social society sociology socket sockets sofa soft software soil solar
  solaris solicit solicitation solid solution solutions some sonic sound soup source south southeast southern southwest space
  spaces spanish spare speaker special specialist specialty specific specification specifies speech spelling spice spicy
  spider spinach spine spiral spirit splitting sponsor spoon sport sports spot spotlight spray spread square sr sra st stable
  stack stadium staff stage stainless stair stamp stand standard standards staple star stars start started starter startup
  state statement statements states static station statistics statue status steak steam step steps stew still stomach stop
  storage store stores strategic strategy strawberry stream streamable streams street strength stress strike string strip
  strtoul structure structures student studio studios study style stylus subexpressions subject subjects submission
  subroutines subscription subscriptions substance substitute substitution substitutions substring suburban success such
  sudden suffix sugar suit suite summary summit sunday sunset super supermarket supplement supplies supply support supported
  supreme surface surgery surprise survey survival suspension sustainable swedish swimming swiss switch symbol symbols
  symphony syndrome synopsis syntax syrup sys system systems tab table tables tablet tabs tag tagged tail take tale tandem
  tank tape target task tasks tax taxes taxi tcl tea teacher teachers team teams tech technical technician techniques
  technologies technology teen teeth telecom telephone telescope television template temporary ten tender tennis term terminal
  termination terms territory tesseract test testing tests text textile textiles textual than thank thanks that the theater
  theatre their them theme then theology theorem theory therapy there these they thing third thirty this those though thousand
  thread threads three through throughput thunder thursday ticket tickets tide tidy tie tied ties tile till time timeline
  timeout timer times tiny tip tips tire title to toast today toddler together toilet token tomato tomorrow ton tone toner
  tonight too tool toolchain tools tooth top topic topics total touch tough tour tourism tourist tournament tours towel tower
  town toy toys tracing track tracker tractor trade trademark trading tradition traditional traffic trail trailer train
  training transaction transfer transform transformation transforms transit transition translation translucent transparency
  transport transportation trap traps travel treasure treasury treatment treaty tree trees trek trend trial triangle tribune
  trick triple trivial troops trophy tropical truck true trust truth try tube tuesday tuition tumble tuna tuning tunnel turbo
  turkey turkish turn tutorial twelve twenty twin two type typed types umbrella under underlining unicode unified union unique
  uniqueness unit united units unity universal universally universe university unix unknown unless unpack unreachable until
  unzip up update updated updates upper us usage use used user username users using utilities utility vacation vaccine valid
  validation valley value valued values valve vanilla variable variables vehicle vehicles vendor venture venue verbose
  verification verify version very veteran veterans via victim victory video view viewer village vim vimtutor vintage vinyl
  violence virtual virus vision visit visitor visitors visual visually vitamin vocational voice void volume volunteer
  volunteers vote voyage vs wage wait walk wall wallet war warehouse warm warn warning warnings warranty was wash washing
  waste watch water waterfall watermark wave wax way we weather web wedding wednesday week weekend weekly weight welcome
  welfare well wellness were west western what wheel when where which while white who whole wholesale whose why wide widgets
  width wildlife window windows wine wing winner wire wireless wish with within without witness woman women wonder wooden wool
  words work worker workers workforce working workout workplace works workshop world worldwide worship worst would wrap
  wrapped wrestling write writer writing written yard year yearly years yellow yes yesterday yet yoga yogurt you your youth
  zebra zero zip zlib zone zoo`]]) for (const w of list.trim().split(/\s+/)) map.set(w, (map.get(w) ?? 0) | bit);
  return map;
});
const fold = (word) => word.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss").replace(/’/g, "'");
// Family names by their shape: O'Brien, McKay, Kowalski, Papadopoulos, Lindqvist.
const LAST_SHAPE = /^(?:[OD]['’]\p{Lu}|(?:Mc|Mac|Fitz|De|Di|Van|Von|Al-|El-)\p{Lu})|(?:[a-z]{2}(?:ski|ska|skaya|wicz|witz|enko|chuk|shvili|opoulos|poulos|idis|akis|escu|eanu|[aeio]v(?:a|)|quist|qvist|strom|gaard|dottir|sson|[nlrt]sen|mann|stein|feld|baum|zadeh|murthy|swamy)|[a-z]{3}[aeiou]?[ndrlm]ez)$/u;
const SYLLABLE = "(?:ji|min|soo|su|seo|hyun|woo|jun|joon|jin|hye|eun|young|yeong|sung|seung|sang|dong|kyung|kyu|tae|jae|hee|yoon|yun|chul|hwan|bo|geun|hyuk|hyo|jeong|jung|joo|ju|ki|kwang|myung|rae|rin|sik|sook|won|yeon|yong|yoo|yu|bin|seok|suk|hoon|hun|gyu|mei|ling|wei|ming|hui|ying|xiao|hsiao|chih|chun|ching|chia|hao|jia|jian|kai|wen|lin|li|shu|fen|fang|hua|lan|ping|rong|shan|ting|xin|yan|yi|zhi|hsin|hung|jen|kuo|pei|shih|tzu|tsung|wing|kit|kin|chi|siu|sze|yin|yuen|hoi|pui|suet|yat|thi|van|anh|duc|huu)";
const SYLLABLES = new RegExp(`^${SYLLABLE}-${SYLLABLE}$`);
const WORD_ENDING = /(?:ings?|[st]ions?|ments?|ness|[ai]bly|ously|fully|i[sz]ed|i[sz]es|i[sz]ing|ified|ifies|ify|ology|ography|ities|ility|ated|ively|[ai]ble)$/;
const ENDING = 32, PINYIN = /^(?:[bpmfdtnlgkhjqxrzcsyw]|[zcs]h)?(?:[aeiou]|ai|ei|ao|ou|an|en|ang|eng|ong|ia|ie|iao|iu|ian|in|iang|ing|ua|uo|uai|ui|uan|un|uang|ue)(?:[bpmdtnljqxy]|zh)ing$/;
function kindOf(word) {
  const w = fold(word);
  let kind = WORDS.get(w) ?? 0;
  if (!kind && SYLLABLES.test(w)) return FIRST; // Ji-woo, Mei-ling
  if (!kind && w.includes("-")) { // Jean-Pierre, Smith-Jones
    const parts = w.split("-");
    if (/-(?:aware|based|like|style|era|only|free|friendly|specific|related|type|led|owned|run|powered|compatible|approved)$/.test(w)) return NOT_PERSON;
    if (WORDS.get(parts[0]) & (FIRST | FIRST_TOO) && !(WORDS.get(parts.at(-1)) & NOT_PERSON)) kind |= FIRST;
    if (WORDS.get(parts.at(-1)) & (LAST | LAST_TOO) || (kind && /-\p{Lu}/u.test(word) && !WORDS.get(parts.at(-1)))) kind |= LAST; // Ben-Ami
  }
  if (!kind && w.length > 5 && !w.includes("-") && WORD_ENDING.test(w) && !PINYIN.test(w)) return NOT_PERSON | ENDING; // Migrating, Subscription
  return LAST_SHAPE.test(word) && word.length > 4 ? kind | LAST : kind;
}
// First names that alone, without a family name, are more often something else.
const NOT_ALONE = new Set("ali ana ava eli lin mei jin jia kai hao rio jan jules julius levi luther malik marco mars moses noah octavia otto raj regis romeo santos seth sherman tyler uche vito wanda abu ada ajax".split(" "));
const ALONE_TOO = new Set("guadalupe ebony carmen paloma dolores consuelo soledad pilar mercedes madison tiffany siena mo nat kip cal cam dom bree brook murphy nash pip tad paddy kitty minnie bud mungo peyton sloan shea sterling chandler bella billy bill cliff clive dale dawn dolly don drew eve faith fay gene glen grace gracie grant hal hank heather holly hope iris ivy jack jay jess jo joy judy kay kit lance lee lily mae mark max mick miles milo ned nick nicky norm pat peggy penny perry piper polly poppy precious quinn randy ray rex rich rie riley rob robin rod ron rose rosemary rowan russ sal shay sid sonny stella sue sunny thea trent trey tucker val vic viv wally wes will winnie woody wren brooke devon".split(" "));
// Known to everybody, so nothing to hide; and firms that carry a person's name.
const PUBLIC = lazily(() => new Set(`
  a.a. milne|a.p.j. abdul kalam|aaron copland|abraham lincoln|abraham maslow|ada lovelace|adam sandler|addison-wesley|
  adolf hitler|agatha christie|akira kurosawa|al capone|al pacino|alan greenspan|alan turing|albert camus|albert einstein|
  alexander fleming|alexander graham bell|alexander mcqueen|alexander pushkin|alexandre dumas|alexandria ocasio-cortez|
  alfred adler|alfred hitchcock|alfred nobel|alfred tennyson|alice liddell|alicia keys|allen ginsberg|amelia earhart|
  amos tversky|amy winehouse|andrew carnegie|andrew wiles|andy jassy|andy warhol|angela merkel|angelina jolie|anna karenina|
  anne boleyn|anne frank|annie leibovitz|ansel adams|anthony albanese|anthony bourdain|antoine de saint-exupery|anton chekhov|
  antonin dvorak|antonio vivaldi|ariana grande|arnold schwarzenegger|arthur c. clarke|arthur conan doyle|arthur schopenhauer|
  aston martin|astrid lindgren|atticus finch|audrey hepburn|ayn rand|b.f. skinner|b.r. ambedkar|babe ruth|barack obama|
  barney stinson|bart simpson|bear grylls|beatrix potter|bella swan|ben affleck|ben bernanke|ben franklin|benito mussolini|
  benjamin britten|benjamin disraeli|benjamin franklin|benjamin netanyahu|benoit mandelbrot|bernhard riemann|bernie madoff|
  bernie sanders|bertrand russell|betty crocker|bilbo baggins|bill clinton|bill gates|billie eilish|blaise pascal|bob cratchit|
  bob dylan|bob marley|bob ross|bonnie parker|boris johnson|boris yeltsin|brad pitt|bram stoker|brendan eich|brene brown|
  brian chesky|brigham young|britney spears|bruce springsteen|bruce wayne|bruno mars|bugs bunny|buster keaton|buzz aldrin|
  c.s. lewis|calvin coolidge|calvin klein|camilla parker bowles|captain ahab|captain cook|captain hook|captain kirk|
  captain morgan|carl friedrich gauss|carl jung|carl linnaeus|carl sagan|carnegie mellon|carrie bradshaw|cary grant|
  charles babbage|charles bukowski|charles darwin|charles de gaulle|charles dickens|charles lindbergh|charles manson|
  charles schwab|charlie brown|charlie bucket|charlie chaplin|charlie munger|charlotte bronte|che guevara|
  chimamanda ngozi adichie|chinua achebe|chris hemsworth|christian dior|christian louboutin|christina aguilera|
  christine lagarde|christopher columbus|christopher hitchens|christopher marlowe|christopher nolan|christopher robin|
  christopher wren|clara barton|clara schumann|clark kent|claude debussy|claude monet|claude shannon|clement attlee|
  clint eastwood|clyde barrow|coco chanel|conan doyle|conan o'brien|conor mcgregor|cormac mccarthy|cornelius vanderbilt|
  cristiano ronaldo|d.h. lawrence|dale carnegie|damien hirst|daniel defoe|daniel kahneman|daniel radcliffe|dante alighieri|
  dario amodei|darth vader|dave grohl|david attenborough|david beckham|david bowie|david fincher|david foster wallace|
  david hilbert|david hockney|david hume|david letterman|david lloyd george|deepak chopra|deepika padukone|demis hassabis|
  dennis ritchie|denzel washington|derek jeter|desmond tutu|diana prince|diego maradona|diego velazquez|dmitri shostakovich|
  dolly parton|don bradman|don delillo|don draper|donald duck|donald knuth|donald trump|donatella versace|dorian gray|
  dorothea lange|dow jones|duke ellington|dustin hoffman|dwayne johnson|dwight eisenhower|dwight schrute|e.m. forster|
  ebenezer scrooge|ed sheeran|eddie bauer|eddie vedder|edgar allan poe|edgar degas|edith wharton|edmund hillary|edsger dijkstra|
  edvard munch|edward elgar|edward jenner|edward snowden|edwin hubble|egon schiele|el greco|eleanor roosevelt|elena ferrante|
  elizabeth arden|elizabeth bennet|ella fitzgerald|ellen degeneres|ellen ripley|elon musk|elton john|elvis presley|emile zola|
  emily bronte|emily dickinson|emma woodhouse|emmanuel macron|emmeline pankhurst|emmy noether|enid blyton|enrico fermi|
  eric cartman|eric clapton|erik satie|ernest hemingway|ernest rutherford|ernest shackleton|erwin schrodinger|estee lauder|
  eugene delacroix|eugene o'neill|evan spiegel|evelyn waugh|ezra pound|f. scott fitzgerald|federico fellini|
  federico garcia lorca|felix mendelssohn|ferdinand magellan|fidel castro|fitzwilliam darcy|florence nightingale|
  floyd mayweather|forrest gump|francis bacon|francis crick|francis drake|francis ford coppola|francisco goya|frank gehry|
  frank lloyd wright|frank sinatra|franklin d. roosevelt|franklin roosevelt|franz kafka|franz liszt|franz schubert|
  fred flintstone|fred perry|freddie mercury|frederic chopin|frederick douglass|frida kahlo|friedrich hayek|friedrich merz|
  friedrich nietzsche|friedrich schiller|frodo baggins|gabriel garcia marquez|galileo galilei|garry kasparov|gary vaynerchuk|
  genghis khan|geoffrey hinton|george bernard shaw|george clooney|george eliot|george gershwin|george orwell|george r.r. martin|
  george soros|george washington|georges braque|georgia o'keeffe|giacomo puccini|gianni versace|giorgia meloni|giorgio armani|
  giuseppe verdi|gordon ramsay|grace hopper|graham greene|grant thornton|greg brockman|gregor mendel|greta gerwig|
  greta thunberg|grigori rasputin|guido van rossum|gustav klimt|gustav mahler|gustave flaubert|guy fawkes|han solo|
  hannah arendt|hans christian andersen|hans zimmer|harley davidson|harley-davidson|harper collins|harper lee|harriet tubman|
  harrison ford|harry potter|harry s. truman|harry styles|haruki murakami|harvey weinstein|hayao miyazaki|heinrich himmler|
  helen keller|helena rubinstein|henri cartier-bresson|henri de toulouse-lautrec|henri matisse|henri poincare|henrik ibsen|
  henry david thoreau|henry ford|herbert hoover|herman melville|hermann hesse|hermione granger|hernan cortes|hieronymus bosch|
  hilary mantel|hillary clinton|ho chi minh|holden caulfield|homer simpson|horatio nelson|huckleberry finn|hugo boss|
  humphrey bogart|hunter s. thompson|ian fleming|ian mcewan|igor stravinsky|ilya sutskever|immanuel kant|indiana jones|
  indira gandhi|ingmar bergman|ingrid bergman|irene adler|isaac asimov|isaac newton|isabel allende|ivan pavlov|j.d. salinger|
  j.k. rowling|j.m.w. turner|j.p. morgan|j.r.r. tolkien|jacinda ardern|jack daniel|jack dorsey|jack kerouac|jack ma|
  jack nicholson|jack nicklaus|jack sparrow|jack wolfskin|jackie chan|jackson pollock|jacques derrida|james bond|james clear|
  james clerk maxwell|james joyce|jan van eyck|jane austen|jane eyre|jane goodall|janet yellen|janis joplin|jay gatsby|jd vance|
  jean piaget|jean-jacques rousseau|jean-luc picard|jean-michel basquiat|jean-paul sartre|jeff bezos|jeffrey dahmer|
  jeffrey epstein|jennifer aniston|jensen huang|jeremy bentham|jerry seinfeld|jesse pinkman|jesus christ|jet li|jim beam|
  jim carrey|jim halpert|jimi hendrix|jimmy carter|jimmy choo|jimmy fallon|jimmy kimmel|jk rowling|jo malone|joan miro|
  joan of arc|joe biden|joe montana|joe rogan|joey tribbiani|johan cruyff|johann sebastian bach|johann wolfgang von goethe|
  johannes brahms|johannes kepler|johannes vermeer|john coltrane|john constable|john d. rockefeller|john deere|john donne|
  john f kennedy|john f. kennedy|john grisham|john hancock|john harvard|john keats|john legend|john lennon|john maynard keynes|
  john mccain|john paul ii|john rawls|john steinbeck|john stuart mill|john von neumann|john wayne gacy|john wilkes booth|
  johnnie walker|johnny depp|johns hopkins|jon snow|jonas salk|jonathan swift|joni mitchell|jorge luis borges|jose cuervo|
  jose mourinho|joseph goebbels|joseph stalin|joseph stiglitz|jp morgan|judge judy|jules verne|julian assange|julius caesar|
  jurgen klopp|justin bieber|justin timberlake|justin trudeau|kamala harris|kanye west|karl benz|karl lagerfeld|karl marx|
  karl popper|kate middleton|kate spade|kate winslet|katharine hepburn|katie ledecky|katy perry|kazuo ishiguro|keanu reeves|
  keir starmer|keith haring|kendall jenner|kendrick lamar|kim jong un|kim jong-un|kim kardashian|king charles|king lear|
  kobe bryant|kofi annan|kublai khan|kurt cobain|kurt godel|kurt vonnegut|kylian mbappe|kylie jenner|lady gaga|lady macbeth|
  langston hughes|lara croft|larry ellison|laura ashley|laura mercier|lebron james|lee harvey oswald|lee kuan yew|leia organa|
  leo tolstoy|leon trotsky|leonard bernstein|leonardo da vinci|leonardo dicaprio|leslie knope|levi strauss|lewis carroll|
  lex luthor|linus torvalds|lionel messi|little richard|lord byron|lou gehrig|louis armstrong|louis pasteur|louis vuitton|
  louisa may alcott|lucian freud|ludwig van beethoven|ludwig wittgenstein|luke skywalker|lyndon johnson|magnus carlsen|
  mahatma gandhi|malala yousafzai|malcolm gladwell|malcolm x|mao zedong|marc andreessen|marc benioff|marc chagall|marc jacobs|
  marcel duchamp|marcel proust|marco polo|marco rubio|marcus aurelius|margaret atwood|margaret thatcher|marge simpson|
  margot robbie|mariah carey|marie antoinette|marie curie|marie kondo|marilyn monroe|mark rothko|mark twain|mark zuckerberg|
  marlon brando|martha stewart|martin heidegger|martin luther|martin luther king|martin scorsese|marty mcfly|marvin gaye|
  mary jane watson|mary poppins|mary shelley|matilda wormwood|matt damon|maurice ravel|max planck|max verstappen|maya angelou|
  mbappe|megan thee stallion|meghan markle|melania trump|mercedes-benz|merrill lynch|meryl streep|michael bloomberg|
  michael corleone|michael faraday|michael jackson|michael kors|michael schumacher|michel foucault|michelle obama|mick jagger|
  mickey mouse|miguel de cervantes|mike pence|mikhail bulgakov|mikhail gorbachev|milton friedman|mira murati|mister rogers|
  mitt romney|mo farah|monica geller|monte carlo|morgan freeman|morgan stanley|mother teresa|muhammad ali|mukesh ambani|
  nancy pelosi|naomi osaka|napoleon bonaparte|narendra modi|natalie portman|nathaniel hawthorne|ned stark|neil armstrong|
  neil degrasse tyson|neil gaiman|nelson mandela|neville chamberlain|niccolo machiavelli|nicki minaj|nicolas cage|niels bohr|
  nigel farage|nigella lawson|nikola tesla|nina simone|noam chomsky|novak djokovic|o.j. simpson|obi-wan kenobi|olaf scholz|
  oliver cromwell|oliver twist|olivia rodrigo|oprah winfrey|orson welles|orville wright|oscar mayer|oscar wilde|oskar schindler|
  otto von bismarck|pablo escobar|pablo neruda|pablo picasso|pam beesly|paris hilton|patrick mahomes|paul cezanne|paul gauguin|
  paul klee|paul krugman|paul mccartney|paulo coelho|percy bysshe shelley|percy shelley|peter drucker|peter pan|peter parker|
  peter paul rubens|peter rabbit|peter thiel|peyton manning|philip glass|philip k. dick|philip pullman|phoebe buffay|
  pierre curie|pierre de fermat|pierre-auguste renoir|prince andrew|prince charles|prince harry|prince philip|prince william|
  princess diana|priyanka chopra|queen elizabeth|queen victoria|quentin tarantino|rafael nadal|ralph lauren|ralph waldo emerson|
  ray bradbury|ray dalio|ray kroc|recep tayyip erdogan|reed hastings|reid hoffman|rene descartes|rene magritte|richard branson|
  richard dawkins|richard feynman|richard nixon|richard strauss|richard wagner|rick riordan|ridley scott|ringo starr|
  rishi sunak|roald dahl|robert de niro|robert downey jr|robert e. lee|robert f. kennedy|robert falcon scott|robert frost|
  robert louis stevenson|robert oppenheimer|robert schumann|robin hood|rocky balboa|roger federer|roger taney|ron desantis|
  ron weasley|ronald mcdonald|ronald reagan|rory mcilroy|rosa parks|rosalind franklin|roy lichtenstein|rudolf diesel|
  rupert grint|rupert murdoch|ruth bader ginsburg|ryan gosling|sachin tendulkar|sally ride|salman rushdie|salvador dali|
  sam altman|sam bankman-fried|sam walton|samuel beckett|samuel l. jackson|samuel morse|samuel taylor coleridge|sandra bullock|
  sandro botticelli|santa claus|sara lee|satya nadella|saul bellow|saul goodman|scarlett johansson|scout finch|seamus heaney|
  selena gomez|serena williams|sergei prokofiev|sergei rachmaninoff|sergey brin|seth godin|severus snape|shah jahan|
  shah rukh khan|shaquille o'neal|sheldon cooper|sherlock holmes|sheryl sandberg|shirley temple|sidney crosby|sigmund freud|
  simon bolivar|simon schuster|simon sinek|simone biles|simone de beauvoir|sofia coppola|soren kierkegaard|stanley kubrick|
  stella artois|steph curry|stephen colbert|stephen hawking|stephen king|stephenie meyer|steve ballmer|steve irwin|steve jobs|
  steve wozniak|steven pinker|steven spielberg|stevie wonder|sun tzu|sundar pichai|susan b. anthony|sylvester stallone|
  sylvia plath|t.s. eliot|taylor swift|ted baker|ted bundy|ted cruz|ted lasso|teddy roosevelt|tennessee williams|
  terry pratchett|theodore roosevelt|thom yorke|thomas aquinas|thomas cromwell|thomas edison|thomas hobbes|thomas jefferson|
  thomas piketty|thomas pynchon|tiffany co|tiger woods|tim berners-lee|tim cook|tim ferriss|tim hortons|tim walz|tiny tim|
  tom cruise|tom hanks|tommy hilfiger|toni morrison|tony blair|tony robbins|tony soprano|tony stark|tory burch|travis kalanick|
  truman burbank|truman capote|tucker carlson|tyler durden|ulysses grant|umberto eco|ursula k. le guin|ursula von der leyen|
  usain bolt|valentina tereshkova|vasco da gama|venus williams|vera wang|victor frankenstein|victor hugo|vincent van gogh|
  virat kohli|virginia woolf|vito corleone|vivienne westwood|vladimir lenin|vladimir nabokov|vladimir putin|volodymyr zelensky|
  volodymyr zelenskyy|w.b. yeats|walt disney|walt whitman|walter gropius|walter raleigh|warren buffett|wayne gretzky|
  wayne rooney|werner heisenberg|wes anderson|whitney houston|wilbur wright|william blake|william faulkner|william golding|
  william shakespeare|william wordsworth|willy wonka|winston churchill|wole soyinka|wolfgang amadeus mozart|woodrow wilson|
  woody allen|wyatt earp|xi jinping|yann lecun|yuri gagarin|yuval noah harari|yves saint laurent|zaha hadid|zora neale hurston`.trim().split(/\s*\|\s*/).flatMap((n) => [n, n.replace(/ (?:de la|van der|von|van|de|da|del|di|la|le|du|the|bin) /g, " ")])));
// As well known, but many people are called so: left readable only where the text asks about the famous one.
const PUBLIC_TOO = lazily(() => new Set(`
  adam smith|alan sugar|alex ferguson|alexander hamilton|alice munro|alice walker|andrew jackson|andrew ng|andy murray|
  anne hathaway|arthur miller|barry allen|ben horowitz|benedict arnold|betsy ross|billy graham|billy joel|bobby fischer|
  bruce banner|bruce lee|carl icahn|carl lewis|carl rogers|charlie parker|chelsea manning|chris evans|chuck berry|
  colleen hoover|daisy buchanan|dan brown|daniel boone|danielle steel|david cameron|david copperfield|david lynch|david ricardo|
  dean martin|diana ross|diana spencer|diego rivera|douglas adams|eddie murphy|edward cullen|edward hopper|edward rochester|
  elizabeth holmes|elizabeth taylor|emma stone|emma watson|eric schmidt|frank herbert|george bush|george eastman|
  george harrison|george lucas|gerald ford|gordon brown|grace kelly|harry kane|harry truman|henry james|howard hughes|
  hugo chavez|jack london|jackie robinson|jacob black|james baldwin|james brown|james cameron|james cook|james dean|james dyson|
  james gosling|james kirk|james madison|james patterson|james watson|jamie oliver|jane bennet|jane seymour|janet jackson|
  jennifer lawrence|jerome powell|jesse james|jesse owens|jim morrison|john adams|john cage|john calvin|john lewis|john locke|
  john major|john milton|john oliver|john watson|john wayne|john wick|john williams|johnny cash|jon stewart|jordan peterson|
  joseph smith|judith butler|julia roberts|katherine johnson|keith richards|ken thompson|kevin durant|lance armstrong|
  larry bird|larry page|leonard cohen|lewis hamilton|lisa simpson|lisa su|lois lane|margaret hamilton|mark carney|martha graham|
  mary berry|michael jordan|michael phelps|michael porter|michael scott|mike tyson|miles davis|mohamed salah|neil young|
  nick carraway|nora roberts|norman bates|norman foster|paul allen|paul graham|paul revere|pedro sanchez|percy jackson|
  peter griffin|phil collins|philip roth|rachel carson|rachel green|ralph ellison|ray charles|raymond chandler|robert browning|
  robert scott|robin williams|ron swanson|ross geller|ryan reynolds|sam harris|sam smith|sarah connor|stephen covey|
  stephen crane|stephen curry|steve rogers|suzanne collins|ted hughes|ted mosby|theresa may|thomas hardy|thomas kuhn|
  thomas mann|thomas more|tim burton|tina turner|tom brady|tom buchanan|tom sawyer|travis scott|trevor noah|walter white|
  will smith|willie nelson|winston smith`.trim().split(/\s*\|\s*/)));
const PUBLIC_FIRST = lazily(() => new Set([...PUBLIC.all(), ...PUBLIC_TOO.all()].map((n) => n.split(" ")[0])));
const ABOUT_THE_FAMOUS = /(?<!\p{L})(?:who (?:is|was|were|wrote|painted|directed|invented|discovered|played|sang|founded)|tell me about|biograph\p{L}*|life of|works? of|quotes?|novels?|poems?|poetry|songs?|singers?|albums?|films?|movies?|actors?|actress|plays|character|theor(?:y|ies|em)|philosoph\p{L}*|paintings?|painters?|history|historical|historians?|famous|was born|born in|centur(?:y|ies)|style of|written by|directed by|president|prime minister|composers?|novelists?|poets?|economists?|scientists?|ideas of|wealth of nations|speech(?:es)?|compared? (?:to|with)|influenced?)(?!\p{L})/iu;
// After a name, these make a place, a firm or a prize of it.
const OF_A_NAME = /^ (?:(?:\p{Lu}[\p{L}'’.-]+|and|&) ){0,2}?(?:University|College|School|Academy|Elementary|Hospital|Clinic|Cent(?:er|re)|Institute|Foundation|Trust|Museum|Gallery|Library|Airport|Station|Street|St|Road|Rd|Avenue|Ave|Lane|Drive|Way|Court|Place|Boulevard|Blvd|Highway|Square|Park|Gardens?|Stadium|Arena|Theat(?:er|re)|Hall|Bridge|Building|Tower|Hotel|Inn|Church|Cathedral|Chapel|Prize|Awards?|Medal|Cup|Trophy|Act|Theorem|Algorithm|Syndrome|Disease|Principle|Effect|Law|Day|Parade|Inc|LLC|Ltd|LLP|PLC|Plc|GmbH|Corp|Corporation|Company|Co|Group|Holdings|Bank|Stores?|Winery|Vineyards?|Brewery|Press|Records|Pictures|Studios?|Motors|Airlines|Collection|Island|Islands|Lake|River|Bay|Beach|Falls|Valley|County|City|Town|Township|Village|Memorial|Monument|Estate|Properties|Partners|Associates|Consulting|Solutions|Services|Industries|Technologies|Software|Systems|CI|Cloud|Telescope)(?!\p{L})/u;
const BEFORE_A_PLACE = /(?<!\p{L})(?:San|Santa|Santo|S[aã]o|St\.?|Saint|Ste\.?|Port|Fort|Ft\.?|Mount|Mt\.?|Lake|Cape|King|Queen|Prince|Princess|Pope|Emperor|Empress|Hurricane|Storm|Cyclone|Typhoon|Los|Las|El|Puerto|Isla|Villa|Casa|Notre|Sir|Operation|Camp|Rio|New|North|South|East|West) $/u;
const TITLES = "(?:Miss|Mx|Sir|Rev|Reverend|Father|Pastor|Rabbi|Imam|Officer|Detective|Nurse|Coach|Professor|Judge|Justice|Sergeant|Sgt|Captain|Capt|Lieutenant|Lt|Colonel|Col|Corporal|Inspector|Constable|Principal|Headteacher|Senator|Councillor|Cllr|PC|DC|DS|DI|WPC|PCSO|Aunt|Aunty|Auntie|Uncle|Nana|Nanna|Nan|Gran|Granny|Grandma|Grandpa|Grandad|Granddad|Cousin|Ofc|Det|Insp|Cousin|Attorney|Chef|Agent)";
// Those a text calls by what they are to somebody: my wife Linda, the receptionist, Tina.
const RELATIVE = "(?:wife|husband|son|daughter|brother|sister|mother|father|mom|mum|dad|boss|manager|supervisor|colleague|co-?worker|teammate|friend|girlfriend|boyfriend|partner|fianc[eé]e?|neighbou?r|roommate|flatmate|housemate|assistant|receptionist|secretary|uncle|aunt|auntie|cousin|niece|nephew|grandson|granddaughter|grandmother|grandfather|grandma|grandpa|nan|landlord|landlady|tenant|client|customer|patient|teacher|tutor|coach|doctor|dentist|nurse|therapist|lawyer|solicitor|accountant|plumber|electrician|nanny|babysitter|baby|toddler|kid|child|twin|ex|ex-wife|ex-husband|intern|developer|designer|engineer|recruiter|agent|contact|dog|cat|named|called)";
const SAYS = "(?:said|says|told|asked|asks|wrote|writes|replied|replies|mentioned|emailed|texted|phoned|called|suggested|explained|confirmed|agreed|promised|complained|insisted|thinks|thought|wants|wanted|knows|knew|felt|forgot|joined|resigned|apologi[sz]ed|noticed|reported|wondered|hopes|needs|prefers|lives|works)";
const ANOTHER_THING = /(?<!\p{L})(?:the|a|an|this|that|these|those|each|every|any|no|your|our|its|new|of|click|press|select|choose|tap|hit|use|using|see|open|option|button|called|named|version|in|on|per|via) $/iu;
const LOWER_WORDS = new Set("angel bob brad carol dexter donna ebony emma felicity gale gene harry jake jasper jay jean jenny jerry jimmy joe josh john ken laurel lucy marc marco maria mercy mick mike molly myrtle nelson noel otto peter rick robin roger ross sally sander serge sienna tammy ted terry toby tom tommy viola wade walter ali ana ava ben eli hao jan jia jin kai lin ling mei uche linda rosa clara claire pierre marina gloria bruno leon julia martin santos salvador regis romain romeo jules marin ina ines ora elif uri cyrus barb curt vera taro tara tali samara angelica capucine clemence derrick maud mina rie saki karma tien tilly dixie kiki rania zander homer harmony misty candy crystal cherry jade pearl daisy lily violet iris ivy olive dane dino caron maxima minima sofia roma santa".split(" "));
const PARTICLE = "(?:van|von|de|da|del|della|di|du|dos|das|la|le|el|al|bin|bint|ibn|ter|ten|der|den|y|e)";

// Is this text English? "": it has no small words to tell by, as in a list or a table.
function language(text) {
  const part = text.slice(0, 20_000), count = (re) => (part.match(re) ?? []).length;
  const edge = "(?<![\\p{L}\\p{N}.@/_'’-])", tail = "(?![\\p{L}\\p{N}@/_'’-]|\\.\\p{L})";
  const english = count(new RegExp(`${edge}(?:the|and|of|you|your|this|that|have|has|from|please|my|they|she|he|his|our|thanks|thx|with|are|for|it|it's|is|to|we|not|will|be|about|by|at|im|i'm|was|but|can)${tail}`, "giu"));
  const other = count(new RegExp(`${edge}(?:der|das|und|ist|nicht|für|mit|auf|eine?|einen|dem|den|ich|wir|sie|zu|von|le|les|des|une|est|pour|dans|que|qui|avec|vous|nous|et|au|el|los|las|una|para|con|por|del|se|não|uma|com|dos|em|você|il|di|per|non|che|sono|het|een|voor|niet|och|att|som|det|og|på|nie|jest|się|na|bir|ve|yang|dan|untuk|của|và|là|bitte|sind|wird|werden|haben|einem|einer|nach|oder|wenn|auch|bei|zum|zur|vom|sehr|como|más|pero|sobre|está|este|esta|sus|muy|quisiera|é|são|foi|pela|pelo|mais|mas|seu|sua|gostaria|ao|je|elle|du|sur|sont|avez|votre|notre|cette|à|aux|ce|ne|pas|gli|della|dei|alla|nel|questo|anche|vorrei|più|un|uw|bij|wordt|naar|deze|zijn|ook|aan|jag|är|inte|vill|jeg|ikke|kan|proszę|dla|oraz|için|bu|ile|istiyorum|saya|ke|dari|ini|itu|akan|pada|dengan|tidak|tôi|đến|từ|một|các|trong|ang|ng|sa|mga|po)${tail}`, "gu"));
  return other > 1 && other > english ? "other" : english ? "en" : "";
}

const CAPITALISED = "(?:[ODLd]['’])?\\p{Lu}[\\p{L}\\p{M}]*(?:-\\p{L}[\\p{L}\\p{M}]*)*(?:['’]\\p{Lu}[\\p{L}\\p{M}]+)?";
const NEXT_WORD = `(?: (?:${PARTICLE} ){0,2}(?:(?:\\p{Lu}\\.)+|${CAPITALISED}))`;
const FEW_WORDS = `(?:(?:\\p{Lu}\\.)+ )?${CAPITALISED}${NEXT_WORD}{0,4}`;
const TWO_WORDS = `(?:(?:\\p{Lu}\\.)+ )?${CAPITALISED}${NEXT_WORD}{1,3}`;
const anyCase = (list) => list.replace(/(^|\||\(\?:)(\p{Ll})/gu, (_, before, letter) => `${before}[${letter.toUpperCase()}${letter}]`);
const TIME = "\\d{1,2}:\\d{2}(?::\\d{2})?(?: ?[AaPp]\\.?[Mm]\\.?)?", DATE = "\\d{1,4}[/.-]\\d{1,2}(?:[/.-]\\d{1,4})?";
const KIN = "wife|husband|son|daughter|brother|sister|mother|father|mom|mum|dad|uncle|aunt|aunty|auntie|cousin|niece|nephew|grandson|granddaughter|grandmother|grandfather|grandma|grandpa|girlfriend|boyfriend|flatmate|roommate|housemate|partner|fiancé|fiancée|fiance|fiancee";
/*
 * Places in a text where a person stands, whatever the name is; the first group holds the name, or a list of names (list).
 * sure: nobody else can stand there, so any two words with a capital are a name. one: a single unknown word is a name as well.
 * again: only when the same words stand in such a place twice, or when they look like a name.
 */
const PERSON_PLACES = [
  // Jane Cooper <jane@…>
  { re: pattern(`(?<![\\p{L}\\p{N}])(${TWO_WORDS})["”]? ?<[^<>@\\s]{1,64}@[^<>@\\s]{3,}>`, "dgu"), sure: true, mail: true },
  // Attendees: …, "author": "…"
  { re: pattern(`(?<![\\p{L}-])(?:${anyCase("attendees?|participants?|present|absent|apologies|guests?|invitees?|panell?ists?|speakers?|presenters?|interviewers?|interviewees?|candidates?|witness(?:es)?|passengers?|travell?ers?|occupants?|drivers?|teachers?|tutor|coach|parents?|guardians?|child(?:ren)?|pupil|spouse|next of kin|emergency contact|beneficiar(?:y|ies)|payee|pay to|account ?holder|card ?holder|executor|trustee|plaintiff|defendant|claimant|respondent|petitioner|complainant|victim|suspect|physician|doctor|surgeon|nurse|therapist|signed(?: by)?|signature|signatory|(?:prepared|reviewed|approved|submitted|reported|requested|written|completed|taken|recorded|created) by|assignee|reporter|adjuster(?: assigned)?|resident|occupier|nanny|insured|caller|recipient|tenants?|landlord|patient|employee|student|applicant|bride|groom")})["']?(?: \\([^()\\n]{1,20}\\))?[ \\t]*[:=][ \\t]*["']?([^\\n"]{2,240})`, "dgu"), sure: true, list: true },
  { re: pattern(`(?<![\\p{L}-])(?:${anyCase("hosts?|organi[sz]ers?|facilitator|owner|manager|supervisor|representative|agent|who|with|cc|bcc|from|to|sender|(?:bill|ship|sold|deliver|mail)(?:ing|ed)? to|assigned to|consignee|shipper|addressee|partner|author|officer|provider|contacts?|members?|team|staff|chair|cast|crew|lead|leads")}|CC|BCC)["']?(?: \\([^()\\n]{1,20}\\))?[ \\t]*[:=][ \\t]*["']?([^\\n"]{2,240})`, "dgu"), list: true },
  // {"first": "Aoife", "last": "Ní Bhriain"}
  { re: pattern(`["'](?:first|last|given|family|middle|maiden|sur)(?:[ _-]?name)?["'][ \\t]*[:=][ \\t]*["'](${FEW_WORDS})["']`, "dgu"), sure: true, one: true },
  // [12/03/2026, 14:22] Jane Cooper: …, 00:01:23 Jane Cooper: …
  { re: pattern(`^[ \\t]*(?:\\[[^\\]\\n]{4,30}\\]|${DATE},? ${TIME}(?: ?[-–])?|${TIME})[ \\t]+(${FEW_WORDS})(?: \\([^()\\n]{1,20}\\))?:`, "dgmu"), again: true },
  // Jane Cooper  10:32 AM
  { re: pattern(`^[ \\t]*(${FEW_WORDS})(?: \\([^()\\n]{1,20}\\))?(?:,? \\[?|[ \\t]+\\[?|[ \\t]*[—–-][ \\t]*)(?:(?:Today|Yesterday|today|yesterday)(?: at)? ?)?(?:${DATE},? )?${TIME}\\]?[ \\t]*:?[ \\t]*\\r?$`, "dgmu"), again: true },
  // Jane Cooper (she/her)
  { re: pattern(`(?<![\\p{L}\\p{N}])(${FEW_WORDS}) \\((?:she|he|they)/`, "dgu"), sure: true, one: true },
  // Jane Cooper, residing at … ("Tenant")
  { re: pattern(`(?<![\\p{L}\\p{N}])(${TWO_WORDS})(?:, [^()\\n]{5,120}?)? \\((?:(?:the|hereinafter|referred to as|together)[^()"“\\n]{0,40})?["“'‘](?:the )?(?:Landlord|Tenant|Buyer|Seller|Lessor|Lessee|Borrower|Lender|Employee|Contractor|Consultant|Client|Licensor|Licensee|Owner|Guarantor|Purchaser|Vendor|Executive|Freelancer|Artist|Author|Grantor|Grantee|Trustee|Donor|Investor|Founder|Party|Discloser|Recipient|Resident|Occupant|Agent|Principal|LANDLORD|TENANT|BUYER|SELLER)s?["”'’]\\)`, "dgu"), sure: true },
  // I'm Priya Raman from …, this is Jane Cooper calling
  { re: pattern(`(?<!\\p{L})(?:I(?:['’]m| am)|i['’]?m|[Tt]his is|[Ii]t(?:['’]s| is)|[Mm]y name(?:['’]?s| is)|[Nn]ame is|[Cc]all me|(?:guy|man|woman|person|lady|gentleman|girl|boy|bloke|kid|child|baby|colleague|friend|client|customer|agent|someone|somebody|student|patient|neighbou?r|engineer|driver)(?: \\p{Ll}+){0,2}(?:,)? (?:named|called)) (${FEW_WORDS})(?= (?:from|at|with|here|and|calling|speaking|again|over|in|the|writing|reaching|your|who|to|for|on|a)(?!\\p{L})|\\s*[,.!;:?)—–-]|\\s*$)`, "dgmu"), start: true },
  // my wife Linda, the receptionist, Tina,
  { re: pattern(`(?<!\\p{L})(?:(?:[Mm]y|[Hh]is|[Hh]er|[Oo]ur|[Tt]heir|[Yy]our|[Tt]he|[Aa]n?)(?: \\p{Ll}[\\p{L}-]+){0,2}? ${RELATIVE}|(?:old|former|new|ex-?) ?${RELATIVE}|${KIN}|(?:[Aa]gency )?[Nn]urse|(?:[Tt]he |[Aa] )?[Ww]itness),? (${FEW_WORDS})(?![\\p{L}\\p{N}@])`, "dgu"), start: true, one: true },
  // it was Xiu Ying Lam who seconded the motion
  { re: pattern(`(?<![\\p{L}\\p{N}])(${TWO_WORDS}),? who(?:se|m|['’]s|['’]d|['’]ll)?(?!\\p{L})`, "dgu"), start: true },
  // a table under the name Mbeki-Hartley
  { re: pattern(`(?<!\\p{L})(?:under|in) the name(?: of)?:? ["“']?(${FEW_WORDS})(?![\\p{L}\\p{N}@])`, "dgu"), sure: true, one: true },
  // TODO(hamish): …
  { re: /(?<![\p{L}\p{N}_])(?:TODO|FIXME|XXX|HACK|BUG)\(@?(\p{L}[\p{L}._-]{1,30})\)/dgu, whole: true, noWord: true },
  // the Whitmore file
  { re: /(?<!\p{L})[Tt]he (\p{Lu}[\p{L}'’-]+)(?= (?:files?|matter|family|household|residence|wedding|funeral|kids|children|boys|girls|twins|account|contract|invoice|claim|application|interview|complaint|appointment|baby|brothers|sisters|couple)(?!\p{L}))/dgu, sure: true, last: true },
  // John Smith, 42, lives …
  { re: pattern(`(?<![\\p{L}\\p{N}])(${TWO_WORDS}),? (?:\\(\\d{1,2}\\)|\\d{1,2},|aged? \\d{1,3}|born (?:on |in )?\\d)`, "dgu") },
  // WHITFIELD/JAMES MR
  { re: /(?<![\p{L}\p{N}/])(\p{Lu}{2,}\/\p{Lu}{2,}(?: \p{Lu}{2,})?) ?(?:MR|MRS|MS|MISS|MSTR|CHD|INF)(?!\p{L})/dgu, whole: true },
  { re: /(?<![\p{L}\p{N}])(?:MR|MRS|MISS)\.? (\p{Lu}[\p{Lu}'’-]+(?: \p{Lu}[\p{Lu}'’-]+){0,2})(?!\p{L})/dgu, whole: true },
  // Thx, Paula — Regards, then an empty line, then the name
  { re: pattern(`(?:^|[.!?)] +|\\n)[ \\t>]*(?:Thx|Thanks|Thank you|Cheers|Best|Regards|Love|Sincerely|Yours|Respectfully|Warmly|xx?|Ta|TIA|(?:Kind|Best|Warm|Kindest|Warmest) regards|(?:Many|With) thanks|All the best|Best wishes|Take care|Talk soon|Speak soon|See you(?: soon| then)?)[,.!]*[ \\t]*(?:\\r?\\n[ \\t>]*){0,3}[—–-]{0,2} ?(${FEW_WORDS})[ \\t]*\\.?[ \\t]*(?=\\r?$|[,|]|\\n)`, "dgmu"), start: true },
  { re: pattern(`(?:^|\\n)[ \\t>]*[—–-]{1,2} ?(${FEW_WORDS})[ \\t]*(?=\\r?$|\\n)`, "dgmu"), known: true },
  // Hi Tom and Grace, — Morning Sarah,
  { re: pattern(`^[ \\t>"“]*(?:(?:Hi|Hello|Hey|Dear|Hiya|Yo|Good (?:morning|afternoon|evening|day)|Morning|Afternoon|Evening|Greetings|Welcome|Thanks|Thank you|Sorry|Congrats|Congratulations|Happy birthday)(?: again| back)?,? (?:both |all )?@?)(${FEW_WORDS}(?:(?:, | and | & |, and )${FEW_WORDS}){0,4})(?=[ \\t]*(?:[,!:.?—–-]|\\r?$))`, "dgmu"), list: true },
];
const TITLED = pattern(`(?<!\\p{L})(${TITLES})\\.? (${FEW_WORDS})`, "dgu");
// First names that are places or brands: a word after them says nothing.
const PLACES_TOO = new Set("alexa armani asia augusta bristol cartier chanel darwin delta elle hamilton hilton hobart kia kingston kobe liberty orion raleigh royce siena trenton unity vesta webster burton foster forest newton adelaide aspen austin asia berlin boston brooklyn carolina charlotte chase chelsea china dakota dallas denver devon florence geneva georgia houston india indiana israel jordan kenya lincoln london lourdes madison mercedes milan montana orlando paris penguin phoenix prince princess princeton regina ruby sahara santiago savannah sharp sienna sofia stirling summer sydney tesla tiffany trinity valencia venice verona victoria vienna virginia winter".split(" "));
const SURE_TITLE = /^(?:Miss|Mx|Officer|Detective|PC|DC|DS|DI|WPC|PCSO|Sgt|Sergeant|Constable|Rev|Reverend|Pastor|Nurse|Judge)$/, NOT_AFTER_MISS = /^(?:America|Universe|World|Piggy|Saigon|Marple|Havisham|Moneypenny|USA|Kitty|Dior|Teen|Gamer|Dredd|Mark|II+|Mode|Power|Trinchbull|Trunchbull|Honey)$/;
const KIN_TITLE = /^(?:Aunt|Uncle|Nan|Gran|Cousin|Auntie)/;
const LOWER_SAYS = pattern(`(?<![\\p{L}\\p{N}'’-])(?:(\\p{L}+) )?(\\p{Ll}{2,}),? ${SAYS}(?!\\p{L})`, "dgu");
const THE_FAMILY = /(?<!\p{L})[Tt]he (\p{Lu}[\p{L}'’]{3,}s)(?![\p{L}'’-]| \p{Lu})/dgu;
const NOBODY = /^(?:god|heaven|christmas|easter|ok|fine|good|great|sorry|sure|yes|no|american|british|canadian|australian|irish|english|scottish|welsh|french|german|spanish|italian|chinese|indian|japanese|korean|mexican|brazilian|dutch|polish|russian|turkish|swedish|african|asian|european|jewish|muslim|catholic|christian|hindu|buddhist|sikh|gay|deaf|team|microsoft|google|amazon|apple|facebook|netflix|chatgpt|openai|tesla|excel|word|python|java|javascript|windows|linux|mac|iphone|android|claude|gemini|siri|alexa|cortana|copilot|jenkins|bard|grok|kimi|qwen|dola|deepseek|perplexity|mistral|llama|mom|mum|mummy|mommy|dad|daddy|grandma|grandpa|granny|nan|nana|santa|jesus|sir|madam|ma'am)$/i;
const PAIRS = /(?<!\p{L})(?:Allen (?:keys?|wrench(?:es)?|bolts?|screws?|heads?)|Stanley (?:kni(?:fe|ves)|cups?)|Phillips (?:screw\p{L}*|heads?)|Victoria [Ss]ponge|Caesar (?:salads?|dressing)|Granny Smith|Earl Grey|Jack Russell|Tommy guns?|Brent [Cc]rude|Tom Yum|Tom [Kk]ha|Bloody Mary|Virgin Mary|Dr\.? Martens|Ben (?:&|and) Jerry|Tom (?:&|and) Jerry|Tiffany (?:&|and) Co|Romeo (?:&|and) Juliet|Adam and Eve|Bonnie (?:&|and) Clyde|Thelma (?:&|and) Louise|Hansel and Gretel|Alice in Wonderland|Simon (?:&|and) Garfunkel|Simon says|Peter Rabbit|Uncle Sam|Uncle Ben|Aunt Jemima|Murphy['’]s [Ll]aw|Moore['’]s [Ll]aw|Bob['’]s your uncle|Arthur['’]s Seat|Lloyd['’]s of London|Trader Joe['’]s|Papa John['’]s|Adam['’]s [Aa]pple|Ernst (?:&|and) Young|Baskin[ -]Robbins|Baker McKenzie|Clifford Chance|Booz Allen|Lockheed Martin|Alfa Romeo|Mary Kay|Alice Springs|Glen Coe|Ben Nevis|Fern Gully|Pchum Ben|(?:King|Queen|Prince|Princess|Lord|Lady|Saint|Mother|Captain) \p{Lu}\p{L}+ [IVX]+|\p{Lu}\p{L}+ the (?:Great|Terrible|Pooh|Conqueror|Ripper|Kid|Baptist|Magnificent|Elder|Younger|Confessor|Unready|Impaler|Builder|Tank|Explorer|Grouch|Bear|Rapper)|\p{Lu}\p{L}+ of (?:Arc|Assisi|Troy|Arabia|Cleves|Aragon|Aquitaine|Nazareth|Alexandria|Syracuse|Tarsus|Avon|Green Gables|Loxley|Gaunt|Canterbury|Wales|Hastings)|Dawn (?:to|till) [Dd]usk|Jack of all trades|Average Joe|Father Christmas|Sister Act|Captain America)(?!\p{L})/gu;
const IS_NEXT = /^(?:['’]s)? (?:is|was|has|had|will|can|could|would|should|isn['’]t|wasn['’]t|hasn['’]t|hadn['’]t|won['’]t|didn['’]t|doesn['’]t|did|does)(?!\p{L})/u;
const SAYS_NEXT = pattern(`^,? ${SAYS}(?!\\p{L})`, "u");
const GOES_ON = pattern(`^(?:['’](?:s|ll|d))?(?:\\s*(?:$|[,.;:!?)\\]…—–"”/])|\\s+(?:and|or|to|is|was|has|had|will|can|can['’]t|could|would|should|did|didn['’]t|does|doesn['’]t|won['’]t|isn['’]t|wasn['’]t|hasn['’]t|also|just|still|already|never|always|then|in|on|at|from|about|if|that|who|when|for|with|by|next|today|tomorrow|tonight|yesterday|again|back|over|up|out|soon|later|first|instead|too|because|but|so|went|came|got|took|gave|made|left|sent|${SAYS.slice(3, -1)})(?!\\p{L}))`, "u");
const CALLED = /(?<!\p{L})(?:told|ask|asks|asked|tell|tells|met|call|called|email|emailed|text|texted|thank|thanks|cc|ping|pinged|remind|reminded|invite|invited|hi|hey|hello|dear|miss|visit(?:ing)? with|spoke (?:to|with)|talk(?:ed|ing)? (?:to|with)|chat(?:ted)? with|meeting with|copy(?:ing)?|cc['’]d|loop(?:ed|ing)? in|w\/)[ ,]+$/iu;
const PARTICLES = pattern(`^ (?:${PARTICLE} ){1,3}$`, "u");
// The beginning of a line in a list of people: "Summer - absent 6 days".
const HEAD_BEFORE = /(?:^|\n)[ \t>]*(?:[•*–-] |\d{1,3}[.)] )?$/, HEAD_AFTER = /^(?: \([^()\n]*\))?(?::| [–—-] )/;
const NICKNAME = /^ ["“'‘(]\p{L}{2,12}["”'’)] $/u;
const NO_WORD_BEFORE = /[\p{L}\p{N}_#$%&/\\.~+^-]/u;

const TITLE_WORD = new Set("Olá Hola Oi Ciao Hello Hi Hey Dear Hiya Yo Morning Thanks Cheers Regards Subject Re Fwd Mr Mrs Ms Miss Mx Dr Prof Professor Sir Dame Lord Lady PC DC DS DI WPC PCSO Sgt Sergeant Officer Detective Constable Inspector Insp Judge Justice Rev Reverend Pastor Rabbi Imam Father Coach Nurse Captain Capt Lieutenant Lt Colonel Col Corporal Cpl Major Maj Aunt Auntie Aunty Uncle Nana Nanna Grandma Grandpa Granny Gran Grandad Granddad Cousin CEO CFO CTO COO VP".split(" "));
// The words with a capital, put together as they follow each other: "Hi Greg, the tenant (Olivia Martin)" has [Hi, Greg] and [Olivia, Martin].
const TWO_INITIALS = /^(?:[ABCDJKLMPRT]J|[JM]D|J[BCKPRTW]|KC|MK|RK|SK|TK|VK|AK)$/; // DJ Kessler
function capitalWords(text) {
  const runs = [];
  let last = null;
  for (const m of text.matchAll(new RegExp(`(?:\\p{Lu}\\.)+(?!\\p{L})|${CAPITALISED}`, "gu"))) {
    if (m[0] === "St" && last?.kind & (FIRST | FIRST_TOO) && last.end + 1 === m.index && /^\.? \p{Lu}\p{Ll}/u.test(text.slice(m.index + 2, m.index + 6))) continue; // Meghan St. Clair
    if (TITLE_WORD.has(m[0])) { last = null; continue; }
    const start = m.index, end = start + m[0].length, before = text[start - 1], next = text[end], after = text[end + 1] ?? "";
    if ((before && (NO_WORD_BEFORE.test(before) || (before === "@" && /\S/.test(text[start - 2] ?? " "))))
      || (next && (/[\p{L}\p{N}_@\\]/u.test(next) || (/[.:/=(-]/.test(next) && /[\p{L}\p{N}:_/(]/u.test(after) && !(next === "/" && /\p{Lu}/u.test(after)))))) { last = null; continue; }
    if (last && start === last.end + 2 && NICKNAME.test(` ${text[start - 1]}${m[0]}${next ?? ""} `) && /^ \p{Lu}/u.test(text.slice(end + 1, end + 3))) continue; // Chris "Binky" Williams
    const initial = m[0].length === 1 || m[0].endsWith(".") || TWO_INITIALS.test(m[0]), word = { text: m[0], key: fold(m[0]).replace(/’/g, "'"), start, end, kind: initial ? 0 : kindOf(m[0]), initial, upper: !initial && m[0] === m[0].toUpperCase() };
    const gap = last ? text.slice(last.end, start) : "\n";
    if (gap === " " || gap === " St. " || gap === " St " || (gap.length < 14 && (PARTICLES.test(gap) || NICKNAME.test(gap)))) runs.at(-1).push(word);
    else runs.push([word]);
    last = word;
  }
  return runs;
}

/*
 * People in English text. mails: the places of the e-mail addresses; streets: the places of the postal addresses.
 * Returns [start, end, whole] for each name; whole: it is a name wherever else it stands in the text.
 */
function peopleIn(text, mails, streets) {
  const found = [], tongue = language(text);
  if (tongue === "other") return found;
  const taken = new Set(), families = new Set(), famous = new Set(), runs = capitalWords(text);
  const add = (start, end, whole = true) => { found.push([start, end, whole]); taken.add(start); };
  const usable = (w) => w && !w.initial && (!(w.kind & NOT_PERSON) || w.kind & (FIRST | LAST));
  const family = (w) => (usable(w) || (w && w.kind & (LAST_TOO | ENDING))) && w.text.length > (w.upper ? 2 : 1);
  const placeName = (w, ahead) => w.kind & NOT_PERSON && w.kind & LAST_TOO && /(?<!\p{L})(?:in|at|near|on|to|through|the|via|off|around|along|past|of|opposite|behind|outside|inside|across|towards?|visit|a) $/iu.test(ahead);
  const pairs = [...text.matchAll(PAIRS)].map((m) => [m.index, m.index + m[0].length]);
  const plain = (words) => words.map((w) => w.key).join(" ").replace(/\. (?=\p{L}\.)/gu, ".");
  const known = (words, all) => PUBLIC.has(plain(words)) || (PUBLIC_TOO.has(plain(words)) && text.length < 700 && ABOUT_THE_FAMOUS.test(text.slice(Math.max(0, all[0].start - 60), all.at(-1).end + 60)));
  // How many words from i on are a person or a firm that everybody knows? Martin Luther is, Martin Luther Whitfield is not.
  const publicAt = (run, i) => {
    if (!PUBLIC_FIRST.has(run[i]?.key) && !run[i]?.initial) return 0;
    for (let n = Math.min(5, run.length - i); n > 0; n--) if (known(run.slice(i, i + n), run)) return run[i + n]?.kind & LAST && !(run[i + n].kind & (NOT_PERSON | FIRST)) ? 0 : n;
    return 0;
  };
  const isPublic = (words) => publicAt(words, 0) > 0 || (words.some((w) => w.initial) && known(words.filter((w) => !w.initial), words));

  // How many words from i on make a full name?
  const fullName = (run, i) => {
    let j = i + 1, initials = 0;
    while (run[j]?.initial && j - i < 5) { j++; initials++; }
    while (run[j] && j - i < 5 && run[j].kind & (FIRST | FIRST_TOO) && family(run[j + 1])) { j++; while (run[j]?.initial && j - i < 6) { j++; initials++; } }
    if (!family(run[j]) || (run[j].upper !== run[i].upper && !(run[j].upper && run[j].kind & LAST))) return null; // Jean DUPONT
    const more = run[j + 1]; // María López García
    return { size: j + 1 - i + (more && family(more) && more.kind & LAST && !(more.kind & NOT_PERSON) ? 1 : 0), initials, name: run[j] };
  };

  const later = []; // what may be a name once others are known
  for (const run of runs) for (let i = 0; i < run.length; i++) {
    const w = run[i], fame = publicAt(run, i);
    if (fame) { for (const one of run.slice(i, i + fame)) famous.add(fold(one.text)); i += fame - 1; continue; }
    if (w.kind & NOT_PERSON && !(w.kind & (FIRST | FIRST_TOO))) continue;
    if (pairs.some(([a, b]) => w.start >= a && w.end <= b)) continue;
    const ahead = text.slice(Math.max(0, w.start - 40), w.start), inside = /(?<!\p{L})\p{Ll}[\p{L}'’-]*[,;:]? ["“(]?$|, ["“(]?$/u.test(ahead);
    if (w.initial) { // J. Whitfield, J.K. Lindqvist
      let j = i;
      while (run[j]?.initial && j - i < 5) j++;
      const name = run[j];
      if (!(w.text.endsWith(".") || w.text.length > 1) || !name || !family(name) || name.upper || /^(?:[AI]\.|U\.[SKN]\.|E\.U\.|D\.C\.|L\.A\.|P\.O\.|N\.Y\.)$/.test(w.text) || OF_A_NAME.test(text.slice(name.end, name.end + 60))) continue;
      const known = name.kind & LAST, new1 = !(name.kind & (NOT_PERSON | LAST_TOO | FIRST_TOO | FIRST)), spot = inside || /: $|\p{Lu}\p{Ll}{1,5}\. $/u.test(ahead);
      if ((known && (spot || i === 0)) || (new1 && spot) || (name.kind & LAST_TOO && /: $/.test(ahead) && /^(?:[,.;)]|\s*$)/mu.test(text.slice(name.end, name.end + 3)))) { if (!isPublic(run.slice(i, j + 1))) add(w.start, name.end); i = j; }
      continue;
    }
    const first = w.kind & FIRST, maybe = w.kind & FIRST_TOO, full = fullName(run, i);
    if (full) {
      const words = run.slice(i, i + full.size), end = words.at(-1).end, last = full.name.kind;
      if (isPublic(words)) { for (const one of words) famous.add(fold(one.text)); i += full.size - 1; continue; }
      const alone = i === 0 && run.length === full.size, line = w.upper ? text.slice(text.lastIndexOf("\n", w.start) + 1, (text.indexOf("\n", end) + 1 || text.length + 1) - 1) : "";
      const sure = last & LAST || full.initials || PARTICLES.test(text.slice(run[i + full.size - 2].end, words.at(-1).start));
      const good = w.upper ? (first || maybe) && (last & (LAST | (first ? LAST_TOO : 0)) || (first && alone && (line.trim().length === end - w.start || (/\p{Ll}{2}/u.test(line) && full.name.text.length > 4))))
        : first ? !(last & ENDING) || (alone && !/(?<!\p{L})(?:the|an?|in|for|learn|with) $/iu.test(ahead)) // Tim Jenness, but Julia Programming
        : maybe ? sure || (last & FIRST && inside) || (!last && inside && alone && full.name.text.length > 2 && !PLACES_TOO.has(fold(w.text)) && !/(?<!\p{L})(?:the|an?) $/iu.test(ahead)) || (last & LAST_TOO && inside && alone && !/(?<!\p{L})(?:the|an?|this|each|every|any|no|click|press|select|choose|tap|in|on|via|per) $/iu.test(ahead))
        : (last & LAST || (last & LAST_TOO && PARTICLES.test(text.slice(run[i + full.size - 2].end, words.at(-1).start)))) && !(last & NOT_PERSON) && !(w.kind & (LAST | LAST_TOO)) && (inside || alone);
      const place = BEFORE_A_PLACE.test(ahead) || OF_A_NAME.test(text.slice(end, end + 60)) || placeName(full.name, ahead);
      if (good) {
        if (!place) { add(w.start, end); families.add(fold(full.name.text)); }
        i += full.size - 1;
        continue;
      }
      if (maybe) later.push({ w, end, last: full.name, ahead, inside, place, alone });
    }
    // One name alone.
    if (w.upper || BEFORE_A_PLACE.test(ahead) || OF_A_NAME.test(text.slice(w.end, w.end + 60)) || /^ \d+[:.]\d|^ [IVX]+(?!\p{L})/u.test(text.slice(w.end, w.end + 8))) continue;
    if (/^ to[ \t]*(?:[:,;|/]|\r?$)/imu.test(text.slice(w.end, w.end + 12)) && !CALLED.test(ahead)) continue; // Bill to:
    const key = fold(w.text), rest = text.slice(w.end, w.end + 16), quoted = /["'(]/.test(text[w.start - 1] ?? "") && /["')]/.test(text[w.end] ?? "");
    if (quoted && /["'](?:\w+[ _-]?)?(?:city|town|state|region|county|country|place|location|venue|street|address|company|organi[sz]ation|org|brand|product|model|project|plan|theme|colou?r|title|subject|type|category|status|language|lang|currency|department|label|tag|key|version|env|font|locale)["'] ?[:=] ?["']$/i.test(text.slice(Math.max(0, w.start - 40), w.start))) continue;
    if (NOBODY.test(key) || /(?<!\p{L})(?:Mrs?|Ms|Dr|Prof)\.? $/u.test(ahead)) continue; // titles have their own rule
    const solo = run.length === 1 || (i === 1 && run.length === 2 && run[0].kind & NOT_PERSON && CALLED.test(ahead)); // Ask Hope to
    if (!(first || maybe)) { // ask Stellan to, but Mercer is out, me and Bartek
      if (tongue !== "en" || !solo || w.kind & (NOT_PERSON | LAST_TOO) || w.text.length < 2 || famous.has(key) || ANOTHER_THING.test(ahead)) continue;
      if ((CALLED.test(ahead) && GOES_ON.test(rest)) || (w.kind & LAST && inside && (SAYS_NEXT.test(rest) || IS_NEXT.test(rest))) || /(?<!\p{L})(?:me|you|him|her|I) and $/u.test(ahead) || /^ and (?:me|I)(?!\p{L})/u.test(rest)) add(w.start, w.end, false);
      else later.push({ w, end: w.end, inside, one: true, unknown: true });
      continue;
    }
    // the Cyrus SASL library: a product
    if ((/(?<!\p{L})(?:the|an?) $/iu.test(ahead) && /^ \p{L}/u.test(rest)) || (run[i + 1]?.upper && !(run[i + 1].kind & LAST) && run[i + 1].text.length > 1 && !/^(?:C.O|S?VP|EVP|HR|PM|QA|IT|PR|MD|RN|PA|EA|II+|IV)$/.test(run[i + 1].text) && /^ \p{Lu}/u.test(rest))) continue;
    if (first && !NOT_ALONE.has(key) && (tongue === "en" || quoted)) { if (!famous.has(key)) add(w.start, w.end, false); }
    else if (tongue === "en" && solo) {
      const people = first || ALONE_TOO.has(key), thing = ANOTHER_THING.test(ahead);
      if (!thing && ((people && (SAYS_NEXT.test(rest) || (inside && GOES_ON.test(rest)) || (quoted && text[w.end] === ")"))) || (CALLED.test(ahead) && GOES_ON.test(rest)))) add(w.start, w.end, false);
      else if (!thing) later.push({ w, end: w.end, inside, one: true, head: HEAD_BEFORE.test(ahead) && HEAD_AFTER.test(rest) });
    }
    // 'Latoya', 'Brambleton'
    const next = first && quoted ? text.slice(w.end, w.end + 48).match(/^(["'], ?["'])(\p{Lu}[\p{L}'’-]+)["']/u) : null;
    if (next && !(kindOf(next[2]) & NOT_PERSON)) add(w.end + next[1].length, w.end + next[1].length + next[2].length, false);
  }
  // The same family, or named together with others: Anna and Mark
  const beside = (start, end) => { const a = text.slice(Math.max(0, start - 60), start).match(/(\p{Lu}[\p{L}'’.-]*)(?:, | and |, and | & |\/| \+ )$/u), b = text.slice(end, end + 8).match(/^(?:, | and |, and | & |\/| \+ )(?=\p{Lu})/u); return (a && found.some(([, e]) => e === start - a[0].length + a[1].length)) || (b && taken.has(end + b[0].length)); };
  // Olu and Freya: beside a person that is known
  const pairedWith = ({ start, end }) => { const a = text.slice(Math.max(0, start - 60), start).match(/(\p{Lu}[\p{L}'’.-]*) (?:and|&) $/u), b = /^ (?:and|&) (?=\p{Lu})/u.exec(text.slice(end, end + 6)); return (a && found.some(([, e]) => e === start - a[0].length + a[1].length)) || (b && taken.has(end + b[0].length)); };
  const heads = later.some((l) => l.head) ? found.filter(([s, e]) => HEAD_BEFORE.test(text.slice(Math.max(0, s - 40), s)) && HEAD_AFTER.test(text.slice(e, e + 16))).length : 0;
  for (let round = 0; round < 2; round++) for (const { w, end, last, place, one, inside, head, unknown } of later) {
    if (taken.has(w.start) || place) continue;
    if (unknown ? pairedWith(w) : one ? (head && heads > 1) || GOES_ON.test(text.slice(w.end, w.end + 16)) && beside(w.start, w.end) && !NOBODY.test(w.text) : families.has(fold(last.text)) || (inside && !w.upper && beside(w.start, end))) add(w.start, end, !one);
  }

  // Names that stand where a person stands.
  const couldBe = (words, sure, one) => words.length > 0 && words.length < 6 && words.every((w) => w.initial || usable(w) || w.kind & LAST_TOO) && !words.every((w) => w.initial)
    && !NOBODY.test(words.map((w) => w.text).join(" ")) && !NOBODY.test(words[0].text) && personName(words.map((w) => w.text).join(" ")) && !isPublic(words) && !(words.length > 1 && words.every((w) => w.kind & NOT_PERSON))
    && (words.length > 1 ? sure || words.some((w) => w.kind & (FIRST | FIRST_TOO | LAST)) : one || words[0].kind & (FIRST | FIRST_TOO) || (sure && words[0].kind & LAST));
  let at = 0; // the runs are in order, so are most questions
  const wordsOf = (from, to) => {
    while (at > 0 && runs[at - 1].at(-1).end > from) at--;
    while (at < runs.length && runs[at].at(-1).end <= from) at++;
    const out = [];
    for (let k = at; k < runs.length && runs[k][0].start < to; k++) for (const w of runs[k]) if (w.start >= from && w.end <= to + 1) out.push(w);
    return out;
  };
  const seen = new Map();
  for (const { re, sure, mail, list, start, whole, noWord, one, again, last, known } of PERSON_PLACES) for (const m of text.matchAll(re)) {
    const [from, to] = m.indices[1];
    if (whole) { if (!noWord || !(kindOf(m[1]) & NOT_PERSON)) add(from, to); continue; }
    if (list) {
      let place = from, any = false;
      const maybes = [];
      for (const part of m[1].split(/(\s*(?:[,;&/|]|(?<!\p{L})and(?!\p{L}))\s*)/u)) {
        const words = wordsOf(place, place + part.length), lead = part.match(/^\s*(?:(?:Mr|Mrs|Ms|Dr|Prof|Const|Sgt)\.? )?/)[0].length;
        if (words.length && words[0].start <= place + lead) {
          let n = 1;
          while (n < words.length && text.slice(words[n - 1].end, words[n].start).length < 12 && !/[()<>[\]\d.:]/.test(text.slice(words[n - 1].end, words[n].start))) n++;
          const name = words.slice(0, n);
          if (couldBe(name, sure)) { any = true; add(name[0].start, name.at(-1).end); }
          else if (sure && name.length === 1 && !name[0].upper) maybes.push(name);
        }
        place += part.length;
      }
      if (any) for (const name of maybes) if (couldBe(name, true, true)) add(name[0].start, name[0].end); // Guests: Hung, Valentina
      continue;
    }
    let name = wordsOf(from, to);
    if (!name.length || name[0].start !== from) continue;
    if (start) { const n = name.findIndex((w) => !w.initial && !usable(w) && !(w.kind & LAST_TOO)); if (n >= 0) name = name.slice(0, n); }
    if (!name.length || (known && !(name[0].kind & (FIRST | (name.length > 1 ? FIRST_TOO : 0)) || (ALONE_TOO.has(fold(name[0].text)) && !text.slice(to).trim()))) || (last && !(name[0].kind & LAST && !(name[0].kind & (NOT_PERSON | FIRST))))) continue;
    if (mail && /^["”]? ?<(?:info|support|sales|contact|hello|admin|office|team|billing|help|service|marketing|press|no-?reply|donotreply|news(?:letter)?|notifications?|updates?|orders?|accounts?|hr|jobs|careers|security)[@.+-]/i.test(text.slice(to, to + 40))) continue;
    const key = name.map((w) => w.text).join(" "), times = (seen.get(key) ?? 0) + 1;
    if (again) seen.set(key, times);
    const strange = start && name.length < 4 && name.every((w) => w.initial || !(w.kind & NOT_PERSON)) && /\p{Ll}/u.test(name[0].text);
    if (couldBe(name, sure || strange, one && !name[0].upper) || (times > 1 && couldBe(name, true, true))) add(name[0].start, name.at(-1).end);
  }
  // Jax: still at the gym? — Me: yes
  if (/^[ \t]*(?:Me|me|ME): \S/m.test(text)) for (const m of text.matchAll(/^[ \t]*(\p{Lu}[\p{L}'’-]{1,20}): \S/dgmu)) if (!/^me$/i.test(m[1]) && !(kindOf(m[1]) & NOT_PERSON) && !NOBODY.test(m[1])) add(...m.indices[1]);
  // Officer Davis, Auntie Bev
  for (const m of text.matchAll(TITLED)) {
    const words = wordsOf(...m.indices[2]), kin = KIN_TITLE.test(m[1]);
    let n = 0;
    while (n < words.length && n < 3 && !(n === 0 && NOT_AFTER_MISS.test(words[0].text)) && ((words[n].kind & (FIRST | FIRST_TOO | LAST | LAST_TOO) && !(words[n].kind & NOT_PERSON)) || (words[n].initial && words[n + 1]) || ((kin || SURE_TITLE.test(m[1])) && usable(words[n]) && !words[n].upper && !NOT_AFTER_MISS.test(words[n].text) && (n === 0 || /^ $/.test(text.slice(words[n - 1].end, words[n].start)))))) n++;
    if (n && !isPublic(words) && !PUBLIC.has(fold(text.slice(m.index, words[n - 1].end))) && !words[n - 1].initial && !OF_A_NAME.test(text.slice(words[n - 1].end, words[n - 1].end + 60)) && !pairs.some(([a, b]) => m.index >= a && m.index < b)) add(words[0].start, words[n - 1].end);
  }
  // the Lindqvists, the Joneses
  for (const m of text.matchAll(THE_FAMILY)) if ((kindOf(m[1]) & LAST && !(kindOf(m[1]) & (FIRST | FIRST_TOO | NOT_PERSON)) && /^(?:[,.;!?)]| (?:are|have|were|had|will|would|want|need|live|said|and|moved|asked|agreed|don't|didn't)(?!\p{L}))/u.test(text.slice(m.index + m[0].length, m.index + m[0].length + 8))) || [m[1].slice(0, -1), /(?:[sxz]|ch|sh)es$/.test(m[1]) ? m[1].slice(0, -2) : ""].some((w) => kindOf(w) & LAST && !(kindOf(w) & (LAST_TOO | FIRST_TOO | NOT_PERSON)))) add(...m.indices[1]);
  // Cheng to write the report
  for (const m of text.matchAll(/(?:^|[.;:•*] |- )(\p{Lu}\p{Ll}+) to (?=\p{Ll})/dgmu)) if (kindOf(m[1]) & LAST && !(kindOf(m[1]) & NOT_PERSON)) add(...m.indices[1], false);
  // The last line of a letter.
  const end = /(?:Subject|From|To|Hi|Hello|Hey|Dear|Morning|Good (?:morning|afternoon|evening))[ :,]/.test(text.slice(0, 4000)) && text.match(new RegExp(`[.!?,)…][ \\t]*\\r?\\n\\s*(${FEW_WORDS})\\s*$`, "du"));
  if (end) { const words = wordsOf(...end.indices[1]); if (words.length < 4 && couldBe(words, true, true)) add(...end.indices[1]); }

  // jane.cooper@… tells that Jane Cooper is a name, wherever it stands.
  const parts = new Set();
  for (const [from, to] of mails) {
    const box = text.slice(from, to).split("@")[0].toLowerCase();
    if (/^(?:info|support|sales|contact|hello|admin|office|team|billing|help|service|marketing|press|no-?reply|donotreply|news|orders?|accounts?|hr|jobs|careers|security|test|user|name|first|last|example|someone|mail|email)\d*$/.test(box)) continue;
    for (const p of box.split(/[._+\-\d]+/)) if (p.length > 2) parts.add(p);
    parts.add(box.replace(/[^a-z]/g, ""));
  }
  if (parts.size) for (const run of runs) for (let i = 0; i < run.length; i++) {
    const w = run[i], key = fold(w.text).replace(/[^a-z]/g, "");
    if (w.initial || key.length < 2 || (w.kind & NOT_PERSON && !(w.kind & (FIRST | FIRST_TOO)))) continue;
    const next = run[i + 1], both = family(next) ? fold(next.text).replace(/[^a-z]/g, "") : "";
    const exact = both && !next.upper && (w.kind | next.kind) & (FIRST | FIRST_TOO | LAST | LAST_TOO) && (parts.has(key + both) || parts.has(key[0] + both) || parts.has(both + key[0]) || parts.has(key + both[0]) || (parts.has(key) && parts.has(both)));
    if (exact || (both && (parts.has(key) || parts.has(both)) && (w.kind & (FIRST | FIRST_TOO) || next.kind & LAST))) { add(w.start, next.end); i++; }
    else if (key.length > 2 && parts.has(key) && w.kind & (FIRST | FIRST_TOO | LAST)) add(w.start, w.end);
  }

  // The line above a street on an envelope.
  for (const [start] of streets) {
    let line = text.lastIndexOf("\n", start - 1);
    if (line < 0 || /[^\s>*•-]/.test(text.slice(line + 1, start))) continue;
    for (let k = 0; k < 3 && line > 0; k++) {
      const top = text.lastIndexOf("\n", line - 1), row = text.slice(top + 1, line).replace(/[\s,]+$/, ""), words = wordsOf(top + 1, top + 1 + row.length);
      if (!row.trim() || row.length > 60 || /[:;.!?@]$|\d/.test(row)) break;
      const lead = row.match(/^[\s>*•-]*(?:(?:Mr|Mrs|Ms|Miss|Dr|Prof)\.? )?/)[0].length;
      if (words.length > 1 && words[0].start === top + 1 + lead && words.at(-1).end >= top + 1 + row.length && couldBe(words, true)) { add(words[0].start, words.at(-1).end); break; }
      line = top;
    }
  }

  // hey its rob, ask jessica moore: names without a capital, where the line has none.
  if (tongue === "en") {
    for (const m of text.matchAll(/^(?:[^\p{Lu}\n]|\bI\b){6,400}$/gmu)) for (const n of m[0].matchAll(/(?<![\p{L}\p{N}_#$%&/\\.~+@=:^-])\p{Ll}[\p{L}'’]{2,}(?![\p{L}\p{N}_@/\\=:($-]|\.\p{L})/gu)) {
      const one = n[0].replace(/['’]s$/, ""), kind = WORDS.get(fold(one)) ?? 0, from = m.index + n.index, next = m[0].slice(n.index + n[0].length).match(/^ (\p{Ll}[\p{L}'’]{2,})(?![\p{L}\p{N}_@/\\=:(-]|\.\p{L})/u);
      const last = next ? next[1].replace(/['’]s$/, "") : "", two = WORDS.get(fold(last)) ?? 0;
      if (kind & (FIRST | FIRST_TOO) && two & LAST && !(two & (NOT_PERSON | FIRST))) add(from, from + one.length + 1 + last.length);
      else if (kind & FIRST && !LOWER_WORDS.has(one)) add(from, from + one.length, false);
    }
    // tariq 9:14 AM — monique: heater is dead again
    const known = (w) => WORDS.get(fold(w)) ?? 0;
    // ask hope to drop the keys, lee said he'll come
    for (const m of text.matchAll(/(?<!\p{L})(?:ask|asked|tell|told|remind|reminded|text|call|email|ping|let|help|thank) (\p{Ll}{2,}) (?=(?:to|if|that|about|whether|when|for|know)(?!\p{L}))/dgu)) if (ALONE_TOO.has(m[1])) add(...m.indices[1], false);
    for (const m of text.matchAll(LOWER_SAYS)) if (ALONE_TOO.has(m[2]) && !/^(?:the|an?|this|that|my|your|our|his|her|their|these|those|no|each|every|any)$/.test(m[1] ?? "")) add(...m.indices[2], false);
    // mr. abernethy, aunty bev, nan kowalczyk
    for (const m of text.matchAll(/(?<!\p{L})(mrs?|ms|miss|dr|prof|nan|uncle|aunt|auntie|aunty|grandma|grandpa|coach|officer|nurse|attn|attention)[.:]? (\p{Ll}[\p{L}'’-]+)(?: (\p{Ll}[\p{L}'’-]+))?/dgu)) {
      const one = m[2].replace(/['’]s$/, ""), kind = known(one), from = m.indices[2][0], two = m[3] ? known(m[3]) : 0;
      if (kind & NOT_PERSON || !(kind & (FIRST | LAST) || (/^mrs?$/.test(m[1]) && one.length > 3 && !/^(?:right|nice|perfect|good|what|who|that|this|then|than|they|when|with|your|have|will|been|from|says|said|asked|told)$/.test(one)))) continue;
      add(from, kind & FIRST && two & LAST ? m.indices[3][1] : from + one.length);
    }
    // doug harmon, and maria after "with": wherever they stand
    const small = [...text.matchAll(/(?<![\p{L}\p{N}_#$%&/\\.~+@=:^'’-])(?:w\/(?= )|\p{Ll}[\p{L}'’]*)(?![\p{L}\p{N}_@/\\=($-]|\.\p{L})/gu)];
    small.forEach((m, k) => {
      const kind = known(m[0]), next = small[k + 1], before = small[k - 1];
      if (m[0].length < 3 || !(kind & (FIRST | FIRST_TOO))) return;
      const last = next && next.index === m.index + m[0].length + 1 && text[next.index - 1] === " " ? next[0].replace(/['’]s$/, "") : "", b = last ? known(last) : 0;
      if (b & LAST && !(b & (NOT_PERSON | FIRST | FIRST_TOO | LAST_TOO))) add(m.index, next.index + last.length);
      else if (kind & FIRST && (!LOWER_WORDS.has(m[0]) || /^(?:hi|hey|hello|dear)$/.test(before?.[0])) && before && before.index + before[0].length + 1 === m.index && /^(?:ask|asked|tell|told|call|called|text|texted|email|with|hi|hey|hello|dear|thanks|thx|cheers|attn|w\/)$/.test(before[0])) add(m.index, m.index + m[0].length, false);
    });
    const heads = [...text.matchAll(new RegExp(`^[ \\t]*(\\p{Ll}[\\p{L}.'’_-]{1,20})(?:[ \\t]+${TIME}[ \\t]*\\r?$|: (?=\\p{L}))`, "dgmu"))], times = new Map();
    for (const m of heads) times.set(m[1], (times.get(m[1]) ?? 0) + 1);
    const people = heads.some((m) => WORDS.get(fold(m[1])) & FIRST);
    const talk = [...text.matchAll(/^[ \t]*((?:\p{L}[\p{L}'’.-]*)(?: \p{L}[\p{L}'’.-]*){0,2}): (?=\S)/dgmu)], who = new Set(talk.map((m) => fold(m[1])));
    if (talk.length > 2 && who.size < talk.length && who.size > 1 && talk.length * 2 > text.split(/\n\s*/).length && ![...who].some((w) => w.split(" ").some((x) => known(x) & NOT_PERSON) || NOBODY.test(w)) && [...who].some((w) => known(w.split(" ")[0]) & (FIRST | FIRST_TOO))) for (const m of talk) add(...m.indices[1]);
    for (const m of heads) if (WORDS.get(fold(m[1])) & FIRST || ((times.get(m[1]) > 1 || (people && heads.length > 1)) && !/: $/.test(m[0]) && !(WORDS.get(m[1]) & NOT_PERSON))) add(...m.indices[1]);
  }
  found.famous = famous;
  return found;
}

// Once "Olivia Martin" is known, "Olivia" and "Martin" alone are the same person, unless they are words of the text as well.
function partsOf(names, text, famous = new Set()) {
  const parts = new Set();
  for (const name of names) {
    const words = name.length < 60 && /^[\p{Script=Latin}\s.'’-]+$/u.test(name) ? name.match(/\p{Lu}[\p{L}'’-]+/gu) : null;
    if (!words || (words.length < 2 && !/^(?:\p{Lu}\.)+ ?\p{Lu}/u.test(name)) || (words.length > 1 && !(kindOf(words[0]) & (FIRST | FIRST_TOO)) && !(kindOf(words.at(-1)) & LAST))) continue;
    for (const w of new Set([words[0], words.at(-1)])) {
      const kind = kindOf(w);
      if (w.length < 3 || kind & (NOT_PERSON | LAST_TOO) || w === w.toUpperCase() || famous.has(fold(w))) continue;
      if (w === words[0] ? !(kind & (FIRST | FIRST_TOO | (words.length < 2 ? LAST : 0))) : !(kind & LAST) && !(kindOf(words[0]) & (FIRST | FIRST_TOO))) continue;
      if (kind & FIRST_TOO && occurrences(text, w.toLowerCase(), "gu").length) continue;
      parts.add(w);
    }
  }
  return parts;
}
// "Will" is a person in this text, but not in "Will you come?"
const AS_A_WORD = /^ (?:(?:the|an?|this|that|these|those|your|my|our|his|her|their|its|you|we|they|he|she|it|i|there|me|us|them|all|any|each|every|both|some|one|of|for|as|be|to(?=[ \t]*(?:[:,;|/]|\r?\n|$))|access|permission|payment|date|number|period|rights?|total|up|down|out)(?!\p{L})|\d)/iu;
const startsSentence = (text, start, end) => /(?:^|[.!?\n>:"“(-])\s*$/.test(text.slice(Math.max(0, start - 6), start)) && AS_A_WORD.test(text.slice(end, end + 16));

export const TYPES = ["NAME", "PHONE", "EMAIL", "ID", "CARD", "ADDRESS", "SECRET", "IP", "CUSTOM"];

// Characters that look like others: PDFs give some Han characters as radicals (⼩ for 小), forms use full-width digits, web pages
// spaces that do not break. Each becomes the plain one, one for one, so that places in the text stay the same.
const RADICALS = "⺟母⺠民⺫目⺼肉⻁虎⻄西⻅见⻆角⻉贝⻋车⻑長⻓长⻔门⻗雨⻘青⻙韦⻚页⻛风⻜飞⻝食⻢马⻣骨⻤鬼⻥鱼⻦鸟⻧卤⻨麦⻩黄⻫斉⻬齐⻭歯⻮齿⻯竜⻰龙⻱龜⻲亀⻳龟";
const PLAIN = new Map([...RADICALS.matchAll(/(.)(.)/gu)].map(([, a, b]) => [a, b]));
for (const c of "\u00a0\u2007\u2009\u202f") PLAIN.set(c, " ");
for (const c of "\u2010\u2011\u2212") PLAIN.set(c, "-");
const ODD = /[\u2e80-\u2fd5\uf900-\ufaff\uff0b\uff0d\uff0e\uff10-\uff19\uff20-\uff3a\uff3f\uff41-\uff5a\u00a0\u2007\u2009\u202f\u2010\u2011\u2212]/g;
const plain = (text) => text.replace(ODD, (c) => { const to = PLAIN.get(c) ?? c.normalize("NFKC"); return to.length === 1 ? to : c; });

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every occurrence of a literal string; Latin words only match whole, so "Ann" leaves "Annual" alone.
function occurrences(text, word, flags) {
  const head = /^[\p{Script=Latin}\d]/u.test(word) ? "(?<![\\p{Script=Latin}\\d])" : "";
  const tail = /[\p{Script=Latin}\d]$/u.test(word) ? "(?![\\p{Script=Latin}\\d])" : "";
  return [...text.matchAll(new RegExp(head + escapeRe(word) + tail, flags))].map((m) => [m.index, m.index + m[0].length]);
}

// The same for a long list of names, in one pass over the text: they are looked up by their first two characters.
function* occurrencesOfAll(text, names) {
  if (!names.size) return;
  const starts = new Map(), part = /[\p{Script=Latin}\d]/u;
  for (const name of names) {
    const key = name.slice(0, 2);
    if (!starts.has(key)) starts.set(key, { names: new Set(), sizes: new Set() });
    starts.get(key).names.add(name);
    starts.get(key).sizes.add(name.length);
  }
  for (let i = 0; i < text.length - 1; i++) {
    const list = starts.get(text.slice(i, i + 2));
    if (!list || (part.test(text[i]) && i && part.test(text[i - 1]))) continue;
    for (const size of list.sizes) {
      const end = i + size;
      if (list.names.has(text.slice(i, end)) && !(part.test(text[end - 1]) && end < text.length && part.test(text[end]))) yield [i, end];
    }
  }
}

// knownNames: names found elsewhere, such as under a "Name" column of a spreadsheet; they are masked like any name.
// sheet: the text was made from the tables of a file, so a "Name" column is a column of names.
export function detect(original, { types = TYPES, customWords = [], knownNames = [], sheet = false } = {}) {
  const on = new Set(types);
  const spans = [];
  const text = plain(original);
  const names = new Set(on.has("NAME") ? [...knownNames].map((n) => plain(n.trim())).filter(Boolean) : []);

  RULES.forEach(([type, re, refine, wholeMatch], rank) => {
    if (!on.has(type)) return;
    for (const m of text.matchAll(re)) {
      const group = wholeMatch ? 0 : Math.max(0, m.findIndex((g, i) => i > 0 && g !== undefined));
      const start = m.indices[group][0];
      let value = m[group];
      const verdict = refine ? refine(value) : true;
      if (!verdict) continue;
      if (typeof verdict === "string") value = verdict;
      if (type === "NAME" && /^(?:Mrs?|Ms|Miss|Dr|Prof)$/.test(value)) continue;
      spans.push({ start, end: start + value.length, type, rank });
      if (type === "NAME") names.add(value);
    }
  });

  for (const { rows, loose, head } of tablesIn(text)) {
    for (const { row, col, start, end, type } of readTable(rows.map((cells) => cells.map((c) => c.text)), { loose, head, sheet })) {
      if (!on.has(type)) continue;
      const { text: cell, start: from } = rows[row][col], name = cell.slice(start, end);
      spans.push({ start: from + start, end: from + end, type, rank: RULES.length });
      if (type === "NAME" && name.length > 1 && !/^\p{Ll}+$/u.test(name)) names.add(name);
    }
  }

  // Addresses and names without a label, in English text.
  const streets = on.has("ADDRESS") || on.has("NAME") ? addressesIn(text) : [];
  if (on.has("ADDRESS")) for (const [start, end] of streets) spans.push({ start, end, type: "ADDRESS", rank: RULES.length });
  if (on.has("NAME")) {
    const mails = [...text.matchAll(/(?<![\w.%+-])[\w.%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}/g)].map((m) => [m.index, m.index + m[0].length]);
    const people = peopleIn(text, mails, streets);
    for (const [start, end, whole] of people) {
      spans.push({ start, end, type: "NAME", rank: RULES.length });
      if (whole && end - start > 2) names.add(text.slice(start, end));
    }
    if (!sheet) for (const part of partsOf(names, text, people.famous)) names.add(part);
  }

  // A name found once next to a label is masked everywhere it appears.
  const long = names.size > 40 ? new Set([...names].filter((n) => n.length > 1)) : new Set();
  for (const [start, end] of occurrencesOfAll(text, long)) spans.push({ start, end, type: "NAME", rank: RULES.length });
  for (const name of names) {
    if (long.has(name)) continue;
    const word = /^\p{Lu}\p{Ll}+$/u.test(name) && kindOf(name) & FIRST_TOO;
    for (const [start, end] of occurrences(text, name, "gu")) if (!word || !startsSentence(text, start, end)) spans.push({ start, end, type: "NAME", rank: RULES.length });
  }
  if (on.has("CUSTOM")) {
    for (const word of new Set(customWords.map((w) => plain(w.trim())).filter(Boolean))) {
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
  return merged.map(({ start, end, type }) => ({ start, end, type, value: original.slice(start, end) }));
}

// The vault is the token <-> original value table. Keep it to restore text later.
export const emptyVault = () => ({ byValue: new Map(), byToken: new Map(), last: {} });

/*
 * Returns the masked text, its segments for display, and a new vault that extends
 * the given one. The vault passed in is not changed, unless grow is set (a file with many pieces).
 * spans: what detect() found, if that is known already.
 */
export function mask(text, { vault = emptyVault(), keep = new Set(), spans, grow = false, ...options } = {}) {
  const next = grow ? vault : { byValue: new Map(vault.byValue), byToken: new Map(vault.byToken), last: { ...vault.last } };
  const counters = next.last; // the last number given out for each type
  const inText = new Set(text.match(/\[[A-Z]+_\d+\]/g));
  const segments = [];
  let pos = 0;

  const tokenFor = (type, value) => {
    const known = next.byValue.get(value);
    if (known) return known;
    let token;
    do {
      counters[type] = (counters[type] || 0) + 1;
      token = `[${type}_${counters[type]}]`;
    } while (next.byToken.has(token) || inText.has(token));
    next.byValue.set(value, token);
    next.byToken.set(token, value);
    return token;
  };

  for (const { start, end, type, value } of spans ?? detect(text, options)) {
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
