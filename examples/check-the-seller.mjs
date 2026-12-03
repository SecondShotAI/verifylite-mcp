// Check the seller before you pay: ask /x402/seller-check about an x402 seller, and only pay it if the verdict is "ok".
//
//   npm i @x402/fetch @x402/core @x402/evm viem
//   EVM_PRIVATE_KEY=0x... node check-the-seller.mjs https://seller.example/paid-endpoint
//
// Use a NEW wallet holding a little USDC on Base. Never use a key that holds real funds.
// The seller check costs about $0.0037. It never pays the seller itself: this script decides.
// Status: the /x402/seller-check call itself was tested with a paid run on Nov 25, 2026 (through a different payer client)
// and returned verdict "ok" for a real third-party seller. This script, with its own private-key payer, has not been run yet.
// The check reads the seller's payment terms and the payee only. It does not tell you whether the seller delivers what it promises.
import { wrapFetchWithPayment } from "@x402/fetch";
import { x402Client } from "@x402/core/client";
import { registerExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";

const BASE_URL = "https://verifylite.hydratinghealingtouch.workers.dev";
const seller = process.argv[2];
if (!seller) throw new Error("Usage: node check-the-seller.mjs <seller endpoint URL>");

const client = new x402Client();
registerExactEvmScheme(client, { signer: privateKeyToAccount(process.env.EVM_PRIVATE_KEY) });
const fetchPaid = wrapFetchWithPayment(fetch, client);

// 1. Ask first. (The seller check pays only VerifyLite, never the seller.)
const res = await fetchPaid(`${BASE_URL}/x402/seller-check`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ url: seller }),
});
const check = await res.json();
console.log("verdict:", check.verdict, "risk", check.riskScore);
console.log(check.summary);
for (const f of check.flags ?? []) console.log(`  [${f.severity}] ${f.message}`);

// 2. Pay only on "ok". "unknown" means no payment request was found. caution and avoid are a stop.
if (check.verdict !== "ok") {
  console.log("Not paying this seller.");
  process.exit(0);
}
console.log("Terms look normal. Your agent can now call the seller with the same payment client (fetchPaid).");
console.log("payee:", check.options?.[0]?.payTo, "price (USD):", check.options?.[0]?.priceUsd);
