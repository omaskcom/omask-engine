import test from "node:test";
import assert from "node:assert/strict";
import { mask, restore, detect } from "../src/engine.js";

const m = (text, o) => mask(text, o).text;

// Sets the last digit so the sample passes the Taiwan ID check, using the official letter table.
function fixTaiwan(id) {
  const n = { I: 34, O: 35, W: 32 }[id[0]];
  let sum = Math.floor(n / 10) + (n % 10) * 9;
  for (let i = 1; i < 9; i++) sum += id[i] * (9 - i);
  return id.slice(0, 9) + ((10 - (sum % 10)) % 10);
}

const cases = {
  "email": ["Mail bob.lee+x@mail.example.com now", "Mail [EMAIL_1] now"],
  "email next to Chinese": ["邮箱zhang@example.com。", "邮箱[EMAIL_1]。"],
  "CN mobile": ["电话13800138000，+86 138-0013-8001", "电话[PHONE_1]，[PHONE_2]"],
  "CN landline": ["座机 010-62345678", "座机 [PHONE_1]"],
  "US and intl phone": ["(415) 555-0132 or 415-555-0199 or +44 20 7946 0958", "[PHONE_1] or [PHONE_2] or [PHONE_3]"],
  "CN ID": ["身份证：11010519491231002X", "身份证：[ID_1]"],
  "SSN": ["SSN 123-45-6789", "SSN [ID_1]"],
  "passport": ["护照号：E12345678", "护照号：[ID_1]"],
  "card": ["card 5 4111 1111 1111 1111 ok", "card 5 [CARD_1] ok"],
  "amex": ["3782 822463 10005", "[CARD_1]"],
  "labelled account": ["银行账号：1234567890", "银行账号：[CARD_1]"],
  "IBAN before capitals": ["GB82 WEST 1234 5698 7654 32 THEN", "[CARD_1] THEN"],
  "IPv4 and IPv6": ["from 203.0.113.7 and 2001:db8::ff00:42:8329", "from [IP_1] and [IP_2]"],
  "AWS key": ["AKIAIOSFODNN7EXAMPLE", "[SECRET_1]"],
  "env": ["DB_PASSWORD=hunter2!\nX=1", "DB_PASSWORD=[SECRET_1]\nX=1"],
  "quoted secret with punctuation": [`{"password": "a b, c;d", "x": 1}`, `{"password": "[SECRET_1]", "x": 1}`],
  "Chinese password": ["密码是abc12345，谢谢", "密码是[SECRET_1]，谢谢"],
  "URL credentials": ["postgres://admin:s3cret@db.example.com/app", "postgres://[SECRET_1]/app"],
  "bearer": ["Authorization: Bearer abcdef0123456789", "Authorization: Bearer [SECRET_1]"],
  "unterminated private key": ["k\n-----BEGIN PRIVATE KEY-----\nMIIEabc\nxyz", "k\n[SECRET_1]"],
  "Chinese name, repeated": ["姓名：张三电话：13800138000。张三来电", "姓名：[NAME_1]电话：[PHONE_1]。[NAME_1]来电"],
  "English name, repeated": ["Name: Jane Doe called.\nJane Doe again", "Name: [NAME_1] called.\n[NAME_1] again"],
  "JSON name": [`{"firstName":"Ann","note":"Annual"}`, `{"firstName":"[NAME_1]","note":"Annual"}`],
  "Chinese address": ["收货地址：北京市朝阳区建国路88号 电话：13800138000", "收货地址：[ADDRESS_1] 电话：[PHONE_1]"],
  "English address": ["Address: 12 Main Street, Springfield\nok", "Address: [ADDRESS_1]\nok"],
  "HK ID": ["身份證 A123456(3)，AB987654（3）", "身份證 [ID_1]，[ID_2]"],
  "HK ID without brackets needs a label": ["身份證號碼：A1234563\nSKU B7654321", "身份證號碼：[ID_1]\nSKU B7654321"],
  "Taiwan ID is checked": ["A123456789 A123456788", "[ID_1] A123456788"],
  "Taiwan ID with unusual letters": ["I100000001 O100000001 W100000001".replace(/\S+/g, fixTaiwan), "[ID_1] [ID_2] [ID_3]"],
  "Taiwan phones": ["0912-345-678 或 02-2345-6789 或 (02) 2345-6789", "[PHONE_1] 或 [PHONE_2] 或 [PHONE_3]"],
  "HK phone needs a label or country code": ["電話：9123 4567，+852 9123 4568，單號 20261217", "電話：[PHONE_1]，[PHONE_2]，單號 20261217"],
  "Traditional Chinese labels": ["聯絡人：陳大文電話：91234567\n密碼是abc12345，陳大文", "聯絡人：[NAME_1]電話：[PHONE_1]\n密碼是[SECRET_1]，[NAME_1]"],
  "Traditional Chinese address": ["地址：九龍旺角彌敦道123號8樓\n電郵地址：a@example.com", "地址：[ADDRESS_1]\n電郵地址：[EMAIL_1]"],
  "My Number and Aadhaar are checked": ["1234 5678 9018 / 2345 6789 0124 / 1234 5678 9012", "[ID_1] / [ID_2] / 1234 5678 9012"],
  "PAN, NINO": ["ABCPE1234F, QQ 12 34 56 C, AB 12 34 56 C", "[ID_1], QQ 12 34 56 C, [ID_2]"],
  "Korean RRN": ["900101-1234567 / 901301-1234567", "[ID_1] / 901301-1234567"],
  "CPF and CNPJ": ["529.982.247-25 52998224725 52998224724 11.222.333/0001-81", "[ID_1] [ID_2] 52998224724 [ID_3]"],
  "DNI and NIE": ["12345678Z X1234567L 12345678A", "[ID_1] [ID_2] 12345678A"],
  "CURP and RFC": ["GODE561231HDFRRN09 GODE561231GR8", "[ID_1] [ID_2]"],
  "NIR is checked": ["1 85 05 78 006 084 91 / 185057800608492", "[ID_1] / 185057800608492"],
  "German IDs": ["65 170839 J 003, Steuer-ID: 86 095 742 719", "[ID_1], Steuer-ID: [ID_2]"],
  "labelled ID stops before the next word": ["Pasaporte: PAB123456 Juan", "Pasaporte: [ID_1] Juan"],
  "Japanese phones": ["03-1234-5678 090-1234-5678 09012345678 0120-123-456", "[PHONE_1] [PHONE_2] [PHONE_3] [PHONE_4]"],
  "Korean phones": ["010-1234-5678 01012345678 02-123-4567", "[PHONE_1] [PHONE_2] [PHONE_3]"],
  "European phones": ["01 23 45 67 89; 030 12345678; 0171/2345678; 089-123456-78; 612 34 56 78", "[PHONE_1]; [PHONE_2]; [PHONE_3]; [PHONE_4]; [PHONE_5]"],
  "Brazilian phones": ["(11) 91234-5678 ou 11 3123-4567", "[PHONE_1] ou [PHONE_2]"],
  "Japanese labels": ["氏名：佐藤 花子 電話番号：03-1234-5678\n住所：東京都千代田区丸の内1-1-1\nパスワード：abc12345\n佐藤 花子", "氏名：[NAME_1] 電話番号：[PHONE_1]\n住所：[ADDRESS_1]\nパスワード：[SECRET_1]\n[NAME_1]"],
  "Japanese honorific": ["お名前：佐藤花子様", "お名前：[NAME_1]様"],
  "Japanese postcode": ["〒100-0005 東京都千代田区丸の内1-1-1", "[ADDRESS_1]"],
  "Korean labels": ["이름: 김민수님\n주소: 서울특별시 강남구 테헤란로 123\n비밀번호: abc12345\n이메일 주소: a@example.com 김민수가", "이름: [NAME_1]님\n주소: [ADDRESS_1]\n비밀번호: [SECRET_1]\n이메일 주소: [EMAIL_1] [NAME_1]가"],
  "German labels": ["Ansprechpartner: Jürgen von der Heide\nAnschrift: Hauptstraße 5, 10115 Berlin\nPasswort: geheim99\nFrau Müller", "Ansprechpartner: [NAME_1]\nAnschrift: [ADDRESS_1]\nPasswort: [SECRET_1]\nFrau [NAME_2]"],
  "French labels": ["Nom : Élodie Dupont\nAdresse : 12 rue de l'Église, 75001 Paris\nMot de passe : secret99\nMme Lefèvre", "Nom : [NAME_1]\nAdresse : [ADDRESS_1]\nMot de passe : [SECRET_1]\nMme [NAME_2]"],
  "Spanish labels": ["Nombre completo: María de la Cruz\nDirección: Calle Mayor 5, Madrid\nContraseña: secreto99\nTeléfono: 912 345 678", "Nombre completo: [NAME_1]\nDirección: [ADDRESS_1]\nContraseña: [SECRET_1]\nTeléfono: [PHONE_1]"],
  "Portuguese labels": ["Nome: João da Silva\nEndereço: Rua Augusta, 100, São Paulo\nSenha: segredo99", "Nome: [NAME_1]\nEndereço: [ADDRESS_1]\nSenha: [SECRET_1]"],
  "apostrophe in an English address": ["Address: 12 O'Connell Street, Dublin", "Address: [ADDRESS_1]"],
  "IP address labels": ["IP-Adresse: 203.0.113.7, Adresse IP : 203.0.113.8", "IP-Adresse: [IP_1], Adresse IP : [IP_2]"],
  "labelled email stays an email": ["Email address: bob@example.com", "Email address: [EMAIL_1]"],
};
for (const [name, [input, want]] of Object.entries(cases)) test(name, () => assert.equal(m(input), want));

