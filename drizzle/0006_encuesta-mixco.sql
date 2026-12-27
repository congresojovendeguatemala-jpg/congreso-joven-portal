CREATE TABLE "survey_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"month" text NOT NULL,
	"email_hash" text NOT NULL,
	"phone_hash" text NOT NULL,
	"name_enc" text,
	"email_enc" text,
	"phone_enc" text,
	"sector_enc" text,
	"zone" integer,
	"invites" boolean DEFAULT false NOT NULL,
	"network" boolean DEFAULT false NOT NULL,
	"notice_version" text NOT NULL,
	CONSTRAINT "survey_contacts_email_hash_unique" UNIQUE("email_hash")
);
--> statement-breakpoint
CREATE TABLE "survey_data_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"email_enc" text NOT NULL,
	"message_enc" text,
	"status" text DEFAULT 'pendiente' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "survey_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"last_step" integer DEFAULT 0 NOT NULL,
	"completed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "survey_rate" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "survey_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"zone" integer NOT NULL,
	"neighborhood" text NOT NULL,
	"age_band" text NOT NULL,
	"answers" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "survey_texts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"body" text NOT NULL,
	"day" date NOT NULL,
	"zone" integer NOT NULL,
	"age_band" text NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX "survey_contacts_phone_idx" ON "survey_contacts" USING btree ("phone_hash");--> statement-breakpoint
CREATE INDEX "survey_contacts_month_idx" ON "survey_contacts" USING btree ("month");--> statement-breakpoint
CREATE INDEX "survey_responses_zone_idx" ON "survey_responses" USING btree ("zone","neighborhood");--> statement-breakpoint
CREATE INDEX "survey_responses_day_idx" ON "survey_responses" USING btree ("day");--> statement-breakpoint
CREATE INDEX "survey_texts_question_idx" ON "survey_texts" USING btree ("question","hidden");