CREATE TABLE guests (
  id uuid PRIMARY KEY, version integer NOT NULL DEFAULT 0,
  cart jsonb NOT NULL DEFAULT '{}', delivery jsonb, messages jsonb NOT NULL DEFAULT '[]'
);
CREATE TABLE variants (
  sku text PRIMARY KEY, name text NOT NULL, category text NOT NULL, color text NOT NULL,
  specs text NOT NULL, image text NOT NULL, cents integer NOT NULL CHECK(cents>0),
  available integer NOT NULL CHECK(available>=0), published boolean NOT NULL DEFAULT false
);
CREATE INDEX variant_search ON variants USING gin(to_tsvector('simple', name || ' ' || category || ' ' || color || ' ' || specs));
CREATE TABLE cart_requests (guest uuid REFERENCES guests, request uuid, cart jsonb NOT NULL, PRIMARY KEY(guest,request));
CREATE TABLE quotes (id uuid PRIMARY KEY, guest uuid NOT NULL REFERENCES guests, version integer NOT NULL, summary jsonb NOT NULL, delivery jsonb NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE orders (
  id uuid PRIMARY KEY REFERENCES quotes, guest uuid NOT NULL REFERENCES guests, summary jsonb NOT NULL, delivery jsonb NOT NULL,
  status text NOT NULL CHECK(status IN ('pending','paid','declined','expired','shipped','exception')),
  tracking text, carrier text, track_key uuid NOT NULL UNIQUE, expires timestamptz NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_guest ON orders(guest,created DESC);
CREATE INDEX pending_expiry ON orders(expires) WHERE status='pending';
CREATE TABLE payment_events (id text PRIMARY KEY);
CREATE TABLE simulated_sessions (id uuid PRIMARY KEY, cents int NOT NULL, currency text NOT NULL, expires timestamptz NOT NULL, status text NOT NULL DEFAULT 'pending', due timestamptz);
CREATE TABLE outbox (id bigserial PRIMARY KEY, order_id uuid REFERENCES orders, kind text NOT NULL, sent timestamptz, attempts int NOT NULL DEFAULT 0, retry_at timestamptz DEFAULT now(), UNIQUE(order_id,kind));
CREATE TABLE staff_log (id bigserial PRIMARY KEY, actor text NOT NULL, sku text NOT NULL, change jsonb NOT NULL, created timestamptz DEFAULT now());
CREATE TABLE metrics (day date DEFAULT CURRENT_DATE, event text, count bigint NOT NULL DEFAULT 1, PRIMARY KEY(day,event));
