CREATE TYPE "public"."cajugo_commission_status" AS ENUM('to_confirm', 'contested', 'to_pay', 'paid', 'canceled');--> statement-breakpoint
CREATE TYPE "public"."commission_rule_scope" AS ENUM('default', 'price_band', 'store', 'vehicle');--> statement-breakpoint
ALTER TYPE "public"."invoice_kind" ADD VALUE 'commission';--> statement-breakpoint
CREATE TABLE "commission_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"scope" "commission_rule_scope" NOT NULL,
	"store_id" uuid,
	"vehicle_id" uuid,
	"from_price_cents" integer,
	"to_price_cents" integer,
	"pct_bps" integer NOT NULL,
	"min_cents" integer DEFAULT 0 NOT NULL,
	"max_cents" integer,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commission_rules_pct" CHECK ("commission_rules"."pct_bps" between 0 and 10000)
);
--> statement-breakpoint
ALTER TABLE "commission_rules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "cajugo_status" "cajugo_commission_status";--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "cajugo_terms" jsonb;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "cajugo_confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "cajugo_contest_note" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "commission_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "commission_terms" jsonb;--> statement-breakpoint
ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_updated_by_profiles_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "commission_rules_default" ON "commission_rules" USING btree ("scope") WHERE "commission_rules"."scope" = 'default';--> statement-breakpoint
CREATE UNIQUE INDEX "commission_rules_store" ON "commission_rules" USING btree ("store_id") WHERE "commission_rules"."scope" = 'store';--> statement-breakpoint
CREATE UNIQUE INDEX "commission_rules_vehicle" ON "commission_rules" USING btree ("vehicle_id") WHERE "commission_rules"."scope" = 'vehicle';--> statement-breakpoint
CREATE INDEX "sales_cajugo_status" ON "sales" USING btree ("cajugo_status","created_at");--> statement-breakpoint
-- Regra padrão inicial (dono, 2026-12-01: percentual com mínimo, sem teto): 2%, mínimo R$ 300.
INSERT INTO "commission_rules" ("id", "scope", "pct_bps", "min_cents", "max_cents") VALUES ('0192f1e0-0000-7000-8000-00000000c022', 'default', 200, 30000, NULL);
