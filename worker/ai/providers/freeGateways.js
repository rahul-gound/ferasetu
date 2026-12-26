// =============================================================================
// FeraSetu AI — Free & Low-Cost OpenAI-Compatible Gateway Clients
// 1. GrexLabs (https://www.grexlabs.in/api/v1/chat/completions)
//    - Keyless free tier: 'auto:free' (no API key required)
//    - Flagship tier (when GREX_API_KEY is set): 'deepseek-v4-pro'
// 2. Cheaper Inference (https://api.cheaperinference.com/v1/chat/completions)
//    - Model: 'nemotron-3.5-lightning-free'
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
      throw new FreeGatewayError(`${provider} returned HTTP ${response.status}`, provider, response.status);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content || data?.content || '';
    const content = stripThinkingTags(rawContent);

    if (!content) {
      throw new FreeGatewayError(`${provider} returned empty response`, provider, 502);
    }

    const { promptTokens, completionTokens } = extractUsage(data, messages, content);
    const isFreeModel = String(model).includes(':free') || String(model).endsWith('-free') || model === 'auto:free';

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
 * Smart free-first gateway chain routed by task complexity:
 * - Complex / analytical queries: GrexLabs DeepSeek V4 Pro (if key set) -> Cheaper Inference nemotron-3.5-lightning-free -> GrexLabs auto:free
 * - Simple / standard queries: GrexLabs auto:free (keyless!) -> Cheaper Inference nemotron-3.5-lightning-free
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
  const attempts = [];

  const hasCiKey = Boolean(ciCfg.apiKey && String(ciCfg.apiKey).trim().length > 0);

  if (grexCfg.enabled !== false) {
    if (complexity === 'complex' && grexCfg.apiKey) {
      attempts.push({
        label: 'grexlabs:deepseek-v4',
        fn: () => callGrexLabs({
          messages,
          config,
          requestId,
          model: grexCfg.reasoningModel || 'deepseek-v4-pro',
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
    attempts.push({
      label: 'grexlabs:auto:free',
      fn: () => callGrexLabs({
        messages,
        config,
        requestId,
        model: grexCfg.freeModel || 'auto:free',
        maxTokens,
        temperature,
      }),
    });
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
