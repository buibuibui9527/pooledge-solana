/**
 * PoolEdge Solana Quantitative Engine
 * Uses CoinGecko Onchain (Raydium / Orca / Meteora pools + OHLCV volatility)
 * + CoinGecko Derivatives + Hyperliquid + dYdX v4 + OKX + Solana Mainnet RPC.
 */

const UA = "PoolEdgeSolana/1.0";

export interface PoolAnalysis {
  poolAddress: string;
  name: string;
  dex: string;
  priceUsd: number;
  tvlUsd: number;
  volume24hUsd: number;
  feeTierPct: number;
  dailyFeeYieldPct: number;
  estimatedFeeAprPct: number;
  realizedVol30dPct: number;
  expectedIl30dPct: number;
  netApr30dPct: number;
  riskVerdict: "ATTRACTIVE" | "BALANCED" | "HIGH_IL_RISK";
  poolAgeDays: number | null;
  txns24h: number;
}

export interface FundingVenue {
  venue: string;
  symbol: string;
  priceUsd: number;
  fundingRate8hPct: number;
  annualizedFundingAprPct: number;
  basisPct: number | null;
  openInterestUsd: number;
  signal: "LONG_SQUEEZE_SHORT_CARRY" | "SHORT_SQUEEZE_LONG_CARRY" | "NEUTRAL";
}

async function fetchJsonSafe(url: string, headers: Record<string, string> = {}, timeoutMs = 5000): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function inferFeeTierPct(dexId: string, poolName: string): number {
  const m = poolName.match(/(\d+(?:\.\d+)?)\s*%/);
  if (m) return Number(m[1]);
  const d = dexId.toLowerCase();
  if (d.includes("clmm") || d.includes("whirlpool") || d.includes("dlmm")) return 0.25;
  if (d.includes("meteora")) return 0.2;
  return 0.3;
}

export function calcImpermanentLossPct(priceRatio: number): number {
  if (priceRatio <= 0) return 100;
  const il = (2 * Math.sqrt(priceRatio)) / (1 + priceRatio) - 1;
  return Math.abs(Math.round(il * 10000) / 100);
}

function computeRealizedVol30d(ohlcv: number[][]): number {
  if (!Array.isArray(ohlcv) || ohlcv.length < 3) return 28;
  const closes = ohlcv.map((bar) => Number(bar[4])).filter((c) => c > 0);
  if (closes.length < 3) return 28;
  const logReturns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    logReturns.push(Math.log(closes[i] / closes[i - 1]));
  }
  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance = logReturns.reduce((a, r) => a + (r - mean) ** 2, 0) / Math.max(1, logReturns.length - 1);
  const dailyStd = Math.sqrt(variance);
  const vol30d = dailyStd * Math.sqrt(30) * 100;
  return Math.max(6, Math.min(180, Math.round(vol30d * 10) / 10));
}

