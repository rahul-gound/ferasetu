// =============================================================================
// FeraSetu AI — Free & Low-Cost OpenAI-Compatible Gateway Clients
// 1. GrexLabs (https://www.grexlabs.in/api/v1/chat/completions)
//    - Keyless free tier: 'auto:free' (no API key required)
//    - Flagship tier (when GREX_API_KEY is set): 'deepseek-v4-pro'
// 2. Cheaper Inference (https://api.cheaperinference.com/v1/chat/completions)
//    - Model: 'nemotron-3.5-lightning-free'
// 3. Vaaya AI (https://vaaya.ai/api/llm/v1/chat/completions)
//    - Model: 'vaaya/free' (requires VAAYA_API_KEY)
// Strictly server-side: API keys and private endpoints never leak to clients.
// =============================================================================

export class FreeGatewayError extends Error {
  constructor(message, provider, statusCode = 500) {
    super(message);
    this.name = 'FreeGatewayError';
    this.provider = provider;
    this.statusCode = statusCode;
  }
}

function isFreeModelId(model = '') {
  const s = String(model || '');
  return s.includes(':free') || s.endsWith('-free') || s.endsWith('/free') || s === 'auto:free';
}

function stripThinkingTags(text = '') {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function estimateTokensFromText(text = '') {
  const len = String(text || '').length;
  return Math.max(1, Math.round(len / 4));
}

function extractUsage(data, messages, content) {
  const promptTokens = Number(data?.usage?.prompt_tokens) || estimateTokensFromText(JSON.stringify(messages));
  const completionTokens = Number(data?.usage?.completion_tokens) || estimateTokensFromText(content);
  return {
    promptTokens: Math.max(1, Math.round(promptTokens)),
    completionTokens: Math.max(1, Math.round(completionTokens)),
  };
}

/**
 * Call an OpenAI-compatible chat completion endpoint safely.
 */
async function callOpenAiCompatible({
  provider,
  endpoint,
  model,
  apiKey = '',
  messages,
  requestId,
  timeoutMs = 20000,
  maxTokens = 1024,
  temperature = 0.45,
}) {
  const startMs = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'User-Agent': 'FeraSetu-Worker/1.0',
    'X-Request-ID': requestId,
  };
  if (apiKey && String(apiKey).trim().length > 0) {
    headers['Authorization'] = `Bearer ${String(apiKey).trim()}`;
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      const snippet = errBody ? `: ${errBody.slice(0, 200)}` : '';
      throw new FreeGatewayError(`${provider} returned HTTP ${response.status}${snippet}`, provider, response.status);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content || data?.content || '';
    const content = stripThinkingTags(rawContent);

    if (!content) {
      throw new FreeGatewayError(`${provider} returned empty response`, provider, 502);
    }

    const { promptTokens, completionTokens } = extractUsage(data, messages, content);
    const isFreeModel = isFreeModelId(model);

    return {
      content,
      promptTokens,
      completionTokens,
      latencyMs: Date.now() - startMs,
      model: data?.model || model,
      provider,
      isFreeTier: isFreeModel,
      fallbackUsed: false,
    };
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof FreeGatewayError) throw err;
    if (err?.name === 'AbortError') {
      throw new FreeGatewayError(`${provider} timed out after ${timeoutMs}ms`, provider, 504);
    }
    throw new FreeGatewayError(`${provider} request failed: ${err?.message || 'Network error'}`, provider, 503);
  }
}

/**
 * Call GrexLabs unified gateway.
 * Keyless models ('auto:free' and '*:free') require no API key.
 * Flagship models ('deepseek-v4-pro', etc.) require GREX_API_KEY.
 */
export async function callGrexLabs({
  messages,
  config,
  requestId,
  model,
  maxTokens = 1024,
  temperature = 0.45,
}) {
  const grexCfg = config?.grexLabs || {};
  const apiKey = grexCfg.apiKey || '';
  const selectedModel = model || (apiKey ? grexCfg.reasoningModel : grexCfg.freeModel) || 'auto:free';
  const requiresKey = !String(selectedModel).includes(':free') && selectedModel !== 'auto:free';

  if (requiresKey && !apiKey) {
    throw new FreeGatewayError('GrexLabs paid model requires GREX_API_KEY', 'grexlabs', 401);
  }

  return callOpenAiCompatible({
    provider: 'grexlabs',
    endpoint: grexCfg.endpoint || 'https://www.grexlabs.in/api/v1/chat/completions',
    model: selectedModel,
    apiKey: requiresKey ? apiKey : '',
    messages,
    requestId,
    timeoutMs: grexCfg.timeoutMs || 20000,
    maxTokens,
    temperature,
  });
}

/**
 * Call Cheaper Inference gateway.
 * Defaults to 'nemotron-3.5-lightning-free' (supports optional CHEAPER_INFERENCE_API_KEY).
 */
export async function callCheaperInference({
  messages,
  config,
  requestId,
  model,
  maxTokens = 1024,
  temperature = 0.45,
}) {
  const ciCfg = config?.cheaperInference || {};
  const selectedModel = model || ciCfg.model || 'nemotron-3.5-lightning-free';

  return callOpenAiCompatible({
    provider: 'cheaper_inference',
    endpoint: ciCfg.endpoint || 'https://api.cheaperinference.com/v1/chat/completions',
    model: selectedModel,
    apiKey: ciCfg.apiKey || '',
    messages,
    requestId,
    timeoutMs: ciCfg.timeoutMs || 20000,
    maxTokens,
    temperature,
  });
}

