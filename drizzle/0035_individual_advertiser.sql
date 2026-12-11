ALTER TABLE "stores" ADD COLUMN "document_front_public_id" text;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "document_front_format" text;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "document_back_public_id" text;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "document_back_format" text;--> statement-breakpoint
CREATE UNIQUE INDEX "stores_cpf_unique" ON "stores" USING btree ("tax_id") WHERE "stores"."tax_id_type" = 'cpf';