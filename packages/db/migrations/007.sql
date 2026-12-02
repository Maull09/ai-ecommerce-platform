ALTER TABLE orders ADD earned_points integer NOT NULL DEFAULT 0;
UPDATE orders o SET earned_points=floor(((summary->>'subtotal')::integer-(summary->>'discount')::integer-(summary->>'redeemed')::integer)/100.0)
WHERE status IN ('paid','shipped','ready','delivered','collected') AND summary ? 'redeemed' AND EXISTS(SELECT 1 FROM customers WHERE shopper=o.guest);