test("ordinary text is left alone", () => {
  for (const s of [
    "Order 20261217 shipped at 10:20:30, total 1,299.00, v1.2.3",
    "ts=1734400000000 id=1734400000",
    "logo@2x.png git@github.com:a/b.git http://127.0.0.1:8080",
    "type A = { password: string; token: null }; max_tokens: 4096",
    "password: ${DB_PASSWORD}",
    `{"name": "my-app", "version": "1.0.0"}`,
    "密码是什么？联系人：无",
    "密碼是什麼？聯絡人：無",
    "Termin 01.12.2026 10:30, 05/12/2026 14, 2026-01-15 09:30, v0.12.34",
    "Total 1.234.567,89 EUR, 612 345 678,00 €, 1 234 567",
    "nombre: string, nom: null, 住所録、氏名なし, 이름 없음",
    "hotel: 1234567, 2026-12-17, 09:30-10:30",
  ]) assert.equal(m(s), s);
});

test("custom words: any case, whole Latin words, and inside larger matches", () => {
  assert.equal(m("ACME and acmeify, bob@acme.com 星辰项目", { customWords: ["Acme", "星辰"] }),
    "[CUSTOM_1] and acmeify, [EMAIL_1] [CUSTOM_2]项目");
});

test("overlapping matches leave no fragment visible", () => {
  const out = m("Falcon 203.0.113.7", { customWords: ["Falcon 203"] });
  assert.ok(!/Falcon|113/.test(out), out);
});

