# AI E-commerce Platform

**Local-first agentic commerce with Ollama, MCP, and transactional checkout.**

An end-to-end e-commerce system that enables shoppers to discover, compare, and purchase products through a conventional storefront or an AI shopping assistant. Both interfaces share the same catalog, cart, inventory, and order state.

Built around Fieldwork Supply, an outdoor gear storefront, the project explores how tool-calling language models can interact with deterministic commerce services without delegating pricing, inventory, or payment authority to the model.

[Product](#product-overview) · [Demo](#product-demo) · [Architecture](#system-architecture) · [Benchmarks](#performance--evaluation) · [Setup](#getting-started) · [Technical documentation](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/ARCHITECTURE.md)

![Fieldwork Supply storefront showing the outdoor-gear catalog and featured offers](docs/images/product/storefront.jpg)

## Product Overview

### Problem and product hypothesis

Outdoor gear shoppers need to compare technical attributes, prices, and availability before choosing a variant. Conventional filters work well when shoppers know the specifications they need, but natural-language requests such as “a waterproof backpack under $100 that fits my laptop” can be harder to express through filters alone.

Fieldwork Supply explores whether conversational discovery can reduce that friction while preserving the reliability and control of a conventional storefront. Shoppers can use the assistant alongside the existing catalog and checkout. The hypothesis remains untested with customers.

### Target users and value proposition

| User | Need | Product response |
| --- | --- | --- |
| Goal-oriented shopper | Find gear matching a budget and intended use | Natural-language search and grounded product cards |
| Comparison shopper | Understand differences between sizes and variants | Side-by-side specifications, price and stock |
| Returning customer | Resume shopping and manage orders | Shared cart, account history, saved addresses and tracking |
| Store operator | Maintain accurate stock and fulfill orders | Role-based catalog, fulfillment and manager workspace |

### Product scope

The local implementation covers one merchant, physical outdoor gear, USD pricing, two pickup counters, shipping, and simulated payments. The seeded catalog contains **23 product models and 49 variants**. The core product journey is discovery → comparison → purchase → fulfillment → support.

## Product Experience

### 1. Discover and compare

Shoppers can browse categories, combine filters, search by keyword or intended use, and compare up to three variants in the same category. Product cards show prices, stock, and specifications. Variant-specific links preserve the selected configuration.

![Ridgeline Rolltop product detail, including its selected 28 L variant and availability](docs/images/product/ridgeline.jpg)

![Side-by-side comparison of the 20 L and 28 L Ridgeline Rolltop variants](docs/images/product/compare.jpg)

### 2. Shop with the AI field guide

The assistant translates natural-language requests into catalog tool calls. Results include actual product images, prices and selectable variants. Shoppers can add items from chat and continue in the conventional storefront without losing cart state. If a question remains unresolved, the shopper can edit an excerpt before sending it to staff.

![Field guide comparing two Mesa Canteen sizes using catalog photos and prices](docs/images/product/field-guide.png)

### 3. Review and purchase

The shared bag supports shipping, pickup, promotions, loyalty points and gift wrapping. Commerce calculates the quote. The shopper reviews it and explicitly approves simulated payment. The shopper can resume a delayed purchase or retry a declined payment.

![Shared cart with a Ridgeline Rolltop, delivery choices, and quote review](docs/images/product/bag.jpg)

### 4. Manage orders and accounts

Guests can purchase without registering. Accounts provide saved addresses, order history, wishlists, reviews and loyalty points. Private tracking links and support tickets connect shoppers to fulfillment and assistance.

![Fictional shopper account with order history, loyalty points, and saved addresses](docs/images/product/account.jpg)

### 5. Operate the store

Catalog staff manage variants, prices and stock. Fulfillment staff process shipments, pickups and assigned tickets. Managers administer roles, inspect audit history and issue simulated refunds. Receipts and tracking notices are delivered to the local Mailpit inbox.

![Staff workspace overview with order statuses and low-stock variants](docs/images/product/staff.jpg)

## Product Decisions & Success Criteria

| Decision | Product rationale | Engineering implication |
| --- | --- | --- |
| Keep both shopping channels | Preserve familiar browsing and a fallback when AI is unavailable | Shared commerce modules and cart state |
| Ground recommendations in catalog data | Avoid presenting invented prices or unsupported specifications | Scoped MCP tools and structured product results |
| Require explicit payment approval | Keep purchase decisions under shopper control | Server-calculated quotes and trusted payment UI |
| Include staff workflows | Cover the complete order lifecycle, not only conversion | Role-based operations and order state transitions |
| Use local inference and simulated payments | Enable repeatable development without real transactions | Ollama, local simulator and seeded fixtures |

### Proposed product metrics

These are proposed measures for future product evaluation.

| Metric | Definition |
| --- | --- |
| Discovery success | Share of discovery sessions that produce a relevant product selection |
| Assistant task completion | Share of evaluated shopping tasks completed with the correct variant and quantity |
| Checkout conversion | Paid simulated orders divided by checkout starts |
| Time to purchase | Elapsed time from discovery start to payment approval, compared across channels |
| Fulfillment completion | Share of paid orders reaching collected or delivered status |
| Reliability guardrails | Incorrect tool actions, oversells, duplicate payment effects and failed order transitions |

The repository documents technical validation and a live-model purchase, but does not establish conversion uplift, user satisfaction or product-market fit.

## Product Demo

| Standard checkout | AI-assisted checkout |
| --- | --- |
| [![Standard checkout](docs/demos/checkout.jpg)](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/demos/checkout.mp4) | [![AI checkout](docs/demos/ai-checkout.jpg)](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/demos/ai-checkout.mp4) |
| [Watch demo (40s)](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/demos/checkout.mp4) | [Watch demo (38s)](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/demos/ai-checkout.mp4) |

The AI video uses deterministic demo responses. A separate live-model test exercises the actual Ollama and MCP integration.

## Key Engineering Highlights

- **Agentic commerce:** local LLM inference with shopper-scoped Model Context Protocol (MCP) tools for catalog search, cart updates, checkout quotes, and order tracking.
- **Shared business logic:** storefront HTTP routes and MCP tools invoke the same commerce modules.
- **Transactional checkout:** versioned carts, expiring quotes, deterministic pricing, and atomic inventory reservation using PostgreSQL.
- **Payment reliability:** signed payment events, idempotent processing, reconciliation, and asynchronous notification delivery.
- **Performance evaluation:** local catalog load experiments with 100,000 synthetic variants, concurrent checkout scenarios, and live-model purchase validation.

## System Architecture

The system uses a modular commerce backend with separate chat, payment simulator, and background worker processes. Inference and checkout have different resource requirements and can be measured independently.

```mermaid
flowchart LR
    U[Shopper] --> W[Next.js storefront]
    S[Staff] --> W
    W -->|HTTP| A[Fastify commerce API]
    W --> H[Chat host / MCP client]
    H <-->|Inference| L[Ollama]
    H -->|Scoped tools| M[MCP server]
    A --> C[Shared commerce modules]
    M --> C
    C --> D[(PostgreSQL)]
    C -->|Payment session| P[Payment simulator]
    W -->|Explicit approval| P
    P -->|Signed event| A
    D --> B[Background worker]
    B -->|Reconciliation| P
    B --> E[Mailpit]
```

| Component | Responsibility |
| --- | --- |
| Web | Storefront, account, chat UI, checkout, and staff workspace |
| Commerce API / MCP | Catalog, cart, pricing, inventory, orders, and scoped tool execution |
| Chat host | Ollama conversation loop, MCP client, streamed replies |
| PostgreSQL | Commerce state, reservations, payment records, and notification jobs |
| Payment simulator | Approval, decline, delayed settlement, and signed events |
| Worker | Payment reconciliation, reservation expiry, and email retries |

## AI Agent & MCP Workflow

```mermaid
sequenceDiagram
    actor U as Shopper
    participant H as Chat host
    participant L as Ollama
    participant M as MCP / Commerce
    U->>H: Find a waterproof backpack under $100
    H->>L: Prompt and tool schemas
    L-->>H: search_products
    H->>M: Scoped catalog query
    M-->>H: Matching variants and prices
    H->>L: Tool results
    H-->>U: Product recommendations
    U->>H: Add selected variant
    H->>M: set_cart_item (via model tool call)
    M-->>H: Updated cart
    U->>H: Request checkout
    H->>M: quote_checkout (via model tool call)
    M-->>H: Server-calculated quote
    H-->>U: Review total and payment controls
```

| MCP tool | Purpose |
| --- | --- |
| `search_products` | Retrieve catalog matches using shopper constraints |
| `set_cart_item` | Update the selected variant and quantity |
| `quote_checkout` | Retrieve authoritative checkout terms |
| `get_order_status` | Retrieve authorized order and tracking information |

The table shows four tools used in the purchase example.

The model interprets intent and requests tools. Commerce validates ownership, inventory, prices, and state transitions. Private delivery details are submitted directly to commerce. The shopper explicitly approves payment through the simulator controls.

## Engineering Decisions

| Decision | Rationale |
| --- | --- |
| Shared commerce modules | Avoid inconsistent business rules across chat and storefront |
| Cart versioning | Detect conflicting cart updates |
| Ten-minute checkout quotes | Provide reviewable terms while requiring revalidation at checkout |
| Consistent row-lock ordering and atomic reservations | Protect contested inventory and multi-item checkout |
| Idempotent payment processing | Prevent duplicate effects from replayed events |
| Transactional outbox and worker | Separate notification delivery from committed order transitions |
| Separate inference process | Isolate model latency and concurrency from transactional work |
| Scoped MCP authorization | Restrict tools to the authenticated shopper's resources |

## Performance & Evaluation

### Catalog load testing

Recorded December 1, 2026, on an AMD Ryzen 5 5600H (12 logical CPUs, approximately 15.4 GiB RAM), using k6 and an isolated PostgreSQL schema containing four store variants and 100,000 synthetic variants.

| Target rate | Duration | Completed requests | p95 latency | HTTP failures | Dropped iterations |
| --- | --- | ---: | ---: | ---: | ---: |
| 250 req/s | 30 min | 449,770 | 4.50 ms | 0 | 230 |
| 463 req/s | 60 sec | 27,780 | 6.93 ms | 0 | 0 |

The 30-minute run missed the zero-dropped-iterations criterion. The shorter repeat met its recorded thresholds after preallocating more virtual users. These measurements cover catalog reads only.

### Live-model evaluation

One recorded purchase run using Ollama 0.40.19 and `qwen3:1.7b` on the same CPU:

| Turn | Observed latency |
| --- | ---: |
| Product discovery | 10.0 s |
| Cart update | 2.6 s |
| Checkout quote | 2.3 s |

The first turn produced its first visible event after 5.3 s. The run verified a simulated paid order totaling $93.45. The observations come from a single run. Statistical latency and tool-selection accuracy remain unmeasured.

### Concurrency and capacity assumptions

The integration suite includes 100 concurrent checkout attempts for one remaining unit, quote repricing, ownership checks, and replayed payment notifications.

The architecture exercise assumes one million monthly active shoppers and models a peak of 463 interactive commerce requests/s. The figures describe a modeled design workload. Production capacity remains unmeasured.

See [architecture and measurement notes](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/ARCHITECTURE.md) for workload assumptions, thresholds, and detailed flows.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript |
| Backend | Node.js, Fastify, TypeScript |
| AI | Ollama, Qwen3, MCP TypeScript SDK |
| Database | PostgreSQL 16 |
| Infrastructure | Docker Compose, pnpm workspaces |
| Testing and observability | k6, browser and integration tests, optional OpenTelemetry and Grafana |
| Development email | Mailpit |

## Getting Started

Requirements: Node.js 22.17+, pnpm 10, Docker Compose v2.

The following commands reproduce the documented demo revision. For the latest code, omit the detached checkout and consult the current repository configuration.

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

Setup generates local keys in `.env` and preserves an existing file. The demo seed adds fictional shoppers, historical orders, reviews, and staff requests. Use `pnpm db` for catalog-only seeding.

| Service | Local URL |
| --- | --- |
| Storefront | http://127.0.0.1:3100 |
| Account | http://127.0.0.1:3100/account |
| Staff | http://127.0.0.1:3100/staff |
| Mailpit | http://127.0.0.1:58025 |

Use the exact loopback address for cookie and origin checks. Sign in with the fictional demo account `mira@fieldwork.example.test` and password `Fieldwork-Demo-Only`. For the bootstrap staff manager, use the generated `STAFF_KEY` from your local `.env`.

Optional semantic search:

```sh
docker compose exec ollama ollama pull all-minilm
```

Enable **Search by intended use** in catalog filters. Keyword search does not require Ollama. To stop the application, press Ctrl+C and run `docker compose stop`.

### Try a purchase

1. Ask the assistant to find the Mesa Canteen and compare its sizes.
2. Add one 750 ml variant to the shared bag.
3. Enter fictional delivery details, review the server-calculated total, and approve simulated payment.
4. Inspect the receipt in Mailpit and update fulfillment in the staff workspace.
5. Repeat with a declined or delayed payment to explore recovery.

## Repository Structure

```text
apps/web/               Storefront, account, chat UI, staff workspace
apps/api/               HTTP API and shopper-scoped MCP server
apps/chat/              Ollama conversation loop and MCP client
apps/worker/            Payment reconciliation and email delivery
packages/commerce/      Shared commerce business rules
packages/db/            Database migrations and seed data
dev/payment-simulator/  Local simulated payment service
scripts/                Setup and benchmark orchestration
tests/                  Integration, browser, live-model, and load scenarios
docs/                   Architecture, measurements, and media
```

## Testing & Validation

| Check | Command |
| --- | --- |
| Type checking | `pnpm typecheck` |
| Build | `pnpm build` |
| Commerce integration | `pnpm test` |
| Browser journeys | `pnpm e2e` |
| Live AI purchase | `node tests/live/shopping.mjs` |
| Catalog smoke load | `docker compose --profile load run --rm k6` |
| Isolated catalog benchmark | `node scripts/benchmark.mjs` |

Browser tests require a running stack and Chrome (or `PLAYWRIGHT_CHANNEL=msedge` for Edge). Live-model tests require Ollama. The isolated benchmark seeds a temporary schema; set `BENCH_HOLD=60s` for a shorter hold.

For repeatable chat load, run `node tests/load/ollama-fixture.mjs`, set `OLLAMA_URL=http://127.0.0.1:11436` for the chat process, restart it, and run `k6 run tests/load/chat.js`. Restore the original model URL afterward.

Optional local observability:

```sh
docker compose --profile observe up -d observe
docker compose --profile load run --rm k6 run -o opentelemetry /suite/catalog.js
```

Grafana: http://127.0.0.1:53000

## Limitations

- The documented environment runs locally.
- The payment simulator handles test approvals, declines, and delayed settlement.
- Shipping, tax, fulfillment locations, and customer data are demonstration fixtures.
- Catalog benchmarks do not establish end-to-end production capacity or semantic-search performance.
- Live-model latency is hardware-dependent; more samples are needed to characterize p95 and tool-selection reliability.

## Technical Documentation

- [Architecture, workload model, and evaluation](https://github.com/Maull09/ai-ecommerce-platform/blob/main/docs/ARCHITECTURE.md)
- [Feature checklist for the documented demo revision](https://github.com/Maull09/ai-ecommerce-platform/blob/ed4027062591e526784f3582edc8f179f292292b/todo.md)
- [Documented demo revision](https://github.com/Maull09/ai-ecommerce-platform/tree/ed4027062591e526784f3582edc8f179f292292b)

## Contributions

Maull09 [built the initial local platform](https://github.com/Maull09/ai-ecommerce-platform/commit/a722dd7), [added customer accounts, catalog discovery, and fulfillment](https://github.com/Maull09/ai-ecommerce-platform/commit/769dc56), and [extended the store with wishlists, gifting, and location-aware staff operations](https://github.com/Maull09/ai-ecommerce-platform/commit/f1b3bde).

## License

The project code and documentation are available under the [MIT License](LICENSE).

Third-party assets and dependencies remain subject to their respective licenses.

## Author

**Mohamad Maulana Firdaus Ramadhan**

[Portfolio](https://maulanafirdaus.tech) · [GitHub](https://github.com/Maull09) · [LinkedIn](https://id.linkedin.com/in/mohamad-maulana-firdaus-ramadhan)
