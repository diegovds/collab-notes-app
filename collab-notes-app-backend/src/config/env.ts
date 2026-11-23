import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().default(3333),
  DATABASE_URL: z.string(),
  JWT_SECRET_KEY: z.string().min(32),
  BASE_URL: z.url(),
  WEB_URL: z.url(), // origem do front, usada no CORS
})

export const env = envSchema.parse(process.env)
