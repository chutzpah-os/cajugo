CREATE TYPE "public"."vehicle_type" AS ENUM('carro', 'suv', 'moto', 'scooter', 'picape', 'minivan', 'van', 'onibus', 'caminhao', 'quadriciclo', 'triciclo', 'bicicleta-eletrica', 'maquinas', 'motorhome', 'carretas');--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "type" "vehicle_type" DEFAULT 'carro' NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "displacement_cc" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "starter" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "axles" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "traction" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "load_capacity_kg" integer;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "passengers" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "hours_used" integer;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "power_hp" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "machine_category" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "seats" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "beds" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "body_make" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "range_km" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "motor_w" smallint;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "wheel_size" smallint;--> statement-breakpoint
CREATE INDEX "vehicles_status_type_rank" ON "vehicles" USING btree ("status","type","rank_score" DESC NULLS LAST,"id");