test("types can be switched off and values kept", () => {
  const s = "a@example.com 13800138000";
  assert.equal(m(s, { types: ["EMAIL"] }), "[EMAIL_1] 13800138000");
  assert.equal(m(s, { keep: new Set(["a@example.com"]) }), "a@example.com [PHONE_1]");
});

test("tokens stay stable when the vault is reused, and never collide with the input", () => {
  const first = mask("a@example.com");
  const second = mask("b@example.com a@example.com", { vault: first.vault });
  assert.equal(second.text, "[EMAIL_2] [EMAIL_1]");
  assert.equal(first.vault.byToken.size, 1);
  assert.equal(m("[EMAIL_1] a@example.com"), "[EMAIL_1] [EMAIL_2]");
});

test("every sample survives a mask and restore round trip", () => {
  for (const [input] of Object.values(cases)) {
    const r = mask(input);
    assert.equal(restore(r.text, r.vault).text, input);
  }
});

test("restore tolerates model edits, inserts values literally, reports unknown tokens", () => {
  const { vault } = mask("password=$&$1abc a@example.com");
  const r = restore("【email_1】 \\[EMAIL\\_1\\] [SECRET_1] [PHONE_9]", vault);
  assert.equal(r.text, "a@example.com a@example.com $&$1abc [PHONE_9]");
  assert.equal(r.restored, 3);
  assert.deepEqual(r.unknown, ["[PHONE_9]"]);
});

