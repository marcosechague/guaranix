CREATE TYPE "public"."store_payment_method" AS ENUM('cash', 'bank_transfer', 'member_charge');--> statement-breakpoint
CREATE TYPE "public"."store_sale_status" AS ENUM('completed', 'void');--> statement-breakpoint
ALTER TYPE "public"."feature_flag" ADD VALUE 'store';--> statement-breakpoint
CREATE TABLE "store_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"price_gs" integer NOT NULL,
	"stock_quantity" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "store_products_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "store_products_price_positive" CHECK ("store_products"."price_gs" > 0),
	CONSTRAINT "store_products_stock_non_negative" CHECK ("store_products"."stock_quantity" >= 0)
);
--> statement-breakpoint
ALTER TABLE "store_products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "store_sale_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sale_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"product_name" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_gs" integer NOT NULL,
	CONSTRAINT "store_sale_items_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "store_sale_items_quantity_positive" CHECK ("store_sale_items"."quantity" > 0),
	CONSTRAINT "store_sale_items_price_positive" CHECK ("store_sale_items"."unit_price_gs" > 0)
);
--> statement-breakpoint
ALTER TABLE "store_sale_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "store_sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"member_id" uuid,
	"payment_method" "store_payment_method" NOT NULL,
	"reference" text,
	"total_gs" integer NOT NULL,
	"charge_id" uuid,
	"status" "store_sale_status" DEFAULT 'completed' NOT NULL,
	"sold_at" timestamp with time zone NOT NULL,
	"sold_by_user_id" uuid NOT NULL,
	"voided_at" timestamp with time zone,
	"voided_by_user_id" uuid,
	CONSTRAINT "store_sales_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "store_sales_total_positive" CHECK ("store_sales"."total_gs" > 0),
	CONSTRAINT "store_sales_member_charge_consistent" CHECK (("store_sales"."payment_method" = 'member_charge') = ("store_sales"."charge_id" is not null)
        and ("store_sales"."payment_method" <> 'member_charge' or "store_sales"."member_id" is not null)),
	CONSTRAINT "store_sales_void_consistent" CHECK (("store_sales"."status" = 'void') = ("store_sales"."voided_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "store_sales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "store_products" ADD CONSTRAINT "store_products_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sale_items" ADD CONSTRAINT "store_sale_items_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sale_items" ADD CONSTRAINT "store_sale_items_sale_fk" FOREIGN KEY ("box_id","sale_id") REFERENCES "public"."store_sales"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sale_items" ADD CONSTRAINT "store_sale_items_product_fk" FOREIGN KEY ("box_id","product_id") REFERENCES "public"."store_products"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_sold_by_user_id_users_id_fk" FOREIGN KEY ("sold_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_voided_by_user_id_users_id_fk" FOREIGN KEY ("voided_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_member_fk" FOREIGN KEY ("box_id","member_id") REFERENCES "public"."members"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_charge_fk" FOREIGN KEY ("box_id","charge_id") REFERENCES "public"."charges"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "store_sale_items_sale_id_idx" ON "store_sale_items" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "store_sales_box_id_sold_at_idx" ON "store_sales" USING btree ("box_id","sold_at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "store_products" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("store_products"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("store_products"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "store_sale_items" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("store_sale_items"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("store_sale_items"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "store_sales" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("store_sales"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("store_sales"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);