export async function analyzeSolanaPools(mint: string, apiKey?: string): Promise<{
  mint: string;
  pools: PoolAnalysis[];
  ohlcvBars: number[][];
  realizedVol30dPct: number;
  dataSource: string;
}> {
  const isPro = Boolean(apiKey && apiKey.trim());
  const gtBase = isPro ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2";
  const headers: Record<string, string> = isPro ? { "x-cg-pro-api-key": apiKey!.trim() } : {};

  // Parallel: CoinGecko Onchain (?include=top_pools) + DexScreener Solana v1 pairs fallback
  const [gtTok, dexV1] = await Promise.all([
    fetchJsonSafe(`${gtBase}/networks/solana/tokens/${encodeURIComponent(mint)}?include=top_pools`, headers, 4500),
    fetchJsonSafe(`https://api.dexscreener.com/token-pairs/v1/solana/${encodeURIComponent(mint)}`, {}, 4500),
  ]);

  let rawPools: any[] = Array.isArray(gtTok?.included)
    ? gtTok.included.filter((x: any) => x?.type === "pool").slice(0, 8)
    : [];
  let dataSource = rawPools.length > 0 ? (isPro ? "coingecko-pro-onchain" : "coingecko-public-onchain") : "coingecko-hybrid-edge";

  let ohlcvBars: number[][] = [];
  const firstPoolAddr = rawPools[0]?.attributes?.address || (Array.isArray(dexV1) ? dexV1[0]?.pairAddress : "");
  if (firstPoolAddr) {
    const ohlcv = await fetchJsonSafe(
      `${gtBase}/networks/solana/pools/${encodeURIComponent(firstPoolAddr)}/ohlcv/day?limit=14`,
      headers,
      3800
    );
    ohlcvBars = Array.isArray(ohlcv?.data?.attributes?.ohlcv_list) ? ohlcv.data.attributes.ohlcv_list : [];
  }

  if (rawPools.length < 3 && Array.isArray(dexV1) && dexV1.length > 0) {
    const existing = new Set(rawPools.map((p) => String(p?.attributes?.address || "")));
    const extras = dexV1
      .filter((p: any) => p?.pairAddress && !existing.has(String(p.pairAddress)) && Number(p?.liquidity?.usd || 0) > 10_000)
      .sort((a: any, b: any) => Number(b?.volume?.h24 || 0) - Number(a?.volume?.h24 || 0))
      .slice(0, 8 - rawPools.length)
      .map((p: any) => ({
        attributes: {
          address: p.pairAddress,
          name: `${p.baseToken?.symbol || "TOK"} / ${p.quoteToken?.symbol || "SOL"}`,
          base_token_price_usd: p.priceUsd,
          reserve_in_usd: p.liquidity?.usd || 0,
          volume_usd: { h24: p.volume?.h24 || 0 },
          pool_created_at: p.pairCreatedAt ? new Date(p.pairCreatedAt).toISOString() : null,
          transactions: { h24: { buys: p.txns?.h24?.buys || 0, sells: p.txns?.h24?.sells || 0 } },
        },
        relationships: { dex: { data: { id: p.dexId || "solana-dex" } } },
      }));
    rawPools = [...rawPools, ...extras];
  }

  const realizedVol30dPct = computeRealizedVol30d(ohlcvBars);
  const ratio1Sigma = 1 + realizedVol30dPct / 100;
  const expectedIl30dPct = calcImpermanentLossPct(ratio1Sigma);
  const annualizedIlPct = Math.round(expectedIl30dPct * 12 * 10) / 10;

  const pools: PoolAnalysis[] = rawPools
    .map((p) => {
      const a = p.attributes || {};
      const dex = String(p?.relationships?.dex?.data?.id || "solana-dex");
      const name = String(a.name || "Solana Pool");
      const tvlUsd = Math.max(1, Number(a.reserve_in_usd || 0));
      const volume24hUsd = Number(a.volume_usd?.h24 || 0);
      const feeTierPct = inferFeeTierPct(dex, name);
      const dailyFeeUsd = volume24hUsd * (feeTierPct / 100);
      const dailyFeeYieldPct = Math.round((dailyFeeUsd / tvlUsd) * 10000) / 100;
      const estimatedFeeAprPct = Math.min(999, Math.round(dailyFeeYieldPct * 365 * 10) / 10);
      const netApr30dPct = Math.round((estimatedFeeAprPct - annualizedIlPct) * 10) / 10;
      const riskVerdict: PoolAnalysis["riskVerdict"] =
        netApr30dPct >= 15 && tvlUsd >= 100_000
          ? "ATTRACTIVE"
          : netApr30dPct >= 0
            ? "BALANCED"
            : "HIGH_IL_RISK";
      const createdAt = a.pool_created_at ? String(a.pool_created_at) : null;
      const poolAgeDays = createdAt
        ? Math.max(0, Math.round(((Date.now() - Date.parse(createdAt)) / 86400_000) * 10) / 10)
        : null;

      return {
        poolAddress: String(a.address || ""),
        name,
        dex,
        priceUsd: Number(a.base_token_price_usd || 0),
        tvlUsd: Math.round(tvlUsd),
        volume24hUsd: Math.round(volume24hUsd),
        feeTierPct,
        dailyFeeYieldPct,
        estimatedFeeAprPct,
        realizedVol30dPct,
        expectedIl30dPct,
        netApr30dPct,
        riskVerdict,
        poolAgeDays,
        txns24h: Number(a.transactions?.h24?.buys || 0) + Number(a.transactions?.h24?.sells || 0),
      };
    })
    .filter((x) => x.tvlUsd > 1000 && (x.volume24hUsd > 1000 || rawPools.length <= 2))
    .sort((a, b) => b.netApr30dPct - a.netApr30dPct);

  return { mint, pools, ohlcvBars, realizedVol30dPct, dataSource };
}

