import type { SnapshotProtocol } from './model.ts';

export type FarmKind = keyof typeof PLAYBOOKS;

interface Playbook {
  inspect: string;
  use: string;
  monitor: string;
  exit: string;
  risk: string;
  capital: [number, number];
  activityFees: [number, number];
  minutes: number;
}

const PLAYBOOKS = {
  dex: {
    inspect: 'compare a normal swap quote with the pool’s LP withdrawal quote and check whether a public campaign names either action',
    use: 'make one genuine spot swap for an asset you intend to use, or test a liquid LP pair after checking both sides of the position',
    monitor: 'compare pool depth, your LP value versus holding, and any published eligibility record',
    exit: 'remove the LP position or stop swapping once the original need is met',
    risk: 'Slippage, thin liquidity, adverse execution and LP divergence loss.',
    capital: [25, 100], activityFees: [0, 3], minutes: 12,
  },
  lend: {
    inspect: 'find an open supply market and compare utilization, collateral isolation and immediately available withdrawals',
    use: 'supply a small amount of an asset you already hold in the selected market and leave borrowing disabled',
    monitor: 'check utilization, oracle alerts, bad debt and whether your receipt balance matches the dashboard',
    exit: 'redeem the receipt while withdrawal liquidity remains available',
    risk: 'Bad debt, oracle failure, asset depegs and withdrawals blocked by high utilization.',
    capital: [40, 150], activityFees: [0, 1], minutes: 12,
  },
  derivatives: {
    inspect: 'check venue access, the collateral asset, funding, maintenance margin and the fee schedule for a complete round trip',
    use: 'use the demo where available. For an existing hedge, size a single position within cash collateral and set a loss limit before entry',
    monitor: 'review fees, funding and the margin buffer. Check open positions daily during volatile markets',
    exit: 'close with a reduce-only order if supported, confirm flat exposure and withdraw available collateral',
    risk: 'Margin liquidation, funding, execution and venue access restrictions. Loss can exceed the fee budget.',
    capital: [30, 100], activityFees: [2, 10], minutes: 28,
  },
  rwa: {
    inspect: 'read the issuer documents for jurisdiction, identity checks, minimums, asset backing and the next redemption window',
    use: 'request or preview a subscription. Use the smallest permitted amount only if eligible and the issuer’s minimum fits the budget',
    monitor: 'check issuer disclosures, NAV update dates, redemption windows and the custody arrangement',
    exit: 'request redemption using the issuer’s documented procedure and reconcile settlement',
    risk: 'Issuer and custody exposure, restricted access and delayed or gated redemption.',
    capital: [50, 150], activityFees: [0, 6], minutes: 15,
  },
  curator: {
    inspect: 'identify a vault for which the protocol is explicitly listed as curator, then review the market list, caps, fees and available liquidity',
    use: 'test a small deposit into one eligible curated vault. Confirm the curator attribution and verify the minted share receipt',
    monitor: 'review cap, allocation and curator changes alongside available redemptions',
    exit: 'preview the share redemption, then redeem against available liquidity or follow the published queue',
    risk: 'Curator misallocation, underlying borrower or oracle loss, and limited redemption liquidity.',
    capital: [40, 150], activityFees: [0, 3], minutes: 15,
  },
  vault: {
    inspect: 'trace the vault’s strategy and underlying assets, then inspect share pricing, queue terms and management fees',
    use: 'choose one documented strategy, preview share issuance and make a small test deposit if entry and exit are both supported',
    monitor: 'compare share NAV and net yield with the exit quote and check for strategy changes',
    exit: 'file a redemption if queued and verify receipt of the underlying asset at settlement',
    risk: 'Strategy losses, nested smart contracts, stale NAV and redemption queues.',
    capital: [40, 150], activityFees: [0, 4], minutes: 15,
  },
  cdp: {
    inspect: 'check approved collateral, debt minimums, stability fees, price feeds and the liquidation threshold',
    use: 'preview the mint and repay path. If you already need the debt and minimums fit, use a small position with a wide collateral buffer',
    monitor: 'check the collateral ratio and stablecoin peg. Set a price alert before opening any debt',
    exit: 'repay principal and accrued fees before withdrawing collateral',
    risk: 'Liquidation penalties, peg stress and stability fees. Required position minimums may exceed the budget.',
    capital: [75, 200], activityFees: [1, 6], minutes: 22,
  },
  basis: {
    inspect: 'read how the strategy pairs spot and futures and check exchange counterparties, leverage and redemption terms',
    use: 'test the documented non-levered user vault if available, after verifying its hedge coverage and withdrawal terms',
    monitor: 'review funding, hedge drift, vault NAV and the time to unwind',
    exit: 'submit a withdrawal before the next cutoff and reconcile the settled proceeds',
    risk: 'Funding inversion, hedge slippage, liquidation inside the strategy and custody failure.',
    capital: [50, 150], activityFees: [1, 6], minutes: 18,
  },
  payments: {
    inspect: 'read the payment routing and custody documentation and look for an official public rewards program',
    use: 'preview a small legitimate payment and check invoice expiry, receive capacity and routing fees. Use a test environment if offered',
    monitor: 'review fee quotes and official announcements without opening a position',
    exit: 'save the receipt for any real payment and clear unused wallet funding',
    risk: 'Routing failures and channel liquidity. The underlying network may have no independent token issuer.',
    capital: [5, 25], activityFees: [0, 3], minutes: 10,
  },
  network: {
    inspect: 'find official chain documentation and verify the network ID, explorer and availability of a test environment',
    use: 'try the smallest supported native transfer in a test environment if one is documented. Check the destination independently',
    monitor: 'check settlement status, wallet support and published milestones',
    exit: 'close the test once settlement is recorded. Review any withdrawal challenge period before committing live assets',
    risk: 'Early infrastructure, transfer finality, bridge exposure and unclear eligibility.',
    capital: [0, 25], activityFees: [0, 2], minutes: 12,
  },
  collateral: {
    inspect: 'identify the operator or delegated collateral vault and read the slashing, restaking and unbonding rules',
    use: 'review a supported asset and operator. Make a small delegation only if slashing terms and the exit window fit your limits',
    monitor: 'check operator status, exposure and changes to slashing or unbonding rules',
    exit: 'start undelegation and check when the asset becomes claimable',
    risk: 'Operator slashing, correlated underlying losses, cooldowns and delayed withdrawals.',
    capital: [40, 150], activityFees: [0, 4], minutes: 15,
  },
  stable: {
    inspect: 'confirm the stable asset, reserve or wrapper contract, underlying redemption path and live peg depth',
    use: 'preview both conversion directions and, if useful, test the smallest round trip allowed by published minimums',
    monitor: 'check secondary-market peg, underlying liquidity and published reserve updates',
    exit: 'unwrap or redeem using the documented path and reconcile the underlying received',
    risk: 'Depeg, freeze controls, reserve impairment and conversion fees.',
    capital: [25, 100], activityFees: [0, 4], minutes: 12,
  },
  insurance: {
    inspect: 'read the policy wording, named exclusions, cover duration and who decides a claim',
    use: 'get a quote for an exposure you already carry. Purchase only if the cover has value on its own',
    monitor: 'review policy coverage, claim windows, underwriter capacity and expiry',
    exit: 'record expiry and retain the policy proof for the published claim window',
    risk: 'Coverage exclusions, denied claims and a largely nonrecoverable premium.',
    capital: [0, 0], activityFees: [5, 20], minutes: 12,
  },
  prediction: {
    inspect: 'read the market’s resolution rules and check local eligibility, settlement currency and available depth',
    use: 'model a hypothetical entry and exit in one liquid market using the displayed bid and ask',
    monitor: 'check resolution decisions, dispute windows and any explicitly published program terms',
    exit: 'archive the market and its final resolution',
    risk: 'Restricted access, disputed outcomes and thin exit liquidity.',
    capital: [0, 0], activityFees: [0, 0], minutes: 12,
  },
  custody: {
    inspect: 'identify the custodian and read the rules for account access, withdrawal settlement and recourse',
    use: 'walk through the published onboarding terms and preview a withdrawal quote without moving funds',
    monitor: 'check custody disclosures, asset segregation and changes to withdrawal terms',
    exit: 'record the terms and pause the review until custody and access requirements are clear',
    risk: 'Custody and counterparty failure, access restrictions and offchain redemption delays.',
    capital: [0, 0], activityFees: [0, 0], minutes: 12,
  },
  governance: {
    inspect: 'identify the governance or incentive contract, the eligibility rules and snapshot dates',
    use: 'read a current proposal and trace the published voting or rewards workflow in an explorer',
    monitor: 'check proposal outcomes, rule changes and published public participation requirements',
    exit: 'record which actions are documented and any future review date',
    risk: 'Unknown reward terms and lockups on some governance actions.',
    capital: [0, 0], activityFees: [0, 0], minutes: 10,
  },
  research: {
    inspect: 'verify the actual product and retail access path in official documentation and check who controls custody',
    use: 'walk through the supported workflow in preview mode and identify whether a genuine use case and a public program exist',
    monitor: 'check public product and eligibility announcements and note any barriers to entry',
    exit: 'close the review after recording eligible actions, access requirements and unanswered questions',
    risk: 'Unclear retail access, product mechanics and whether an independent launch is possible.',
    capital: [0, 0], activityFees: [0, 0], minutes: 10,
  },
} satisfies Record<string, Playbook>;

