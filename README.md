# Sombra Store

Loja digital propria inspirada no fluxo de plataformas como Ereemby, mas rodando localmente e sem taxa de plataforma.

## Como ligar

```powershell
node server.js
```

Depois abra:

- Loja: http://localhost:8080
- Painel admin: http://localhost:8080/admin

## O que ja tem

- Vitrine mobile-first em tema preto/vermelho.
- Busca de produtos.
- Produtos em destaque.
- Categorias.
- Carrinho.
- Checkout com Pix manual.
- Painel admin para editar nome, slogan, Pix, WhatsApp e produtos.
- Pedidos salvos em `data/orders.json`.

## Arquivos importantes

- `data/store.json`: configuracoes, categorias e produtos.
- `data/orders.json`: pedidos recebidos.
- `public/index.html`: vitrine.
- `public/admin.html`: painel admin.
- `server.js`: servidor local.

## Proximo passo

Configure no painel:

1. Chave Pix real.
2. WhatsApp de suporte.
3. Produtos reais.
4. Precos e estoque.

Depois podemos adicionar login no admin, Pix automatico e publicacao online.

## Pix

Fluxo:

1. Cliente gera pedido na loja.
2. A loja calcula o valor e gera Pix copia-e-cola.
3. Cliente paga no banco.
4. Depois do pagamento, voce entrega o produto/servico.

Confirmacao automatica de pagamento exige backend/API e webhook. Podemos adicionar depois usando Efí, Asaas, Mercado Pago, Firebase Functions, Render, Railway, Supabase Edge Functions ou outro backend.

## Hospedar gratis no Firebase

Firebase Hosting serve arquivos estaticos. Por isso a versao publica usa `public/store-data.json` e envia o pedido pelo WhatsApp/Pix manual.

Antes de publicar:

```powershell
npm run export-static
```

Depois, na primeira vez:

```powershell
npm install -g firebase-tools
firebase login
firebase init hosting
```

Nas perguntas:

- Public directory: `public`
- Configure as single-page app: `Yes`
- Overwrite `public/index.html`: `No`

Para publicar:

```powershell
firebase deploy --only hosting
```

O Firebase vai gerar um link publico parecido com:

```text
https://seu-projeto.web.app
```