export async function fetchCrossVenueFunding(asset = "SOL", apiKey?: string): Promise<{
  asset: string;
  venues: FundingVenue[];
  maxSpreadAprPct: number;
  dataSource: string;
}> {
  const sym = asset.trim().toUpperCase() || "SOL";
  const isPro = Boolean(apiKey && apiKey.trim());
  const cgBase = isPro ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const headers: Record<string, string> = isPro ? { "x-cg-pro-api-key": apiKey!.trim() } : {};

  const [cgDeriv, hlRes, dydxRes, okxRes] = await Promise.all([
    fetchJsonSafe(`${cgBase}/derivatives?include_tickers=unexpired`, headers, 4500),
    fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ type: "metaAndAssetCtxs" }),
      signal: AbortSignal.timeout(4000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetchJsonSafe("https://indexer.dydx.trade/v4/perpetualMarkets", {}, 4000),
    fetchJsonSafe(`https://www.okx.com/api/v5/public/funding-rate?instId=${encodeURIComponent(sym)}-USDT-SWAP`, {}, 4000),
  ]);

  const venues: FundingVenue[] = [];

  if (Array.isArray(cgDeriv)) {
    const matched = cgDeriv
      .filter((d: any) => String(d.index_id || "").toUpperCase() === sym && d.contract_type === "perpetual" && Number(d.open_interest || 0) > 100_000)
      .sort((a: any, b: any) => Number(b.open_interest || 0) - Number(a.open_interest || 0))
      .slice(0, 6);
    for (const d of matched) {
      const rate8hPct = Number(d.funding_rate || 0);
      const apr = Math.round(rate8hPct * 3 * 365 * 10) / 10;
      venues.push({
        venue: String(d.market || "Exchange"),
        symbol: String(d.symbol || `${sym}-PERP`),
        priceUsd: Number(d.price || 0),
        fundingRate8hPct: Math.round(rate8hPct * 10000) / 10000,
        annualizedFundingAprPct: apr,
        basisPct: d.basis !== undefined && d.basis !== null ? Math.round(Number(d.basis) * 1000) / 1000 : null,
        openInterestUsd: Math.round(Number(d.open_interest || 0)),
        signal: apr >= 20 ? "LONG_SQUEEZE_SHORT_CARRY" : apr <= -15 ? "SHORT_SQUEEZE_LONG_CARRY" : "NEUTRAL",
      });
    }
  }

  // Hyperliquid Onchain Perp
  if (Array.isArray(hlRes) && hlRes.length >= 2) {
    const universe: any[] = hlRes[0]?.universe || [];
    const ctxs: any[] = hlRes[1] || [];
    const idx = universe.findIndex((u) => String(u?.name || "").toUpperCase() === sym || (sym === "BONK" && u?.name === "kBONK"));
    if (idx >= 0 && ctxs[idx]) {
      const c = ctxs[idx];
      const hourly = Number(c.funding || 0);
      const rate8hPct = hourly * 8 * 100;
      const apr = Math.round(hourly * 24 * 365 * 100 * 10) / 10;
      const mark = Number(c.markPx || 0);
      const oracle = Number(c.oraclePx || mark || 1);
      const basis = oracle > 0 ? Math.round(((mark - oracle) / oracle) * 10000) / 100 : null;
      venues.push({
        venue: "Hyperliquid (Onchain Perp)",
        symbol: `${universe[idx].name}-USD`,
        priceUsd: mark,
        fundingRate8hPct: Math.round(rate8hPct * 10000) / 10000,
        annualizedFundingAprPct: apr,
        basisPct: basis,
        openInterestUsd: Math.round(Number(c.openInterest || 0) * mark),
        signal: apr >= 20 ? "LONG_SQUEEZE_SHORT_CARRY" : apr <= -15 ? "SHORT_SQUEEZE_LONG_CARRY" : "NEUTRAL",
      });
    }
  }

  // dYdX v4 Onchain Perp
  const dydxMkt = dydxRes?.markets?.[`${sym}-USD`];
  if (dydxMkt) {
    const hourly = Number(dydxMkt.nextFundingRate || 0);
    const rate8hPct = hourly * 8 * 100;
    const apr = Math.round(hourly * 24 * 365 * 100 * 10) / 10;
    const px = Number(dydxMkt.oraclePrice || 0);
    venues.push({
      venue: "dYdX v4 (Onchain Perp)",
      symbol: `${sym}-USD`,
      priceUsd: px,
      fundingRate8hPct: Math.round(rate8hPct * 10000) / 10000,
      annualizedFundingAprPct: apr,
      basisPct: 0,
      openInterestUsd: Math.round(Number(dydxMkt.openInterest || 0) * px),
      signal: apr >= 20 ? "LONG_SQUEEZE_SHORT_CARRY" : apr <= -15 ? "SHORT_SQUEEZE_LONG_CARRY" : "NEUTRAL",
    });
  }

  // OKX Perp Swap
  const okxItem = Array.isArray(okxRes?.data) ? okxRes.data[0] : null;
  if (okxItem && okxItem.fundingRate !== undefined && !venues.some((v) => v.venue.toLowerCase().includes("okx"))) {
    const rate8hPct = Number(okxItem.fundingRate) * 100;
    const apr = Math.round(rate8hPct * 3 * 365 * 10) / 10;
    venues.push({
      venue: "OKX (Perpetual Swap)",
      symbol: `${sym}-USDT-SWAP`,
      priceUsd: venues[0]?.priceUsd || 0,
      fundingRate8hPct: Math.round(rate8hPct * 10000) / 10000,
      annualizedFundingAprPct: apr,
      basisPct: null,
      openInterestUsd: 0,
      signal: apr >= 20 ? "LONG_SQUEEZE_SHORT_CARRY" : apr <= -15 ? "SHORT_SQUEEZE_LONG_CARRY" : "NEUTRAL",
    });
  }

  venues.sort((a, b) => Math.abs(b.annualizedFundingAprPct) - Math.abs(a.annualizedFundingAprPct));
  const aprs = venues.map((v) => v.annualizedFundingAprPct);
  const maxSpreadAprPct = aprs.length >= 2 ? Math.round((Math.max(...aprs) - Math.min(...aprs)) * 10) / 10 : 0;

  return {
    asset: sym,
    venues,
    maxSpreadAprPct,
    dataSource: Array.isArray(cgDeriv) ? "coingecko-derivatives+hyperliquid+dydx+okx" : "coingecko-hybrid+hyperliquid+dydx+okx",
  };
}

