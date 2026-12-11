import { buildFarmPlan, CARRY_APR, FARM_DAYS } from './farm.ts';
import type { FarmKind, FarmPlan } from './farm.ts';

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

interface CategoryModel {
  label: string;
  categories: string[];
  multiple: number;
  allocation: number;
  reason: string;
  farm: FarmKind;
}

// These are explicit scenario assumptions. The sealed snapshot carries no fees, tokenomics or FDV comps.
export const CATEGORY_MODELS: CategoryModel[] = [
  { label: 'Derivatives', categories: ['Derivatives', 'Interest Rate Derivatives'], multiple: 0.44, allocation: 0.12, reason: 'Margin TVL can support repeated fee-paying activity, with incentive and leverage sensitivity.', farm: 'derivatives' },
  { label: 'Dexs', categories: ['Dexs'], multiple: 0.36, allocation: 0.12, reason: 'Swap fees create a plausible value path, with discounts for liquidity subsidies and competition.', farm: 'dex' },
  { label: 'Lending', categories: ['Lending', 'Uncollateralized Lending'], multiple: 0.32, allocation: 0.10, reason: 'Borrow spreads and market governance can support value, subject to utilization and credit losses.', farm: 'lend' },
  { label: 'Yield', categories: ['Yield', 'Yield Aggregator', 'Farm', 'Leveraged Farming', 'Liquidity Manager', 'Indexes'], multiple: 0.24, allocation: 0.09, reason: 'Strategy and performance fees can earn revenue, while returns depend on underlying markets.', farm: 'vault' },
  { label: 'Risk Curators', categories: ['Risk Curators'], multiple: 0.21, allocation: 0.06, reason: 'Curator fees accrue on delegated assets, with limited direct capture from the underlying TVL.', farm: 'curator' },
  { label: 'Capital Allocators', categories: ['Onchain Capital Allocator'], multiple: 0.20, allocation: 0.07, reason: 'Vault management can earn fees, with layered costs and risk of counting the same capital twice.', farm: 'vault' },
  { label: 'CDP', categories: ['CDP', 'CDP Manager'], multiple: 0.18, allocation: 0.08, reason: 'Minting and stability fees may accrue value. Collateral stock alone says little about demand for debt.', farm: 'cdp' },
  { label: 'Basis Trading', categories: ['Basis Trading'], multiple: 0.17, allocation: 0.07, reason: 'Funding carry can support fees, but reversals and counterparty dependence limit the multiple.', farm: 'basis' },
  { label: 'Collateral & Delegation', categories: ['Collateral Markets', 'Restaking', 'Staking Pool'], multiple: 0.16, allocation: 0.07, reason: 'Delegation can earn service fees while redemption and slashing constrain the value of TVL.', farm: 'collateral' },
  { label: 'RWA', categories: ['RWA'], multiple: 0.13, allocation: 0.04, reason: 'AUM can earn servicing fees. Offchain rights and access restrictions narrow token value capture.', farm: 'rwa' },
  { label: 'Stablecoin & BTC Assets', categories: ['Stablecoin Wrapper', 'Dual-Token Stablecoin', 'Anchor BTC', 'Decentralized BTC'], multiple: 0.10, allocation: 0.05, reason: 'Backing and conversion demand support the product. Reserve size is a weak proxy for governance value.', farm: 'stable' },
  { label: 'Payments', categories: ['Payments', 'Crypto Card Issuer'], multiple: 0.075, allocation: 0.03, reason: 'Settlement balances are a weak proxy for fee throughput or a standalone token.', farm: 'payments' },
  { label: 'Chains', categories: ['Chain'], multiple: 0.12, allocation: 0.07, reason: 'Ecosystem balances signal usage, while sequencer economics and the network token model are unknown here.', farm: 'network' },
  { label: 'Insurance', categories: ['Insurance'], multiple: 0.14, allocation: 0.06, reason: 'Coverage premiums may accrue fees, while underwriting losses can erode the capital base.', farm: 'insurance' },
  { label: 'Prediction Markets', categories: ['Prediction Market'], multiple: 0.27, allocation: 0.10, reason: 'Trading activity can earn fees, with fragmented liquidity and constrained access.', farm: 'prediction' },
  { label: 'CeDeFi', categories: ['CeDeFi'], multiple: 0.12, allocation: 0.05, reason: 'Managed balances may earn fees, with custody and access risks that TVL does not capture.', farm: 'custody' },
  { label: 'Governance Incentives', categories: ['Governance Incentives'], multiple: 0.12, allocation: 0.06, reason: 'Incentive TVL signals participation, with limited evidence for fee capture.', farm: 'governance' },
  { label: 'Other', categories: [], multiple: 0.12, allocation: 0.05, reason: 'Conservative prior when product-level fees and token economics are unclear.', farm: 'research' },
];

