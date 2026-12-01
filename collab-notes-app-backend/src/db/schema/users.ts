import { sql } from 'drizzle-orm'
import { check, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    password: varchar('password', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    // Fora do documento: tokens de acesso emitidos antes disso não valem
    // (trocar a senha encerra todas as sessões, inclusive as abertas em
    // outros dispositivos). Nulo: a senha nunca foi trocada
    passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
  },
  // Fora do documento: o Zod já converte para minúsculas; a restrição garante
  // que nada grave "Ana@x.com" e "ana@x.com" como contas diferentes
  (t) => [check('users_email_lowercase', sql`${t.email} = lower(${t.email})`)],
)
