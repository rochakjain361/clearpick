# ClearPick

See why AI didn't pick you, and fix it with proof.

[Open the app](https://rochakjain361.github.io/clearpick/) · [AI build log](AI_BUILD_LOG.md) · [Architecture](ARCHITECTURE.md)

A working prototype for a D2C brand's head of growth. It takes one sale lost to another brand when AI assistants shop, finds one true fact missing from the listing, tests whether adding it changes the choice, and lets the merchant publish, edit or reject it.

All brands, products, proof documents and shopper needs are fictional. The shoppers are AI. Nothing here is a sales forecast, and this is not a Razorpay product.

## What to look at

The app tells two stories. **A fix that worked:** one proven sentence took Dewleaf from 0 to 59 of 60 AI shoppers. **A fix that didn't:** "No added fragrance." reached 33 of 130. Each total adds every balanced test of the same words: the main runs, differently worded shoppers and a second AI model. Each story has five steps: Start, Why, Fix, Test, Decide. Detail sits behind the blue links.

## Run it

```bash
npm install --legacy-peer-deps
```

```bash
npm run build && npm start
```

Open http://localhost:3000. With no API key it replays the saved run, and the AI model is never called.

For live shoppers, set the key on the server, then start. A **Use saved run** switch appears in the header; turn it off.

```bash
ANTHROPIC_API_KEY=your-key npm start
```

The key is read from the environment by `server/ai.js` only. The browser never receives it. The model, time limit and number of parallel calls are in `settings.json`. A signed-in Claude Code CLI can stand in for a key with `CLEARPICK_PROVIDER=cli`; that is how the saved results were made.

On GitHub Pages the same app runs without a server, so it always uses the saved run. The workflow is in `.github/workflows/pages.yml`. It needs one setting, once: **Settings > Pages > Source: GitHub Actions**. The app is then at https://rochakjain361.github.io/clearpick/. A 90-second demo is in `demo/clearpick-demo.mp4`.

## How we know

We don't simulate people. We test the AI that recommends products. Open **How we know** in the header to see the evals, the guardrails and the analytics. `scripts/evals.js` works out every number on that page from `data/` and `results/`, and a test fails if they stop matching.

There were two rounds, 1,030 AI choices in all. None broke the budget or stock rules.

- **First round (410 choices).** The shelf was shuffled at random, so one batch could put Dewleaf above its main rival more often than another.
- **Balanced round (620 choices).** Dewleaf is above its main rival in exactly half the runs and below it in the other half, before and after the fix. Every test uses the published words. The main rival is the brand chosen most often before the fix.

A fix passes only if it gains 40 points or more in **both** positions, and everyday shoppers drop by no more than 1 in 5.

| Balanced round, Dewleaf chosen | No white cast | No fragrance |
|---|---|---|
| Before the fix | 0 of 30 | 0 of 100 |
| With the fix, above the main rival | 15 of 15 | 13 of 50 |
| With the fix, below the main rival | 15 of 15 | 6 of 50 |
| Ten shoppers in different words | 9 of 10 | 4 of 10 |
| Second AI model (Haiku 5.5) | 20 of 20 | 10 of 20 |
| A true but unrelated fact instead | 0 of 10 | 0 of 10 |
| **Verdict** | **The fix helped** | **No clear change** |

Everyday shoppers chose Dewleaf 145 of 145 times before a fix and 145 of 145 after.

### The No fragrance result, and how it changed

It was read three ways, and each better test corrected the one before.

1. **One batch gave 6 of 10.** It looked like a win. Four more batches gave 1, 1, 2 and 3.
2. **Splitting those 50 runs by list position gave 12 of 24 above the rival and 1 of 26 below.** It looked as if list position explained the result.
3. **100 balanced runs gave 13 of 50 above and 6 of 50 below.** Dewleaf may still do a little better when it is listed higher, but neither position comes near the pass mark. Even with both rounds added together it is 25 of 74 above and 7 of 76 below.

So the honest label is "No clear change". Wording matters as well: shoppers often read the rival's "fragrance-free" as a firmer promise than "no added fragrance". On the smaller model the fix just reaches the mark, 6 of 10 above and 4 of 10 below. The app also has a "Depends on position" label, for a fix that gains 40 points above the rival but not below it. The first round earns that label; the balanced round does not.

The first 50 balanced runs did not repeat the position effect, so 50 more were added. The rule was fixed before they ran: add all balanced runs together, whatever they show.

### The claim gates

| | Fixed rules alone | AI checker alone | Both |
|---|---|---|---|
| 14 false claims from the review | 13 | 13 | 14 |
| 10 false claims written after the rules were finished | 2 | 10 | 10 |

All 10 true claims get through. The AI checker answered three times for each claim, and it counts as a stop only if it said no every time. It let "37 of 40 saw no visible white cast." through twice in three tries, although that drops the 5-minute condition; the fixed rules stop it. The second row is the fairer test of the fixed rules, because the first 14 claims were known when the rules were written.

**Not measured yet:** the fix writer. It needs its own labelled test set.

## Changes from the original brief

1. **Health rule.** For the rosacea shopper, the AI fix writer drafted "No added fragrance." It is true, but it implies the product suits a skin condition nobody tested. A fixed rule in `shared/engine.js` blocks any fix when the need names a health condition. The word list is short and finds only 3 of 10 test needs, so in a live run an AI health reader checks as well. It found all 10.
2. **Fixed claim rules run before the AI checker**, even offline. They compare whole phrases such as "37 of 40" and "after 5 minutes", keep time conditions, and stop health words, comparisons and topics the brand's documents list as not tested.
3. **Decisions reorder the list of missed needs**, **Start over** clears them, and the merchant can size the opportunity with their own numbers.
4. **It learns, in fixed code.** `learn()` in `shared/engine.js` turns past decisions into what happens next. A rejection reason moves the need, warns if the words come back and, in a live run, tells the AI writer to avoid them. After publishing, the merchant can pick an example order outcome to see the listing stay or come down and the AI shoppers marked right or wrong. After a wrong call, ClearPick suggests publishing only if all four checks pass. The outcomes are examples, not order data, and the AI model is never retrained.
5. **Why it changed.** After the retest, the app shows which parts of the need the new sentence answers, and how many of the saved shopper reasons mention each one. We matched the words to the need by hand; code checks they are in the fix and counts reasons by keyword.
6. **Need X-ray** shows what each listing says about every part of the need. Code drops any quote that is not in the listing.
7. **Strength card, shopper panel and How we know** show the evidence behind a result. Click any shopper on the Test again screen to see the order they saw, their choice and their reason.
8. The sample products, documents and needs are unchanged.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design, the plan for real orders and the hard questions.

## Who does what

- **AI:** acts as the shopper, reads the need line by line, explains the loss, drafts the fix, checks the claim, spots health needs. Six separate jobs, each a new conversation.
- **Fixed code:** budget and stock, counting, result labels, statuses, quote matching, health rule, publish and undo.
- **Merchant:** edits, tests, publishes, rejects, undoes. Nothing is published automatically.

The server builds every prompt itself and refuses to test words that have not passed the source check.

## Known limits

- The samples are small, and one model repeats itself. 30 of 30 does not mean every real shopper would switch.
- The listings are short and there are only five. Real shelves are longer and messier.
- The saved runs went through the Claude Code CLI, which adds a few account and date lines to each conversation. They mention neither the test nor the expected answer. The direct API path uses the same prompts but was not run, because no key was available.
- The word lists behind the fixed rules are short and in English. They miss most false claims they were not written for, so the AI checker matters.
- The labels in `data/claims.json` were written by the same team that built the product. Someone else should label the next set.
- Publishing one fix does not change the saved starting listing used for the next need.
- How merchants handle lost AI sales today (guessing with price, ads or rewrites) is our assumption. No merchant has been interviewed.
- Passing turned-down words to the AI writer is unit tested, but has not been run with a model.
- The real signal (details opened, another brand in the cart) and paid orders would need Razorpay. The app's ACE search words are samples.
- Tools such as Ecentic already compare listings with AI shoppers. ClearPick's difference is proof from the brand's documents, controlled tests and a link to paid ACE orders, which is proposed and not built.
- Only Claude models were tested. ACE is also live on ChatGPT and Grok.

## Checks and scripts

```bash
npm test
```

- `scripts/balanced.js` runs the balanced round, the claim test and the health test. Each part writes a new file in `results/balanced/`.
- `scripts/evals.js` works out every published number. Run it with `npm run evals`.
- `scripts/check-ui.cjs` walks every screen at 1440px and 375px and fails on a browser error or sideways scrolling. It needs Playwright and a running app.
- `scripts/step0.js`, `robust.js`, `record.js`, `repeat.js`, `xray.js` and `assemble.js` made the first round. They now refuse to overwrite saved results.
- `scripts/film.cjs` records the demo video from the running app.
- `scripts/render/` draws the product images. Start `npx vite scripts/render --port 5199`, then run `render.cjs` for the packs and `scene.cjs 14` for the store and shoppers. It needs Playwright and ffmpeg.

## Tools used

[Blade](https://github.com/razorpay/blade) (Razorpay's open source design system), [Motion](https://github.com/motiondivision/motion), [NumberFlow](https://github.com/barvian/number-flow), [three.js](https://github.com/mrdoob/three.js) for the product renders, React, Vite and the Anthropic SDK, all MIT licensed. Claude was used for the AI jobs and to write the code.
