CREATE TABLE sale_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL REFERENCES variants,
  kind text NOT NULL CHECK (kind IN ('discount','flash')),
  percent integer NOT NULL CHECK (percent BETWEEN 1 AND 90),
  starts_at timestamptz NOT NULL, ends_at timestamptz,
  cancelled boolean NOT NULL DEFAULT false,
  CHECK (ends_at IS NULL OR ends_at>starts_at),
  CHECK (kind<>'flash' OR ends_at IS NOT NULL)
);
CREATE INDEX sale_windows ON sale_offers(sku,starts_at) WHERE NOT cancelled;
CREATE VIEW shop_variants AS
SELECT v.sku,v.name,v.category,v.color,v.specs,v.image,v.available,v.published,v.product_code,
       v.capacity_l,v.laptop_inches,v.waterproof,v.gallery,v.release_date,v.trailhead,
       v.cents AS regular_cents,
       CASE WHEN s.id IS NULL THEN v.cents ELSE greatest(1,round(v.cents*(100-s.percent)/100.0)::int) END AS cents,
       s.kind AS sale_kind,s.percent AS sale_percent,s.ends_at AS sale_end
FROM variants v LEFT JOIN LATERAL (
  SELECT id,kind,percent,ends_at FROM sale_offers
  WHERE sku=v.sku AND NOT cancelled AND starts_at<=statement_timestamp()
    AND (ends_at IS NULL OR ends_at>statement_timestamp())
  ORDER BY starts_at DESC LIMIT 1
) s ON true;