test("stays fast on large and hostile input", () => {
  const inputs = ["a".repeat(1e6), "1".repeat(1e6), "1 ".repeat(5e5), "a:".repeat(5e5), "://a".repeat(2.5e5),
    "token:".repeat(1.6e5), "地址:".repeat(3e5), "Name: John ".repeat(9e4), "Nome: Ana de ".repeat(8e4), "Hi Anna Bob Cid Dee\n".repeat(5e4), "my name is Aa Bb ".repeat(6e4), "Best regards,\nAnna\n".repeat(5e4), "我叫王小明，".repeat(1e5), "田中さん".repeat(2e5), "スミス".repeat(3e5) + "さん", "김민수 ".repeat(2e5) + "씨", "氏名：佐藤 ".repeat(1.5e5), "01 23 ".repeat(1.6e5), "Adresse: ".repeat(1e5), "0.12.34".repeat(1.4e5), "A1".repeat(5e5), "bob@example.com 13800138000\n".repeat(2e4)];
  for (const s of inputs) {
    const t = performance.now();
    detect(s);
    const ms = performance.now() - t;
    assert.ok(ms < 3000, `${s.slice(0, 12)}… took ${ms | 0} ms`);
  }
});

test("role labels in contracts mark names, in every language", () => {
  const cases = [["Tenant: Michael Johnson", "Michael Johnson"], ["承租人：王芳", "王芳"], ["租客：陳大文", "陳大文"], ["賃借人：山田花子", "山田花子"],
    ["임차인: 김민지", "김민지"], ["Mieter: Hans Müller", "Hans Müller"], ["Locataire : Jean Dupont", "Jean Dupont"],
    ["Inquilino: João Silva", "João Silva"], ["Arrendatario: Juan Pérez", "Juan Pérez"]];
  for (const [text, name] of cases) assert.deepEqual(detect(text).filter((s) => s.type === "NAME").map((s) => s.value), [name], text);
  for (const text of ["客户：明天联系", "The client: we met", "Student: yes"]) assert.equal(detect(text).length, 0, text);
});

test("names without a label: self-introductions, greetings and sign-offs", () => {
  const cases = [
    ["My name is Anna Becker and I need help with invoice 2291.", "My name is [NAME_1] and I need help with invoice 2291."],
    ["Hi Anna,\nThanks for the update. Anna will call tomorrow.", "Hi [NAME_1],\nThanks for the update. [NAME_1] will call tomorrow."],
    ["Dear John Smith,\nplease find the contract attached.", "Dear [NAME_1],\nplease find the contract attached."],
    ["Thanks for your help.\n\nBest regards,\nMaria Garcia", "Thanks for your help.\n\nBest regards,\n[NAME_1]"],
    ["Cheers,\nSean O'Brien\nSales, Acme", "Cheers,\n[NAME_1]\nSales, Acme"],
    ["Hallo Jürgen,\nkurze Frage.\n\nViele Grüße\nAnna", "Hallo [NAME_1],\nkurze Frage.\n\nViele Grüße\n[NAME_2]"],
    ["Bonjour Élodie,\nJe m'appelle Pierre Martin.", "Bonjour [NAME_1],\nJe m'appelle [NAME_2]."],
    ["Hola Lucía,\nme llamo Carlos Ruiz.", "Hola [NAME_1],\nme llamo [NAME_2]."],
    ["Olá João,\nmeu nome é Ana Souza.", "Olá [NAME_1],\nmeu nome é [NAME_2]."],
    ["你好，我叫王小明，想咨询一下。", "你好，我叫[NAME_1]，想咨询一下。"],
  ];
  for (const [input, want] of cases) assert.equal(m(input), want, input);
});

test("greetings and sign-offs without a person's name are left alone", () => {
  for (const s of [
    "Hi ChatGPT, please summarise this.",
    "Hey Claude, can you help?",
    "Hello World",
    "Dear Sir or Madam,",
    "Dear Hiring Manager,",
    "Dear Valued Customer,",
    "Hi team,\nHi all,\nHello everyone!\nHi there,\nHello Again",
    "Hi Mom,",
    "Dear Diary,\nHey Google, set a timer",
    "Regards,\nAcme Corp",
    "Best regards,\nThe Acme Team",
    "Thanks,\nCustomer Support",
    "Thanks!\nSent from my iPhone",
    "Liebe Grüße,\nHallo zusammen",
    "my name is not important",
    "我叫了外卖。我叫他明天来。",
  ]) assert.equal(m(s), s);
});

