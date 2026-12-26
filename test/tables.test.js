// Labels and values in the cells of a table, as copied from a spreadsheet, a document or a web page: without a colon.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mask, detect, readTable } from "../src/engine.js";

const m = (text) => mask(text).text;

// [what, the text, what must be gone, what must stay]. All of it is made up.
const GOOD = [
 ["No above the numbers of the rows", "No\tDepartment\tName\tPhone\n1\tSales\tLina Sok\t012 345 678\n2\t\tDara\t012 345 679\n3\tFinance\tVanna\t", ["Lina Sok","Dara","Vanna","012 345 678","012 345 679"], ["Sales","Finance","No\t"]],
 ["one cell on each line, under a title", "Staff\nName\nDepartment\nPhone\nLina Sok\nSales\n012 345 678\nDara\nFinance\n012 345 679\nPage 2", ["Lina Sok","Dara","012 345 678","012 345 679"], ["Staff\nName\nDepartment\nPhone","Sales","Finance","Page 2"]],
 ["zh one cell on each line, under a title", "客户\n姓名\n部门\n电话\n陈志强\n销售部\n13812345678\n逄涛\n技术部\n13987654321", ["陈志强","逄涛","13812345678","13987654321"], ["客户\n姓名\n部门\n电话","销售部","技术部"]],
 ["an address over several lines of its cell", "Order\tCustomer\tAddress\tGoods\n\t\t12 Baker\n\t\tStreet,\n1001\tPeter Novak\tMarylebone,\tGarden chairs\n\t\tLondon NW1\n\t\t6XE\n\t\t7 Hill Road,\tTwo flower\n1002\tAnna Becker\tOxford OX1\tpots and a\n\t\t2JD\twatering can", ["12 Baker","Marylebone","London","6XE","7 Hill","Oxford","2JD","Novak","Becker"], ["Garden chairs","Two flower","pots and a","watering can","1001","1002"]],
 ["zh an address over several lines of its cell", "序号\t姓名\t住址\t备注\n1\t陈志强\t上海市浦东新区\t\n\t\t世纪大道\n\t\t100弄\n2\t李芳\t同上\t周五休息", ["上海市","世纪大道","100弄","陈志强","李芳"], ["周五休息","序号"]],
 ["an address right after its label", "地址是杭州市西湖区文三路5号麻烦尽快发货\n住址 北京市朝阳区建国路 88 号\n住所は東京都千代田区丸の内1-1-1です\n주소는 서울특별시 강남구 테헤란로 123입니다", ["西湖区","文三路5","建国路","丸の内","테헤란로"], ["麻烦尽快发货","地址是","住址","住所は","です","주소는"]],
 ["zh form", "姓名\t王小明\t性别\t男\n电话\t13800138000\t部门\t市场部\n地址\t北京市朝阳区建国路88号\t\t", ["王小明","13800138000","北京市朝阳区"], ["性别","男","市场部","部门"]],
 ["zh form, empty values", "姓名\t王小明\t电话\t\t部门\t\n职位\t经理\t邮箱\ta@b.co", ["王小明","a@b.co"], ["经理","部门"]],
 ["zh one row", "姓名\t王小明\t电话\t\t部门\t", ["王小明"], ["部门"]],
 ["zh columns", "序号\t姓名\t部门\t手机\t住址\n1\t王小明\t销售部\t13800138000\t上海市浦东新区世纪大道100号\n2\t逄涛\t技术部\t13900139000\t杭州市西湖区文三路5号", ["王小明","逄涛","上海市浦东","杭州市西湖"], ["销售部","技术部","序号"]],
 ["zh customers and goods", "客户\t产品\t数量\t单价\n王小明\t椅子\t2\t300\n李芳\t金针菇\t1\t9", ["王小明","李芳"], ["椅子","金针菇"]],
 ["zh accounts", "用户名\t密码\nadmin\tQwer1234!\nroot\t88888888", ["Qwer1234!","88888888"], ["用户名"]],
 ["zh stretched labels", "姓　　名：王小明\n电　话：91234567\n住　址：九龍旺角彌敦道123號8樓", ["王小明","91234567","彌敦道"], []],
 ["zh stretched cells", "姓 名\t王 小 明\n性 别\t女\n密 码\tabc12345", ["王 小 明","abc12345"], ["女"]],
 ["zh spaces", "收货人 王小明 13800138000 地址：北京市朝阳区建国路88号", ["王小明","13800138000","建国路"], []],
 ["zh spaces 2", "姓名 王小明 性别 男", ["王小明"], ["性别 男"]],
 ["zh name with phone in the cell", "联系人\t王小明 13800138000\n公司\t某某公司", ["王小明","13800138000"], ["某某公司"]],
 ["zh several people", "负责人\t王小明、李芳", ["王小明","李芳"], []],
 ["zh remark", "联系人\t王小明（销售部）", ["王小明"], ["销售部"]],
 ["zh list under a label", "姓名\n王小明\n逄涛\n李芳\n张伟", ["王小明","逄涛","李芳","张伟"], []],
 ["zh page copied cell by cell", "收货人\n王小明\n手机号\n13800138000\n收货地址\n广东省深圳市南山区科技园1号", ["王小明","13800138000","深圳市"], []],
 ["zh page with empty lines", "收货人\n\n王小明\n\n收货地址\n\n广东省深圳市南山区科技园1号", ["王小明","深圳市"], []],
 ["zh trad columns", "姓名\t電話\t地址\n陳大文\t9123 4567\t九龍旺角彌敦道123號8樓\n歐陽娜娜\t9123 4568\t香港中環皇后大道中1號", ["陳大文","9123 4567","9123 4568","歐陽娜娜","彌敦道","皇后大道"], []],
 ["zh ids", "护照号\tE12345678\n银行账号\t1234567890\n身份證號碼\tA1234563", ["E12345678","1234567890","A1234563"], []],
 ["zh two languages", "姓名 / Name\t电话 Phone\tDepartment 部门\nLina Sok\t012 345 678\tSales", ["Lina Sok","012 345 678"], ["Sales"]],
 ["zh group title", "基本信息\t姓名\t王小明\n\t电话\t13800138000", ["王小明"], ["基本信息"]],
 ["zh title above", "员工信息登记表\n姓名\t部门\t工资\n王小明\t销售部\t8000\n逄涛\t技术部\t9000", ["王小明","逄涛"], ["销售部","员工信息登记表"]],
 ["zh line inside a table", "姓名\t电话\n王小明\t13800138000\n（销售部）\n李芳\t13900139000", ["王小明","李芳"], []],
 ["zh address with line break", "姓名\t地址\t电话\n王小明\t\"北京市朝阳区\n建国路88号\"\t91234567", ["王小明","北京市朝阳区","建国路88号","91234567"], []],
 ["en form", "Name\tLina Sok\nPhone\t012 345 678\nAddress\t12 Street 63, Phnom Penh\nPassword\tsunshine", ["Lina Sok","012 345 678","Street 63","sunshine"], []],
 ["en lower case form", "Full name\tlina sok\nEmail\tlina@example.com", ["lina sok","lina@"], []],
 ["en name and mail", "name\tlina\nemail\tlina@example.com", ["\tlina\n"], []],
 ["en columns", "ID\tName\tEmail\tPassword\tStatus\n1\tLina\tlina@example.com\tQwer1234!\tActive\n2\tDara Chan\tdara@example.com\thunter2\tInactive", ["Lina","Dara Chan","Qwer1234!","hunter2"], ["Active","Inactive"]],
 ["en unknown headings", "Name\tFavourite colour\tPhone\nLina Sok\tRed\t012 345 678", ["Lina Sok"], ["Favourite colour","Red"]],
 ["en rank", "Rank\tName\tCountry\n1\tLina Sok\tCambodia\n2\tDara Chan\tCambodia", ["Lina Sok","Dara Chan"], ["Cambodia"]],
 ["en orders", "Order\tCustomer\tProduct\tQty\tPrice\n1001\tLina Sok\tGarden Chair\t2\t$30", ["Lina Sok"], ["Garden Chair"]],
 ["en first and last", "First name\tLast name\tDOB\nLina\tSok\t1990-01-02", ["Lina","Sok"], []],
 ["en Last, First", "Employee\tDepartment\nSok, Lina\tSales", ["Sok, Lina"], ["Sales"]],
 ["en two people", "Tenant\tLina Sok and Dara Chan\nAddress\t221B Baker Street, London", ["Lina Sok","Dara Chan","Baker Street"], []],
 ["en field value", "Field\tValue\nName\tlina sok\nEmail\tlina@example.com", ["lina sok"], []],
 ["markdown", "| Name | Phone |\n|---|---|\n| Lina Sok | 012 345 678 |\n| Dara Chan | 012 345 679 |", ["Lina Sok","Dara Chan"], []],
 ["markdown zh", "| 姓名 | 部门 |\n| :-- | --: |\n| 王小明 | 销售部 |", ["王小明"], ["销售部"]],
 ["markdown bold", "- **Name:** Lina Sok\n- **Phone:** 012 345 678\n- **Password**: Qwer1234!", ["Lina Sok","Qwer1234!"], []],
 ["psql", " id |   name    |      email\n----+-----------+------------------\n  1 | Lina Sok  | lina@example.com\n  2 | Dara Chan | dara@example.com", ["Lina Sok","Dara Chan"], []],
 ["mysql", "+----+-----------+----------+\n| id | username  | password |\n+----+-----------+----------+\n|  1 | lina      | hunter2  |\n+----+-----------+----------+", ["hunter2"], []],
 ["csv", "name,email,phone,address\nLina Sok,lina@example.com,012 345 678,\"12 Street 63, Phnom Penh\"\nDara Chan,dara@example.com,012 345 679,5 Main Street", ["Lina Sok","Dara Chan","Street 63","Main Street"], []],
 ["csv zh", "姓名,电话,密码\n王小明,13800138000,Qwer1234!\n逄涛,13900139000,abc12345", ["王小明","逄涛","Qwer1234!","abc12345"], []],
 ["csv semicolon", "Vorname;Nachname;Telefon\nAnna;Weber;0171 2345678", ["Anna","Weber"], []],
 ["gaps", "Name        Phone         Department\nLina Sok    012 345 678   Sales\nDara Chan   012 345 679   Finance", ["Lina Sok","Dara Chan"], ["Sales","Finance"]],
 ["page en", "Customer name\nLina Sok\nPhone\n012 345 678\nShipping address\n12 Street 63, Phnom Penh", ["Lina Sok","Street 63"], []],
 ["page lower case", "Name\nlina sok\nEmail\nlina@example.com", ["lina sok"], []],
 ["ja form", "氏名\t山田太郎\nフリガナ\tヤマダタロウ\n住所\t東京都港区芝公園4-2-8\n電話番号\t03-1234-5678", ["山田太郎","ヤマダタロウ","港区"], []],
 ["ja columns", "社員番号\t氏名\t部署\n1\t山田 太郎\t営業部\n2\t蓮 舫\t技術部", ["山田 太郎","蓮 舫"], ["営業部","技術部"]],
 ["ja space", "氏名 山田太郎", ["山田太郎"], []],
 ["ko form", "이름\t김민수\n전화번호\t010-1234-5678\n주소\t서울특별시 강남구 테헤란로 123\n비밀번호\tabcd1234", ["김민수","테헤란로","abcd1234"], []],
 ["ko columns", "이름\t부서\t연락처\n김민수\t영업부\t010-1234-5678\n남궁민\t기술부\t010-1234-5679", ["김민수","남궁민"], ["영업부"]],
 ["ko space", "성명 김민수", ["김민수"], []],
 ["de form", "Vorname\tAnna\nNachname\tWeber\nAnschrift\tHauptstraße 12, 10115 Berlin\nPasswort\tGeheim123", ["Anna","Weber","Hauptstraße","Geheim123"], []],
 ["de names that look like headings", "Vorname\tNachname\tTelefon\nRoland\tWieland\t0171 2345678", ["Roland","Wieland"], []],
 ["de columns", "Kunde\tArtikel\tMenge\nAnna Weber\tStuhl\t2", ["Anna Weber"], ["Stuhl"]],
 ["fr form", "Nom\tMartin\nPrénom\tAnne\nTéléphone\t01 23 45 67 89\nAdresse\t12 rue de la Paix, 75002 Paris\nMot de passe\tSoleil2026", ["Martin","Anne","rue de la Paix","Soleil2026"], []],
 ["fr columns", "Nom du client\tMontant\tDate\nAnne Martin\t120 €\t12/12/2026", ["Anne Martin"], ["120 €"]],
 ["es form", "Nombre y apellidos\tAna García López\nDirección\tCalle Mayor 5, 28013 Madrid\nContraseña\tClave2026", ["Ana García López","Calle Mayor","Clave2026"], []],
 ["pt form", "Nome completo\tAna de Souza\nEndereço\tRua Augusta 100, São Paulo\nSenha\tSenha2026", ["Ana de Souza","Rua Augusta","\tSenha2026"], []],
 ["km", "ឈ្មោះ\tសុខ លីណា\nលេខទូរស័ព្ទ\t012 345 678", ["សុខ លីណា"], []],
 ["Name with a Khmer name", "Name\tសុខ លីណា", ["សុខ លីណា"], []],
 ["vi", "Họ và tên\tNguyễn Văn An\nSố điện thoại\t0912 345 678", ["Nguyễn Văn An"], []],
 ["capitals", "NAME\tLINA SOK\nPASSPORT NO.\tN1234567", ["LINA SOK","N1234567"], []],
 ["name comes back in the text", "Name\tLina Sok\nPhone\t012 345 678\n\nPlease write to Lina Sok.", ["Lina Sok"], ["Please write to"]],
 ["columns side by side", "甲方\t王小明\t乙方\t李芳", ["王小明","李芳"], []],
 ["contact sheet", "Contact\tLina Sok\tlina@example.com\t012 345 678", ["Lina Sok"], []],
 ["windows line ends", "姓名\t电话\r\n王小明\t13800138000\r\n逄涛\t13900139000\r\n", ["王小明","逄涛"], []],
 ["numbered", "1. 姓名\t王小明\n2. 联系电话\t91234567", ["王小明","91234567"], []],
 ["token", "API key\tsk_abc123def456\nSecret\tZx81kLm02pQ", ["sk_abc123def456","Zx81kLm02pQ"], []],
];
GOOD.push(
 ["one cell a line, zh", "人员名单\n序号\n姓名\n部门\n住址\n1\n逄涛\n销售部\n杭州市西湖区文三路5号\n2\n李芳\n技术部\n上海市浦东新区世纪大道100号", ["李芳","世纪大道","文三路"], ["销售部","技术部","人员名单"]],
 ["one cell a line, zh 2", "姓名\n电话\n部门\n逄涛\n91234567\n销售部\n李芳\n91234568\n技术部", ["逄涛","91234567","李芳","91234568"], ["销售部","技术部"]],
 ["one cell a line, en", "Name\nEmail\nPhone\nLina Sok\nlina@example.com\n012 345 678\nDara\ndara@example.com\n012 345 679", ["Lina Sok","\nDara\n"], []],
 ["one cell a line, one person", "姓名\n部门\n王小明\n销售部", ["王小明"], ["销售部"]],
 ["one cell a line, then text", "序号\n姓名\n部门\n住址\n1\n逄涛\n销售部\n杭州市西湖区文三路5号\n2\n李芳\n技术部\n上海市浦东新区世纪大道100号\nContract\nTenant\nlina sok\nAddress\n12 Street 63, Phnom Penh\n逄涛 已签字。", ["逄涛","李芳","文三路","世纪大道","lina sok","Street 63"], ["已签字"]],
 ["radicals and full width", "姓名\t王⼩明\n住址\t杭州市⻄湖区⽂三路5号\n電話番号\t０９０－１２３４－５６７８\nＥメール\tｌｉｎａ＠ｅｘａｍｐｌｅ．ｃｏｍ", ["王⼩明","⻄湖区","５６７８","ｌｉｎａ"], []],
 ["spaces that do not break", "Phone: 012\u00a0345\u00a0678, IBAN GB82\u00a0WEST\u00a01234\u00a05698\u00a07654\u00a032", ["678","7654"], []],
 ["companies in a list of customers", "客户\t联系电话\n北京某某科技有限公司\t91234567\n王小明\t91234568", ["北京某某科技","王小明"], []],
 ["contact by 联系方式", "姓名\t联系方式\n逄涛\t91234567", ["逄涛","91234567"], []],
);
const CALM = [
 ["words after the word address that are none", "地址为空时返回市场价 5 元\nIP地址是北京市的机房 3 号\n地址是什么？在市中心，路很好找，3 点前到\n住所は次のページの3番に書いてください\n주소는 다음 페이지 3번에 적어 주세요"],
 ["yes and no", "Question\tAnswer\nMarried\tNo\nPets\tNo\nNo\tYes"],
 ["clauses", "承租人\t应当按时支付租金\n出租人\t负责房屋的日常维修\nTenant\tpays rent on time every month"],
 ["ja clauses", "賃借人\t期日までに賃料を支払うこと\n임차인\t월세를 납부한다"],
 ["contact form", "Name\nEmail\nMessage\nSend\nThank You\nWe Will Answer Soon\nPrivacy Policy"],
 ["one cell a line, goods", "Product\nName\nColour\nPrice\n1\nGarden Chair\nGreen\n$30\n2\nOffice Desk\nBlack\n$90"],
 ["filter panel", "部门\n状态\n日期\n全部\n进行中\n本周\n市场部\n已完成\n上周"],
 ["manual", "Parameter\tType\tDescription\nname\tstring\tThe name of the user\nemail\tstring\tThe email address\npassword\tstring\tAt least 8 characters\ntoken\tstring\tSee below"],
 ["manual md", "| Field | Type | Required | Description |\n|---|---|---|---|\n| `name` | String | Yes | Customer name |\n| `password` | String | Yes | Minimum length |\n| `address` | Object | No | Postal address |"],
 ["sql schema", "Column\tType\tNullable\nid\tint\tno\nname\tvarchar(255)\tno\npassword\tvarchar(255)\tno\naddress\ttext\tyes"],
 ["products", "Product\tName\tColour\tPrice\n1\tGarden Chair\tGreen\t$30\n2\tOffice Desk\tBlack\t$90"],
 ["products zh", "商品名称\t规格\t数量\t单价\n金针菇\t500g\t2\t9\n方便面\t5包\t1\t12\n高山茶\t1盒\t1\t99"],
 ["goods named 名称", "名称\t高山茶\n单价\t99"],
 ["files", "Name\tSize\tType\nAnnual Report\t2 MB\tPDF\nHoliday Pictures\t30 MB\tFolder"],
 ["operators", "Operator\tName\tURL Encoded\neq\tEquals\t%3D\nne\tNot Equals\t%3E"],
 ["menu", "Home\nProducts\nContact\nPrivacy Policy\nTerms Of Use\nAbout Us"],
 ["menu 2", "Customers\nSuccess Stories\nStudents\nSummer School\nTeachers\nTeaching Materials\nSupport"],
 ["login page", "Email\nEnter your email\nPassword\nForgot password\nLog in"],
 ["settings page", "Password\tChange\nEmail\tVerified\nLanguage\tEnglish"],
 ["sign-up form", "Name\nEnter your name\nPassword\nEnter your password\nAddress\nStreet and number"],
 ["zh sign-up form", "姓名\n请输入姓名\n密码\n请输入密码\n地址\n请选择省市区"],
 ["timetable", "时间\t周一\t周二\t周三\n上午\t语文\t数学\t英语\n下午\t体育\t美术\t音乐"],
 ["weather", "City\tWeather\tTemperature\nPhnom Penh\tSunny\t31\nSiem Reap\tRain\t29"],
 ["sales", "Region\tQ1\tQ2\tQ3\nNorth\t120\t130\t140\nSouth\t90\t95\t99"],
 ["zh prose", "申请人 应当在 三十日内 提出申请。\n负责人 方面 的问题\n联系人 方式 如下\n姓名 高级 工程师"],
 ["zh notes", "姓名 时间 地点\n联系人 单位 职务"],
 ["ja prose", "氏名 必須\nお名前 入力してください\n担当者 部署 役職"],
 ["ko prose", "이름 필수 입력\n성명 기재 요망"],
 ["en prose", "Dear all,\n\nThe customer and the seller agree on the following terms. The name of the product is Garden Chair.\n\nContact us at any time.\nBest regards"],
 ["yaml", "name: build\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Install\n        run: npm ci"],
 ["code", "const name  = 'x';\nlet address\nlet currentOffset = offset + 1\nif (net.isIPv4(address)) {\n  return a || b || c;\n}"],
 ["ini", "[client]\nport = 3306\n[owner]\nhome = /var"],
 ["ls", "-rw-r--r--  1 nan  staff  1234 Dec 26 00:00 name\n-rw-r--r--  1 nan  staff  1234 Dec 26 00:00 address"],
 ["hexdump", "Address\tValue\n0x00401000\t55 48 89 e5\n0x00401010\t48 83 ec 10"],
 ["network", "IP address\tNetmask\tGateway\n10.0.0.1\t255.255.255.0\t10.0.0.254".replace(/10\.0\.0\.\d+/g, "localhost")],
 ["npm config", "password\nprefer-dedupe\nprefer-offline\nprefer-online"],
 ["release table", "Version\tDate\tNotes\n1.2.0\t2026-12-01\tNew Export Menu\n1.1.0\t2026-11-01\tFaster Start"],
 ["grades", "科目\t成绩\n语文\t90\n数学\t95"],
 ["zh report", "项目\t负责部门\t进度\n官网改版\t市场部\t80%\n系统升级\t技术部\t60%"],
 ["countries", "Country\tCapital\nCambodia\tPhnom Penh\nFrance\tParis"],
 ["books", "Title\tYear\nWar and Peace\t1869\nGreat Expectations\t1861"],
 ["keyboard", "Key\tAction\nCtrl+C\tCopy\nCtrl+V\tPaste"],
 ["ascii drawing", "+------+     +------+\n| Name | --> | Mask |\n+------+     +------+"],
 ["shell", "cat names.txt | sort | uniq -c | head\nps aux | grep owner | awk '{print $2}'"],
 ["typescript", "type A = string | number | null;\ntype Name = First | Last | Both;"],
];