const OTHER = CATEGORY_MODELS.at(-1)!;
const BY_CATEGORY = new Map(CATEGORY_MODELS.flatMap((profile) => profile.categories.map((category) => [category, profile] as const)));

export const MODEL = {
  version: '2.0',
  momentum_floor: -25,
  momentum_cap: 35,
  momentum_weight: 0.005,
  maturity_days: 730,
  unknown_age_days: 180,
  maturity_floor: 0.78,
  breadth_per_chain: 0.025,
  breadth_extra_cap: 5,
  small_usd: 5_000_000,
  standard_usd: 50_000_000,
  mega_usd: 500_000_000,
  small_factor_floor: 0.75,
  mega_weight: 0.22,
  pool_scale_usd: 150_000,
  pool_saturation_usd: 25_000_000,
  farm_cost_scale_usd: 40,
  farm_days: FARM_DAYS,
  carry_apr: CARRY_APR,
};

const VERSIONED = /\s(?:v\d+(?:\.\d+)?|\d+\.\d+)$/i;
const PRODUCT_CATEGORIES = ['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX'];
const PRODUCT_NAME = /\b(?:wrapped|staked|staking)\b|^(?:Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/i;
const DAY_MS = 86_400_000;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;
const compareSlug = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const percent = (value: number): string => `${value > 0 ? '+' : ''}${Number(value.toFixed(2))}%`;
const logFraction = (value: number, low: number, high: number): number =>
  clamp(Math.log(Math.max(value, low) / low) / Math.log(high / low), 0, 1);

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  const end = Date.parse(`${asOf}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null;
  return Math.floor((end - start) / DAY_MS);
}

export function isPreToken(protocol: SnapshotProtocol): boolean {
  return protocol.gecko_id === null && protocol.symbol === null;
}

function confidence(protocol: SnapshotProtocol, age: number | null, chainCount: number) {
  const completeness = (protocol.category ? 10 : 0) + (protocol.change_7d === null ? 0 : 10)
    + (age === null ? 0 : 10) + (chainCount > 0 ? 5 : 0);
  const size = 30 * logFraction(protocol.tvl_usd, MODEL.small_usd, MODEL.mega_usd);
  const history = 20 * Math.min((age ?? 0) / MODEL.maturity_days, 1);
  const breadth = 15 * Math.min(chainCount / 5, 1);
  return {
    score: Math.round(completeness + size + history + breadth),
    components: { completeness, size: round4(size), history: round4(history), breadth: round4(breadth) },
  };
}

function valueProtocol(protocol: SnapshotProtocol, asOf: string, profile: CategoryModel, chainCount: number) {
  const age = ageDays(asOf, protocol.listed_at);
  const momentum = clamp(protocol.change_7d ?? 0, MODEL.momentum_floor, MODEL.momentum_cap);
  const growthMultiplier = 1 + MODEL.momentum_weight * momentum;
  const maturity = MODEL.maturity_floor + (1 - MODEL.maturity_floor) *
    Math.min((age ?? MODEL.unknown_age_days) / MODEL.maturity_days, 1);
  const breadth = 1 + MODEL.breadth_per_chain * clamp(chainCount - 1, 0, MODEL.breadth_extra_cap);
  const small = MODEL.small_factor_floor + (1 - MODEL.small_factor_floor) *
    logFraction(protocol.tvl_usd, MODEL.small_usd, MODEL.standard_usd);
  const mega = 1 / (1 + MODEL.mega_weight * Math.log(Math.max(1, protocol.tvl_usd / MODEL.mega_usd)));
  const base = protocol.tvl_usd * profile.multiple;
  const implied = Math.max(1, Math.round(base * growthMultiplier * maturity * breadth * small * mega));
  const sizeReason = small < 1 ? 'Small-TVL discount' : mega < 1 ? 'Mega-TVL dampening' : 'Standard TVL range';
  return {
    implied,
    age,
    breakdown: {
      category_group: profile.label,
      base_multiple: profile.multiple,
      base_value_usd: Math.round(base),
      growth_pct: momentum,
      growth_multiplier: round4(growthMultiplier),
      maturity_multiplier: round4(maturity),
      chain_multiplier: round4(breadth),
      small_multiplier: round4(small),
      mega_multiplier: round4(mega),
      age_days: age,
    },
    rationale: [
      `${profile.multiple}× TVL for ${profile.label}. ${profile.reason}`,
      `${chainCount} reported ${chainCount === 1 ? 'chain gives' : 'chains give'} a ${round4(breadth)}× breadth factor. The maturity factor is ${round4(maturity)}× based on ${age === null ? `a ${MODEL.unknown_age_days}-day fallback` : `${age} tracked days`}.`,
      protocol.change_7d === null
        ? '7-day TVL change is missing. Momentum uses a neutral 1× factor.'
        : `7-day TVL change of ${percent(protocol.change_7d)}${momentum !== protocol.change_7d ? ` is capped at ${percent(momentum)} and` : ''} gives a ${round4(growthMultiplier)}× momentum factor.`,
      `${sizeReason} gives a ${round4(small * mega)}× size factor.`,
    ],
  };
}

function farmingScore(pool: number, confidenceScore: number, plan: FarmPlan) {
  const opportunity = Math.min(1, Math.log1p(pool / MODEL.pool_scale_usd) / Math.log1p(MODEL.pool_saturation_usd / MODEL.pool_scale_usd));
  const affordability = 1 / (1 + plan.estimated_cost_usd / MODEL.farm_cost_scale_usd);
  return {
    score: plan.mode === 'research' ? 0 : Math.round(confidenceScore * opportunity * affordability),
    opportunity: round4(opportunity),
    affordability: round4(affordability),
  };
}

function scoreRow(protocol: SnapshotProtocol, snapshot: Snapshot, onWatchlist: boolean) {
  const profile = BY_CATEGORY.get(protocol.category ?? '') ?? OTHER;
  const chainCount = new Set(protocol.chains).size;
  const { implied, age, breakdown, rationale } = valueProtocol(protocol, snapshot.as_of, profile, chainCount);
  const signal = confidence(protocol, age, chainCount);
  const pool = Math.round(implied * profile.allocation);
  const plan = buildFarmPlan(protocol, profile.farm);
  const farm = farmingScore(pool, signal.score, plan);
  return {
    ...protocol,
    token_status: 'pre-token' as const,
    watchlist: onWatchlist,
    age_days: age,
    implied_value_usd: implied,
    confidence_score: signal.score,
    confidence_components: signal.components,
    airdrop_allocation_pct: Math.round(profile.allocation * 100),
    implied_airdrop_pool_usd: pool,
    farm_score: farm.score,
    farm_score_components: { opportunity: farm.opportunity, affordability: farm.affordability },
    model: breakdown,
    rationale,
    farm_plan: plan,
    farm_steps: plan.steps.map((step) => `${step.text} Cost: ${step.cost}. Time: ${step.minutes} minutes${step.title === 'Review weekly' ? '/week' : ''}.`),
  };
}

export type BoardRow = ReturnType<typeof scoreRow> & { rank: number };

function exclusion(protocol: SnapshotProtocol, floor: number) {
  if (!isPreToken(protocol)) return 'token_recorded';
  if (PRODUCT_CATEGORIES.includes(protocol.category ?? '') || PRODUCT_NAME.test(protocol.name)) return 'product_or_exchange';
  if (VERSIONED.test(protocol.name)) return 'version_suffix';
  if (protocol.tvl_usd >= floor) return 'outside_official_watchlist';
  return null;
}

export function buildRadar(snapshot: Snapshot) {
  const watchlist = new Set(snapshot.watchlist);
  const exclusions = { token_recorded: 0, product_or_exchange: 0, version_suffix: 0, outside_official_watchlist: 0 };
  const chosen = [];
  for (const protocol of snapshot.protocols) {
    const onWatchlist = watchlist.has(protocol.slug);
    const reason = onWatchlist ? null : exclusion(protocol, snapshot.floor_usd);
    if (reason !== null) {
      exclusions[reason]++;
    } else {
      chosen.push(scoreRow(protocol, snapshot, onWatchlist));
    }
  }
  const board: BoardRow[] = chosen
    .sort((a, b) => b.implied_value_usd - a.implied_value_usd || compareSlug(a.slug, b.slug))
    .map((row, index) => ({ rank: index + 1, ...row }));
  const coverage = board.filter((row) => row.watchlist).length;
  const radar = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    protocols_scanned: snapshot.protocols.length,
    watchlist_size: watchlist.size,
    watchlist_coverage: coverage,
    board_size: board.length,
    early_size: board.length - coverage,
    model: MODEL,
    category_models: CATEGORY_MODELS.map(({ farm: _farm, ...profile }) => profile),
    exclusions,
    rows: board.map(({ farm_steps: _gateSteps, ...row }) => row),
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('The snapshot must be a JSON object');
  const doc = raw as Record<string, unknown>;
  if (typeof doc.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(doc.as_of) || ageDays(doc.as_of, doc.as_of) === null) throw new Error('The snapshot needs a valid as_of date');
  if (typeof doc.source !== 'string') throw new Error('The snapshot needs a source');
  if (typeof doc.floor_usd !== 'number' || !Number.isSafeInteger(doc.floor_usd) || doc.floor_usd <= 0) throw new Error('The snapshot needs a positive floor_usd');
  if (!Array.isArray(doc.protocols)) throw new Error('The snapshot needs a protocols array');
  if (!Array.isArray(doc.watchlist) || doc.watchlist.some((slug) => typeof slug !== 'string')) throw new Error('The snapshot needs a watchlist of slugs');
  const nullableString = (value: unknown) => typeof value === 'string' ? value : null;
  const nullableNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
  const protocols: SnapshotProtocol[] = doc.protocols.map((value, index) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`Protocol ${index} must be an object`);
    const p = value as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd) || p.tvl_usd <= 0) {
      throw new Error(`Protocol ${index} needs a slug, name and positive TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      tvl_usd: p.tvl_usd,
      category: nullableString(p.category),
      chains: Array.isArray(p.chains) ? [...new Set(p.chains.filter((name): name is string => typeof name === 'string' && name.length > 0))] : [],
      change_7d: nullableNumber(p.change_7d),
      mcap_usd: nullableNumber(p.mcap_usd),
      listed_at: nullableString(p.listed_at),
      gecko_id: nullableString(p.gecko_id),
      symbol: nullableString(p.symbol),
    };
  });
  return { as_of: doc.as_of, source: doc.source, floor_usd: doc.floor_usd, protocols, watchlist: doc.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((row) => row.slug));
  const missing = snapshot.watchlist.filter((slug) => !slugs.has(slug));
  if (missing.length > 0) return `missing ${missing.length} watchlist slugs (${missing.slice(0, 5).join(', ')})`;
  if (board.length < 100) return `only ${board.length} board rows`;
  if (slugs.size !== board.length) return 'duplicate board slugs';
  if (board.every((row) => row.implied_value_usd === board[0]!.implied_value_usd)) return 'all rows share the same value';
  for (const [index, row] of board.entries()) {
    if (row.rank !== index + 1) return `${row.slug} has rank ${row.rank}`;
    const previous = board[index - 1];
    if (previous && (row.implied_value_usd > previous.implied_value_usd ||
      (row.implied_value_usd === previous.implied_value_usd && compareSlug(row.slug, previous.slug) < 0))) return `${row.slug} is out of order`;
    if (!isPreToken(row)) return `${row.slug} records a token`;
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) return `${row.slug} has invalid implied value`;
    if (row.farm_steps.length < 4 || row.farm_steps.length > 7) return `${row.slug} has ${row.farm_steps.length} farm steps`;
    if (row.farm_steps.some((step) => step.length < 20 || step.length > 600)) return `${row.slug} has a farm step outside the length limits`;
  }
  return null;
}

export function dataScript(radar: ReturnType<typeof buildRadar>['radar']): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
