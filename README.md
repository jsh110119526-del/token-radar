# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/jsh110119526-del/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/jsh110119526-del/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Bounty: https://make.fun/bounty/token-radar-01

An offline research board for the make.fun token-radar-01 bounty. It ranks protocols with no recorded token using the sealed DefiLlama snapshot from **2026-11-14 UTC**. Each row shows implied fully diluted valuation (FDV), confidence in the snapshot evidence, a hypothetical community airdrop pool, and a chain-specific 30-day activity plan.

On the sealed input, it scans **758** protocols and ranks **178**, including all **40** official watchlist entries and **138** below the $50M watchlist floor.

## Run locally

Use Node.js 22.18 or later with built-in TypeScript stripping. The entry uses only the Node standard library.

```powershell
$env:MAKEFUN_OUTPUT_DIR = 'out'
node main.ts --input input/snapshot.json
```

Open `out/dashboard/index.html` directly in a browser. The page loads its sibling tree’s `../data.js` as a local script. In the grader, `node /bot/main.ts` reads `/input/snapshot.json` and writes `/output` by default.

## Scoring

**Implied FDV** is TVL × category multiple × momentum × maturity × chain breadth × small-TVL factor × mega-TVL factor, rounded to dollars. The board sorts by implied FDV descending, then slug ascending.

| Adjustment | Rule |
| --- | --- |
| Momentum | 1 + 0.005 × 7-day TVL change in percentage points, with change clamped to −25 to +35. Missing change uses 0. |
| Maturity | 0.78 + 0.22 × tracked days / 730, capped at 1×. Missing age uses 180 days. Tracking date measures time in the index. |
| Chain breadth | 2.5% per additional reported chain after the first, capped at +12.5%. |
| Small TVL | Logarithmic interpolation from 0.75× at $5M to 1× at $50M. |
| Mega TVL | 1 / (1 + 0.22 × ln(TVL / $500M)) above $500M. |

Category multiples and airdrop shares are scenario priors. They reflect relative fee capture and potential incentives given the product type.

| Category group | FDV / TVL | Airdrop share | Rationale |
| --- | ---: | ---: | --- |
| Derivatives | 0.44× | 12% | Margin can support repeat fee-paying trades, with leverage and incentive sensitivity. |
| Dexs | 0.36× | 12% | Swap fees can support value, subject to liquidity subsidies and competition. |
| Lending | 0.32× | 10% | Borrow spreads and governance can capture value, subject to utilization and credit losses. |
| Prediction Markets | 0.27× | 10% | Trading can earn fees, with fragmented liquidity and constrained access. |
| Yield | 0.24× | 9% | Strategy fees depend on underlying returns and competition. |
| Risk Curators | 0.21× | 6% | Curators earn fees on delegated assets, with limited direct value capture from TVL. |
| Capital Allocators | 0.20× | 7% | Vault management can earn fees, with layered fees and overlapping capital. |
| CDP | 0.18× | 8% | Minting and stability fees depend on demand for debt. |
| Basis Trading | 0.17× | 7% | Carry can support fees, with funding reversals and counterparty risk. |
| Collateral & Delegation | 0.16× | 7% | Service fees face slashing, liquidity and redemption risks. |
| Insurance | 0.14× | 6% | Premiums can earn fees, with underwriting risk. |
| RWA | 0.13× | 4% | Servicing fees can accrue on AUM, with offchain rights and access constraints. |
| Chains | 0.12× | 7% | Balances signal usage, while network economics are unknown in the snapshot. |
| CeDeFi | 0.12× | 5% | Managed balances may earn fees, with custody and access constraints. |
| Governance Incentives | 0.12× | 6% | Incentive TVL signals participation, with limited evidence for fee capture. |
| Stablecoin & BTC Assets | 0.10× | 5% | Reserve size is a weak proxy for governance value. |
| Payments | 0.075× | 3% | Settlement balances are a weak proxy for volume or a distinct token. |
| Other | 0.12× | 5% | Conservative fallback for categories with unclear product economics. |

**Confidence** is scored out of 100. Completeness contributes 35 points (category, reported momentum, and valid tracked age contribute 10 each, and reported chains contribute 5). Log TVL from $5M to $500M contributes up to 30, tracked age through 730 days up to 20, and chain count through five up to 15.

**Modeled airdrop pool** is implied FDV × assumed community share. **Farm score** is confidence × opportunity × affordability, rounded. Opportunity is `ln(1 + pool / $150K) / ln(1 + $25M / $150K)`, capped at 1. Affordability is `1 / (1 + modeled 30-day cost / $40)`. Research-only plans score 0. The 30-day cost uses the fee-band midpoint and 5% annualized carry on midpoint working capital. The activity steps show working capital, fees, weekly time and risks separately. Plans select the first reported network with modeled fees, or the first reported network when the fee profile is unknown.

The snapshot provides TVL and metadata. Launch probability, token supply, airdrop eligibility, current fees and individual returns are unknown. TVL may reflect price moves or overlap between protocols, and the community pool is a scenario for all recipients. Each conditional plan starts with deployment, access and terms checks.

## Inclusion and exclusions

At and above $50M TVL the sealed watchlist is authoritative because the snapshot omits parent links. Below $50M, the model applies the visible rules and parent status remains unknown. The following counts are mutually exclusive in rule order for rows outside the official watchlist.

| Exclusion | Count | Rule |
| --- | ---: | --- |
| Token recorded | 416 | A CoinGecko ID or symbol is present. |
| Product or exchange | 133 | Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC or CEX category, or a name with wrapped, staked or staking as a whole word or an exchange prefix specified in `input/README.md`. |
| Version suffix | 11 | A trailing space followed by a version marker such as v2, V2.1 or 2.0. |
| Outside official list | 20 | At or above the floor and absent from the sealed watchlist after the visible rules. |

## File layout

| Path | Purpose |
| --- | --- |
| `main.ts` | Entry point, gate checks, output assembly and deterministic HTML preview for readers without JavaScript. |
| `lib/model.ts` | Eligibility, category assumptions, FDV, confidence and farm ranking. |
| `lib/farm.ts` | Category playbooks, network checks, activity costs and risks. |
| `dashboard/` | Three offline dashboard files. |
| `input/` | Sealed snapshot and schema notes. |
| `screenshots/` | Three starter PNGs retained for the current build. |
| `vendor/makefun-board.ts` | Official dossier builder. |
| `LICENSE` | MIT license. |

Each run emits `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` in its output directory.
