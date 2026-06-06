const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const source = path.join(root, "data", "store.json");
const target = path.join(root, "public", "store-data.json");

fs.copyFileSync(source, target);
console.log(`Dados exportados para ${target}`);