/**
 * Call Vaaya AI OpenAI-compatible gateway.
 * Model defaults to 'vaaya/free' and requires VAAYA_API_KEY.
 */
export async function callVaaya({
  messages,
  config,
  requestId,
  model,
  maxTokens = 1024,
  temperature = 0.45,
}) {
  const vaayaCfg = config?.vaaya || {};
  const apiKey = vaayaCfg.apiKey ? String(vaayaCfg.apiKey).trim() : '';
  if (!apiKey) {
    throw new FreeGatewayError('Vaaya AI requires VAAYA_API_KEY', 'vaaya', 401);
  }

  const selectedModel = model || vaayaCfg.model || 'vaaya/free';

  return callOpenAiCompatible({
    provider: 'vaaya',
    endpoint: vaayaCfg.endpoint || 'https://vaaya.ai/api/llm/v1/chat/completions',
    model: selectedModel,
    apiKey,
    messages,
    requestId,
    timeoutMs: vaayaCfg.timeoutMs || 20000,
    maxTokens,
    temperature,
  });
}

/**
 * Smart free-first gateway chain routed by task complexity:
 * - Complex / analytical queries: GrexLabs DeepSeek V4 Pro (if key set) -> Cheaper Inference nemotron-3.5-lightning-free -> GrexLabs auto:free -> Vaaya AI vaaya/free (if VAAYA_API_KEY set)
 * - Simple / standard queries: GrexLabs auto:free (keyless!) -> Cheaper Inference nemotron-3.5-lightning-free -> Vaaya AI vaaya/free (if VAAYA_API_KEY set)
 *
 * Returns null if all free/cheap gateways fail so caller can fall back to primary Fera AI cluster.
 */
export async function tryFreeGatewayChain({
  messages,
  config,
  requestId,
  complexity = 'simple',
  maxTokens = 1024,
  temperature = 0.45,
}) {
  const grexCfg = config?.grexLabs || {};
  const ciCfg = config?.cheaperInference || {};
  const vaayaCfg = config?.vaaya || {};
  const attempts = [];

  const hasCiKey = Boolean(ciCfg.apiKey && String(ciCfg.apiKey).trim().length > 0);
  const hasVaayaKey = Boolean(vaayaCfg.apiKey && String(vaayaCfg.apiKey).trim().length > 0);

  if (grexCfg.enabled !== false) {
    const reasoningModel = grexCfg.reasoningModel || 'deepseek/deepseek-v4:free';
    const freeModel = grexCfg.freeModel || 'auto:free';

    // Keyless free reasoning models (e.g. deepseek/deepseek-v4:free) work with zero GREX_API_KEY
    if (complexity === 'complex' && (grexCfg.apiKey || isFreeModelId(reasoningModel))) {
      attempts.push({
        label: `grexlabs:${reasoningModel}`,
        fn: () => callGrexLabs({
          messages,
          config,
          requestId,
          model: reasoningModel,
          maxTokens: Math.max(maxTokens, 1536),
          temperature,
        }),
      });
    } else if (complexity === 'complex' && ciCfg.enabled !== false && hasCiKey) {
      // Nemotron 3.5 Lightning requires an active CHEAPER_INFERENCE_API_KEY
      attempts.push({
        label: 'cheaper_inference:nemotron-3.5-lightning-free',
        fn: () => callCheaperInference({
          messages,
          config,
          requestId,
          model: ciCfg.model || 'nemotron-3.5-lightning-free',
          maxTokens: Math.max(maxTokens, 1280),
          temperature,
        }),
      });
    }

    // Keyless GrexLabs auto:free (verified live with zero API key!)
    if (!attempts.some((a) => a.label === `grexlabs:${freeModel}`)) {
      attempts.push({
        label: `grexlabs:${freeModel}`,
        fn: () => callGrexLabs({
          messages,
          config,
          requestId,
          model: freeModel,
          maxTokens,
          temperature,
        }),
      });
    }
  }

  // Secondary gateway: Cheaper Inference (only attempt when API key is configured)
  if (ciCfg.enabled !== false && hasCiKey && !attempts.some((a) => a.label.startsWith('cheaper_inference'))) {
    attempts.push({
      label: 'cheaper_inference:nemotron-3.5-lightning-free',
      fn: () => callCheaperInference({
        messages,
        config,
        requestId,
        model: ciCfg.model || 'nemotron-3.5-lightning-free',
        maxTokens,
        temperature,
      }),
    });
  }

  // Fallback gateway: Vaaya AI (requires VAAYA_API_KEY)
  if (vaayaCfg.enabled !== false && hasVaayaKey && !attempts.some((a) => a.label.startsWith('vaaya'))) {
    const vaayaModel = vaayaCfg.model || 'vaaya/free';
    attempts.push({
      label: `vaaya:${vaayaModel}`,
      fn: () => callVaaya({
        messages,
        config,
        requestId,
        model: vaayaModel,
        maxTokens,
        temperature,
      }),
    });
  }

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const result = await attempt.fn();
      return {
        ...result,
        fallbackUsed: i > 0,
      };
    } catch (err) {
      console.warn(`[fera-router] Gateway ${attempt.label} unavailable (${err?.statusCode || 'ERR'}): ${err?.message}`);
    }
  }

  return null;
}
