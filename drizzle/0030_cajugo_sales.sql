CREATE TYPE "public"."lead_event_kind" AS ENUM('stage', 'note', 'assign');--> statement-breakpoint
ALTER TYPE "public"."lead_status" ADD VALUE 'qualified';--> statement-breakpoint
ALTER TYPE "public"."sale_attribution" ADD VALUE 'cajugo';--> statement-breakpoint
ALTER TYPE "public"."user_role" ADD VALUE 'sales';--> statement-breakpoint
CREATE TABLE "lead_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"lead_id" uuid NOT NULL,
	"author_id" uuid,
	"kind" "lead_event_kind" NOT NULL,
	"stage" "lead_status",
	"body" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lead_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" DROP CONSTRAINT "profiles_team_roles_separate";--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "assigned_to" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "assigned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "lost_reason" text;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "account_manager_id" uuid;--> statement-breakpoint
ALTER TABLE "lead_events" ADD CONSTRAINT "lead_events_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_events" ADD CONSTRAINT "lead_events_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lead_events_lead_created" ON "lead_events" USING btree ("lead_id","created_at");--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_to_profiles_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_account_manager_id_profiles_id_fk" FOREIGN KEY ("account_manager_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_assigned_status" ON "leads" USING btree ("assigned_to","status");--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_team_roles_separate" CHECK (not ("profiles"."roles"::text[] && array['admin','support','sales'] and "profiles"."roles"::text[] && array['store_owner','store_staff','seller','referrer']));