# AI E-commerce Platform with Ollama and MCP

This local AI e-commerce platform lets shoppers find products, compare variants, and check out through a conversational shopping assistant. For example, ask **“Find me a bottle under $30.”** The assistant searches the catalog, shows matching bottles with photos and prices, and can add the size you choose to the same bag you use on the storefront.

Ollama runs the language model on your machine. Through the **Model Context Protocol (MCP)**, the assistant calls the store’s search, cart, and checkout tools. The commerce service checks inventory and calculates the quote. The shopper reviews the total and approves a simulated payment in chat.

## Fieldwork Supply

Fieldwork Supply is the outdoor gear store built on the platform. Follow a pack from its product page to pickup at one of two counters, then open the staff workspace to see how the order is fulfilled. Receipts and tracking notices arrive in a local inbox.

The store also serves as a system design lab. You can trace the same order across services, race concurrent checkouts for the last unit, or measure catalog search latency with 100,000 synthetic variants.

[Video demos](#video-demos) · [Product tour](#product-tour) · [Try a purchase](#try-a-purchase) · [Run locally](#run-locally) · [Architecture](#architecture) · [Tests and scale experiments](#tests-and-scale-experiments)

![Fieldwork Supply storefront with the alpine ridge hero, shop navigation, and featured sale items](docs/images/product/storefront.jpg)

## Video demos

| Standard checkout · 40 seconds | AI-assisted checkout · 38 seconds |
| --- | --- |
| [![Standard checkout video preview showing the Ember Camp Mug product page](docs/demos/checkout.jpg)](docs/demos/checkout.mp4) | [![AI checkout video preview showing a Ridgeline Rolltop recommendation in chat](docs/demos/ai-checkout.jpg)](docs/demos/ai-checkout.mp4) |
| Browse the catalog, add a mug to the bag, review the total, and approve a simulated payment. | Ask for a waterproof pack, add the recommended Ridgeline to the bag, and complete simulated checkout in chat. The assistant uses demo responses for this recording. |
| [Open checkout video (MP4)](docs/demos/checkout.mp4) | [Open AI checkout video (MP4)](docs/demos/ai-checkout.mp4) |

## Product tour

### Browse and compare gear

The seeded catalog has **23 models and 49 variants**. The home page opens with flash sales and discounts, followed by popular gear ranked by paid units, bundles, the shopping chat, and individual items. Product cards show price, rating, review count, and units sold. Flash sales count down to the actual end of the offer. Adding a bundle checks stock for all the pieces together.

Search by name or category, sort by price, and combine filters such as capacity, laptop fit, waterproofing, and stock. Search for `dlta` to see both the suggested spelling and the Delta Camp Towel while keeping the original query. With semantic search enabled, try “carrying a laptop on a rainy commute.”

On a product page, switch size or color to see that variant’s price and availability. Zoom the gallery, check dimensions or a pack’s torso fit, read verified reviews, or ask staff a question about the selected variant. Copying the product link preserves that selection.

![Ridgeline Rolltop purchase panel with the 28 L variant selected, its price, gallery thumbnails, and availability](docs/images/product/ridgeline.jpg)

The comparison page holds up to three variants in the same category. You can add a variant there or start from a product page. For the two Ridgeline packs below, the extra eight liters also change the price and the laptop sleeve size.

![Side-by-side comparison of the 20 L and 28 L Ridgeline packs, showing photos, prices, laptop fit, and stock](docs/images/product/compare.jpg)

### Shop with the AI field guide

Type directly into the home page chat. Ollama interprets the request. The chat host calls shopper-scoped tools through the **Model Context Protocol (MCP)** to search the catalog, read or change the bag, request a checkout quote, or look up order status. A catalog match becomes a product card with its photo, price, specifications, and variant selector. Changing the selector updates the card’s specifications and price. Following the card opens that exact variant.

Replies support Markdown lists and comparison tables. Chat and storefront share the same bag, so you can start a purchase in one and finish in the other. The shopper reviews the server-calculated total and approves payment in the simulator. If the guide cannot resolve a question, the shopper can edit the excerpt sent to staff.

![Local AI guide comparing Mesa Canteen sizes and prices, with a catalog photo and a selectable variant in the reply](docs/images/product/field-guide.png)

### Check out, collect, or ship

The bag pairs quantities and line prices with delivery options. Choose standard or express shipping, or free pickup at Downtown or Trailhead. The estimate accounts for destination and preorder release dates. Apply a promotion or loyalty points, add gift wrapping and a message, then review the itemized USD quote.

![Shopping bag containing one 28 L Ridgeline Rolltop alongside delivery details, shipping, gift wrapping, promotion code, and the review button](docs/images/product/bag.jpg)

After approval, the worker sends a receipt with a private tracking link to Mailpit. A shipped order progresses through shipment and delivery. A pickup order progresses through ready for pickup and collection. The dedicated bag page shows order history, timelines, and support tickets. Checkout inside chat shows the status of the current transaction.

### Manage an account

Guests can purchase directly. Signing in brings the guest bag into the account and makes past orders, saved addresses, loyalty points, and chat history available across browsers. The sample account below belongs to Mira, a fictional shopper with a purchase history.

![Mira’s demo account showing her loyalty balance, order history, profile controls, and address book](docs/images/product/account.jpg)

| Area | What a shopper can do |
| --- | --- |
| Profile and access | Set a display name, verify an email address, change or reset a password, and revoke other browser sessions. Verification and password-reset links arrive in Mailpit. |
| Addresses and wishlists | Label a default delivery address, save specific variants, share a read-only wishlist, revoke the link, or request a one-time restock email. |
| Orders and reviews | Buy available items again at current prices, follow a support ticket, or rate a purchased product. Readers can sort reviews and filter by star rating. |
| Promotions and loyalty | Try `TRAIL10` for 10% off merchandise. Earn one point per whole dollar of eligible paid merchandise and redeem points at one cent each. Refunds reverse the relevant points. |

### Operate the store

Open the staff workspace directly at `/staff`. Its overview surfaces recent orders, customer requests, catalog variants, active codes, and low-stock gear. Staff can follow a customer question through to a reply, or a paid order through to fulfillment.

![Staff Overview with its task navigation, recent order statuses, customer-request count, and low-stock variants](docs/images/product/staff.jpg)

| Role | Daily work |
| --- | --- |
| Catalog | Create draft variants, upload photos, publish gear, adjust stock by counter, and schedule discounts or flash sales. Each flash sale has an end time. |
| Fulfillment | Find an order by reference or status, record shipping and tracking, mark pickups ready or collected, prepare a price-free gift slip, and work assigned orders and tickets. |
| Manager | Access both work areas, manage named staff accounts and roles, inspect shop activity and audit history, and issue full simulated refunds. Changing a staff member’s role revokes their active sessions. |

The screenshots use local demonstration data. Stock, offer timers, and dashboard counts change as you shop. The [feature checklist for the pictured version](https://github.com/Maull09/ai-ecommerce-platform/blob/ed4027062591e526784f3582edc8f179f292292b/todo.md) tracks implemented features and suggested improvements.

## Try a purchase

1. Ask the field guide **“Find the Mesa Canteen and compare its sizes.”** Select a size in the result card to inspect how its specifications and price change.
2. Ask **“Add one 750 ml Mesa Canteen to my bag.”** Open **View bag and checkout** and check the variant and quantity. You can also open Bag from the header.
3. Enter fictional delivery details and choose **Review total**. At the seeded $29 price, one 750 ml canteen with standard delivery totals $35.45, including $5 shipping and $1.45 demo tax. Switch to pickup and the same bag totals $30.45 before any promotion, points, or gift wrapping. Select **Continue to payment** and approve the simulated payment.
4. Open Mailpit for the receipt. Use the order reference in the staff workspace to record shipment or mark the pickup ready. Reopen the private tracking link to see the new status.

To explore recovery, repeat the flow with a decline or an eight-second delay. A pending order can reopen its payment session. Standard shipping is $5, waived at a $75 merchandise subtotal. Express shipping is $12, demo merchandise tax is 5%, and optional gift wrapping is $4 per order.

## Run locally

Use Node.js 22.17 or newer, pnpm 10, and Docker Compose v2. The screenshots and walkthrough use [revision ed40270](https://github.com/Maull09/ai-ecommerce-platform/tree/ed4027062591e526784f3582edc8f179f292292b). For an exact reproduction, use the following commands in a fresh checkout.

```sh
git clone https://github.com/Maull09/ai-ecommerce-platform.git
cd ai-ecommerce-platform
git switch --detach ed4027062591e526784f3582edc8f179f292292b

pnpm install --frozen-lockfile
pnpm run setup
docker compose up -d --wait db mail ollama
docker compose exec ollama ollama pull qwen3:1.7b
pnpm db:demo
pnpm dev
```

Setup creates a local `.env` with generated keys and preserves an existing file. The first run downloads dependencies, container images, and model weights. Use `pnpm db` for the catalog alone. `pnpm db:demo` also adds 12 fictional shoppers, 13 historical orders, saved addresses, reviews, and staff requests. Re-running the demo seed preserves later edits.

| Open locally | How to use it |
| --- | --- |
| [Storefront](http://127.0.0.1:3100) | Browse as a guest or sign in at [Account](http://127.0.0.1:3100/account). Use the exact loopback address for cookie and origin checks. |
| [Staff workspace](http://127.0.0.1:3100/staff) | Use the generated `STAFF_KEY` from your local `.env` for the bootstrap manager. Create named staff logins in the workspace. |
| [Mailpit](http://127.0.0.1:58025) | Inspect receipts, tracking notices, verification links, password resets, and restock alerts. |

The demo customer password is `Fieldwork-Demo-Only`. Sign in as `mira@fieldwork.example.test` to explore orders, two saved addresses, and points. Try `bayu@fieldwork.example.test` for a shipped order, `nia@fieldwork.example.test` for email verification, or `dimas@fieldwork.example.test` for a collected order and staff conversation.

**Optional semantic search.** Run `docker compose exec ollama ollama pull all-minilm`, then enable **Search by intended use** in the catalog filters. The first search builds missing catalog embeddings and caches them in PostgreSQL. Keyword search works independently of Ollama. To try a different tool-capable chat model, download it and set `OLLAMA_MODEL` in `.env`.

If pnpm is unavailable on PATH, use `npm exec --yes --package=pnpm@10.30.3 -- pnpm install --frozen-lockfile`. The root scripts also run through npm. Press Ctrl+C to stop the application processes, then run `docker compose stop` to stop infrastructure while retaining the database and model volumes.

## Architecture

| Component | Technology and responsibility | Local port |
| --- | --- | --- |
| Storefront and staff workspace | Next.js, React, and TypeScript. The web server proxies browser requests to the backends. | 3100 |
| Commerce API and MCP server | Fastify and the MCP SDK. HTTP routes and shopper-scoped tools call the same commerce modules. | 3101 |
| Chat host | Node.js MCP client that sends prompts to Ollama, executes tool calls, and streams replies. | 3102 |
| Payment simulator | Records test decisions and sends signed payment events to commerce. | 3103 |
| Database and worker | PostgreSQL 16 stores commerce records. A separate Node.js worker reconciles payment attempts and retries email jobs. | 55432 for PostgreSQL |
| Model and inbox | Ollama runs the chat and embedding models. Mailpit captures development email. | 11435 for Ollama, 51025 for SMTP, 58025 for the inbox |

A **cart version** protects concurrent edits from overwriting one another. A **ten-minute quote** gives the shopper a total to review. At checkout, commerce rechecks prices, locks the relevant variants in a consistent order, and reserves the full order in a single database transaction. A decline releases the reserved inventory. The payment handler can receive the same signed event twice and still apply its effect once. The worker retries email separately so a mail failure does not undo a paid order.

### Repository map

```text
apps/web/               Storefront, account, chat UI, and staff workspace
apps/api/               HTTP endpoints and shopper-scoped MCP server
apps/chat/              Ollama conversation loop and MCP client
apps/worker/            Payment reconciliation and email delivery
packages/commerce/      Catalog, cart, pricing, checkout, and order rules
packages/db/            PostgreSQL migrations and catalog seed
dev/payment-simulator/  Local payment service
scripts/                Setup, demo shoppers, and benchmark orchestration
tests/                  Integration, browser, live-model, and load scenarios
docs/                   Architecture, measurements, and product screenshots
```

## Tests and scale experiments

The design exercise assumes **one million monthly active shoppers**. To study that workload locally, catalog reads, chat inference, and checkout contention are measured separately. In one recorded catalog run, k6 completed **27,780 requests in 60 seconds** against a dataset with 100,000 synthetic variants. At 463 requests per second, p95 latency was 6.93 ms, with zero HTTP failures or missed iterations. The longer 250/s run missed 230 scheduled iterations. The architecture notes give the hardware, workload mix, thresholds, and separate live-model timings. [Read the measurements and flow diagrams](docs/ARCHITECTURE.md)

| Check | Command | What it exercises |
| --- | --- | --- |
| Types and build | `pnpm typecheck` and `pnpm build` | TypeScript and the Next.js production build. |
| Commerce integration | `pnpm test` | An isolated schema in the configured database. Tests include 100 shoppers racing for one unit, quote repricing, order ownership, and replayed payment notifications. |
| Browser journeys | `pnpm e2e` | Real pages against the running stack, including chat with a deterministic model fixture. Requires Chrome, or set `PLAYWRIGHT_CHANNEL=msedge` for Edge. Purchases consume demo inventory. |
| Live AI purchase | `node tests/live/shopping.mjs` | Runs the configured Ollama model, calls MCP tools, approves a simulated payment, and writes timings and tool choices to `.local/live-model.json`. |
| Catalog smoke load | `docker compose --profile load run --rm k6` | Exercises the running storefront endpoint using k6. For a native k6 run, use `k6 run -e BASE_URL=http://127.0.0.1:3101 tests/load/catalog.js`. |
| Isolated catalog benchmark | `node scripts/benchmark.mjs` | Creates a temporary schema, seeds 100,000 synthetic variants, and runs a ramp and soak on port 3111. The default hold is 30 minutes. Set `BENCH_HOLD=60s` for a shorter run. |

For repeatable chat load, start `node tests/load/ollama-fixture.mjs`, set `OLLAMA_URL=http://127.0.0.1:11436` for the chat process, restart it, and run `k6 run tests/load/chat.js`. Restore the configured Ollama URL afterward. For local Grafana charts, start `docker compose --profile observe up -d observe`, then run `docker compose --profile load run --rm k6 run -o opentelemetry /suite/catalog.js`. [Open local Grafana](http://127.0.0.1:53000)