test("Japanese and Korean names before an honorific", () => {
  const cases = [
    ["田中さん、お疲れ様です。明日の会議の件で田中さんに確認しました。", "[NAME_1]さん、お疲れ様です。明日の会議の件で[NAME_1]さんに確認しました。"],
    ["山田太郎様\nいつもお世話になっております。", "[NAME_1]様\nいつもお世話になっております。"],
    ["佐々木様のご依頼の件", "[NAME_1]様のご依頼の件"],
    ["鈴木 一郎様、鈴木　一郎さま", "[NAME_1]様、[NAME_2]さま"],
    ["スミスさんから連絡がありました。", "[NAME_1]さんから連絡がありました。"],
    ["田中氏は会見で", "[NAME_1]氏は会見で"],
    ["김민수님, 안녕하세요. 김민수님께 보낼 계약서입니다.", "[NAME_1]님, 안녕하세요. [NAME_1]님께 보낼 계약서입니다."],
    ["박지영 씨가 전화했어요.", "[NAME_1] 씨가 전화했어요."],
    ["이영희씨는 회의에 늦었다.", "[NAME_1]씨는 회의에 늦었다."],
  ];
  for (const [input, want] of cases) assert.equal(m(input), want, input);
});

test("honorifics after roles and common words are left alone", () => {
  for (const s of [
    "お客様各位\n皆様、お疲れ様です。ご苦労様でした。",
    "店員さんに聞きました。運転手さんと大家さんと先生。",
    "パン屋さんと本屋さん、患者様へのご案内、ご担当者様、契約者様",
    "上記同様に設計仕様を確認し、様子を見る。氏名：",
    "スタッフさん、ユーザーさん、ママさん、オーナー様",
    "고객님, 회원님, 선생님, 사장님 안녕하세요.",
    "아저씨가 왔어요. 아가씨도. 부모님께 감사드립니다.",
    "담당자님 확인 부탁드립니다. 팀장님과 교수님.",
    "날씨가 좋아요. 씨앗을 심었다. 하나님과 부처님.",
    "宫殿、太和殿、摄氏20度、姓氏、欧阳氏家族、司马氏、王氏宗祠",
  ]) assert.equal(m(s), s);
});

test("Southeast Asian ID numbers", () => {
  const cases = [
    ["NRIC S1234567D and FIN F1234567N, T0123456G", "NRIC [ID_1] and FIN [ID_2], [ID_3]"],
    ["wrong letter S1234567A, part number S7654321Z", "wrong letter S1234567A, part number S7654321Z"],
    ["MyKad 900101-14-5678 / 901301-14-5678 / 900101-00-5678", "MyKad [ID_1] / 901301-14-5678 / 900101-00-5678"],
    ["No. KP lama\nIC No: 900101145678", "No. KP lama\nIC No: [ID_1]"],
    ["NIK 3171014501900001 (perempuan)", "NIK [ID_1] (perempuan)"],
    ["NIK: 3171014501900001 NAMA: x", "NIK: [ID_1] NAMA: x"],
    ["order 9999999999999999, 3171019901900001", "order 9999999999999999, 3171019901900001"],
    ["1-1017-01234-56-1 / 1-1017-01234-56-2", "[ID_1] / 1-1017-01234-56-2"],
    ["เลขประจำตัวประชาชน: 1101701234561", "เลขประจำตัวประชาชน: [ID_1]"],
    ["Số CCCD: 001090012345, hộ chiếu: B1234567", "Số CCCD: [ID_1], hộ chiếu: [ID_2]"],
    ["Căn cước công dân số: 079203001234", "Căn cước công dân số: [ID_1]"],
    ["SSS No.: 34-1234567-8\nTIN: 123-456-789-000\nPhilHealth: 12-345678901-2", "SSS No.: [ID_1]\nTIN: [ID_2]\nPhilHealth: [ID_3]"],
    ["អត្តសញ្ញាណប័ណ្ណ៖ 012345678", "អត្តសញ្ញាណប័ណ្ណ៖ [ID_1]"],
    ["timestamps 1767225600000 and 1767225600123", "timestamps 1767225600000 and 1767225600123"],
    ["4111111111111111", "[CARD_1]"],
    ["PIC: 123456, TOPIC: 20261224, music: 1234567", "PIC: 123456, TOPIC: 20261224, music: 1234567"],
  ];
  for (const [input, want] of cases) assert.equal(m(input), want, input);
});
