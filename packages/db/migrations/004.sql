CREATE TABLE customers (
  shopper uuid PRIMARY KEY REFERENCES guests(id),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL
);
CREATE TABLE customer_sessions (
  digest text PRIMARY KEY,
  shopper uuid NOT NULL REFERENCES customers(shopper),
  expires timestamptz NOT NULL
);
CREATE TABLE customer_addresses (
  id uuid PRIMARY KEY,
  shopper uuid NOT NULL REFERENCES customers(shopper),
  address text NOT NULL,
  UNIQUE(shopper,address)
);
CREATE TABLE product_reviews (
  product_code text NOT NULL,
  shopper uuid NOT NULL REFERENCES customers(shopper),
  rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5),
  body text NOT NULL,
  updated timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(product_code,shopper)
);
CREATE INDEX review_date ON product_reviews(product_code,updated DESC);
CREATE INDEX published_price ON variants(cents,name,sku) WHERE published;
CREATE INDEX published_price_desc ON variants((-cents),name,sku) WHERE published;
CREATE INDEX published_product ON variants(product_code,cents,sku) WHERE published;
ALTER TABLE variants
  ADD COLUMN capacity_l numeric GENERATED ALWAYS AS (
    CASE WHEN specs ~* '^[0-9]+(\.[0-9]+)? ml\M' THEN substring(specs FROM '^([0-9.]+)')::numeric / 1000
         WHEN specs ~* '^[0-9]+(\.[0-9]+)? l\M' THEN substring(specs FROM '^([0-9.]+)')::numeric END
  ) STORED,
  ADD COLUMN laptop_inches numeric GENERATED ALWAYS AS (
    substring(lower(specs) FROM '([0-9]+)-inch laptop')::numeric
  ) STORED,
  ADD COLUMN waterproof boolean GENERATED ALWAYS AS (
    CASE WHEN lower(specs) ~ '(^| · )waterproof( shell)?( · |$)' THEN true END
  ) STORED;
CREATE TABLE fit_guides (
  sku text PRIMARY KEY REFERENCES variants(sku),
  torso_min_cm integer NOT NULL,
  torso_max_cm integer NOT NULL CHECK(torso_max_cm >= torso_min_cm)
);
