import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(root, "public");

loadEnvFile(join(root, ".env"));

const port = Number(process.env.PORT || 4242);
const host = process.env.HOST || "127.0.0.1";

const config = {
  secretKey: process.env.STRIPE_SECRET_KEY || "",
  baseUrl: (process.env.PUBLIC_BASE_URL || `http://${host}:${port}`).replace(/\/$/, ""),
  currency: (process.env.CURRENCY || "eur").toLowerCase(),
  minTip: Number(process.env.MIN_TIP_CENTS || 100),
  maxTip: Number(process.env.MAX_TIP_CENTS || 50000)
};

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function loadEnvFile(path) {
  if (!existsSync(path)) return;

  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] == null) process.env[key] = value;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

async function createCheckoutSession(amountCents) {
  const params = new URLSearchParams({
    mode: "payment",
    success_url: `${config.baseUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${config.baseUrl}/`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": config.currency,
    "line_items[0][price_data][unit_amount]": String(amountCents),
    "line_items[0][price_data][product_data][name]": "Tip"
  });

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.secretKey}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: params
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || "Stripe did not create a Checkout session.");
  }
  return data;
}

async function serveStatic(req, res) {
  const requestedPath = new URL(req.url, `http://${req.headers.host}`).pathname;
  const filePath = requestedPath === "/" ? "/index.html" : requestedPath;
  const safePath = normalize(filePath).replace(/^(\.\.[/\\])+/, "");
  const absolutePath = join(publicDir, safePath);

  if (!absolutePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const file = await readFile(absolutePath);
    res.writeHead(200, {
      "content-type": mime[extname(absolutePath)] || "application/octet-stream"
    });
    res.end(file);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/create-checkout-session") {
    try {
      if (!config.secretKey.startsWith("sk_")) {
        sendJson(res, 500, { error: "Add STRIPE_SECRET_KEY before accepting payments." });
        return;
      }

      const { amountCents } = await readJson(req);
      const amount = Number(amountCents);
      if (!Number.isInteger(amount) || amount < config.minTip || amount > config.maxTip) {
        sendJson(res, 400, { error: "Choose a valid tip amount." });
        return;
      }

      const session = await createCheckoutSession(amount);
      sendJson(res, 200, { url: session.url });
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    await serveStatic(req, res);
    return;
  }

  res.writeHead(405);
  res.end("Method not allowed");
});

server.listen(port, host, () => {
  console.log(`Tip landing is running at http://${host}:${port}`);
});
