-- Os CREATE INDEX gerados aqui foram movidos para
-- migrations/concurrent/0003_performance_indexes.sql (CONCURRENTLY, fora de
-- transação). O snapshot do drizzle-kit continua com eles, então o próximo
-- db:generate não os gera de novo.
-- Escrito à mão: normaliza emails existentes (trava só as linhas alteradas,
-- não a tabela). Precisa vir antes do VALIDATE, senão ele falha.
UPDATE "users" SET "email" = lower("email") WHERE "email" <> lower("email");--> statement-breakpoint
-- NOT VALID: instantâneo e já vale para linhas novas. As antigas são
-- conferidas pelo VALIDATE em migrations/concurrent/, sem bloquear escritas.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase" CHECK ("users"."email" = lower("users"."email")) NOT VALID;
