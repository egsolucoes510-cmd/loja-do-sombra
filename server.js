const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const publicDir = path.join(root, "public");
const dataDir = path.join(root, "data");
const storeFile = path.join(dataDir, "store.json");
const ordersFile = path.join(dataDir, "orders.json");

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8"
};

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf8");
}

function send(res, status, body, contentType = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function sendJson(res, status, body) {
  send(res, status, JSON.stringify(body));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1024 * 1024) req.destroy();
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function publicStore(store) {
  return {
    brand: store.brand,
    settings: store.settings,
    categories: store.categories,
    products: store.products.filter(product => product.active)
  };
}

function nextOrderId() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  return `EGA-${stamp}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/store") {
    return sendJson(res, 200, publicStore(readJson(storeFile, {})));
  }

  if (req.method === "GET" && url.pathname === "/api/admin/store") {
    return sendJson(res, 200, readJson(storeFile, {}));
  }

  if (req.method === "POST" && url.pathname === "/api/admin/store") {
    const body = await parseBody(req);
    writeJson(storeFile, body);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "GET" && url.pathname === "/api/admin/orders") {
    return sendJson(res, 200, readJson(ordersFile, []));
  }

  if (req.method === "POST" && url.pathname === "/api/orders") {
    const store = readJson(storeFile, {});
    const body = await parseBody(req);
    const items = Array.isArray(body.items) ? body.items : [];
    const products = new Map((store.products || []).map(product => [product.id, product]));
    const orderItems = items
      .map(item => {
        const product = products.get(item.productId);
        const quantity = Math.max(1, Math.min(20, Number(item.quantity || 1)));
        if (!product || !product.active) return null;
        return {
          productId: product.id,
          name: product.name,
          quantity,
          price: product.price,
          total: Number((product.price * quantity).toFixed(2))
        };
      })
      .filter(Boolean);

    if (!orderItems.length) return sendJson(res, 400, { error: "Carrinho vazio." });

    const total = Number(orderItems.reduce((sum, item) => sum + item.total, 0).toFixed(2));
    const order = {
      id: nextOrderId(),
      status: "aguardando_pix",
      createdAt: new Date().toISOString(),
      customer: {
        name: String(body.customer?.name || "").trim(),
        email: String(body.customer?.email || "").trim(),
        whatsapp: String(body.customer?.whatsapp || "").trim()
      },
      items: orderItems,
      total,
      payment: {
        method: "pix_manual",
        pixKey: store.settings?.pixKey || "",
        merchantName: store.brand?.name || "EGA Solutions"
      }
    };

    const orders = readJson(ordersFile, []);
    orders.unshift(order);
    writeJson(ordersFile, orders);
    return sendJson(res, 201, order);
  }

  if (req.method === "POST" && url.pathname.startsWith("/api/admin/orders/")) {
    const id = decodeURIComponent(url.pathname.split("/").at(-1));
    const body = await parseBody(req);
    const orders = readJson(ordersFile, []);
    const order = orders.find(item => item.id === id);
    if (!order) return sendJson(res, 404, { error: "Pedido nao encontrado." });
    order.status = body.status || order.status;
    order.updatedAt = new Date().toISOString();
    writeJson(ordersFile, orders);
    return sendJson(res, 200, order);
  }

  return sendJson(res, 404, { error: "API nao encontrada." });
}

function serveStatic(req, res, url) {
  let filePath = decodeURIComponent(url.pathname);
  if (filePath === "/") filePath = "/index.html";
  if (filePath === "/admin") filePath = "/admin.html";
  const fullPath = path.normalize(path.join(publicDir, filePath));
  if (!fullPath.startsWith(publicDir)) return send(res, 403, "Acesso negado.", "text/plain");

  fs.readFile(fullPath, (error, content) => {
    if (error) return send(res, 404, "Pagina nao encontrada.", "text/plain; charset=utf-8");
    const ext = path.extname(fullPath).toLowerCase();
    send(res, 200, content, types[ext] || "application/octet-stream");
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

const port = Number(process.env.PORT || 8080);
server.listen(port, () => {
  console.log(`EGA Solutions Store: http://localhost:${port}`);
});
