ALTER TYPE "public"."business_type" ADD VALUE 'gym' BEFORE 'pilates_studio';--> statement-breakpoint
ALTER TABLE "boxes" ADD COLUMN "workouts_enabled" boolean DEFAULT true NOT NULL;