for (const [what, text, gone, stay] of GOOD) test("table: " + what, () => {
  const out = m(text);
  for (const g of gone) assert.ok(!out.includes(g), `${g} is still in ${JSON.stringify(out)}`);
  for (const s of stay) assert.ok(out.includes(s), `${s} is gone from ${JSON.stringify(out)}`);
});

// Tables, menus, manuals and code without anything private.
for (const [what, text] of CALM) test("table left alone: " + what, () => assert.equal(m(text), text));

test("a table is masked in place: labels, tabs and line ends stay", () => {
  assert.equal(m("姓名\t电话\t密码\r\n王小明\t91234567\tQwer1234!\r\n"), "姓名\t电话\t密码\r\n[NAME_1]\t[PHONE_1]\t[SECRET_1]\r\n");
  assert.equal(m("| Name | Phone |\n|---|---|\n| Lina Sok | 012 345 678 |"), "| Name | Phone |\n|---|---|\n| [NAME_1] | [PHONE_1] |");
});

test("a value ends where its cell ends", () => {
  assert.equal(m("Address: 12 Main Street, Dublin\tOrders\t55 Items"), "Address: [ADDRESS_1]\tOrders\t55 Items");
  assert.equal(m("地址：北京市朝阳区建国路88号\t共 3 单\t已完成"), "地址：[ADDRESS_1]\t共 3 单\t已完成");
  assert.equal(m("Tenant: Michael Johnson\tSales Manager"), "Tenant: [NAME_1]\tSales Manager");
});

