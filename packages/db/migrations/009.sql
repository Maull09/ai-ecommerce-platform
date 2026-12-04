CREATE INDEX order_reference_prefix ON orders ((id::text) text_pattern_ops);
CREATE INDEX fulfillment_status_recent ON orders(status,created DESC);
CREATE INDEX staff_session_expiry ON staff_sessions(expires);
CREATE INDEX restock_mail_ready ON restock_mail(retry_at,id);

-- Older catalog edits recorded the submitted values and the shared staff identity.
INSERT INTO staff_audit(actor,subject,action,current_value,created)
SELECT l.actor,l.sku,'legacy catalog edit',l.change,l.created
FROM staff_log l JOIN staff_accounts a ON a.login=l.actor
WHERE NOT EXISTS (
  SELECT 1 FROM staff_audit h WHERE h.actor=l.actor AND h.subject=l.sku AND h.created=l.created
);