interface Network {
  asset: string;
  check: string;
  fees: [number, number];
}

const ROLLUP = { asset: 'ETH', check: 'check the rollup network in the wallet and preview the exit route', fees: [1, 6] } satisfies Network;
const NETWORKS: Record<string, Network> = {
  Base: ROLLUP,
  Arbitrum: ROLLUP,
  Optimism: ROLLUP,
  Ink: ROLLUP,
  Unichain: ROLLUP,
  Linea: ROLLUP,
  Ethereum: { asset: 'ETH', check: 'check the exact contract and preview approval, entry and exit gas together', fees: [6, 45] },
  Solana: { asset: 'SOL', check: 'check the mint address and budget for priority fees and any token account setup', fees: [1, 5] },
  Binance: { asset: 'BNB', check: 'verify BNB Smart Chain and the exact token contract in the app', fees: [1, 5] },
  Polygon: { asset: 'POL', check: 'check Polygon PoS and confirm the gas token in the wallet', fees: [1, 5] },
  Monad: { asset: 'MON', check: 'verify the live network and supported token before funding', fees: [1, 6] },
  Avalanche: { asset: 'AVAX', check: 'check that the app uses the C-Chain and confirm the token contract', fees: [1, 7] },
  'Hyperliquid L1': { asset: 'HYPE where required', check: 'verify whether the product uses HyperCore or HyperEVM and confirm its collateral route', fees: [1, 8] },
  Sui: { asset: 'SUI', check: 'verify the package and exact coin type', fees: [1, 5] },
  Stellar: { asset: 'XLM', check: 'check issuer or contract identity, wallet reserves and trustlines where required', fees: [1, 5] },
  Algorand: { asset: 'ALGO', check: 'check asset opt-ins and the wallet’s minimum balance', fees: [1, 4] },
  Bitcoin: { asset: 'BTC if funding is needed', check: 'verify the fee rate and address type. For Lightning, distinguish invoices from onchain funding', fees: [2, 20] },
  Bittensor: { asset: 'TAO', check: 'verify the subnet netuid, coldkey and unstake quote before any commitment', fees: [1, 9] },
  Tron: { asset: 'TRX', check: 'review available energy and bandwidth alongside the approval and exit fee quotes', fees: [2, 15] },
};

