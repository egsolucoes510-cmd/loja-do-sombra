let store = null;
let cart = JSON.parse(localStorage.getItem("ega-cart") || "[]");
let staticMode = false;

const money = value => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency",
  currency: "BRL"
});

const qs = selector => document.querySelector(selector);

function onlyPixText(value, max) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .@_\-+]/g, "")
    .toUpperCase()
    .slice(0, max);
}

function tlv(id, value) {
  const text = String(value);
  return `${id}${String(text.length).padStart(2, "0")}${text}`;
}

function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function makePixPayload({ key, name, city, amount, txid }) {
  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", String(key || "").trim());
  const payloadWithoutCrc = [
    tlv("00", "01"),
    tlv("26", merchantAccount),
    tlv("52", "0000"),
    tlv("53", "986"),
    tlv("54", Number(amount || 0).toFixed(2)),
    tlv("58", "BR"),
    tlv("59", onlyPixText(name || "SOMBRA STORE", 25)),
    tlv("60", onlyPixText(city || "SAO PAULO", 15)),
    tlv("62", tlv("05", onlyPixText(txid || "***", 25)))
  ].join("") + "6304";
  return payloadWithoutCrc + crc16(payloadWithoutCrc);
}

function saveCart() {
  localStorage.setItem("ega-cart", JSON.stringify(cart));
  renderCart();
}

function productById(id) {
  return store.products.find(product => product.id === id);
}

function addToCart(productId) {
  const item = cart.find(line => line.productId === productId);
  if (item) item.quantity += 1;
  else cart.push({ productId, quantity: 1 });
  saveCart();
  openCart();
}

function renderProduct(product) {
  const delivery = product.delivery === "automatic" ? "Automática" : "Manual";
  return `
    <article class="product-card">
      <div class="product-art">${product.name.split(" ").slice(0, 4).join(" ")}</div>
      <span class="tag">${delivery}</span>
      <h3>${product.name}</h3>
      <p>${product.description}</p>
      <div class="price-row">
        <strong class="price">${money(product.price)}</strong>
        <span class="muted">${product.stock > 0 ? `${product.stock} disp.` : "Esgotado"}</span>
      </div>
      <button class="add-button" ${product.stock <= 0 ? "disabled" : ""} data-add="${product.id}">
        ${product.stock <= 0 ? "Esgotado" : "Comprar"}
      </button>
    </article>
  `;
}

function renderStore() {
  qs("#brandMark").textContent = store.brand.logoText || "EGA";
  qs("#brandName").textContent = store.brand.name || "EGA Solutions";
  qs("#brandTagline").textContent = store.brand.tagline || "";
  qs("#announcement").textContent = store.settings.announcement || "";
  qs("#supportLink").href = store.brand.supportUrl || `https://wa.me/${store.settings.whatsapp || ""}`;

  qs("#categories").innerHTML = store.categories.map(category => `
    <button class="category-card" data-category="${category.id}">
      <span class="tag">${category.icon}</span>
      <strong>${category.name}</strong>
    </button>
  `).join("");

  const query = qs("#searchInput").value.trim().toLowerCase();
  const products = store.products.filter(product => {
    return !query || `${product.name} ${product.description}`.toLowerCase().includes(query);
  });
  qs("#featuredProducts").innerHTML = products.filter(product => product.featured).map(renderProduct).join("");
  qs("#productGrid").innerHTML = products.map(renderProduct).join("");

  document.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", () => addToCart(button.dataset.add));
  });

  document.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", () => {
      const category = button.dataset.category;
      qs("#productGrid").innerHTML = store.products
        .filter(product => product.category === category)
        .map(renderProduct)
        .join("");
      document.querySelectorAll("[data-add]").forEach(add => {
        add.addEventListener("click", () => addToCart(add.dataset.add));
      });
    });
  });
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  qs("#openCart").textContent = count;
  const lines = cart.map(item => {
    const product = productById(item.productId);
    if (!product) return "";
    return `
      <div class="cart-line">
        <div>
          <strong>${product.name}</strong>
          <p class="muted">${item.quantity} x ${money(product.price)}</p>
        </div>
        <button class="secondary" data-remove="${item.productId}">Remover</button>
      </div>
    `;
  }).join("");
  qs("#cartItems").innerHTML = lines || "<p class='muted'>Seu carrinho esta vazio.</p>";
  const total = cart.reduce((sum, item) => {
    const product = productById(item.productId);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);
  qs("#cartTotal").textContent = money(total);
  document.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      cart = cart.filter(item => item.productId !== button.dataset.remove);
      saveCart();
    });
  });
}

