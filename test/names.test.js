// Names and addresses in running English text, with no label in front of them.
import test from "node:test";
import assert from "node:assert/strict";
import { mask, restore, detect } from "../src/engine.js";

const m = (text, o) => mask(text, o).text;
const values = (text, type) => detect(text).filter((s) => s.type === type).map((s) => text.slice(s.start, s.end));
const names = (text) => values(text, "NAME");
const streets = (text) => values(text, "ADDRESS");

test("names in the middle of a sentence", () => {
  assert.equal(m("Could you ask Sarah Whitfield to send the draft to Raj Patel before Friday?"), "Could you ask [NAME_1] to send the draft to [NAME_2] before Friday?");
  assert.equal(m("My manager Priya thinks the deadline is too tight."), "My manager [NAME_1] thinks the deadline is too tight.");
  assert.deepEqual(names("Lunch with Nguyen Van Minh, Kwame Owusu-Ansah and Siobhán O'Connor."), ["Nguyen Van Minh", "Kwame Owusu-Ansah", "Siobhán O'Connor"]);
  assert.deepEqual(names("Meeting with J. R. Hartley and Maria T. Gonzalez at 3."), ["J. R. Hartley", "Maria T. Gonzalez"]);
  assert.deepEqual(names("The tenant, Oluwaseun Adebayo, left on Monday."), ["Oluwaseun Adebayo"]);
  assert.deepEqual(names("Please forward it to Tomasz and Mei-Ling."), ["Tomasz", "Mei-Ling"]);
  assert.deepEqual(names("Employee: DANIEL KOWALSKI\nSigned by MARGARET ODELL"), ["DANIEL KOWALSKI", "MARGARET ODELL"]);
});

test("a name found once is masked in its shorter forms too", () => {
  const text = "Olivia Martin joined on Monday. Olivia sits next to Greg, and Martin's desk is free.";
  assert.equal(m(text), "[NAME_1] joined on Monday. [NAME_2] sits next to [NAME_3], and [NAME_4]'s desk is free.");
  assert.equal(restore(m(text), mask(text).vault).text, text);
});

test("titles, relatives and roles say that a name follows", () => {
  assert.deepEqual(names("Mr. Abernethy called, and Dr. Osei-Tutu will see him."), ["Abernethy", "Osei-Tutu"]);
  assert.deepEqual(names("my landlord mr. abernethy wont return the deposit"), ["abernethy"]);
  assert.deepEqual(names("My wife Ngozi and our neighbour Stellan are coming."), ["Ngozi", "Stellan"]);
  assert.deepEqual(names("Aunt Marjorie fell; PC Rourke took the statement."), ["Marjorie", "Rourke"]);
});

test("names typed in lower case next to a word that tells", () => {
  assert.deepEqual(names("omg did u see the email from doug harmon?? he said we need it"), ["doug harmon"]);
  assert.deepEqual(names("hi maria, can you call me"), ["maria"]);
});

test("names in chats, mails and data", () => {
  assert.deepEqual(names("[09:14] Leila Haddad: are we on?\n[09:15] Tom: yes"), ["Leila Haddad", "Tom"]);
  assert.deepEqual(names("From: Anneliese Brandt <a.brandt@example.com>\nTo: Kofi Mensah <k.mensah@example.com>"), ["Anneliese Brandt", "Kofi Mensah"]);
  assert.deepEqual(names('{"first": "Ingrid", "last": "Solberg", "plan": "pro"}'), ["Ingrid", "Solberg"]);
  assert.deepEqual(names("Thanks,\n- Rob"), ["Rob"]);
});

test("words that are also names stay when they are used as words", () => {
  for (const text of [
    "Will the report be ready in May? Mark the date and bill the client.",
    "Grace period: 30 days. Hope for the best, and grant access to the art team.",
    "Chase the invoice. Drive safely. Rose bushes need water, and Frank feedback helps.",
    "May I ask what the Court decided? Will do. Bill of materials attached.",
    "The Will of the People and the Hope Diamond are on page 4.",
    "Mark as read, Mark all as done, Bill to, Ship to, Grant Type, Summer Sale, Dawn to Dusk.",
  ]) assert.equal(m(text), text);
});

test("places, companies, products and public names stay readable", () => {
  for (const text of [
    "The Leeds office moves to Washington; the Austin team stays in San Antonio.",
    "Compare Morgan Stanley, Wells Fargo and Johnson & Johnson.",
    "What did Albert Einstein write to Franklin D. Roosevelt?",
    "Summarise the plot of Romeo and Juliet and of Harry Potter.",
    "Use an Allen key, a Phillips screwdriver and a Stanley knife.",
    "Install Jenkins, Maven and Apache Kafka on Ubuntu Server.",
    "Order Tom Yum soup and a Shirley Temple.",
    "The Gregorian Calendar, Brent Crude and the Dow Jones are explained in Chapter 4.",
    "Is it faster in Ruby, Julia or Perl? Ask Claude, Gemini or Siri.",
    "Play it on PC Gamer or PC World.",
  ]) assert.equal(m(text), text);
});