const UNKNOWN_NETWORK = {
  asset: 'the documented fee asset',
  check: 'verify the official network ID, wallet support and both entry and exit quotes',
  fees: [3, 20],
} satisfies Network;

export interface FarmStep {
  title: string;
  text: string;
  cost: string;
  minutes: number;
}

export interface FarmPlan {
  chain: string | null;
  mode: 'research' | 'conditional';
  fee_usd: [number, number];
  capital_usd: [number, number];
  estimated_cost_usd: number;
  minutes_per_week: number;
  risks: string[];
  steps: FarmStep[];
}

export const FARM_DAYS = 30;
export const CARRY_APR = 0.05;

const dollars = ([low, high]: [number, number]): string => low === high ? `$${low}` : `$${low}–$${high}`;
const midpoint = ([low, high]: [number, number]): number => (low + high) / 2;

export function buildFarmPlan(protocol: SnapshotProtocol, kind: FarmKind): FarmPlan {
  // Use the first reported network with modeled fees, or flag the first reported network for verification.
  const chain = protocol.chains.find((name) => Object.hasOwn(NETWORKS, name)) ?? protocol.chains[0] ?? null;
  const network = chain !== null && Object.hasOwn(NETWORKS, chain) ? NETWORKS[chain]! : UNKNOWN_NETWORK;
  const scope = `${protocol.name} on ${chain ?? 'a verified deployment'}`;
  const play = PLAYBOOKS[kind];
  const research = chain === null || ['research', 'payments', 'network', 'prediction', 'custody', 'governance'].includes(kind);
  const dtao = kind === 'dex' && chain === 'Bittensor';
  const fee: [number, number] = research
    ? [0, 0]
    : [network.fees[0] + play.activityFees[0], network.fees[1] + play.activityFees[1]];
  const capital: [number, number] = research ? [0, 0] : [...play.capital];
  const estimatedCost = midpoint(fee) + midpoint(capital) * CARRY_APR * FARM_DAYS / 365;
  const start = chain === null
    ? 'Find a deployment in the official documentation before linking a wallet.'
    : `For ${scope}, identify the fee asset (${network.asset}) and ${network.check}.`;
  const inspect = dtao ? 'confirm the subnet, alpha liquidity, minimum stake and unstaking terms' : play.inspect;
  const open = dtao
    ? 'preview a small TAO-to-alpha delegation in a specific subnet and compare its entry and unstake quotes before committing'
    : play.use;
  const tracking = dtao ? 'check your subnet’s liquidity, alpha price and unstake quote' : play.monitor;
  const close = dtao ? 'preview alpha-to-TAO unstaking and reconcile the net TAO received' : play.exit;
  return {
    chain,
    mode: research ? 'research' : 'conditional',
    fee_usd: fee,
    capital_usd: capital,
    estimated_cost_usd: Math.round(estimatedCost * 100) / 100,
    minutes_per_week: play.minutes,
    risks: [
      dtao ? 'Subnet alpha price volatility, exit slippage and delegation or coldkey mistakes.' : play.risk,
      chain !== null && Object.hasOwn(NETWORKS, chain)
        ? `Verify the ${chain} deployment in official docs. Reprice fees before signing.`
        : 'Deployment details and fees need confirmation before committing funds.',
    ],
    steps: [
      { title: 'Check the product', text: `For ${scope}, ${inspect}.`, cost: '$0', minutes: 10 },
      { title: 'Verify the network', text: start, cost: '$0 to verify', minutes: 5 },
      {
        title: research ? 'Preview without funding' : 'Try one useful action',
        text: research && chain === null
          ? `For ${scope}, use a read-only preview until the deployment and terms are verified.`
          : `For ${scope}, ${open}.`,
        cost: research ? '$0' : `${dollars(capital)} working capital · ${dollars(fee)} total 30-day fees`,
        minutes: kind === 'derivatives' ? 20 : 15,
      },
      {
        title: 'Review weekly',
        text: `For ${scope}, ${tracking}. Check official eligibility terms, if published, before further activity.`,
        cost: '$0 to review',
        minutes: play.minutes,
      },
      {
        title: research ? 'Finish the review' : 'Check the exit at 30 days',
        text: chain === null
          ? `Record what you verified for ${scope} and pause until you can confirm a deployment.`
          : research
            ? `For ${scope}, ${close} at the end of the 30-day review.`
            : `For ${scope}, ${close}. Exit sooner if risk or fees change.`,
        cost: research ? '$0' : 'Any onchain exit included in fee band',
        minutes: 10,
      },
    ],
  };
}
