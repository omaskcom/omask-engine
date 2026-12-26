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
  ["NAME", /\b(?:Mr|Mrs|Ms|Dr|Prof)\.?[ \t]+(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){0,2})/dgu],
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

  // A name found once next to a label is masked everywhere it appears.
  const long = names.size > 40 ? new Set([...names].filter((n) => n.length > 1)) : new Set();
  for (const [start, end] of occurrencesOfAll(text, long)) spans.push({ start, end, type: "NAME", rank: RULES.length });
  for (const name of names) {
    if (!long.has(name)) for (const [start, end] of occurrences(text, name, "gu")) spans.push({ start, end, type: "NAME", rank: RULES.length });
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
