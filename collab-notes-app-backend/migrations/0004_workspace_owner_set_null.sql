-- Fora do documento: owner_id só registra quem criou; excluir essa conta não
-- apaga mais o workspace (set null). NOT VALID: as linhas antigas são
-- conferidas pelo VALIDATE em migrations/concurrent/, sem bloquear escritas.
ALTER TABLE "workspaces" DROP CONSTRAINT "workspaces_owner_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "workspaces" ALTER COLUMN "owner_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action NOT VALID;