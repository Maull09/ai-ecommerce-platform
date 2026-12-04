# Fieldwork Supply features

| Done | Feature | Desc | Note |
| :---: | --- | --- | --- |
| ☑ | Customer registration and login | Create a local account with email and password, sign in, or sign out. | Signing in carries items from the guest bag into the account bag. |
| ☑ | Customer accounts | Access past orders and saved delivery addresses after signing in. | Set or edit the profile name shown in the store header from `/account`. |
| ☑ | Catalog browsing | Browse by category, search by keyword, or set a maximum price. | Load more results with the current filters. |
| ☑ | Variant details | View the size, color, and specifications of a selected variant. | Price and available quantity are shown for that variant. |
| ☑ | Product attribute filters | Filter by capacity, waterproofing, laptop fit, or stock availability. | Extends the current category and price filters. |
| ☑ | Price sorting | Sort filtered results by price, lowest or highest first. | Keep the selected order when loading more results. |
| ☑ | Search suggestions | Show matching products and categories as the shopper types. | Selecting a suggestion opens the product or category. |
| ☑ | Side-by-side comparison | Compare up to three variants within the same category. | Select and compare variants directly on `/compare` and keep the selection across pages. |
| ☑ | Size and fit guides | Help shoppers choose a size using product measurements. | For packs, show torso length ranges and how to measure. |
| ☑ | Recently viewed products | Revisit products opened during a shopping session. | Show each product once, most recent first. |
| ☑ | Ratings and reviews | Let verified buyers rate gear and describe their experience. | Show the average and rating count on cards and the product page. |
| ☑ | Shared shopping bag | Add items, change quantities, and remove items. | The storefront and chat share the current shopper’s bag. |
| ☑ | Guest checkout | Enter a delivery address and choose standard or express shipping. | The USD total includes shipping and demo tax. |
| ☑ | Payment simulator | Try an approved, declined, or delayed payment. | A shopper can reopen a pending payment. |
| ☑ | Receipts and tracking | Receive a receipt and a shipment notice in the local inbox. | Each message includes a private order-tracking link. |
| ☑ | Buy again | Add items from an earlier order to the current bag. | Show current prices and identify unavailable variants. |
| ☑ | Staff dashboard | Sign in to the local staff workspace to manage gear and fulfill orders. | Managers can create individual staff accounts from the local workspace. |
| ☑ | Catalog management | Create draft variants, upload photos, and edit prices and stock. | Publishing makes the gear visible in the storefront. |
| ☑ | Staff activity view | View counts for empty searches, product clicks from chat, bag additions, and purchases. | Staff can also see delayed notification emails. |
| ☑ | Order fulfillment | Review orders and mark paid orders as shipped. | Staff record the carrier and tracking number. |
| ☑ | Stock reservations | Reserve the selected quantities when checkout begins. | An expired quote or a price change requires a fresh review. |
| ☑ | AI product discovery | Ask the field guide to find gear within a budget or explain differences between products. | The local model uses in-stock catalog matches. |
| ☑ | Chat shopping tools | Open a product from a reply or ask the assistant to update the bag. | The assistant uses MCP to make bag changes. |
| ☑ | In-chat checkout | Request an itemized quote and approve a test payment in the conversation. | The shopper confirms the amount supplied by checkout. |
| ☑ | Chat history and order lookup | Resume a conversation and ask about recent orders or shipments. | History belongs to the current guest or signed-in account. |
| ☑ | Password reset | Request a password reset link in the local inbox. | The link expires and can be used once. |
| ☑ | Email verification | Confirm an account email using a link delivered to the local inbox. | Allow shoppers to request another link if the first expires. |
| ☑ | Change password | Set a new password from account settings. | Require the current password and let the shopper sign out other devices. |
| ☑ | Address book editing | Rename, edit, or remove a saved delivery address and choose a default. | Changing an address affects future checkouts only. |
| ☑ | Active sessions | Show the browsers currently signed in to an account. | Let the shopper revoke a single session. |
| ☑ | Shareable product links | Copy a link that opens the selected gear variant. | Opening the link restores the same size and color. |
| ☑ | Product photo gallery | Browse several photos of a variant and zoom in on details. | For packs, include the interior, strap adjustment, and laptop sleeve. |
| ☑ | Category pages | Open a dedicated page for a category and navigate back through breadcrumbs. | A link to Packs should work when opened in a fresh browser. |
| ☑ | Search typo correction | Suggest a matching catalog term when a misspelling returns no gear. | Let the shopper accept “canteen” or keep the original search. |
| ☑ | Show products for a suggested spelling | When an exact query returns no gear, display products for the suggested term and retain the original query. | Searching `dlta` should show Delta Camp Towel and “Did you mean delta?” together. Preserve active filters. |
| ☑ | Review sorting and filtering | Read the newest reviews or filter by star rating. | Keep the overall rating visible when a filter is active. |
| ☑ | Product questions and answers | Ask a question on a product page and read the staff reply. | Attach variant-specific answers to the relevant size or model. |
| ☑ | Delivery estimates | Show an estimated arrival window for each shipping option before payment. | Use local transit times by destination and shipping speed. |
| ☑ | Store pickup | Select a pickup location at checkout and receive a ready-for-pickup notice. | Staff mark the order as collected when the shopper arrives. |
| ☑ | Customer order timeline | See when an order was placed, paid, shipped, and delivered. | Show timestamps and explain what happens next for a pending order. |
| ☑ | Promotions | Apply a discount code at checkout. | Show the savings in both storefront and chat quotes. |
| ☑ | Loyalty points | Earn points on paid purchases and redeem them on a later order. | Reverse the corresponding points when items are refunded. |
| ☑ | Preorders | Let shoppers reserve an upcoming product with an expected release date. | Display preorder items separately from items ready to ship. |
| ☑ | Semantic product search | Find gear by intended use, such as carrying a laptop on a rainy commute. | Apply budget and availability filters to the matches before showing them. |
| ☑ | Chat handoff to staff | Transfer an unresolved shopping question to the support queue. | Let the shopper preview the conversation excerpt before sending it. |
| ☑ | Wishlists and restock alerts | Save a variant and receive a local email when it returns to stock. | The alert follows the selected size and color. |
| ☑ | Shareable wishlists | Send someone a read-only list of saved gear. | The owner can turn sharing off without deleting the list. |
| ☑ | Order support tickets | Start a support request from an order and follow the conversation. | Keep replies attached to the order reference. |
| ☑ | Staff sign-out | End the staff session directly from the dashboard. | Signing out revokes the current staff session. |
| ☑ | Staff order search | Find an order by reference. | Filter the fulfillment queue by payment or shipment status. |
| ☑ | Individual staff accounts and roles | Give each staff member a login and assign catalog, fulfillment, or manager access. | Enforce the same permissions on staff actions sent directly to the API. |
| ☑ | Staff work queue | Assign an order or support request to a staff member. | Show who owns the next action and how long it has been waiting. |
| ☑ | Staff audit history | Let managers look up who changed a price, stock count, or shipment. | Filter recorded changes by SKU, staff login, or order reference. |
| ☑ | Gift orders | Add gift wrapping and a personal message at checkout. | Show the wrapping fee before payment and omit prices from the gift slip. |
| ☑ | Gear bundles | Add a complete kit, such as a tent and lantern, to the bag in one step. | Show each included variant and check stock for the whole kit. |
| ☑ | Multi-location inventory | Show availability by location and allocate an order to a location with enough stock. | Two shoppers competing for the last unit should receive consistent availability. |
| ☑ | Full product photos in catalog cards | Show the entire product in the grid on mobile and desktop. | Gallery zoom stays available on product details. |
| ☑ | Homepage collections | Browse active offers, bestsellers, gear bundles, then individual items. | Rank bestsellers by paid units across variants and subtract refunds. |
| ☑ | Dedicated shopping bag | Review quantities, delivery, and payment on `/bag`. | Buy now takes the selected variant into the same bag. |
| ☑ | Dedicated product pages | Open a shareable page for each model and variant. | Includes gallery, pickup stock, wishlist, specifications, reviews, and questions. |
| ☑ | Scheduled sale prices | Staff schedule percentage discounts per SKU and can cancel them. | Catalog, kits, bag, and checkout use the active price. |
| ☑ | Flash sales | Run a percentage discount during a fixed window. | Product pages show time remaining. Checkout rechecks expired prices. |
| ☐ | Save for later | Move an item out of the bag and restore it before checkout. | Keep the selected variant and recheck availability when restored. |
| ☐ | Printable invoices | Download an itemized invoice for a paid order. | Use the prices, discounts, and tax recorded at purchase. |
| ☐ | Unpaid order cancellation | Cancel an unpaid order from chat or order history. | Cancellation releases the reserved stock. |
| ☐ | Delivery address corrections | Request an address change after payment and before dispatch. | Show staff which open shipment needs its label updated. |
| ☐ | Returns and exchanges | Request a return or replacement from order history. | Staff record the outcome and issue a simulated refund when applicable. |
| ☐ | Notification preferences | Choose which optional reminders and gear alerts arrive by email. | Keep order receipts available in order history. |
| ☐ | Packing slips | Let staff print a packing slip for an order. | List each variant and quantity so staff can check the parcel before shipping. |
| ☐ | Review moderation | Let staff investigate reviews reported by shoppers. | Record the reason for hiding a review and allow it to be restored. |
| ☐ | Merchandising collections | Curate ordered lists such as Weekend Hiking or Camp Kitchen Essentials. | Schedule when each collection appears in the storefront. |
| ☐ | Bulk catalog imports | Import variants, prices, and stock changes from a CSV file. | Staff preview the changes before publishing. |
| ☐ | Gift cards | Redeem a store gift card at checkout. | Use locally issued codes and retain unused balances. |
| ☐ | Low-stock alerts | Notify staff when a variant falls below its reorder threshold. | Send one local alert per low-stock period. |
| ☐ | Stock movement history | Trace why the available quantity of a variant changed. | Distinguish receiving, reservations, sales, returns, and manual adjustments. |
| ☐ | Purchase orders and receiving | Order stock from a supplier and record deliveries against the purchase order. | A partial delivery increases stock only by the units received. |
| ☐ | Inventory counts | Compare a physical count with recorded stock and approve corrections. | Preserve sales and reservations made while the count was in progress. |
| ☐ | Sales reporting dashboard | View paid revenue, units sold, and average order value for a date range. | Show refunds separately and allow comparison with the previous period. |
| ☐ | Conversion funnel | Count sessions that reach product discovery, bag, quote, and paid order. | Show separate counts for storefront and chat. |
| ☐ | Abandoned bag reminders | Send an opted-in shopper a reminder about gear left in their bag. | Suppress the reminder if checkout finishes before the scheduled send time. |
| ☐ | Split shipments | Fulfill one order in multiple parcels when items become ready at different times. | Track quantities and delivery status separately for each parcel. |
| ☐ | Flash-sale waiting room | Queue shoppers for a limited gear release and admit them in batches. | Show queue progress and expire unused checkout slots. |
| ☐ | AI-assisted catalog drafts | Generate product descriptions from supplied specifications. | Staff review the draft before publication. |
| ☐ | Personalized AI recommendations | Recommend gear using saved preferences such as pack size and budget. | Shoppers can edit or remove their preferences. |
| ☐ | Conversational kit builder | Ask the field guide to assemble gear for a trip within a total budget. | Show each variant and the combined price before adding the kit to the bag. |
| ☐ | AI fit assistance | Suggest pack sizes from a shopper’s torso measurement and the product fit guide. | Flag overlapping size ranges so the shopper can compare both options. |
| ☐ | Demand forecasting | Estimate how many units of each variant staff should reorder. | Compare forecasts against actual sales using locally seeded sales history. |
| ☐ | Pickup-aware stock filters | Filter search results to variants in stock at the selected pickup counter. | Carry the counter selection through checkout. |
| ☐ | Wishlist price changes | Show how the current price compares with the price when a variant was saved. | Distinguish a sale from a regular price change. |
| ☐ | Gift message preview | Preview the recipient’s slip before confirming checkout. | Show wrapping and line breaks as they appear at fulfillment. |
| ☐ | Ticket reply notifications | Notify the shopper when staff reply to an order ticket. | Link back to the order and respect notification preferences. |
| ☐ | Staff queue pagination | Browse older work and filter by task age. | Keep the assignee filter while paging. |
| ☐ | Bundle substitutions | Let a shopper choose an available alternative for an unavailable kit component. | Recalculate the kit price before adding it. |