function openCart() {
  qs("#cartDrawer").classList.add("open");
  qs("#cartDrawer").setAttribute("aria-hidden", "false");
}

function closeCart() {
  qs("#cartDrawer").classList.remove("open");
  qs("#cartDrawer").setAttribute("aria-hidden", "true");
}

async function checkout(event) {
  event.preventDefault();
  if (!cart.length) return;
  const form = new FormData(event.currentTarget);
  if (staticMode) {
    const customer = Object.fromEntries(form.entries());
    const lines = cart.map(item => {
      const product = productById(item.productId);
      return product ? `${item.quantity}x ${product.name} - ${money(product.price * item.quantity)}` : "";
    }).filter(Boolean);
    const total = cart.reduce((sum, item) => {
      const product = productById(item.productId);
      return sum + (product ? product.price * item.quantity : 0);
    }, 0);
    const orderId = `EGA-${Date.now()}`;
    const pixPayload = makePixPayload({
      key: store.settings.pixKey,
      name: store.settings.pixName || store.brand.name,
      city: store.settings.pixCity || "SAO PAULO",
      amount: total,
      txid: orderId
    });
    const message = [
      `Pedido ${orderId}`,
      `Nome: ${customer.name}`,
      `Email: ${customer.email}`,
      `WhatsApp: ${customer.whatsapp}`,
      "",
      "Produtos:",
      ...lines,
      "",
      `Total: ${money(total)}`,
      `Chave Pix: ${store.settings.pixKey}`,
      "",
      "Ja fiz ou vou fazer o Pix e enviar o comprovante por aqui."
    ].join("\n");
    qs("#orderBox").hidden = false;
    qs("#orderBox").innerHTML = `
      <strong>Pedido ${orderId}</strong><br>
      Total: ${money(total)}<br>
      Chave Pix: <code>${store.settings.pixKey}</code><br>
      <label class="pix-copy">Pix copia e cola
        <textarea readonly>${pixPayload}</textarea>
      </label>
      Copie o Pix acima, pague no app do banco e envie o comprovante no WhatsApp.
      <p><a class="primary" href="https://wa.me/${store.settings.whatsapp}?text=${encodeURIComponent(message)}" target="_blank" rel="noreferrer">Enviar pedido no WhatsApp</a></p>
    `;
    cart = [];
    saveCart();
    return;
  }
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer: Object.fromEntries(form.entries()),
      items: cart
    })
  });
  const order = await response.json();
  if (!response.ok) {
    qs("#orderBox").hidden = false;
    qs("#orderBox").textContent = order.error || "Erro ao gerar pedido.";
    return;
  }
  qs("#orderBox").hidden = false;
  qs("#orderBox").innerHTML = `
    <strong>Pedido ${order.id}</strong><br>
    Total: ${money(order.total)}<br>
    Chave Pix: <code>${order.payment.pixKey}</code><br>
    Depois do pagamento, envie o comprovante no suporte.
  `;
  cart = [];
  saveCart();
}

async function boot() {
  try {
    const response = await fetch("/api/store");
    if (!response.ok) throw new Error("API indisponivel");
    store = await response.json();
  } catch {
    staticMode = true;
    const response = await fetch("/store-data.json");
    store = await response.json();
  }
  renderStore();
  renderCart();
}

qs("#openCart").addEventListener("click", openCart);
qs("#navCart").addEventListener("click", openCart);
qs("#closeCart").addEventListener("click", closeCart);
qs("#checkoutForm").addEventListener("submit", checkout);
qs("#searchInput").addEventListener("input", renderStore);
boot();