test("street addresses in a sentence", () => {
  assert.equal(m("Please ship it to 45 Birchwood Lane, Apt 3B, Portland, OR 97205 by Friday."), "Please ship it to [ADDRESS_1] by Friday.");
  assert.equal(m("We live at 118 maple ave, springfield il 62704 now"), "We live at [ADDRESS_1] now");
  assert.deepEqual(streets("She moved from 7 Elm Street to 1420 NW 23rd Ave last year."), ["7 Elm Street", "1420 NW 23rd Ave"]);
  assert.deepEqual(streets("Her flat is Flat 2, 19 Kings Road, London SW3 4PX."), ["Flat 2, 19 Kings Road, London SW3 4PX"]);
  assert.deepEqual(streets("Write to P.O. Box 704, Yorktown Heights, NY 10598."), ["P.O. Box 704, Yorktown Heights, NY 10598"]);
  assert.deepEqual(streets("ok its 3 harebell close, norwich nr4 7qp"), ["3 harebell close, norwich nr4 7qp"]);
  assert.deepEqual(streets("Unit 5, 22 Queen Street, Brisbane QLD 4000"), ["Unit 5, 22 Queen Street, Brisbane QLD 4000"]);
  assert.deepEqual(streets("Toronto office: 200 King Street West, Toronto, ON M5H 3T4"), ["200 King Street West, Toronto, ON M5H 3T4"]);
});

test("an address over several lines, as on an envelope", () => {
  assert.equal(m("Ikechukwu Nwosu\nApt 5C\n930 N Halsted Pkwy\nChicago, IL 60622"), "[NAME_1]\n[ADDRESS_1]\n[ADDRESS_2]\n[ADDRESS_3]");
  assert.equal(m("SHIP TO: MARGARET ODELL\n19 KINGS ROAD\nAPT 6\nLONDON SW3 4PX"), "SHIP TO: [NAME_1]\n[ADDRESS_1]\n[ADDRESS_2]\n[ADDRESS_3]");
});

test("numbers and places that are no address", () => {
  for (const text of [
    "Turn left on Main Street and walk 5 blocks to Market Square.",
    "The 2024 Park Avenue renovation took 14 months.",
    "Trams 4 and 11 stop at Market Square every 8 minutes.",
    "Sherlock Holmes lived at 221B Baker Street; the President at 1600 Pennsylvania Avenue.",
    "Top 10 Places to visit, 3 Ways to save, 2 Court cases.",
    "Version 4 Drive, 128 GB flash drive, 2 Tennis Courts and 12 Parking Places.",
    "On 12 March 2026 the 7 Way valve was replaced.",
  ]) assert.equal(m(text), text);
});

test("passwords, codes and bank numbers in a sentence", () => {
  assert.equal(m("The wifi password for the training room is Kettle-Mango-31, ok?"), "The wifi password for the training room is [SECRET_1], ok?");
  assert.equal(m("Temp password issued: Quill-Basin-58x"), "Temp password issued: [SECRET_1]");
  assert.equal(m("he'll need the lockbox code, which is 90317."), "he'll need the lockbox code, which is [SECRET_1].");
  assert.equal(m("curl -u admin:Wint3rIsHere https://api.example.com/v1"), "curl -u [SECRET_1] https://api.example.com/v1");
  assert.equal(m("sort code 20-45-18, account 31926819"), "sort code [CARD_1], account [CARD_2]");
  assert.equal(m("Her number is 312 555 0165."), "Her number is [PHONE_1].");
  for (const text of [
    "Your password must be at least 8 characters long and contain 1 number.",
    "The password for the account is wrong again. Forgot password? It's easy to reset.",
    "Enter the 6-digit security code we sent. Error code 40013 while loading.",
    "curl -u user:password https://api.example.com/v1",
    "A password manager such as 1Password opens password-protected ZIP files.",
    "The building code 2021 edition and the account for 2024 results.",
  ]) assert.equal(m(text), text);
});

test("the new rules stay fast on large and hostile input", () => {
  const long = "Sarah Whitfield met Raj Patel at 45 Birchwood Lane, Portland, OR 97205 on Monday.\n".repeat(2500);
  for (const text of [long, "Anna ".repeat(40000), "12 Main ".repeat(25000), "A. ".repeat(60000), "Mr. ".repeat(50000), "password is ".repeat(16000), "account 12 ".repeat(16000), "at 1 a ".repeat(25000)]) {
    const start = performance.now();
    detect(text);
    const ms = performance.now() - start;
    assert.ok(ms < 2500, `${JSON.stringify(text.slice(0, 20))} took ${Math.round(ms)} ms`);
  }
});
