CREATE TABLE staff_accounts (
  login text PRIMARY KEY, role text NOT NULL CHECK(role IN ('manager','catalog','fulfillment')),
  password_hash text
);
INSERT INTO staff_accounts VALUES ('local-staff','manager',NULL);
CREATE TABLE staff_sessions (digest text PRIMARY KEY, login text NOT NULL REFERENCES staff_accounts, expires timestamptz NOT NULL);
CREATE TABLE staff_audit (
  id bigserial PRIMARY KEY, actor text NOT NULL REFERENCES staff_accounts, subject text NOT NULL,
  action text NOT NULL, previous jsonb, current_value jsonb, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_audit_subject ON staff_audit(subject,id DESC);
ALTER TABLE orders ADD assignee text REFERENCES staff_accounts;
ALTER TABLE variants ADD trailhead integer;
UPDATE variants SET trailhead=available/2;
ALTER TABLE variants ALTER trailhead SET NOT NULL, ADD CHECK(trailhead BETWEEN 0 AND available);
CREATE FUNCTION distribute_variant_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN NEW.trailhead=coalesce(NEW.trailhead,NEW.available/2);
  ELSIF NEW.trailhead=OLD.trailhead AND NEW.available<NEW.trailhead THEN NEW.trailhead=NEW.available;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER variant_locations BEFORE INSERT OR UPDATE OF available,trailhead ON variants
FOR EACH ROW EXECUTE FUNCTION distribute_variant_stock();

CREATE TABLE wishes (
  shopper uuid REFERENCES customers, sku text REFERENCES variants, alert boolean NOT NULL DEFAULT false,
  PRIMARY KEY(shopper,sku)
);
CREATE INDEX restock_subscribers ON wishes(sku) WHERE alert;
ALTER TABLE customers ADD wishlist_key uuid UNIQUE;
CREATE TABLE restock_mail (
  id bigserial PRIMARY KEY, shopper uuid NOT NULL, sku text NOT NULL, retry_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(shopper,sku) REFERENCES wishes ON DELETE CASCADE, UNIQUE(shopper,sku)
);
CREATE FUNCTION enqueue_restock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.available>0 AND NEW.published AND (OLD.available=0 OR NOT OLD.published) THEN
    INSERT INTO restock_mail(shopper,sku) SELECT shopper,sku FROM wishes WHERE sku=NEW.sku AND alert ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notify_restock AFTER UPDATE OF available,published ON variants FOR EACH ROW EXECUTE FUNCTION enqueue_restock();

CREATE TABLE support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL UNIQUE REFERENCES orders,
  closed boolean NOT NULL DEFAULT false, assignee text REFERENCES staff_accounts, updated timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ticket_messages (
  id bigserial PRIMARY KEY, ticket uuid NOT NULL REFERENCES support_tickets, staff text REFERENCES staff_accounts,
  body text NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_thread ON ticket_messages(ticket,id);
CREATE VIEW staff_work AS
SELECT 'order' AS kind,id,id AS order_id,status,assignee,
  COALESCE((SELECT at FROM order_events e WHERE e.order_id=o.id AND e.status=o.status),created) AS since
FROM orders o WHERE status IN ('paid','shipped','ready','exception')
UNION ALL SELECT 'ticket',id,order_id,'open',assignee,updated FROM support_tickets WHERE NOT closed;

CREATE TABLE bundles (code text PRIMARY KEY, name text NOT NULL);
CREATE TABLE bundle_items (bundle text REFERENCES bundles, sku text REFERENCES variants, quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 30), PRIMARY KEY(bundle,sku));

CREATE FUNCTION staff_change_log() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE who text := nullif(current_setting('fieldwork.actor',true),'');
DECLARE before_value jsonb;
DECLARE after_value jsonb;
DECLARE subject_id text;
BEGIN
  IF who IS NULL THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME='variants' THEN
    subject_id=NEW.sku;
    IF TG_OP='UPDATE' THEN before_value=to_jsonb(OLD); END IF;
    after_value=to_jsonb(NEW);
  ELSE
    subject_id=NEW.id::text;
    before_value=jsonb_build_object('status',OLD.status,'carrier',OLD.carrier,'tracking',OLD.tracking,'assignee',OLD.assignee);
    after_value=jsonb_build_object('status',NEW.status,'carrier',NEW.carrier,'tracking',NEW.tracking,'assignee',NEW.assignee);
  END IF;
  IF before_value IS DISTINCT FROM after_value THEN
    INSERT INTO staff_audit(actor,subject,action,previous,current_value)
    VALUES(who,subject_id,TG_TABLE_NAME,before_value,after_value);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER staff_variant_audit AFTER INSERT OR UPDATE ON variants FOR EACH ROW EXECUTE FUNCTION staff_change_log();
CREATE TRIGGER staff_order_audit AFTER UPDATE OF status,carrier,tracking,assignee ON orders FOR EACH ROW EXECUTE FUNCTION staff_change_log();
