#!/usr/bin/env node
/**
 * Automated Live 5/5 E2E Verification Suite for PoolEdge Solana
 */

const BASE = (process.argv[2] || "https://pooledge-solana.lushha21.workers.dev").replace(/\/+$/, "");
let passed = 0, failed = 0;

async function check(name, fn) {
  const t0 = Date.now();
  try {
    const info = await fn();
    passed++;
    console.log(`[PASS] ${name} (${Date.now() - t0}ms) -> ${info}`);
  } catch (e) {
    failed++;
    console.error(`[FAIL] ${name} (${Date.now() - t0}ms) -> ${e.message}`);
  }
}

console.log(`=== PoolEdge Solana E2E Verifier (${BASE}) ===\n`);

await check("1/5 Terminal HTML & CoinGecko attribution", async () => {
  const r = await fetch(`${BASE}/`);
  const t = await r.text();
  if (r.status !== 200 || !t.includes("Powered by CoinGecko API")) throw new Error("Missing UI/attribution");
  return `HTTP 200, ${t.length} bytes`;
});

await check("2/5 /health endpoint", async () => {
  const d = await (await fetch(`${BASE}/health`)).json();
  if (!d.ok) throw new Error("Unhealthy");
  return `${d.service}@${d.version}`;
});

await check("3/5 /api/pools SOL (CoinGecko Pools + OHLCV Vol + Solana RPC)", async () => {
  const d = await (await fetch(`${BASE}/api/pools?mint=So11111111111111111111111111111111111111112`)).json();
  if (!d.pools || d.pools.length === 0 || !d.solana?.slot) throw new Error(JSON.stringify(d).slice(0, 180));
  return `pools=${d.pools.length}, vol30d=${d.realizedVol30dPct}%, top="${d.pools[0].name}" (${d.pools[0].estimatedFeeAprPct}% APR), slot=${d.solana.slot}`;
});

await check("4/5 /api/pools BONK (Multi-DEX LP Comparison)", async () => {
  const d = await (await fetch(`${BASE}/api/pools?mint=DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`)).json();
  if (!d.pools || d.pools.length === 0) throw new Error("Empty BONK pools");
  return `pools=${d.pools.length}, top="${d.pools[0].name}" TVL=$${d.pools[0].tvlUsd.toLocaleString()}`;
});

await check("5/5 /api/funding SOL (CoinGecko Derivatives + Hyperliquid)", async () => {
  const d = await (await fetch(`${BASE}/api/funding?asset=SOL`)).json();
  if (!d.venues || d.venues.length === 0) throw new Error("Empty funding venues");
  return `venues=${d.venues.length}, maxSpread=${d.maxSpreadAprPct}% APR, source=${d.dataSource}`;
});

console.log(`\n========== SUMMARY: ${passed}/${passed + failed} PASS ==========`);
process.exit(failed > 0 ? 1 : 0);
