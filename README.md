# Fieldwork Supply

A local outdoor gear store for learning system design. Browse goods, ask an Ollama model to find or add an exact variant through MCP, review a quote, and approve a simulated payment. Signed payment events update PostgreSQL and a worker sends receipts to Mailpit.

## Run locally

Use Node.js 22.17 or newer, pnpm 10, and Docker Compose v2. From this directory run the following commands. The first installation downloads dependencies, container images, and model weights.

```sh
pnpm install --frozen-lockfile
pnpm run setup
docker compose up -d --wait db mail ollama
docker compose exec ollama ollama pull qwen3:1.7b
pnpm db
pnpm dev
```

Open [the shop](http://127.0.0.1:3100). Use the exact loopback address for session and origin checks. Inspect receipts in [Mailpit](http://127.0.0.1:58025). Sign in to [staff tools](http://127.0.0.1:3100/staff) with the generated `STAFF_KEY` in the local `.env`. Ctrl+C stops the application processes. `docker compose stop` stops infrastructure and retains data.

If pnpm is missing from PATH, install the workspace with `npm exec --yes --package=pnpm@10.30.3 -- pnpm install --frozen-lockfile`. The root scripts also run through npm, including `npm run setup`, `npm run db`, and `npm run dev`.

The app processes use ports 3100–3103. Compose publishes PostgreSQL on 55432, Ollama on 11435, and SMTP on 51025. The web server proxies browser requests to the local backends. Inference runs locally. Model speed and tool selection depend on the model and available memory. Set `OLLAMA_MODEL` in `.env` to try another downloaded tool-capable model.

## Shop with an account

The local catalog contains 23 gear models and 49 purchasable variants. Each model has a bundled photo, so browsing works offline after setup.

To populate a development database with shopping activity, run `pnpm db:demo` or `npm run db:demo`. This also loads the catalog. It adds 12 fictional shoppers, 13 historical orders, saved addresses and bags, product reviews, questions, and staff handoffs. The sample history loads once. Running the command again preserves edits, balances, and fulfillment progress.

Open **Account** and sign in with the local demo password `Fieldwork-Demo-Only`. These accounts are created only by the demo command.

| Demo account | What to try |
| --- | --- |
| `mira@fieldwork.example.test` | Switch between two saved addresses, compare three order timelines, or apply earned points to the items in the bag. |
| `bayu@fieldwork.example.test` | Track a shipped order for trekking poles and a compass. |
| `nia@fieldwork.example.test` | Try email verification in Mailpit or place a first order from a saved bag. |
| `dimas@fieldwork.example.test` | View a collected hammock order and follow up on an open staff conversation. |

Choose **Account** to register with an email and password on the local server. Signing in carries items from the guest bag into the account bag. Account orders, saved delivery addresses, and chat history are available when signing in from another browser. Select **Use for checkout** beside a saved address to fill the bag's delivery form.

Use **Filters** to narrow gear by capacity, laptop fit, waterproof shell, and stock. Choose **Compare variant** on up to three items in the catalog or product details. Pack details include sizing instructions and sample torso measurements. Recently viewed gear stays in the current tab. A paid or shipped account order unlocks one editable review per product. **Buy again** adds available lines at current prices for a new checkout.

## Account, discovery, and fulfillment demos

- Open **Account → Account security** to verify your email, change your password, or sign out another browser. Registration and password recovery send single-use links to Mailpit. Reset links last 20 minutes and signing in again is required after a reset. Edit saved addresses to give one a label or make it the checkout default.
- Open a category directly at `/category/Packs`. In Ridgeline Rolltop details, select a variant, copy its link, or zoom in on the pack interior, strap, and sleeve. Questions and staff answers follow the selected SKU. Chat includes a separate, editable handoff preview for the staff queue.
- For semantic search, run `docker compose exec ollama ollama pull all-minilm` once. Turn on **Search by intended use** and try “carrying a laptop on a rainy commute” with a $100 budget. Ollama computes embeddings locally. PostgreSQL caches catalog vectors by model and product description. The first search indexes missing descriptions. Keyword search and spelling suggestions also work with Ollama stopped.
- Apply `TRAIL10` at checkout for 10% off merchandise. Accounts earn one point per whole dollar of merchandise paid after discounts and redemption. Each point is worth one cent on a future order. Checkout reserves redeemed points. Declined or expired payments return them. Staff can issue a full simulated refund, which restores redeemed points and reverses earnings.
- Choose a delivery zone or free pickup from either local demo counter. Estimates use calendar days. A cart containing a preorder ships or becomes ready for pickup after the latest release date. The seeded 32 L Switchback has a limited allocation and a release 30 days after first seeding. Staff can set release dates on other variants.
- In **Staff workspace**, reply to product questions and chat handoffs, mark shipments delivered, or mark pickup orders ready and then collected. Ready orders send a pickup email. Order history and private tracking pages show recorded status changes. Earlier orders retain their original placement time and current status.

## Wishlists, gifts, and store operations

Choose **Shop gear bundles** below the catalog to add every component to the bag together. On a product page, save a specific variant to your account wishlist. Out-of-stock variants offer a one-time restock email through Mailpit. Open **Account → Wishlist** to manage alerts or create and revoke a read-only link.

At checkout, gift wrapping adds $4 per order and accepts a message. Staff see a price-free gift slip. On migration, Trailhead receives half the existing available units rounded down and Downtown receives the rest. Staff can edit this initial demo allocation per SKU. Pickup reserves from the chosen counter and shipped orders use one location with enough stock for the complete bag. Declines and eligible refunds return the units to their original location.

Use the local staff key for the bootstrap manager, then create named catalog, fulfillment, or manager logins in **Staff accounts**. Catalog staff edit products, prices, promotions, and stock. Fulfillment staff search order references, change shipment status, and assign orders and support tickets in **Work queue**. Managers can perform both roles, change individual roles, and search audit history. A role change revokes that member’s active sessions. Earlier catalog log entries show the values recorded at the time. Open **Order support** on an order to message staff and read their replies.

## Product pages and sale pricing

Open a product from the catalog, wishlist, bundle, or field guide. Product URLs use `/products/<product-code>?variant=<sku>`. Open `/bag` to review quantities and check out. Open `/account` for saved addresses and order history. On `/compare`, choose a category and add up to three variants directly. Clear the selection to switch categories.

Under **Staff → Promotions → Discounts and flash sales**, catalog staff and managers can schedule a 1–90% discount for a variant. Start and end times use the browser's local timezone. A flash sale requires an end time. A regular discount can run until cancelled. The server rejects overlapping offers, applies coupon discounts to already-reduced merchandise, and rechecks prices before reserving stock. The demo seeds a 10% discount on the 500 ml Rill bowl and a 48-hour flash sale on the 10 L Kestrel bag, starting on first seed.

## Try the purchase journey

1. Open **Ask the field guide** and ask “Find a waterproof pack under $100.” Then ask “Add one blue 20 L Ridgeline Rolltop to my bag.” Chat and storefront share the bag.
2. Choose **View bag and checkout**, enter fictional delivery details, and review the total. This demo uses USD, a 5% merchandise tax, $5 standard shipping waived at $75, or $12 express shipping.
3. In the payment simulator choose approve, decline, or an eight-second delay. Check the receipt and its private tracking link in Mailpit.
4. In staff tools mark a paid order shipped. Open its tracking link again or ask the field guide about the order.

## Verify and measure

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm e2e
node tests/live/shopping.mjs
```

Integration tests create and remove a uniquely named schema inside the configured development database. They race 100 shoppers for one unit, replay payment notifications, and exercise repricing and order ownership. Browser tests require the running local stack and Chrome. Set `PLAYWRIGHT_CHANNEL=msedge` to use Edge. Browser purchases consume seeded inventory and create test receipts.

The live shopping check uses the configured Ollama model, executes actual MCP tools, and approves one simulated order with fictional delivery details. It saves tool choices, token counts, timing, and the result in `.local/live-model.json`. Browser automation uses a separate deterministic model fixture to test the same transport independently of model quality.

Run the catalog load scenario against the local API with a native k6 binary using `k6 run -e BASE_URL=http://127.0.0.1:3101 tests/load/catalog.js`. On Docker Desktop use `docker compose --profile load run --rm k6` for the browser-facing endpoint. Set `RATE` and `DURATION` with k6's `-e` options for native runs. Record dataset size, hardware, latency percentiles, throughput, and failures with each run. The million-monthly-shopper model and proposed experiments are in [the architecture](docs/ARCHITECTURE.md).

Run `node scripts/benchmark.mjs` for an isolated ramp and soak test. It creates a temporary schema with 100,000 synthetic variants, starts a dedicated API on port 3111, runs the five catalog workloads through k6, and saves the machine details and results under `.local/`. Set `BENCH_HOLD=60s` for a short repeat. The default hold is 30 minutes.

For a larger catalog, use a dedicated benchmark database, run the migration, then run `pnpm exec tsx tests/load/seed.ts 100000`. To benchmark the actual chat host and MCP transport with repeatable model latency, start `node tests/load/ollama-fixture.mjs`, set `OLLAMA_URL=http://127.0.0.1:11436` for that development session, restart the chat host, and run `k6 run tests/load/chat.js`. Restore the Ollama URL to use the real model.

For local Grafana charts, run `docker compose --profile observe up -d observe`, then `docker compose --profile load run --rm k6 run -o opentelemetry /suite/catalog.js`. Grafana is at [localhost port 53000](http://127.0.0.1:53000). [k6 OpenTelemetry output](https://grafana.com/docs/k6/latest/results-output/real-time/opentelemetry/)

## Data and recovery

`packages/commerce` owns stock, totals and order transitions. A cart version guards concurrent edits. Quotes expire in ten minutes. Checkout locks variant rows in SKU order, saves the order snapshot, and reserves all lines in one transaction. The payment simulator stores each decision before sending its signed event. A pending order can reopen the same test session after a timeout. The worker reconciles expired or delayed attempts and retries email delivery. SMTP delivery is at least once across crashes. A stable message ID identifies repeat deliveries.

`apps/api/src/mcp` exposes shopper-scoped search, bag, quote, and status tools. Chat never receives the payment approval credential. API and worker use the same PostgreSQL instance, and local image uploads persist under `.local/uploads`.
