// Attempts to break the Step 0 result: a true but irrelevant fact, ten differently worded shoppers, and a second model.
import { ask, settings } from '../server/ai.js';
import { withFix, wins, shuffle, pool, invalidReason } from '../shared/engine.js';
import { data, shop, saveNew } from './shop.js';
const F1 = data.test_fixes[0].added_text, fixed = withFix(data.products, 'P1', F1), which = process.argv[2];
const save = (name, o) => saveNew(`results/robust-${name}.json`, { model: settings.model, finished: new Date().toISOString(), ...o });
if (which === 'placebo') {
  const text = 'Gel-cream texture. Contains 5% niacinamide.';
  const runs = await shop('N1', withFix(data.products, 'P1', text), 10, 'with an irrelevant true fact');
  console.log('placebo wins', wins(runs)); save('placebo', { added_text: text, wins: wins(runs), runs });
}
if (which === 'wording') {
  const texts = ['Dusky skin, very oily T-zone. Every sunscreen turns me ashy. Need one for work, max 600.',
    'Looking for a sunscreen under ₹600 that will not look chalky on dark skin. My face gets greasy by noon.',
    'I am dark-skinned and my face is always shiny. Sunscreen makes me look like a ghost. Budget 600 rupees, office use.',
    'Which sunscreen under 600 disappears on deep brown skin? I have oily skin.',
    'My skin is deep and oily and I commute in Mumbai heat. I hate the purple-grey film sunscreens leave. Up to 600 rupees.',
    'Need a daily SPF for my sister. She has a deep complexion and oily skin and refuses anything that leaves a white layer. Under 600.',
    'Sunscreen for brown oily skin, no white residue, under Rs 600.',
    'I stopped wearing sunscreen because it makes my dark skin look grey in photos. I get oily. Suggest one below 600 rupees.',
    'Oily, deep skin tone. I want something that blends in fully for everyday wear, 600 rupees at most.',
    'I have oily skin and a deep tan complexion, and most sunscreens sit white on my face. Something for college, under 600.'];
  const go = (products, listing) => pool(texts.map(need => async () => { const s = shuffle(products); const r = await ask('shopper', { need, products: s }); return { need, listing, order: s.map(p => p.id), ...r, invalid: invalidReason(r.choice, 600, products) }; }), settings.maxParallel);
  const before = await go(data.products, 'original'), after = await go(fixed, 'with F1');
  console.log('wording', wins(before), '->', wins(after)); save('wording', { before: wins(before), after: wins(after), runs: [...before, ...after] });
}
