CREATE TYPE "public"."progress_measure" AS ENUM('load', 'reps', 'duration', 'time', 'level');--> statement-breakpoint
CREATE TABLE "progress_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"exercise_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"performed_on" date NOT NULL,
	"load_grams" integer,
	"reps" integer,
	"seconds" integer,
	"level" smallint,
	"notes" text,
	"logged_by_user_id" uuid,
	CONSTRAINT "progress_entries_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "progress_entries_has_value" CHECK ("progress_entries"."load_grams" is not null or "progress_entries"."reps" is not null or "progress_entries"."seconds" is not null or "progress_entries"."level" is not null)
);
--> statement-breakpoint
ALTER TABLE "progress_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "progress_exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"box_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"program_id" uuid,
	"measure" "progress_measure" NOT NULL,
	"levels" text[] DEFAULT '{}'::text[] NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "progress_exercises_box_id_id_unique" UNIQUE("box_id","id"),
	CONSTRAINT "progress_exercises_levels" CHECK (("progress_exercises"."measure" = 'level') = (cardinality("progress_exercises"."levels") >= 2))
);
--> statement-breakpoint
ALTER TABLE "progress_exercises" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "boxes" ADD COLUMN "progress_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "progress_entries" ADD CONSTRAINT "progress_entries_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_entries" ADD CONSTRAINT "progress_entries_exercise_fk" FOREIGN KEY ("box_id","exercise_id") REFERENCES "public"."progress_exercises"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_entries" ADD CONSTRAINT "progress_entries_member_fk" FOREIGN KEY ("box_id","member_id") REFERENCES "public"."members"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_entries" ADD CONSTRAINT "progress_entries_logged_by_fk" FOREIGN KEY ("box_id","logged_by_user_id") REFERENCES "public"."box_users"("box_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_exercises" ADD CONSTRAINT "progress_exercises_box_id_boxes_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."boxes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_exercises" ADD CONSTRAINT "progress_exercises_program_fk" FOREIGN KEY ("box_id","program_id") REFERENCES "public"."programs"("box_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "progress_entries_box_member_exercise_idx" ON "progress_entries" USING btree ("box_id","member_id","exercise_id");--> statement-breakpoint
CREATE INDEX "progress_exercises_box_id_idx" ON "progress_exercises" USING btree ("box_id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "progress_entries" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("progress_entries"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("progress_entries"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "progress_exercises" AS PERMISSIVE FOR ALL TO "guaranix_app" USING ("progress_exercises"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid) WITH CHECK ("progress_exercises"."box_id" = nullif(current_setting('app.box_id', true), '')::uuid);