// =============================================================================
// FeraSetu AI — Centralized Model Provider Configuration
// Source of truth for endpoints, models, timeouts, retries, and defaults.
// Never hardcode API keys. Secrets must come from environment variables.
// =============================================================================

export const ROUTER_DEFAULTS = {
  defaultMarket: 'IN',
  supportedMarkets: ['IN', 'US', 'EU'],
  defaultReasoningModel: 'glm53Flash',
  defaultLanguage: 'en',
  maxMessageLength: 4000,
  maxConversationHistory: 10,
  maxRetries: 2,
  baseRetryDelayMs: 500,
};

export const TIMEOUTS = {
  reasoningMs: 30000,
  translationMs: 10000,
  healthCheckMs: 5000,
};

/**
 * Helper to normalize chat completions endpoint for OpenAI-compatible services.
 * Returns '' when empty (deprecated ai.fera-search.tech default removed).
 */
export function normalizeChatEndpoint(endpoint = '') {
  const trimmed = String(endpoint || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.endsWith('/chat/completions')) return trimmed;
  if (trimmed.endsWith('/v1')) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

/**
 * Resolve provider configuration using Cloudflare Worker env bindings or process.env.
 * Active gateways: GrexLabs, Cheaper Inference, and Vaaya AI.
 * Custom OpenAI-compatible override is used only when AI_ENDPOINT / FERA_AI_ENDPOINT is explicitly set.
 * @param {Record<string, any>} env
 */
export function getProviderConfig(env = {}) {
  // Optional custom OpenAI-compatible endpoint override (no default; deprecated ai.fera-search.tech removed)
  const rawAiEndpoint = env.AI_ENDPOINT || env.ai_endpoint || env.AI_API_BASEURL || env.ai_api_baseurl || env.AI_BASE_URL || env.ai_base_url || env.FERA_AI_ENDPOINT || env.FERA_AI_BASE_URL || env.MODAL_GLM_ENDPOINT || env.GLM_MODAL_URL || '';
  const chatCompletionsEndpoint = normalizeChatEndpoint(rawAiEndpoint);
  const aiApiKey = env.API_AI || env.api_ai || env.AI_API_KEY || env.ai_api_key || env.FERA_AI_API_KEY || env.FERA_AI_KEY || env.OPENAI_API_KEY || env.MODAL_API_KEY || env.GLM_MODAL_API_KEY || '';
  const aiModel = env.FERA_AI_MODEL || env.AI_MODEL || env.ai_model || env.MODAL_GLM_MODEL || env.GLM_MODEL_NAME || 'glm-5.3-flash';

  const feraAiConfig = {
    provider: 'fera_ai',
    baseUrl: String(rawAiEndpoint || '').trim().replace(/\/+$/, ''),
    endpoint: chatCompletionsEndpoint,
    apiKey: aiApiKey,
    model: aiModel,
    timeoutMs: TIMEOUTS.reasoningMs,
    maxTokens: 2048,
    temperature: 0.45,
    isOpenAiCompatible: true,
  };

  const grexEndpoint = normalizeChatEndpoint(env.GREX_LABS_ENDPOINT || env.GREX_ENDPOINT || 'https://www.grexlabs.in/api/v1');
  const grexApiKey = env.GREX_API_KEY || env.GREX_LABS_API_KEY || '';
  const grexFreeModel = env.GREX_FREE_MODEL || 'auto:free';
  const grexReasoningModel = env.GREX_REASONING_MODEL || 'deepseek/deepseek-v4:free';

  const cheaperInferenceEndpoint = normalizeChatEndpoint(env.CHEAPER_INFERENCE_ENDPOINT || 'https://api.cheaperinference.com/v1');
  const cheaperInferenceApiKey = env.CHEAPER_INFERENCE_API_KEY || env.CHEAPERINFERENCE_API_KEY || '';
  const cheaperInferenceModel = env.CHEAPER_INFERENCE_MODEL || 'nemotron-3.5-lightning-free';

  const vaayaEndpoint = normalizeChatEndpoint(env.VAAYA_ENDPOINT || env.VAAYA_API_ENDPOINT || 'https://vaaya.ai/api/llm/v1/chat/completions');
  const vaayaApiKey = env.VAAYA_API_KEY || env.VAAYA_KEY || '';
  const vaayaModel = env.VAAYA_MODEL || 'vaaya/free';

  return {
    feraAi: feraAiConfig,
    // Backwards-compatible alias for existing callers/strategies
    modal: {
      ...feraAiConfig,
      provider: 'fera_ai',
    },
    grexLabs: {
      provider: 'grexlabs',
      enabled: env.GREX_LABS_ENABLED !== 'false',
      endpoint: grexEndpoint,
      apiKey: grexApiKey,
      freeModel: grexFreeModel,
      reasoningModel: grexReasoningModel,
      timeoutMs: Number(env.GREX_TIMEOUT_MS) || 20000,
    },
    cheaperInference: {
      provider: 'cheaper_inference',
      enabled: env.CHEAPER_INFERENCE_ENABLED !== 'false',
      endpoint: cheaperInferenceEndpoint,
      apiKey: cheaperInferenceApiKey,
      model: cheaperInferenceModel,
      timeoutMs: Number(env.CHEAPER_INFERENCE_TIMEOUT_MS) || 20000,
    },
    vaaya: {
      provider: 'vaaya',
      enabled: env.VAAYA_ENABLED !== 'false',
      endpoint: vaayaEndpoint,
      apiKey: vaayaApiKey,
      model: vaayaModel,
      timeoutMs: Number(env.VAAYA_TIMEOUT_MS) || 20000,
    },
    sarvamTranslate: {
      provider: 'sarvam',
      model: env.SARVAM_TRANSLATE_MODEL || 'mayura:v1',
      endpoint: env.SARVAM_TRANSLATE_URL || 'https://api.sarvam.ai/translate',
      apiKey: env.SARVAM_API_KEY || '',
      timeoutMs: TIMEOUTS.translationMs,
      mode: 'formal',
    },
    fallback: {
      enabled: env.AI_FALLBACK_ENABLED !== 'false',
      provider: env.AI_FALLBACK_PROVIDER || 'sarvam-completion',
      model: env.AI_FALLBACK_MODEL || 'sarvam-m',
      sarvamApiKey: env.SARVAM_API_KEY || '',
    }
  };
}
