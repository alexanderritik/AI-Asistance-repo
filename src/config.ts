import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string(),
  GITHUB_TOKEN: z.string(),
  GITHUB_OWNER: z.string(),
  GITHUB_REPO: z.string(),
  AI_PROVIDER: z.enum(['openai', 'anthropic']).default('anthropic'),
  AI_API_KEY: z.string(),
})

export const config = schema.parse(process.env)
