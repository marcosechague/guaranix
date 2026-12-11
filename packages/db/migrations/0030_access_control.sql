CREATE TYPE "public"."access_command_status" AS ENUM('pending', 'sent', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "public"."access_direction" AS ENUM('in', 'out', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."access_door_kind" AS ENUM('zkteco', 'relay');--> statement-breakpoint
CREATE TYPE "public"."access_event_source" AS ENUM('device', 'entrance', 'manual');--> statement-breakpoint
CREATE TYPE "public"."relay_provider" AS ENUM('shelly_cloud', 'webhook');--> statement-breakpoint
CREATE TYPE "public"."zkteco_dialect" AS ENUM('acc', 'att');--> statement-breakpoint
CREATE TABLE "access_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"member_id" uuid NOT NULL,
	"pin" integer NOT NULL,
	"card_number" text,
	CONSTRAINT "access_credentials_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "access_credentials_box_id_member_id_unique" UNIQUE("box_id","member_id"),
	CONSTRAINT "access_credentials_box_id_pin_unique" UNIQUE("box_id","pin"),
	CONSTRAINT "access_credentials_box_id_card_number_unique" UNIQUE("box_id","card_number"),
	CONSTRAINT "access_credentials_pin_range" CHECK ("access_credentials"."pin" between 1 and 999999999),
	CONSTRAINT "access_credentials_card_format" CHECK ("access_credentials"."card_number" ~ '^[0-9]{1,20}$')
);
--> statement-breakpoint
ALTER TABLE "access_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access_door_commands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"door_id" uuid NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "access_door_commands_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"body" text NOT NULL,
	"status" "access_command_status" DEFAULT 'pending' NOT NULL,
	"is_urgent" boolean DEFAULT false NOT NULL,
	"member_id" uuid,
	"sent_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"result_code" integer,
	CONSTRAINT "access_door_commands_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "access_door_commands_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "access_door_commands" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access_door_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"door_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"pin" integer NOT NULL,
	"card_number" text,
	"valid_until" date NOT NULL,
	CONSTRAINT "access_door_members_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "access_door_members_door_member_unique" UNIQUE("door_id","member_id")
);
--> statement-breakpoint
ALTER TABLE "access_door_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access_doors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"location_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" "access_door_kind" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"open_seconds" integer DEFAULT 3 NOT NULL,
	"admit_without_class" boolean DEFAULT false NOT NULL,
	"device_serial" text,
	"device_door_number" integer DEFAULT 1 NOT NULL,
	"device_dialect" "zkteco_dialect",
	"device_log_stamp" text,
	"last_seen_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone,
	"relay_provider" "relay_provider",
	"relay_endpoint" text,
	"relay_device_id" text,
	"relay_channel" integer DEFAULT 0 NOT NULL,
	"relay_secret_sealed" text,
	CONSTRAINT "access_doors_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "access_doors_box_id_name_unique" UNIQUE("box_id","name"),
	CONSTRAINT "access_doors_open_seconds_range" CHECK ("access_doors"."open_seconds" between 1 and 30),
	CONSTRAINT "access_doors_door_number_range" CHECK ("access_doors"."device_door_number" between 1 and 4),
	CONSTRAINT "access_doors_relay_channel_range" CHECK ("access_doors"."relay_channel" between 0 and 3),
	CONSTRAINT "access_doors_kind_fields" CHECK (("access_doors"."kind" = 'zkteco' and "access_doors"."device_serial" is not null) or ("access_doors"."kind" = 'relay' and "access_doors"."relay_provider" is not null and "access_doors"."relay_endpoint" is not null))
);
--> statement-breakpoint
ALTER TABLE "access_doors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"door_id" uuid NOT NULL,
	"member_id" uuid,
	"direction" "access_direction" NOT NULL,
	"granted" boolean NOT NULL,
	"source" "access_event_source" NOT NULL,
	"reason" text,
	"card_number" text,
	"device_event_key" text,
	"user_id" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "access_events_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "access_events_door_device_key_unique" UNIQUE("door_id","device_event_key")
);
--> statement-breakpoint
ALTER TABLE "access_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "access_credentials" ADD CONSTRAINT "access_credentials_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_credentials" ADD CONSTRAINT "access_credentials_member_fk" FOREIGN KEY ("box_id","member_id") REFERENCES "public"."members"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_door_commands" ADD CONSTRAINT "access_door_commands_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_door_commands" ADD CONSTRAINT "access_door_commands_door_fk" FOREIGN KEY ("box_id","door_id") REFERENCES "public"."access_doors"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_door_members" ADD CONSTRAINT "access_door_members_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_door_members" ADD CONSTRAINT "access_door_members_door_fk" FOREIGN KEY ("box_id","door_id") REFERENCES "public"."access_doors"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_door_members" ADD CONSTRAINT "access_door_members_member_fk" FOREIGN KEY ("box_id","member_id") REFERENCES "public"."members"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_doors" ADD CONSTRAINT "access_doors_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_doors" ADD CONSTRAINT "access_doors_location_fk" FOREIGN KEY ("box_id","location_id") REFERENCES "public"."locations"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_door_fk" FOREIGN KEY ("box_id","door_id") REFERENCES "public"."access_doors"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_events" ADD CONSTRAINT "access_events_member_fk" FOREIGN KEY ("box_id","member_id") REFERENCES "public"."members"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_door_commands_door_status_idx" ON "access_door_commands" USING btree ("door_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "access_doors_device_serial_unique" ON "access_doors" USING btree ("device_serial") WHERE "access_doors"."device_serial" is not null;--> statement-breakpoint
CREATE INDEX "access_events_box_occurred_idx" ON "access_events" USING btree ("box_id","occurred_at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "access_credentials" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("access_credentials"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("access_credentials"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "access_door_commands" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("access_door_commands"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("access_door_commands"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "access_door_members" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("access_door_members"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("access_door_members"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "access_doors" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("access_doors"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("access_doors"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "access_events" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("access_events"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("access_events"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);