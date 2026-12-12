# PoolEdge Solana — LP Yield vs Impermanent Loss & Perp Basis Terminal

[![Live Terminal](https://img.shields.io/badge/Live%20Terminal-pooledge--solana.lushha21.workers.dev-38bdf8)](https://pooledge-solana.lushha21.workers.dev/)
[![Powered by CoinGecko API](https://img.shields.io/badge/Data-Powered%20by%20CoinGecko%20API-8dc63f)](https://www.coingecko.com/en/api)

> **Make Solana LP risk visible before you deposit.**  
> Compare live **Raydium, Orca & Meteora** pool fee APR directly against **OHLCV-derived Impermanent Loss** (with Full-Range / ±20% / ±10% CLMM sensitivity & interactive stress-test matrix) plus a live **Cross-Venue Perpetual Funding & Basis Monitor** across CoinGecko Derivatives & Hyperliquid.

- **Live Production Terminal**: https://pooledge-solana.lushha21.workers.dev/
- **Live 30s Demo Video**: https://pooledge-solana.lushha21.workers.dev/demo

---

## Screenshots

| Live SOL LP Yield vs Impermanent Loss Planner | Interactive IL Stress-Test & Cross-Venue Perp Funding |
| :---: | :---: |
| ![SOL LP Planner](docs/screenshots/01_sol_pools.png) | ![IL Stress & Funding](docs/screenshots/02_il_and_funding.png) |

| BONK Multi-DEX Raydium / Orca / Meteora Comparison | Tight ±10% CLMM Risk Simulation (JUP) |
| :---: | :---: |
| ![BONK Pools](docs/screenshots/03_bonk_pools.png) | ![JUP Tight CLMM](docs/screenshots/04_jup_clmm.png) |

---

## How CoinGecko API Is Used

1. **Solana Multi-DEX Pool Comparison (`/networks/solana/tokens/{mint}/pools`)**: Fetches live TVL (`reserve_in_usd`), 24h volume, transaction flow, and pool creation dates across Raydium, Orca, and Meteora pools.
2. **Realized Volatility from Historical OHLCV (`/networks/solana/pools/{pool}/ohlcv/day?limit=14`)**: Calculates real annualized & 30-day log-return volatility ($\sigma$) from historical daily closes to estimate exact 1-sigma Impermanent Loss (`IL(k) = 2√k/(1+k) − 1`) instead of guessing flat yields.
3. **Cross-Venue Perpetual Funding & Basis (`/api/v3/derivatives`)**: Aggregates live perpetual funding rates, annualized funding APR, spot-perp basis %, and open interest across major exchanges alongside Hyperliquid onchain perps to flag cash-and-carry divergence spreads.
4. Supports optional `COINGECKO_API_KEY` (Pro/Analyst) via `.env` with automatic zero-key public & onchain support out of the box.

> *All pool, OHLCV, and derivatives market data is **Powered by CoinGecko API** (https://www.coingecko.com/en/api).*

---

## How Solana Is Used

1. **Live Solana Mainnet Chain Verification (`getSlot` + `getAccountInfo` `jsonParsed`)**: Directly queries Solana Mainnet JSON-RPC (`solana-rpc.publicnode.com` with `solana.drpc.org` failover) on every analysis to verify live slot height, SPL mint decimals, and onchain supply for SOL, BONK, JUP, WIF, and RAY.
2. **Solana DEX Pool Modeling**: Evaluates real Solana AMM / CLMM / DLMM pool structures (Raydium CLMM, Orca Whirlpools, Meteora DLMM) with explicit fee-tier inference and concentration multipliers.

---

## Quick Start

```bash
git clone https://github.com/buibuibui9527/pooledge-solana.git
cd pooledge-solana
cp .env.example .env
npm run dev

# Run automated 5/5 live E2E verification suite:
npm test
```

## License & Attribution

MIT License. Built specifically for the **CoinGecko Long Tail Hackathon (Trading & Financial Markets Track)** in December 2026.  
Market, pool, OHLCV, and derivatives data **[Powered by CoinGecko API](https://www.coingecko.com/en/api)**.
