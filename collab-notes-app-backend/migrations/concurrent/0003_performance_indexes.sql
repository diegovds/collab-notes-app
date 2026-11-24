-- Índices das FKs (revisão com a skill supabase-postgres-best-practices).
-- Rodam depois das migrations do Drizzle, fora de transação: ver
-- src/db/migrate-concurrent.ts
CREATE INDEX CONCURRENTLY IF NOT EXISTS "pages_parent_idx" ON "pages" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "pages_created_by_idx" ON "pages" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "share_links_page_idx" ON "share_links" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "share_links_created_by_idx" ON "share_links" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "workspace_members_user_idx" ON "workspace_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "workspaces_owner_idx" ON "workspaces" USING btree ("owner_id");--> statement-breakpoint
-- Par do ADD CONSTRAINT ... NOT VALID da migration 0003
ALTER TABLE "users" VALIDATE CONSTRAINT "users_email_lowercase";
