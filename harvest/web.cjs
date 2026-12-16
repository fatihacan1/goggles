// Harvests screenshots of web pages with a box for every clickable thing on them, read from the page itself
// (the DOM knows exactly where each button, link, field and toggle is), and writes them as a COCO dataset.
// Usage: node harvest/web.cjs <sites.txt> <out dir> [pages per site]
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CLASSES = ['button', 'icon', 'link', 'input', 'toggle'];
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VIEWS = [[1280, 800], [1440, 900], [1920, 1080], [1366, 768], [1024, 768]];
const pick = a => a[Math.floor(Math.random() * a.length)];

// Runs in the page: every visible, uncovered, clickable element with its class.
function collect() {
  const W = innerWidth, H = innerHeight, out = [];
  const sel = 'a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=option],[role=textbox],[role=searchbox],[onclick],[tabindex]:not([tabindex="-1"]),[contenteditable=""],[contenteditable=true]';
  const seen = new Set();
  for (const el of document.querySelectorAll(sel)) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.1) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.width > W * 0.9 || r.height > H * 0.6) continue;
    const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(W, r.right), y1 = Math.min(H, r.bottom);
    if (x1 - x0 < 6 || y1 - y0 < 6 || (x1 - x0) * (y1 - y0) < 0.6 * r.width * r.height) continue;
    // not covered: the centre hits the element or something inside it
    const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    if (!hit || !(hit === el || el.contains(hit) || hit.contains(el))) continue;
    // skip a wrapper when a clickable child is the real target
    if (el.querySelector('a[href],button,input,select,textarea,[role=button],[role=link]')) continue;
    const tag = el.tagName.toLowerCase(), role = (el.getAttribute('role') || '').toLowerCase(), type = (el.getAttribute('type') || '').toLowerCase();
    let cls;
    if (['checkbox', 'radio'].includes(type) || ['checkbox', 'radio', 'switch'].includes(role)) cls = 'toggle';
    else if ((tag === 'input' && !['button', 'submit', 'reset', 'image', 'hidden', 'range', 'color', 'file'].includes(type)) || tag === 'textarea' || tag === 'select' || ['combobox', 'textbox', 'searchbox'].includes(role) || el.isContentEditable) cls = 'input';
    else {
      const text = (el.innerText || el.value || '').trim();
      const small = r.width <= 56 && r.height <= 56;
      if (!text && small) cls = 'icon';
      else if (tag === 'a' && !role && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.borderStyle === 'none') cls = 'link';
      else cls = 'button';
    }
    const key = [x0, y0, x1, y1].map(Math.round).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ cls, box: [x0, y0, x1 - x0, y1 - y0] });
  }
  return out;
}

(async () => {
  const [sitesFile, outDir, perSiteArg] = process.argv.slice(2);
  const perSite = +perSiteArg || 3;
  const sites = fs.readFileSync(sitesFile, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  const imgDir = path.join(outDir, 'images');
  fs.mkdirSync(imgDir, { recursive: true });
  const annFile = path.join(outDir, 'boxes.jsonl');
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  let shots = 0;
  for (const site of sites) {
    const [w, h] = pick(VIEWS);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: process.env.DARK ? 'dark' : (Math.random() < 0.35 ? 'dark' : 'light'), locale: pick(['en-US', 'tr-TR', 'de-DE']) });
    const page = await ctx.newPage();
    const queue = [site.startsWith('http') ? site : `https://${site}`];
    const visited = new Set();
    try {
      while (queue.length && visited.size < perSite) {
        const url = queue.shift();
        if (visited.has(url)) continue;
        visited.add(url);
        try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 }); } catch (e) { console.error(url, e.message.split('\n')[0]); continue; }
        await page.waitForLoadState('load', { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(2000);
        for (const scroll of [0, h * 0.9]) {
          if (scroll) { await page.mouse.wheel(0, scroll); await page.waitForTimeout(700); }
          const items = await page.evaluate(collect).catch(() => []);
          if (items.length < 4) continue;
          const name = `web-${Date.now()}-${shots}.png`;
          await page.screenshot({ path: path.join(imgDir, name) });
          fs.appendFileSync(annFile, JSON.stringify({ image: name, width: w, height: h, url, items }) + '\n');
          shots++;
        }
        const links = await page.$$eval('a[href]', (as, host) => as.map(a => a.href).filter(u => { try { return new URL(u).host === host; } catch { return false; } }), new URL(page.url()).host).catch(() => []);
        for (let i = 0; i < 4 && links.length; i++) queue.push(links.splice(Math.floor(Math.random() * links.length), 1)[0]);
      }
    } catch (e) { console.error(site, e.message); }
    await ctx.close();
    console.log(`${site}: ${visited.size} pages, total ${shots} shots`);
  }
  await browser.close();
})();
