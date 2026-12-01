ALTER TABLE variants ADD COLUMN product_code text;
UPDATE variants SET product_code = CASE
  WHEN sku IN ('summit-navy','summit-large') THEN 'ridgeline'
  WHEN sku='canteen-rust' THEN 'mesa'
  WHEN sku='sling-moss' THEN 'traverse'
  ELSE sku END;
ALTER TABLE variants ALTER COLUMN product_code SET NOT NULL;
CREATE INDEX variant_product ON variants(product_code,sku);