test("two tables, one after the other: the first row of the one is no heading for the other", () => {
  assert.equal(m("姓名\t王小明\t性别\t男\n\n基本信息\t\t姓名\t联系方式\n1\t甲组\t李芳\t91234568"), "姓名\t[NAME_1]\t性别\t男\n\n基本信息\t\t姓名\t联系方式\n1\t甲组\t[NAME_2]\t[PHONE_1]");
});

test("names that end like a heading are names in a column of people", () => {
  assert.equal(m("姓名\t部门\n陈序\t销售部\n张号\t技术部\n合计\t2"), "姓名\t部门\n[NAME_1]\t销售部\n[NAME_2]\t技术部\n合计\t2");
});

test("a type that is switched off is not looked for in tables either", () => {
  assert.equal(mask("姓名\t王小明\n密码\tQwer1234!", { types: ["SECRET"] }).text, "姓名\t王小明\n密码\t[SECRET_1]");
});

test("in a table from a file every value under a name column is a name", () => {
  const rows = [["Name", "Team"], ["lina", "Red"], ["the dutch office", "Blue"]];
  assert.deepEqual(readTable(rows, { sheet: true }).map((f) => [f.row, f.col, f.type]), [[1, 0, "NAME"]]);
  assert.deepEqual(readTable(rows), []);
});

