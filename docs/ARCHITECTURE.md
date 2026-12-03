# AI e-commerce platform

**Local implementation and scale targets** · [Setup and verification](../README.md)
One merchant sells physical products through a storefront and shopping chat running on a developer’s machine. Both channels share the guest’s cart and orders. Staff maintain the catalog and fulfill orders. Use two local fulfillment counters, one example currency, seeded shipping and tax rules, and simulated payments. After dependencies, container images, and model weights are downloaded, the full purchase journey runs locally.

## 1. Product architecture

Keep catalog, inventory, cart, checkout, and fulfillment in one modular commerce application. Mount the Model Context Protocol (MCP) server as an adapter to those modules. Run the chat host and worker as independently scalable processes. Chat spends much of a turn waiting on the model. Checkout needs short, predictable database transactions. Separate concurrency budgets prevent a burst of conversations from consuming every checkout connection.

```mermaid
flowchart LR
    Shopper --> Storefront[Storefront and chat UI]
    Staff --> Admin[Store admin]
    Storefront --> Catalog[Catalog and search]
    Storefront --> Host[Chat host and MCP client]
    Host <-->|Tool requests and results| Model[Local model via Ollama]
    Host -->|Scoped tool calls| MCP[Commerce MCP server]
    MCP --> Catalog
    MCP --> Checkout
    Storefront --> Checkout[Cart, checkout and orders]
    Admin --> Ops[Catalog and fulfillment operations]
    Catalog --> DB[(PostgreSQL)]
    Checkout --> DB
    Ops --> DB
    Ops --> Images[Local image volume]
    Checkout -->|Create test session| Pay[Local payment simulator]
    Storefront -->|Confirm test payment| Pay
    Pay -->|Signed payment event| Checkout
    DB -->|Queued receipt or shipment notice| Worker[Background worker]
    Worker --> Email[Mailpit local inbox]
```

| Component | Responsibility |
| --- | --- |
| Catalog and search | Owns published products, sellable variants, attributes, photos, prices, and stock. Both keyword search and the assistant call the same catalog query logic. |
| Chat host and MCP server | The host streams replies, supplies approved tool schemas to the model, and executes requested tools through its MCP client. The server validates each call, derives the shopper from authenticated context, and invokes the same commerce logic used by the storefront. |
| Cart, checkout and orders | Stores cart lines by variant. Calculates totals, reserves inventory, snapshots order lines, and reconciles payments. |
| Store operations | Limits catalog edits, stock adjustments, shipment entry, and order lookup to authorized staff. Records who made each adjustment. |
| Background worker | Retries email delivery, expires unpaid reservations after reconciling payment status, and flags unresolved payment exceptions for staff. |

**Core records.** A product has one or more variants. A cart line references one variant and a quantity. An order records the purchased items, quantities, prices, currency, tax, shipping charge, and delivery address as they stood at checkout. Payment attempts and shipments reference the order. A stock reservation references the order and variant. Store each payment event ID once so a delivery retry cannot fulfill an order twice.

### Design workload

Use **1 million monthly active shoppers** as the starting assumption. Model 100,000 daily active shoppers, a 10× peak-to-average ratio, and a 100,000-variant catalog. Apply the peak multiplier independently to each daily volume. These are inputs for a repeatable exercise. A requirement for one million *simultaneous* shoppers would require a new capacity model.

| Traffic class | Assumed daily volume | Peak design rate |
| --- | --- | --- |
| Interactive commerce API requests, excluding chat tools, static assets, and webhooks | 100,000 shoppers × 40 requests = 4 million | 463 requests/s |
| Chat turns | 10% of daily shoppers × 5 turns = 50,000 | 5.8 turns/s, about 47 simultaneous active turns at 8 seconds each |
| MCP tool calls | 2 calls per turn on average | 12 calls/s in addition to interactive traffic |
| Checkout attempts across both channels | 5% of daily shoppers × 1 attempt = 5,000 | 0.58 attempts/s, counted within the relevant channel traffic |

Size inference separately. At two model requests per turn and 1,500 input plus 250 output tokens per request, the design peak implies about 695 requests/minute, 1.04 million input tokens/minute, and 174,000 output tokens/minute. Use that estimate to reason about concurrency. Measure actual turn latency and tokens per second on the developer machine. Cap tool rounds, output length, and simultaneous turns per shopper. Keep cart and checkout controls available when chat is busy.

### Proposed technology stack

