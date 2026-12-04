ALTER TABLE customers ADD COLUMN display_name text CHECK (length(display_name) BETWEEN 1 AND 60);
