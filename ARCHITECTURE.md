# How ClearPick is built, and how it would run on ACE

## The idea in one line

Treat an AI shopper's choice as something you can test: find a loss, change one true fact, and choose again.

## Prototype

```mermaid
flowchart LR
  N[Shopper needs] --> A[Shopper panel<br/>AI, fresh conversation each]
  L[Five listings, half above and<br/>half below the main rival] --> A
  A --> V{Budget, stock<br/>fixed code}
  V --> C[Count and status<br/>fixed code]
  C --> X[Need X-ray<br/>AI reads, code checks quotes]
  X --> E[Likely reason<br/>AI]
  E --> W[Fix writer<br/>AI, brand documents only]
  D[Proof documents] --> W
  W --> G{Claim gate}
  G -- blocked --> H[No honest fix]
  G -- passed --> R[Test again<br/>10 before, 10 after, 10 + 10 everyday]
  R --> M[Merchant decides]
  M --> S[Sample store + undo]
  M --> Q[Decision record]
  Q --> N
```

**The claim gate has four locks, in this order.** Any one of them can stop a fix.

1. Health rule: the need is about health, or the words make a health claim. In a live run an AI health reader backs up the word list.
2. Quote match: the source line must appear word for word in the brand's document.
3. Word and number rules: absolutes, comparisons, untested topics, changed number phrases and dropped time conditions are refused.
4. AI claim checker: a separate conversation that never sees who wrote the text.

The server repeats the gate. It will not test words it has not approved itself, whatever the browser sends.

| Part | File |
|---|---|
| Prompts, validation, all fixed rules | `shared/engine.js` |
| The only code that calls a model | `server/ai.js` |
| API, limits, decision record | `server/server.js` |
| Screens | `web/src/` |
| Tests that produced the saved run | `scripts/`, `results/` |
| Every published number, worked out from the results | `scripts/evals.js`, `data/evals.json` |

One engine is shared by the test scripts, the server and the screens, so the demo cannot drift from the evidence.

## On ACE (proposed, not built)

```mermaid
flowchart LR
  subgraph Razorpay
    K[ACE: details opened,<br/>another brand in the cart] --> P[Need finder<br/>likely needs from search words]
    P --> CP[ClearPick loop above]
    CP --> AP[Merchant approval]
    AP --> CAT[Catalogue update on one product]
    CAT --> O[Paid orders and returns]
    O --> P
  end
```

**The signal is "opened, not picked".** ACE's public docs show separate steps for reading a product's details and adding to a cart. They also say an AI should send short product words, not the shopper's whole sentence, and that the AI platform holds the conversation. So Razorpay would not see the full need. That is why ClearPick replays the choice with AI shoppers: to find out which likely need was lost.

**What it can't fix.** The documented search results list title, price and stock, not the description. A better description only helps once an AI opens the product's details. Never being found is a different problem.

Linking those steps into one lost sale needs Razorpay, and the documents need the merchant's permission. Both are assumptions. Merchants would see grouped needs, never one shopper's words, and never a rival's private data.

## Proving it with real orders

- **Primary metric:** paid ACE orders per 1,000 relevant searches.
- **Guardrails:** return rate on changed products, unsupported claims published (target zero).
- **Design:** change the listing for a random half of relevant searches, or compare with matched unchanged products where that isn't possible.
- **How much traffic:** if the starting rate were 10 orders per 1,000 searches, spotting a rise to 13 takes about 20,000 searches in each half (5% significance, 80% power). Small brands can't reach that alone, so results must be pooled by type of fix across merchants. The 10 is an example, not ACE data.
- **Stop rule:** take the line down if returns rise or orders fall.

## Hard questions

**Doesn't this only move orders between brands?** Partly. If one brand wins what another loses, Razorpay gains nothing. It helps the platform when shoppers who would have chosen nothing, or returned the product, now find a match. So total ACE orders per search matters more than any single brand's wins.

**Isn't this gaming the AI?** Gaming means saying what wins. ClearPick only lets a brand say what its documents prove, and shows "No honest fix" when they don't. Three of the five sample needs end there.

**Why not a completeness checker?** A checker can say a field is empty. It can't say which empty field lost a sale. N2 shows the gap: the missing fact was filled, and 81 of 100 shoppers still didn't choose Dewleaf.

**What if the model changes?** Fixes should be tested again after a model update. The N1 result held on two models. N2 did not: 19 of 100 on one, 10 of 20 on the other.

**Couldn't a lucky list order fake a win?** It nearly did. One N2 batch gave 6 of 10. So every batch now puts the product above its main rival in half the runs and below it in the other half, and a fix must pass in both. N2 doesn't.

**Why would a merchant trust ten AI shoppers?** They shouldn't trust them as a forecast. The panel decides what is worth trying. Paid orders decide what stays.

**What stops a rival copying this?** The prompts are easy to copy. The link between a listing change and a paid order is not, and Razorpay would hold both ends.
