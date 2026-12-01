CREATE INDEX published_catalog ON variants(name,cents,sku) WHERE published;
CREATE INDEX category_catalog ON variants(category,name,cents,sku) WHERE published;
CREATE INDEX ready_outbox ON outbox(retry_at,id) WHERE sent IS NULL;
