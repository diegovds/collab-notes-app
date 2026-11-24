-- Par do ADD CONSTRAINT ... NOT VALID da migration 0004
ALTER TABLE "workspaces" VALIDATE CONSTRAINT "workspaces_owner_id_users_id_fk";
