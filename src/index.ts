import { analyzeSolanaPools, fetchCrossVenueFunding, fetchSolanaSlotAndMint } from "./quant";
import { renderTerminalHtml } from "./ui";

export interface Env {
  COINGECKO_API_KEY?: string;
  SOLANA_RPC_PRIMARY?: string;
  SOLANA_RPC_FALLBACK?: string;
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=20",
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const baseUrl = `${url.protocol}//${url.host}`;
    const rpcs = [
      env.SOLANA_RPC_PRIMARY || "https://solana-rpc.publicnode.com",
      env.SOLANA_RPC_FALLBACK || "https://solana.drpc.org",
    ];

    if (url.pathname === "/health") {
      return jsonRes({
        ok: true,
        service: "pooledge-solana",
        version: "1.0.0",
        attribution: "Powered by CoinGecko API (https://www.coingecko.com/en/api)",
      });
    }

    if (url.pathname === "/api/pools") {
      const mint = (url.searchParams.get("mint") || "So11111111111111111111111111111111111111112").trim();
      const [poolData, solana] = await Promise.all([
        analyzeSolanaPools(mint, env.COINGECKO_API_KEY),
        fetchSolanaSlotAndMint(mint, rpcs),
      ]);
      return jsonRes({
        ...poolData,
        solana,
        attribution: "Powered by CoinGecko API (https://www.coingecko.com/en/api)",
      });
    }

    if (url.pathname === "/api/funding") {
      const asset = (url.searchParams.get("asset") || "SOL").trim();
      const data = await fetchCrossVenueFunding(asset, env.COINGECKO_API_KEY);
      return jsonRes({
        ...data,
        attribution: "Powered by CoinGecko API (https://www.coingecko.com/en/api)",
      });
    }

    if (url.pathname === "/demo") {
      return new Response(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>PoolEdge Solana — Live Demo Video</title><style>body{background:#050811;color:#f8fafc;font-family:system-ui,sans-serif;margin:0;padding:28px;display:flex;flex-direction:column;align-items:center}video{max-width:960px;width:100%;border-radius:16px;border:1px solid rgba(148,163,184,.3)}a{color:#38bdf8;font-weight:700}</style></head><body><h1>PoolEdge Solana — Live Demo (30s)</h1><p style="color:#94a3b8;margin-bottom:16px">Solana LP Yield vs Impermanent Loss &amp; Perp Funding Terminal · <a href="https://www.coingecko.com/en/api" target="_blank">Powered by CoinGecko API</a></p><video controls autoplay muted playsinline src="https://raw.githubusercontent.com/buibuibui9527/pooledge-solana/main/docs/pooledge_demo.mp4"></video><p style="margin-top:18px"><a href="/">Open Live Terminal &rarr;</a> &nbsp;|&nbsp; <a href="https://github.com/buibuibui9527/pooledge-solana" target="_blank">GitHub Repo &rarr;</a></p></body></html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }

    return new Response(renderTerminalHtml(baseUrl), {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=30" },
    });
  },
};