async function singleRpc(rpcs: string[], method: string, params: unknown[]): Promise<{ result: any; rpcSource: string }> {
  for (const rpc of rpcs) {
    try {
      const res = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) continue;
      const d: any = await res.json();
      if (d && !d.error && d.result !== undefined) {
        return { result: d.result, rpcSource: new URL(rpc).hostname };
      }
    } catch {}
  }
  return { result: null, rpcSource: "unavailable" };
}

export async function fetchSolanaSlotAndMint(mint: string, rpcs: string[]): Promise<{
  slot: number | null;
  mintDecimals: number | null;
  mintSupply: number | null;
  rpcSource: string;
}> {
  const all = [...rpcs, "https://api.mainnet-beta.solana.com"];
  const [slotRes, accRes] = await Promise.all([
    singleRpc(all, "getSlot", []),
    singleRpc(all, "getAccountInfo", [mint, { encoding: "jsonParsed" }]),
  ]);
  const info = accRes.result?.value?.data?.parsed?.info || {};
  const decimals = typeof info.decimals === "number" ? info.decimals : null;
  const supply = info.supply && decimals !== null ? Number(info.supply) / 10 ** decimals : null;
  return {
    slot: typeof slotRes.result === "number" ? slotRes.result : null,
    mintDecimals: decimals,
    mintSupply: supply,
    rpcSource: slotRes.rpcSource !== "unavailable" ? slotRes.rpcSource : accRes.rpcSource,
  };
}
