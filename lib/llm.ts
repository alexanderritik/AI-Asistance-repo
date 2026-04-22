import 'dotenv/config'
import { config } from '../src/config'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

export async function llm(
  messages: Message[],
  systemPrompt?: string
): Promise<string> {
  if (config.AI_PROVIDER === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': config.AI_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-6',
        max_tokens: 4096,
        system: systemPrompt,
        messages,
      }),
    })
    const data = await res.json() as any
    return data.content[0].text
  }

  // openai
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.AI_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        ...messages,
      ],
    }),
  })
  const data = await res.json() as any
  return data.choices[0].message.content
}