| Layer | Start with | How the choice serves the exercise |
| --- | --- | --- |
| Storefront and chat | Next.js, React, TypeScript, streamed replies over HTTP | Render catalog pages, chat product cards, quote review, and embedded payment controls in one web client. |
| Commerce API and worker | Node.js, Fastify, TypeScript, SQL migrations | Keep a single implementation of pricing, stock, and order transitions behind web routes and MCP tools. Run asynchronous jobs in a separate process. |
| AI and MCP | Ollama with a locally downloaded tool-capable model and the official MCP TypeScript SDK over Streamable HTTP | The chat host gives the model tool schemas, executes requested tools through MCP, and returns structured results. Record the model tag and hardware alongside evaluation results. [Ollama tool calling](https://docs.ollama.com/capabilities/tool-calling) · [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk) |
| Database and search | PostgreSQL with indexed catalog filters and full-text search | Use one primary for checkout and read-after-write operations. Profile search queries before adding a dedicated search index. Use short row-level locks for contested stock. [PostgreSQL locking](https://www.postgresql.org/docs/current/explicit-locking.html) |
| Media and caching | Local upload volume and browser caching for public product images | Serve uploaded images through the commerce API. Keep carts, quotes, chats, and order status private. Introduce a local cache only when measurements identify a repeated expensive read. |
| Payments | Local payment simulator with an embedded approval form | Use test buttons for approval, decline, and delayed settlement. The simulator signs events and can replay them to exercise the same webhook and reconciliation logic. It accepts no card details. |
| Asynchronous delivery | PostgreSQL transactional outbox, polling worker, Mailpit | Commit the order transition and its notification together. The worker claims committed rows and sends receipts to the local inbox. [Mailpit](https://mailpit.axllent.org/) |
| Runtime and measurement | Docker Compose, k6, optional local OpenTelemetry and Grafana stack | Capture a single-machine baseline. Vary worker concurrency, queries, or resource limits one at a time. [k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/) |

### Repository structure

The TypeScript monorepo uses pnpm workspaces. Each entry under `apps/` is a runnable process. The commerce package owns the business rules shared by the API and worker.

```text
ai-ecommerce-platform/
├── apps/
│   ├── web/                   # Next.js storefront, chat pane, checkout, staff screens
│   ├── api/src/
│   │   ├── http/              # Storefront, admin, and payment webhook routes
│   │   └── mcp/               # Shopper-scoped commerce tool handlers
│   ├── chat/src/              # Conversation loop, Ollama adapter, MCP client
│   └── worker/src/            # Outbox, reservation expiry, payment reconciliation
├── packages/
│   ├── commerce/src/          # Catalog, inventory, cart, checkout, orders, fulfillment
│   └── db/                    # PostgreSQL connection, SQL migrations, seed scripts
├── dev/
│   └── payment-simulator/     # Local test payment form, session state, signed events
├── tests/
│   ├── integration/           # Real PostgreSQL, MCP authorization, payment retries
│   ├── e2e/                   # Browser journeys from discovery to receipt
│   └── load/                  # k6 scenarios, seed sizes, and latency thresholds
├── docs/
│   └── ARCHITECTURE.md
├── compose.yaml               # Local services, named volumes, optional profiling tools
├── .env.example               # Local configuration names and sample values
├── package.json               # Workspace scripts
└── pnpm-workspace.yaml
```

For example, adding an item from chat follows `apps/chat → apps/api/src/mcp → packages/commerce → PostgreSQL`. The equivalent storefront action enters through `apps/api/src/http` and reaches the same cart operation. Keep ownership checks and quantity rules in that operation so both paths behave consistently.

**Local startup.** Compose runs PostgreSQL, Ollama and Mailpit. The workspace launcher starts the web, API, chat, worker and payment simulator processes with hot reload. Database files and model weights use Docker volumes. Uploaded JPEGs live in the project's ignored `.local/uploads` directory. See the setup guide for migration, seeding, and the first purchase.

## 2. End-to-end flows

### A. Find and compare products

1. A shopper browses categories, searches by keyword, or asks “Show me two waterproof backpacks under $100 that fit a 15-inch laptop.”
2. The assistant translates the request into catalog filters. The catalog returns published, available variants with matching attributes and prices. A missing laptop-size or waterproof rating remains unknown.
3. The shopper sees matching products, links, and the facts behind each match. With zero matches, the assistant asks which constraint the shopper would relax. If the AI service is unavailable, keyword search and filters remain available.
4. The shopper opens a product, selects a variant and quantity, and adds it to the cart. The cart displays the selected variant and current price.

### B. Check out and pay

1. The guest supplies an email and delivery address, chooses an available shipping method, and reviews the full total.
2. On submission, checkout rechecks prices and availability. If either changed, the shopper reviews the revised cart. Otherwise, checkout creates a pending order and reserves stock in one transaction. Repeated submissions reuse the same checkout attempt.
3. The shopper approves the test payment in the simulator’s embedded form. The storefront and chat display the stored order status, including “processing” while the signed confirmation is pending.
4. A verified payment event matching the order amount and currency marks the order paid, consumes the reservation, and queues a receipt. Failed or expired attempts release stock once the provider confirms the outcome. A successful payment arriving after stock was released goes to staff for resolution before fulfillment.

### C. Publish, fulfill, and track

1. Staff create a draft product, enter variants, attributes, prices, stock, and images, then publish it. The storefront and assistant can now discover it.
2. A paid order appears in the fulfillment queue. Staff pack it, enter the carrier and tracking reference, and mark it shipped.
3. The worker sends a shipment email. The shopper follows a private, unguessable order link to see the status and tracking details. Staff can investigate failed notifications and payment exceptions from the order record.

### D. Buy inside chat

| Step | What the shopper sees | What executes |
| --- | --- | --- |
| 1. Find | “Show me waterproof backpacks under $100.” The reply includes matching product cards. | The host calls `search_products` through MCP. Product IDs, prices, and supported attributes come from the catalog. |
| 2. Choose | “Buy the blue 20 L one.” If two variants match, the assistant asks which one. | After resolving the variant, `set_cart_item` sets the desired quantity on the shopper's cart. A request ID and cart version make a retry or concurrent edit safe. |
| 3. Quote | An in-chat form collects email, address, and delivery option. The shopper sees items, shipping, tax, total, and currency. | The form posts private data directly to commerce. The `quote_checkout` tool returns a quote reference, version, expiry, and display amounts. The app renders authoritative totals. |
| 4. Review and pay | The shopper selects **Continue to payment**, then approves or declines the test amount in the embedded simulator. | The trusted UI submits the quote directly. Checkout verifies ownership and freshness, reserves stock, and creates a pending order in one transaction. Changed terms require a fresh review. A stable idempotency key associates retries with the same simulated payment session. |
| 5. Resume and track | The thread shows processing, paid, or payment failed. Later the shopper can ask “Has my backpack shipped?” | A verified simulator webhook advances the order. The client refreshes from commerce. The `get_order_status` tool returns the shopper’s authorized order and tracking details after a reconnect. |

The host authenticates a guest through a server-issued session and uses a short-lived, audience-bound credential scoped to that shopper for protected MCP calls. Every cart, quote, order, and conversation lookup enforces ownership. Treat catalog descriptions and returned text as data. Keep payment credentials, full addresses, privileged tools, and approval tokens outside model context and telemetry. Store the conversation-to-cart reference server-side so reconnects can recover the last confirmed state. [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

### Account and fulfillment state

An account can hold several browser sessions. Session cookies contain random credentials and PostgreSQL stores their digests. Registration and recovery create expiring account links in the same database. The worker sends signed links to Mailpit. Consuming a reset link updates the password, removes the link, and revokes all sessions in one transaction.

Both storefront and MCP search use the published catalog. Semantic search embeds variant descriptions and the shopper’s query with local Ollama. The API caches vectors by SKU, model, and description, filters eligible variants in PostgreSQL, and ranks them by similarity. The demo computes exact scores over matching inventory. The load results below cover the earlier keyword catalog workload.

The quote snapshots discounts, redeemed points, shipping estimates, and preorder release dates. Checkout rechecks terms and locks stock and points before reserving either. Payment credits earned points once. A full simulated refund reverses the recorded award and returns redeemed points. Preorders use a finite sellable allocation. Staff can fulfill a mixed order after its last release date. Pickup orders move from paid to ready to collected. Shipped orders move from paid to shipped to delivered. Each transition appends a timestamped timeline entry.

## 3. Feature list and release scope

| Area | Implemented locally | Later candidates |
| --- | --- | --- |
| Storefront | Category pages, keyword and semantic search, spelling suggestions, variant links and galleries, filtered reviews and Q&A | Wishlists and saved searches |
| AI shopping | Catalog search and comparison, cart edits, checkout quote, embedded purchase and order tracking in the same thread | Preference history and personalized recommendations |
| Checkout | Shared guest or account cart, gear bundles, gift wrapping, promotions, points, location-aware pickup and simulated payment | Gift cards and gift message previews |
| Order service | Private order timeline and support tickets, preorder reservations, shipment and pickup notices | Self-service returns and exchanges |
| Merchant tools | Role-based catalog and stock edits, fulfillment search, assigned order and support queues, staff audit history | Bulk imports, AI-assisted catalog drafting, carrier integration |
| Measurement | Track searches with zero results, assistant-to-product clicks, cart additions, and completed purchases. Exclude chat text and delivery details from analytics events. | Funnel analysis and controlled experiments |

## 4. Delivery order and acceptance

| Milestone | Acceptance check |
| --- | --- |
| 1. Catalog and storefront | Staff publish two variants with different prices and stock. A shopper can filter, open the product, and add the intended variant. |
| 2. Checkout and fulfillment | Approve a simulated payment and inspect the receipt and shipment message in Mailpit. Two shoppers competing for the last unit cannot both reserve it. A duplicate event produces one paid transition and one queued receipt. |
| 3. MCP and conversational purchase | Complete a purchase from chat using the local model and simulator. Resume after a delayed payment, repeat a cart command, and change a price before approval. Verify ownership across two guest sessions. Cover zero matches, unsupported attributes, and a model outage. |
| 4. Local scale experiment | Start with a small seed and 10 commerce requests/s. Ramp toward the design rates in steps. Hold the highest sustainable rate for 30 minutes, recording machine specs, seed size, latency, errors, and stock invariants. Repeat after changing one bottleneck. |

### Scale experiments and success criteria

- **Measure browsing and checkout separately.** Initial targets are p95 under 250 ms for catalog reads, p95 under 500 ms for the internal quote operation, and under 0.5% unexpected server errors during the peak hold. Track cache hit rate, database connection wait, slow queries, and stock lock wait. Add a read replica only if stale-tolerant reads still saturate the primary after indexing and caching. Keep price and inventory validation on the primary.
- **Stress the last unit.** Send 100 concurrent checkout attempts for a single remaining unit. Expect one reservation and zero oversells. Lock multi-item variants in a consistent order. Reuse the checkout attempt on provider timeouts, reconcile delayed payments before releasing stock, and surface unresolved cases to staff.
- **Interrupt delivery.** Replay a signed payment event, deliver events out of order, and stop the worker after it claims an outbox row. Expect one paid transition, one fulfillment instruction, and recovery of pending work after restart. Monitor the oldest queued event and route repeated failures to staff.
- **Isolate inference latency.** Use a deterministic model fixture for repeatable k6 runs against the real chat, MCP, and commerce processes. Separately run the same purchase conversations through Ollama. Record tool-selection accuracy, time to first streamed content, tokens per second, and checkout latency while inference is busy. Report machine and model details with both sets of measurements.

The million-user figures are workload assumptions for learning. Report the traffic and dataset actually tested on the local machine, along with the first saturated resource.

### Local catalog measurements

On December 1, 2026, k6 exercised the commerce API on an AMD Ryzen 5 5600H host with 12 logical CPUs and approximately 15.4 GiB of RAM. The isolated PostgreSQL schema contained four store variants and 100,000 synthetic variants. The request mix included category pages, keyword searches, price limits, and availability filters.

| Target rate | Hold | Completed requests | HTTP failures | Scheduled iterations missed | p95 |
| --- | --- | --- | --- | --- | --- |
| 250/s | 30 minutes | 449,770 | 0 | 230 | 4.50 ms |
| 463/s | 60 seconds | 27,780 | 0 | 0 | 6.93 ms |

The first hold missed the zero-dropped-iterations criterion. k6 allocated additional virtual users during that run. The repeat preallocated more workers and met every threshold for the shorter hold. These measurements cover catalog reads. The integration suite separately races 100 checkout attempts for one unit, and the live-model check measures conversational latency on the local inference server.

### Live conversational purchase

With Ollama 0.40.19 and `qwen3:1.7b` loaded on this CPU, a guest asked for a waterproof backpack under $100. The model selected `search_products`, then `set_cart_item` on the follow-up, then `quote_checkout`. These three turns completed in 10.0, 2.6, and 2.3 seconds respectively in one verified run. The first turn produced its first visible event after 5.3 seconds. More samples are needed to characterize chat p95.

The MCP search tool accepts the shopper's budget in dollars. Commerce stores money in integer cents. The chat host formats the actual checkout quote for display and sends the same quote to the payment controls. The test verified an $89 pack, $4.45 tax, free standard shipping, and a paid simulated order for $93.45.
