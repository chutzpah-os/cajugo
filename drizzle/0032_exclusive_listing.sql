CREATE TYPE "public"."employment_type" AS ENUM('clt', 'cpf', 'pj');--> statement-breakpoint
CREATE TABLE "vehicle_forecasts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"forecast_at" timestamp with time zone NOT NULL,
	"reason" text,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vehicle_forecasts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lead_events" ADD COLUMN "for_advertiser" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "employment" "employment_type";--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "contract_version" text;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "contract_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "contract_accepted_by" uuid;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "approved_by" uuid;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "rejected_reason" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "approved_by" uuid;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "rejected_reason" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "exclusive_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "sale_forecast_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vehicle_forecasts" ADD CONSTRAINT "vehicle_forecasts_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_forecasts" ADD CONSTRAINT "vehicle_forecasts_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vehicle_forecasts_vehicle" ON "vehicle_forecasts" USING btree ("vehicle_id","created_at");--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_contract_accepted_by_profiles_id_fk" FOREIGN KEY ("contract_accepted_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_approved_by_profiles_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_approved_by_profiles_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Veículos que já estavam no ar contam como aprovados; a exclusividade começa agora (025, D2).
UPDATE "vehicles" SET "approved_at" = coalesce("published_at", now()), "exclusive_until" = now() + interval '30 days' WHERE "status" IN ('published', 'hidden');
--> statement-breakpoint
-- Sem mensalidade (025, D4) e prêmio fixo do Caju Indica (026, D2).
INSERT INTO "setting_values" ("id", "key", "value", "valid_from") VALUES
  (gen_random_uuid(), 'membership_required', 'false', '2000-01-01T00:00:00Z'),
  (gen_random_uuid(), 'referral_flat_cents', '5000', '2000-01-01T00:00:00Z');
