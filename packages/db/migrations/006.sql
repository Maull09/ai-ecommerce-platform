ALTER TABLE customers ADD verified boolean NOT NULL DEFAULT false, ADD points integer NOT NULL DEFAULT 0;
ALTER TABLE customer_sessions ADD id uuid UNIQUE DEFAULT gen_random_uuid(), ADD browser text NOT NULL DEFAULT 'Browser', ADD created timestamptz NOT NULL DEFAULT now();
ALTER TABLE customer_addresses ADD label text NOT NULL DEFAULT '', ADD is_default boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX one_default_address ON customer_addresses(shopper) WHERE is_default;
CREATE TABLE account_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), shopper uuid NOT NULL REFERENCES customers,
  purpose text NOT NULL CHECK(purpose IN ('verify','reset')), created timestamptz NOT NULL DEFAULT now(),
  expires timestamptz NOT NULL, sent timestamptz, retry_at timestamptz NOT NULL DEFAULT now(), UNIQUE(shopper,purpose)
);
ALTER TABLE variants ADD release_date date, ADD gallery jsonb NOT NULL DEFAULT '[]';
CREATE TABLE product_questions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sku text NOT NULL REFERENCES variants, question text NOT NULL, answer text, created timestamptz NOT NULL DEFAULT now());
CREATE INDEX variant_questions ON product_questions(sku,created DESC);
CREATE TABLE handoffs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), guest uuid NOT NULL REFERENCES guests, excerpt text NOT NULL, reply text, created timestamptz NOT NULL DEFAULT now());
CREATE INDEX shopper_handoffs ON handoffs(guest,created DESC);
CREATE TABLE promotions(code text PRIMARY KEY, percent integer NOT NULL CHECK(percent BETWEEN 1 AND 100), active boolean NOT NULL DEFAULT true);
INSERT INTO promotions VALUES ('TRAIL10',10,true);
ALTER TABLE orders DROP CONSTRAINT orders_status_check;
ALTER TABLE orders ADD CHECK(status IN ('pending','paid','declined','expired','shipped','exception','ready','collected','delivered','refunded'));
CREATE TABLE order_events (order_id uuid NOT NULL REFERENCES orders, status text NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(order_id,status));
INSERT INTO order_events(order_id,status,at) SELECT id,'pending',created FROM orders;
CREATE FUNCTION record_order_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO order_events(order_id,status) VALUES(NEW.id,NEW.status) ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER order_timeline AFTER INSERT OR UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION record_order_status();
CREATE TABLE catalog_vectors (sku text PRIMARY KEY REFERENCES variants, model text NOT NULL, document text NOT NULL, embedding real[] NOT NULL);
