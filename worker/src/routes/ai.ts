import { Hono } from 'hono';
import { z } from 'zod';
import { type AppEnv, requireMerchant } from '../types.ts';

export const aiRouter = new Hono<AppEnv>();

export const AiChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(8000),
  language: z.string().max(16).default('en'),
  mode: z.enum(['storefront', 'operations', 'copy']).optional(),
  conversation_id: z.string().max(120).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(8000),
      })
    )
    .max(30)
    .optional(),
});

// Strict backend isolation: never expose AI_ENDPOINT or API_AI to clients.
aiRouter.post('/chat', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const rawBody = await c.req.json().catch(() => null);
  const parsed = AiChatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid FeraSetu AI request', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const endpoint = c.env.AI_ENDPOINT;
  const apiKey = c.env.API_AI;
  if (!endpoint || !apiKey) {
    return c.json({ error: 'FeraSetu AI is temporarily unavailable' }, 503);
  }

  const upstreamRes = await fetch(`${endpoint.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      messages: [
        {
          role: 'system',
          content:
            'You are FeraSetu AI, a concise, practical assistant for independent shopkeepers managing their online store.',
        },
        ...(parsed.data.history || []),
        { role: 'user', content: parsed.data.message },
      ],
    }),
  });

  if (!upstreamRes.ok) {
    return c.json({ error: 'FeraSetu AI could not complete your request' }, 502);
  }

  const payload = (await upstreamRes.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content ?? '';
  return c.json({ content, engine: 'ferasetu-ai' });
});
