import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const languages = [
  { code: "pa", change: "ਸ਼ਹਿਰ ਬਦਲੋ", city: "ਕੋਲਕਾਤਾ", explore: "3D ਵਿੱਚ ਵੇਖੋ", search: "ਕੋਲਕਾਤਾ ਵਿੱਚ ਲੱਭੋ",
    station: "ਸਿਆਲਦਾਹ", metro: "ਮੈਟਰੋ", status: "ਸਿਮੂਲੇਟ ਕੀਤੀਆਂ ਰੇਲਾਂ", share: "ਦ੍ਰਿਸ਼ ਸਾਂਝਾ ਕਰੋ",
    dialog: "ਇਹ ਦ੍ਰਿਸ਼ ਸਾਂਝਾ ਕਰੋ", close: "ਵਿੰਡੋ ਬੰਦ ਕਰੋ", delhiSearch: "ਦਿੱਲੀ ਵਿੱਚ ਲੱਭੋ", landmark: "ਇੰਡੀਆ ਗੇਟ" },
  { code: "ta", change: "நகரத்தை மாற்று", city: "கொல்கத்தா", explore: "முப்பரிமாணத்தில் பார்", search: "கொல்கத்தா நகரில் தேடு",
    station: "சியால்தா", metro: "மெட்ரோ", status: "உருவக ரயில்கள்", share: "காட்சியைப் பகிர்",
    dialog: "இந்தக் காட்சியைப் பகிர்", close: "உரையாடலை மூடு", delhiSearch: "டெல்லியில் தேடு", landmark: "இந்தியா கேட்" },
  { code: "hi", change: "शहर बदलें", city: "कोलकाता", explore: "3D में देखें", search: "कोलकाता में खोजें",
    station: "सियालदह", metro: "मेट्रो", status: "सिम्युलेटेड रेलगाड़ियाँ", share: "दृश्य साझा करें",
    dialog: "यह दृश्य साझा करें", close: "संवाद बंद करें", delhiSearch: "दिल्ली में खोजें", landmark: "इंडिया गेट" },
  { code: "bn", change: "শহর বদলান", city: "কলকাতা", explore: "3D-তে ঘুরে দেখুন", search: "কলকাতা-তে খুঁজুন",
    station: "শিয়ালদহ", metro: "মেট্রো", status: "সিমুলেটেড ট্রেন", share: "দৃশ্য শেয়ার করুন",
    dialog: "এই দৃশ্য শেয়ার করুন", close: "ডায়ালগ বন্ধ করুন", delhiSearch: "দিল্লিতে খুঁজুন", landmark: "ইন্ডিয়া গেট" },
];
const chunks = (paths) => [...new Set(paths.filter((path) => /\/assets\/locale-(?:hi|bn|pa|ta)-.+\.js$/.test(path)))];

async function checkLanguage(spec, mobile) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 844 },
    isMobile: mobile, hasTouch: mobile,
  });
  try {
    const page = await context.newPage();
    const errors = [];
    const paths = [];
    context.on("request", (request) => paths.push(new URL(request.url()).pathname));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}/?city=kolkata`);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 35_000 });
    await page.getByRole("button", { name: "Change city" }).click();
    assert.deepEqual(chunks(paths), []);
    await page.getByLabel("Language").selectOption(spec.code);
    await page.getByRole("heading", { name: new RegExp(spec.city), level: 1 }).waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), spec.code);
    assert.equal(chunks(paths).length, 1);
    assert.ok(chunks(paths)[0].includes(`locale-${spec.code}-`));
    await page.getByRole("button", { name: spec.change, exact: true }).click();
    await page.getByRole("button", { name: spec.explore, exact: true }).click();
    await page.getByLabel(spec.search, { exact: true }).fill(spec.station);
    await page.getByRole("button", { name: new RegExp(spec.station) }).click();
    await page.getByRole("button", { name: spec.metro, exact: true }).click();
    await page.getByText(spec.status, { exact: false }).waitFor();
    await page.getByRole("button", { name: "Indian Museum", exact: true }).waitFor();
    await page.getByRole("button", { name: spec.share, exact: true }).click();
    await page.getByRole("dialog", { name: spec.dialog }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("button", { name: spec.close }).click();
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: spec.explore }).click();
    await page.getByLabel(spec.search, { exact: true }).waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), spec.code);
    await context.setOffline(false);

    await page.goto(origin);
    await page.getByRole("button", {name: spec.explore, exact:true}).click();
    const search = page.getByLabel(spec.delhiSearch, { exact: true });
    await search.waitFor();
    await page.keyboard.press("/");
    assert.ok(await search.evaluate((input) => document.activeElement === input));
    await search.fill(spec.landmark);
    await page.getByRole("button", { name: spec.landmark, exact: true }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log(`${spec.code} ${mobile ? "mobile" : "desktop"} passed: lazy load, translated controls, local-script search in Kolkata and Delhi, fallback copy, persistence and offline 3D`);
  } finally {
    await context.close();
  }
}

try {
  for (const spec of languages) {
    for (const mobile of [false, true]) await checkLanguage(spec, mobile);
  }
} finally {
  await browser.close();
}
