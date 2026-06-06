let adminStore = null;

const qs = selector => document.querySelector(selector);
const money = value => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function fillForm() {
  qs("#adminBrandName").value = adminStore.brand.name || "";
  qs("#adminTagline").value = adminStore.brand.tagline || "";
  qs("#adminLogo").value = adminStore.brand.logoText || "";
  qs("#adminPix").value = adminStore.settings.pixKey || "";
  qs("#adminPixName").value = adminStore.settings.pixName || "";
  qs("#adminPixCity").value = adminStore.settings.pixCity || "";
  qs("#adminWhatsapp").value = adminStore.settings.whatsapp || "";
  qs("#adminAnnouncement").value = adminStore.settings.announcement || "";
}

function renderProducts() {
  qs("#adminProducts").innerHTML = adminStore.products.map(product => `
    <div class="admin-product" data-product="${product.id}">
      <div class="form-grid">
        <label>Nome<input data-field="name" value="${product.name}"></label>
        <label>Categoria<input data-field="category" value="${product.category}"></label>
        <label>Preco<input data-field="price" type="number" step="0.01" value="${product.price}"></label>
        <label>Estoque<input data-field="stock" type="number" value="${product.stock}"></label>
      </div>
      <label>Descricao<textarea data-field="description">${product.description}</textarea></label>
      <div class="form-grid">
        <label>Entrega
          <select data-field="delivery">
            <option value="automatic" ${product.delivery === "automatic" ? "selected" : ""}>Automatica</option>
            <option value="manual" ${product.delivery === "manual" ? "selected" : ""}>Manual</option>
          </select>
        </label>
        <label>Ativo
          <select data-field="active">
            <option value="true" ${product.active ? "selected" : ""}>Sim</option>
            <option value="false" ${!product.active ? "selected" : ""}>Nao</option>
          </select>
        </label>
        <label>Destaque
          <select data-field="featured">
            <option value="true" ${product.featured ? "selected" : ""}>Sim</option>
            <option value="false" ${!product.featured ? "selected" : ""}>Nao</option>
          </select>
        </label>
      </div>
    </div>
  `).join("");
}

function collectProducts() {
  document.querySelectorAll("[data-product]").forEach(card => {
    const product = adminStore.products.find(item => item.id === card.dataset.product);
    card.querySelectorAll("[data-field]").forEach(input => {
      const field = input.dataset.field;
      if (field === "price") product[field] = Number(input.value || 0);
      else if (field === "stock") product[field] = Number(input.value || 0);
      else if (field === "active" || field === "featured") product[field] = input.value === "true";
      else product[field] = input.value;
    });
  });
}

async function saveStore() {
  collectProducts();
  adminStore.brand.name = qs("#adminBrandName").value;
  adminStore.brand.tagline = qs("#adminTagline").value;
  adminStore.brand.logoText = qs("#adminLogo").value;
  adminStore.settings.pixKey = qs("#adminPix").value;
  adminStore.settings.pixName = qs("#adminPixName").value;
  adminStore.settings.pixCity = qs("#adminPixCity").value;
  adminStore.settings.whatsapp = qs("#adminWhatsapp").value;
  adminStore.brand.supportUrl = `https://wa.me/${adminStore.settings.whatsapp}`;
  adminStore.settings.announcement = qs("#adminAnnouncement").value;
  await fetch("/api/admin/store", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(adminStore)
  });
  alert("Salvo.");
}

function addProduct() {
  const id = `produto-${Date.now()}`;
  adminStore.products.unshift({
    id,
    category: "destaques",
    name: "Novo produto",
    description: "Descricao do produto",
    price: 9.9,
    stock: 1,
    delivery: "manual",
    active: true,
    featured: false
  });
  renderProducts();
}

async function renderOrders() {
  const response = await fetch("/api/admin/orders");
  const orders = await response.json();
  qs("#adminOrders").innerHTML = orders.map(order => `
    <div class="admin-order">
      <strong>${order.id}</strong>
      <span class="muted">${new Date(order.createdAt).toLocaleString("pt-BR")} - ${order.status}</span>
      <span>${order.customer.name} - ${order.customer.whatsapp}</span>
      <span>${order.items.map(item => `${item.quantity}x ${item.name}`).join(", ")}</span>
      <strong>${money(order.total)}</strong>
      <button class="secondary" data-approve="${order.id}">Marcar como pago</button>
    </div>
  `).join("") || "<p class='muted'>Nenhum pedido ainda.</p>";
  document.querySelectorAll("[data-approve]").forEach(button => {
    button.addEventListener("click", async () => {
      await fetch(`/api/admin/orders/${encodeURIComponent(button.dataset.approve)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "pago" })
      });
      renderOrders();
    });
  });
}

async function boot() {
  const response = await fetch("/api/admin/store");
  adminStore = await response.json();
  fillForm();
  renderProducts();
  renderOrders();
}

qs("#saveStore").addEventListener("click", saveStore);
qs("#addProduct").addEventListener("click", addProduct);
boot();
