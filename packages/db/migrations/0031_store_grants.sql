-- Products are retired (is_active = false), never deleted: old sale lines point at them.
REVOKE DELETE ON store_products FROM guaranix_app;
--> statement-breakpoint
-- A sale stays on the books; a mistake is voided, which keeps who did it and when.
REVOKE DELETE ON store_sales FROM guaranix_app;
--> statement-breakpoint
REVOKE UPDATE ON store_sales FROM guaranix_app;
--> statement-breakpoint
GRANT UPDATE (status, voided_at, voided_by_user_id, updated_at) ON store_sales TO guaranix_app;
--> statement-breakpoint
-- The lines of a ticket are written once with the sale.
REVOKE UPDATE, DELETE ON store_sale_items FROM guaranix_app;