test("long lists of names are found everywhere, whole words only", () => {
  const people = Array.from({ length: 60 }, (_, i) => `Anna ${String.fromCharCode(65 + i % 26)}${"abcdefghij"[i % 10]}${"klmnopqrst"[Math.floor(i / 10)]}er`);
  const out = m(`Name\tPhone\n${people.map((p, i) => `${p}\t012 345 ${100 + i}`).join("\n")}\n\n${people[59]} met ${people[3]}s and ${people[3]}.`);
  assert.match(out, /\[NAME_60\] met \[NAME_61\] and \[NAME_4\]\.$/); // a longer name is another person
});

test("tables stay fast: many people, and hostile input", () => {
  const fill = (s) => s.repeat(Math.ceil(5e5 / s.length));
  const inputs = ["姓名\t电话\n" + Array.from({ length: 2e4 }, (_, i) => `王${String.fromCharCode(0x4e00 + i % 5000, 0x5000 + (i % 97))}\t138${1e7 + i}`).join("\n"),
    ...["姓名\t", "Name\tLina Sok\t", "姓名\n", "Contact\nLina Sok\n", "|", "name|", "\t", "a  ", '\t"a', '\t"a\n', "name,email,phone\n", "-\n", "-", " ", "**", "姓 ", "\t   "].map(fill),
    "name,email\n" + fill('"a,"'), "电话\n" + fill("12345678\n"), "密码\n" + fill("a1b2c3d4\n"), "Name\t" + fill("1 ") + "x", fill(" ") + "x"];
  for (const s of inputs) {
    const t = performance.now();
    detect(s);
    const ms = performance.now() - t;
    assert.ok(ms < 3000, `${JSON.stringify(s.slice(0, 16))}… took ${ms | 0} ms`);
  }
});
