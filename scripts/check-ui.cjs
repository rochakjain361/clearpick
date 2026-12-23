// Walks every screen in saved mode and fails on a browser error or anything running off the side. Needs Playwright and a running app.
// node scripts/check-ui.cjs [url] [folder for screenshots]
const { chromium } = require('playwright'), fs = require('fs'), [,, URL_ = 'http://127.0.0.1:3000/', OUT] = process.argv;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const NEEDS = ['No white cast', 'No fragrance', 'Swimming', 'Lowest price', 'Rosacea'];
async function walk(b, width, height, part) { // part: one need, or 'rest' for the first screen and How we know
  const p = await b.newPage({ viewport: { width, height } }), errors = [], seen = [];
  p.on('console', m => { if (m.type() === 'error' && !/api\/(health|decisions)/.test(m.location().url)) errors.push(m.text()); }); p.on('pageerror', e => errors.push(e.message)); // on static hosting there is no API, and the app falls back to the saved run
  const look = async name => {
    await p.waitForTimeout(500);
    const wide = await p.evaluate(() => { const w = innerWidth; return document.documentElement.scrollWidth > w ? [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 3).map(e => e.className || e.tagName) : []; });
    if (wide.length) errors.push(`${name} runs off the side: ${wide.join(', ')}`);
    if (OUT) await p.screenshot({ path: `${OUT}/${width}-${name}.png`, fullPage: true }); seen.push(name);
  };
  const btn = n => p.getByRole('button', { name: n, exact: true }).first();
  await p.goto(URL_); await p.waitForTimeout(3200); if (part === 'rest') await look('1-needs');
  for (const n of NEEDS.filter(x => x === part)) {
    await btn('ClearPick, go to the start').click(); await p.locator('.needs button', { hasText: n }).click(); await look(`2-${n}`);
    if (!await btn('Find a true fact').count()) { if (!await p.getByRole('heading', { name: 'No honest fix' }).count()) errors.push(`${n}: no result`); continue; }
    await btn('Find a true fact').click(); await p.locator('.more summary').first().click(); await btn('An exaggerated claim').click(); await p.waitForTimeout(500); await look(`3-${n}-blocked`);
    if (!await btn('Test again').isDisabled()) errors.push(`${n}: an exaggerated claim could be tested`);
    await btn('Go back to the AI draft').click(); await p.waitForTimeout(500); await look(`3-${n}`); await btn('Test again').click();
    await btn('Make the decision').and(p.locator(':enabled')).waitFor({ timeout: 20000 }); await look(`4-${n}`);
    // the shopper panel, by keyboard only
    const who = p.locator('button.person').nth(12); await who.focus(); await p.keyboard.press('Enter'); await p.getByRole('dialog').waitFor(); await look(`4-${n}-shopper`);
    for (let i = 0; i < 5; i++) await p.keyboard.press('Tab');
    if (!await p.evaluate(() => document.querySelector('[role=dialog]').contains(document.activeElement))) errors.push('focus left the shopper panel');
    if (/Sunna|Kavya|Plainskin|Tidal|\bP[1-5]\b/.test(await p.locator('body').innerText())) errors.push(`${n}: a rival is named`);
    await p.keyboard.press('Escape'); if (await p.getByRole('dialog').count()) errors.push('Escape did not close the panel');
    if (!await who.evaluate(e => e === document.activeElement)) errors.push('focus did not return to the shopper');
    await btn('Make the decision').click(); await look(`5-${n}`); await btn('Publish to sample store').click(); await look(`5-${n}-published`); await btn('Undo').click();
  }
  if (part !== 'rest') { await p.close(); return { width, part, screens: seen.length, errors }; }
  await btn('ClearPick, go to the start').click(); await p.locator('.needs button', { hasText: 'No white cast' }).click(); await btn('Find a true fact').click(); await p.locator('.more summary').first().click(); await btn('A true but unrelated fact').click(); await p.waitForTimeout(500); await btn('Test again').click();
  await btn('Make the decision').and(p.locator(':enabled')).waitFor({ timeout: 20000 }); await look('4-unrelated');
  await p.getByRole('link', { name: 'How we know' }).click(); await look('6-evals');
  await p.getByRole('tab', { name: 'Evals' }).focus(); await p.keyboard.press('ArrowRight'); await look('6-guardrails');
  await p.locator('.picker button', { hasText: 'Fragrance-free.' }).click(); if (!/AI checker.*Stopped here/s.test(await p.locator('.track').innerText())) errors.push('gate demo: Fragrance-free should stop at the AI checker'); await look('6-guardrails-ai');
  await p.keyboard.press('Tab'); await p.getByRole('tab', { name: 'Analytics' }).click(); await look('6-analytics');
  await btn('Back to the steps').click(); if (!await p.locator('main h1').count()) errors.push('did not return to the steps');
  await p.close(); return { width, part, screens: seen.length, errors };
}
(async () => { const b = await chromium.launch(), jobs = [...NEEDS, 'rest'].flatMap(x => [[1440, 900, x], [375, 812, x]]), out = []; while (jobs.length) out.push(...await Promise.all(jobs.splice(0, 4).map(j => walk(b, ...j)))); await b.close(); for (const o of out) console.log(o.errors.length ? 'FAIL' : 'ok  ', `${o.width}px`, o.part, `${o.screens} screens`, o.errors.join(' | ')); process.exit(out.some(o => o.errors.length) ? 1 : 0); })().catch(e => { console.error(e.message); process.exit(1); });
