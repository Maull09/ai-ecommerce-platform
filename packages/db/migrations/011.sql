CREATE TABLE product_sales (
  product_code text PRIMARY KEY,
  units bigint NOT NULL DEFAULT 0
);

CREATE FUNCTION order_product_units(snapshot jsonb)
RETURNS TABLE(code text, quantity bigint)
LANGUAGE sql STABLE AS $$
  SELECT coalesce(item->>'product_code', v.product_code), sum((item->>'quantity')::bigint)::bigint
  FROM jsonb_array_elements(snapshot->'items') item
  LEFT JOIN variants v ON v.sku=item->>'sku'
  WHERE coalesce(item->>'product_code', v.product_code) IS NOT NULL
  GROUP BY 1
$$;

INSERT INTO product_sales(product_code,units)
SELECT code,sum(quantity) FROM orders o CROSS JOIN LATERAL order_product_units(o.summary)
WHERE o.status IN ('paid','shipped','ready','delivered','collected') GROUP BY code;

CREATE FUNCTION update_product_sales() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  before_items jsonb;
  after_items jsonb;
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.status IN ('paid','shipped','ready','delivered','collected') THEN
    before_items := OLD.summary->'items';
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.status IN ('paid','shipped','ready','delivered','collected') THEN
    after_items := NEW.summary->'items';
  END IF;
  IF before_items IS DISTINCT FROM after_items THEN
    INSERT INTO product_sales(product_code,units)
    SELECT code,sum(quantity) FROM (
      SELECT code,quantity FROM order_product_units(jsonb_build_object('items',coalesce(after_items,'[]')))
      UNION ALL
      SELECT code,-quantity FROM order_product_units(jsonb_build_object('items',coalesce(before_items,'[]')))
    ) changes GROUP BY code HAVING sum(quantity) <> 0 ORDER BY code
    ON CONFLICT(product_code) DO UPDATE SET units=product_sales.units+excluded.units;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER count_product_sales AFTER INSERT OR DELETE OR UPDATE OF status,summary ON orders
FOR EACH ROW EXECUTE FUNCTION update_product_sales();

CREATE TABLE product_descriptions (product_code text PRIMARY KEY, description text NOT NULL);
CREATE VIEW catalog_variants AS
SELECT v.*, d.description, coalesce(s.units,0)::float8 AS sold_count,
       r.review_count, r.rating_average
FROM shop_variants v
LEFT JOIN product_sales s USING(product_code)
LEFT JOIN product_descriptions d USING(product_code)
LEFT JOIN LATERAL (
  SELECT count(*)::int AS review_count, round(avg(rating),1)::float8 AS rating_average
  FROM product_reviews WHERE product_code=v.product_code
) r ON true;
