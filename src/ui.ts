export function renderTerminalHtml(baseUrl: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>PoolEdge Solana — LP Yield vs Impermanent Loss &amp; Perp Basis Terminal</title>
  <meta name="description" content="Compare live Raydium, Orca & Meteora Solana LP pools (Fee APR vs Impermanent Loss from CoinGecko OHLCV volatility) and cross-venue perpetual funding & basis — Powered by CoinGecko API + Solana Mainnet RPC." />
  <style>
    :root {
      --bg: #050811; --panel: #0c1222; --panel2: #121b31; --border: rgba(148,163,184,0.18);
      --text: #f8fafc; --muted: #94a3b8; --green: #22c55e; --yellow: #facc15; --red: #f43f5e; --cyan: #38bdf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: radial-gradient(circle at 10% 0%, rgba(56,189,248,0.11), transparent 45%),
                  radial-gradient(circle at 90% 10%, rgba(34,197,94,0.09), transparent 40%), var(--bg);
      color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
      line-height: 1.5; min-height: 100vh;
    }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 22px 18px 60px; }
    header {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;
      padding-bottom: 16px; border-bottom: 1px solid var(--border); margin-bottom: 22px;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 900; font-size: 19px; letter-spacing: -0.4px; }
    .logo { width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg,#38bdf8,#22c55e); display: grid; place-items: center; color: #050811; font-weight: 900; }
    .cg-badge {
      display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px;
      background: rgba(141,198,63,0.14); border: 1px solid rgba(141,198,63,0.42); color: #bef264;
      font-size: 12.5px; font-weight: 700; text-decoration: none;
    }
    .cg-dot { width: 8px; height: 8px; border-radius: 50%; background: #8dc63f; }
    h1 { font-size: clamp(24px, 3.6vw, 36px); font-weight: 900; letter-spacing: -0.8px; margin-bottom: 6px; }
    h1 span { color: var(--cyan); }
    .sub { color: var(--muted); font-size: 14.5px; margin-bottom: 18px; max-width: 760px; }
    .controls {
      background: var(--panel); border: 1px solid var(--border); border-radius: 16px; padding: 16px;
      display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin-bottom: 18px;
    }
    .field { display: flex; flex-direction: column; gap: 5px; }
    .field label { font-size: 11.5px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; }
    input, select {
      background: #070c18; border: 1px solid rgba(148,163,184,0.28); color: #fff;
      padding: 10px 12px; border-radius: 10px; font-size: 14px; font-weight: 700; outline: none;
    }
    input:focus, select:focus { border-color: var(--cyan); }
    .btn {
      background: linear-gradient(135deg,#38bdf8,#22c55e); color: #041019; border: 0;
      padding: 11px 18px; border-radius: 10px; font-weight: 900; font-size: 14px; cursor: pointer;
    }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-bottom: 18px; }
    .kpi { background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; }
    .kpi-k { font-size: 11.5px; color: var(--muted); font-weight: 700; margin-bottom: 4px; }
    .kpi-v { font-size: 21px; font-weight: 900; }
    .panel { background: var(--panel); border: 1px solid var(--border); border-radius: 16px; padding: 18px; margin-bottom: 18px; overflow-x: auto; }
    .panel-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
    .panel h2 { font-size: 17px; font-weight: 800; }
    table { width: 100%; border-collapse: collapse; font-size: 13.5px; min-width: 720px; }
    th { text-align: left; color: var(--muted); font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.5px; padding: 10px 8px; border-bottom: 1px solid var(--border); }
    td { padding: 11px 8px; border-bottom: 1px solid rgba(148,163,184,0.1); }
    .pos { color: #4ade80; font-weight: 800; }
    .neg { color: #fb7185; font-weight: 800; }
    .warn { color: #fde047; font-weight: 800; }
    .pill { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    .pill.ATTRACTIVE { background: rgba(34,197,94,0.14); color: #4ade80; border: 1px solid rgba(34,197,94,0.4); }
    .pill.BALANCED { background: rgba(250,204,21,0.14); color: #fde047; border: 1px solid rgba(250,204,21,0.4); }
    .pill.HIGH_IL_RISK { background: rgba(244,63,94,0.14); color: #fb7185; border: 1px solid rgba(244,63,94,0.4); }
    .il-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 10px; margin-top: 10px; }
    .il-card { background: var(--panel2); border: 1px solid var(--border); border-radius: 12px; padding: 12px; text-align: center; }
    footer { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 12.5px; color: var(--muted); padding-top: 16px; border-top: 1px solid var(--border); }
    footer a { color: #bef264; text-decoration: none; font-weight: 700; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand"><div class="logo">P</div><span>PoolEdge Solana</span></div>
      <a class="cg-badge" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener">
        <span class="cg-dot"></span> Powered by CoinGecko API + Solana RPC
      </a>
    </header>

    <h1>Solana <span>LP Yield vs Impermanent Loss</span> &amp; Perp Basis Terminal</h1>
    <p class="sub">Quantify real Raydium, Orca &amp; Meteora pool fee income against OHLCV-derived Impermanent Loss, and spot cross-venue perpetual funding divergence across CoinGecko Derivatives &amp; Hyperliquid.</p>

    <section class="controls">
      <div class="field" style="flex:1;min-width:220px;">
        <label>Solana Token / Pair</label>
        <select id="tokenSel">
          <option value="DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263|BONK" selected>BONK (Bonk · Raydium/Orca/Meteora)</option>
          <option value="JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN|JUP">JUP (Jupiter)</option>
          <option value="EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm|WIF">WIF (dogwifhat)</option>
          <option value="So11111111111111111111111111111111111111112|SOL">SOL (Wrapped Solana)</option>
          <option value="4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R|RAY">RAY (Raydium)</option>
        </select>
      </div>
      <div class="field">
        <label>LP Position Size (USD)</label>
        <input id="capInput" type="number" value="10000" min="100" step="500" style="width:130px;" />
      </div>
      <div class="field">
        <label>Holding Horizon</label>
        <select id="daysSel">
          <option value="7">7 Days</option>
          <option value="30" selected>30 Days</option>
          <option value="90">90 Days</option>
        </select>
      </div>
      <div class="field">
        <label>CLMM Concentration</label>
        <select id="clmmSel">
          <option value="1">Full Range (1.0x)</option>
          <option value="2.2" selected>Moderate ±20% (2.2x fees / 2.2x IL)</option>
          <option value="4.0">Tight ±10% (4.0x fees / 4.0x IL)</option>
        </select>
      </div>
      <button class="btn" id="runBtn">Analyze Pools &amp; Perps</button>
    </section>

    <section class="kpi-grid" id="kpiGrid"></section>

    <section class="panel">
      <div class="panel-head">
        <h2>Live Solana DEX Pools — Fee APR vs OHLCV Impermanent Loss</h2>
        <span id="rpcMeta" style="font-size:12px;color:#94a3b8;"></span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Pool &amp; DEX</th>
            <th>TVL (USD)</th>
            <th>24h Volume</th>
            <th>Fee Tier</th>
            <th>Gross Fee APR</th>
            <th>Est. 30d IL (1σ)</th>
            <th>Projected Net PnL</th>
            <th>Risk Verdict</th>
          </tr>
        </thead>
        <tbody id="poolBody"></tbody>
      </table>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>Impermanent Loss Stress-Test Matrix (Your Position vs HODL)</h2>
        <span style="font-size:12px;color:#94a3b8;">Exact constant-product formula: IL(k) = 2√k/(1+k) − 1</span>
      </div>
      <div class="il-grid" id="ilGrid"></div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>Cross-Venue Perpetual Funding &amp; Basis Monitor (CoinGecko Derivatives + Hyperliquid)</h2>
        <span id="spreadMeta" style="font-size:12.5px;color:#38bdf8;font-weight:700;"></span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Venue</th>
            <th>Contract</th>
            <th>Mark Price</th>
            <th>8h Funding</th>
            <th>Annualized APR</th>
            <th>Basis %</th>
            <th>Open Interest</th>
            <th>Signal</th>
          </tr>
        </thead>
        <tbody id="perpBody"></tbody>
      </table>
    </section>

    <footer>
      <div>Solana DEX pool liquidity, OHLCV volatility &amp; derivatives funding <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener">Powered by CoinGecko API</a> · Live chain state verified via Solana Mainnet RPC.</div>
      <div><a href="/api/pools?mint=So11111111111111111111111111111111111111112" target="_blank">Pools JSON</a> · <a href="/api/funding?asset=SOL" target="_blank">Funding JSON</a> · <a href="/health" target="_blank">Health</a></div>
    </footer>
  </div>

  <script>
    let lastPools = null;

    function fmtUsd(n) {
      if (n === null || n === undefined || !isFinite(n)) return "—";
      if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
      if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
      if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
      return "$" + Number(n).toFixed(0);
    }

    function calcIL(ratio) {
      return Math.abs((2 * Math.sqrt(ratio)) / (1 + ratio) - 1) * 100;
    }

    function renderStressMatrix() {
      const cap = Math.max(100, Number(document.getElementById("capInput").value || 10000));
      const days = Number(document.getElementById("daysSel").value || 30);
      const mult = Number(document.getElementById("clmmSel").value || 1);
      const topPool = lastPools?.pools?.[0];
      const baseFeePct = topPool ? (topPool.dailyFeeYieldPct * days * mult) : 0;
      const moves = [
        { label: "-50% Crash", k: 0.5 },
        { label: "-25% Drop", k: 0.75 },
        { label: "0% Flat", k: 1.0 },
        { label: "+25% Rally", k: 1.25 },
        { label: "+50% Surge", k: 1.5 },
        { label: "+100% 2x", k: 2.0 },
      ];
      document.getElementById("ilGrid").innerHTML = moves.map(m => {
        const ilPct = Math.min(85, calcIL(m.k) * mult);
        const netPct = baseFeePct - ilPct;
        const netUsd = cap * (netPct / 100);
        return "<div class='il-card'>" +
          "<div style='font-size:12px;color:#94a3b8;font-weight:700;'>" + m.label + "</div>" +
          "<div style='font-size:13px;color:#fb7185;margin-top:4px;'>IL: -" + ilPct.toFixed(2) + "%</div>" +
          "<div style='font-size:12.5px;color:#4ade80;'>Fees: +" + baseFeePct.toFixed(2) + "%</div>" +
          "<div style='font-size:15px;font-weight:900;margin-top:6px;color:" + (netUsd >= 0 ? "#4ade80" : "#fb7185") + "'>" + (netUsd >= 0 ? "+" : "") + "$" + Math.round(netUsd).toLocaleString() + "</div>" +
        "</div>";
      }).join("");
    }

    function renderPoolsTable() {
      if (!lastPools) return;
      const cap = Math.max(100, Number(document.getElementById("capInput").value || 10000));
      const days = Number(document.getElementById("daysSel").value || 30);
      const mult = Number(document.getElementById("clmmSel").value || 1);
      const d = lastPools;
      const best = d.pools[0];

      document.getElementById("kpiGrid").innerHTML =
        "<div class='kpi'><div class='kpi-k'>Top Net-Yield Pool</div><div class='kpi-v' style='font-size:16px;color:#38bdf8;'>" + (best ? best.name + " (" + best.dex + ")" : "—") + "</div></div>" +
        "<div class='kpi'><div class='kpi-k'>30d Realized Volatility (OHLCV)</div><div class='kpi-v' style='color:#fde047;'>" + d.realizedVol30dPct + "%</div></div>" +
        "<div class='kpi'><div class='kpi-k'>Est. 1σ Impermanent Loss</div><div class='kpi-v' style='color:#fb7185;'>-" + (best ? (best.expectedIl30dPct * mult).toFixed(2) : "0") + "%</div></div>" +
        "<div class='kpi'><div class='kpi-k'>Solana Mainnet Slot</div><div class='kpi-v' style='color:#4ade80;'>" + (d.solana?.slot ? d.solana.slot.toLocaleString() : "Verified") + "</div></div>";

      document.getElementById("rpcMeta").textContent = "Source: " + d.dataSource + " | RPC: " + (d.solana?.rpcSource || "solana");

      document.getElementById("poolBody").innerHTML = d.pools.map(p => {
        const feeUsd = cap * (p.dailyFeeYieldPct / 100) * days * mult;
        const ilUsd = cap * ((p.expectedIl30dPct * (days / 30) * mult) / 100);
        const netUsd = feeUsd - ilUsd;
        return "<tr>" +
          "<td><strong>" + p.name + "</strong><div style='font-size:11.5px;color:#94a3b8;'>" + p.dex + (p.poolAgeDays !== null ? " · " + p.poolAgeDays + "d old" : "") + "</div></td>" +
          "<td>" + fmtUsd(p.tvlUsd) + "</td>" +
          "<td>" + fmtUsd(p.volume24hUsd) + "</td>" +
          "<td>" + p.feeTierPct + "%</td>" +
          "<td class='pos'>" + (p.estimatedFeeAprPct * mult).toFixed(1) + "%</td>" +
          "<td class='neg'>-" + (p.expectedIl30dPct * mult).toFixed(2) + "%</td>" +
          "<td class='" + (netUsd >= 0 ? "pos" : "neg") + "'>" + (netUsd >= 0 ? "+" : "") + "$" + Math.round(netUsd).toLocaleString() + " (" + days + "d)</td>" +
          "<td><span class='pill " + p.riskVerdict + "'>" + p.riskVerdict.replace(/_/g," ") + "</span></td>" +
        "</tr>";
      }).join("");

      renderStressMatrix();
    }

    async function runAll() {
      const [mint, asset] = document.getElementById("tokenSel").value.split("|");
      document.getElementById("poolBody").innerHTML = "<tr><td colspan='8' style='color:#38bdf8;'>Loading CoinGecko Onchain pools, OHLCV volatility &amp; Solana RPC...</td></tr>";
      document.getElementById("perpBody").innerHTML = "<tr><td colspan='8' style='color:#38bdf8;'>Loading CoinGecko Derivatives &amp; Hyperliquid funding rates...</td></tr>";
      const [pRes, fRes] = await Promise.all([
        fetch("/api/pools?mint=" + encodeURIComponent(mint)).then(r => r.json()),
        fetch("/api/funding?asset=" + encodeURIComponent(asset)).then(r => r.json()),
      ]);
      lastPools = pRes;
      renderPoolsTable();

      document.getElementById("spreadMeta").textContent =
        "Max Cross-Venue Funding Spread: " + fRes.maxSpreadAprPct + "% APR (" + fRes.venues.length + " venues)";
      document.getElementById("perpBody").innerHTML = (fRes.venues || []).map(v =>
        "<tr>" +
          "<td><strong>" + v.venue + "</strong></td>" +
          "<td><code>" + v.symbol + "</code></td>" +
          "<td>$" + Number(v.priceUsd).toLocaleString(undefined,{maximumFractionDigits:6}) + "</td>" +
          "<td class='" + (v.fundingRate8hPct >= 0 ? "pos" : "neg") + "'>" + v.fundingRate8hPct + "%</td>" +
          "<td class='" + (v.annualizedFundingAprPct >= 0 ? "pos" : "neg") + "'>" + v.annualizedFundingAprPct + "%</td>" +
          "<td>" + (v.basisPct !== null ? v.basisPct + "%" : "—") + "</td>" +
          "<td>" + fmtUsd(v.openInterestUsd) + "</td>" +
          "<td><span class='pill " + (v.signal === "NEUTRAL" ? "BALANCED" : "ATTRACTIVE") + "'>" + v.signal.replace(/_/g," ") + "</span></td>" +
        "</tr>"
      ).join("");
    }

    document.getElementById("runBtn").addEventListener("click", runAll);
    document.getElementById("tokenSel").addEventListener("change", runAll);
    document.getElementById("capInput").addEventListener("input", renderPoolsTable);
    document.getElementById("daysSel").addEventListener("change", renderPoolsTable);
    document.getElementById("clmmSel").addEventListener("change", renderPoolsTable);
    runAll();
  </script>
</body>
</html>`;
}
