CREATE INDEX suggestion_names ON variants USING gin(to_tsvector('simple',name)) WHERE published;
CREATE INDEX suggestion_categories ON variants USING gin(to_tsvector('simple',category)) WHERE published;
CREATE INDEX customer_order_history ON orders(guest,created DESC,id DESC);
