// =============================================================================
// FeraSetu AI — Model & Translation Capability Registry
// Explicitly documents reasoning languages, input/output translation directions,
// token costs, and tool calling capabilities.
// =============================================================================

export const REASONING_MODELS = {
  // Optional custom OpenAI-compatible override (set via AI_ENDPOINT + API_AI env vars)
  feraAi: {
    id: 'glm-5.3-flash',
    provider: 'fera_ai',
    endpoint: '',
    isOpenAiCompatible: true,
    reasoningLanguages: ['en'],
    supportsToolCalling: true,
    supportsStreaming: true,
    maxContextTokens: 128000,
    maxOutputTokens: 4096,
    pricingUsdPer1kTokens: {
      input: 0.0001,
      output: 0.0002,
    },
  },
  glm53Flash: {
    id: 'glm-5.3-flash',
    provider: 'fera_ai',
    endpoint: '',
    isOpenAiCompatible: true,
    reasoningLanguages: ['en'],
    supportsToolCalling: true,
    supportsStreaming: true,
    maxContextTokens: 128000,
    maxOutputTokens: 4096,
    pricingUsdPer1kTokens: {
      input: 0.0001,
      output: 0.0002,
    },
  },
  sarvamFallback: {
    id: 'sarvam-m',
    provider: 'sarvam',
    reasoningLanguages: ['en', 'hi', 'bn', 'gu', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
    supportsToolCalling: false,
    supportsStreaming: false,
    maxContextTokens: 8192,
    maxOutputTokens: 2048,
    pricingUsdPer1kTokens: {
      input: 0.0003,
      output: 0.0006,
    },
  },
  // GrexLabs keyless free router — billed to credits using official Together AI DeepSeek Flash ref pricing
  grexAutoFree: {
    id: 'auto:free',
    provider: 'grexlabs',
    endpoint: 'https://www.grexlabs.in/api/v1',
    isOpenAiCompatible: true,
    isFreeTier: true,
    reasoningLanguages: ['en', 'hi'],
    supportsToolCalling: true,
    supportsStreaming: true,
    maxContextTokens: 128000,
    maxOutputTokens: 4096,
    pricingUsdPer1kTokens: {
      input: 0.0003,  // Together AI DeepSeek V4.1 Flash ref: $0.30 / 1M input
      output: 0.0012, // Together AI DeepSeek V4.1 Flash ref: $1.20 / 1M output
    },
    officialPricingSource: 'together_ai',
    officialModelRef: 'deepseek-v4.1-flash',
  },
  // GrexLabs flagship DeepSeek V4 Pro — billed using official Together AI DeepSeek V4 Pro ref pricing
  grexDeepSeekV4Pro: {
    id: 'deepseek-v4-pro',
    provider: 'grexlabs',
    endpoint: 'https://www.grexlabs.in/api/v1',
    isOpenAiCompatible: true,
    isFreeTier: false,
    reasoningLanguages: ['en', 'hi'],
    supportsToolCalling: true,
    supportsStreaming: true,
    maxContextTokens: 128000,
    maxOutputTokens: 8192,
    pricingUsdPer1kTokens: {
      input: 0.00132, // Together AI DeepSeek V4 Pro ref: $1.32 / 1M input
      output: 0.00396, // Together AI DeepSeek V4 Pro ref: $3.96 / 1M output
    },
    officialPricingSource: 'together_ai',
    officialModelRef: 'deepseek-v4-pro',
  },
  // Cheaper Inference Nemotron 3.5 Lightning Free — billed using official Together AI Nemotron 3.5 ref pricing
  nemotron35LightningFree: {
    id: 'nemotron-3.5-lightning-free',
    provider: 'cheaper_inference',
    endpoint: 'https://api.cheaperinference.com/v1',
    isOpenAiCompatible: true,
    isFreeTier: true,
    reasoningLanguages: ['en', 'hi'],
    supportsToolCalling: true,
    supportsStreaming: true,
    maxContextTokens: 1000000,
    maxOutputTokens: 8192,
    pricingUsdPer1kTokens: {
      input: 0.00015, // Together AI Nemotron 3.5 ref: $0.15 / 1M input
      output: 0.0005, // Together AI Nemotron 3.5 ref: $0.50 / 1M output
    },
    officialPricingSource: 'together_ai',
    officialModelRef: 'nvidia/nemotron-3.5-super',
  },
  // Vaaya AI free fallback (requires VAAYA_API_KEY) — billed using official Together AI DeepSeek Flash ref pricing
  vaayaFree: {
    id: 'vaaya/free',
    provider: 'vaaya',
    endpoint: 'https://vaaya.ai/api/llm/v1/chat/completions',
    isOpenAiCompatible: true,
    isFreeTier: true,
    reasoningLanguages: ['en', 'hi'],
    supportsToolCalling: true,
    supportsStreaming: true,
    maxContextTokens: 128000,
    maxOutputTokens: 4096,
    pricingUsdPer1kTokens: {
      input: 0.0003,  // Together AI DeepSeek V4.1 Flash ref: $0.30 / 1M input
      output: 0.0012, // Together AI DeepSeek V4.1 Flash ref: $1.20 / 1M output
    },
    officialPricingSource: 'together_ai',
    officialModelRef: 'deepseek-v4.1-flash',
  },
};

/**
 * Official API reference pricing benchmark (Together AI USD per 1M tokens).
 * Used to deduct fair AI credits even when requests run through free/cheap gateways.
 */
export const OFFICIAL_API_PRICING_PER_1M_USD = {
  'deepseek-v4-pro': { input: 1.32, output: 3.96, source: 'together_ai', refModel: 'deepseek-v4-pro' },
  'deepseek-v4': { input: 1.32, output: 3.96, source: 'together_ai', refModel: 'deepseek-v4-pro' },
  'deepseek-v4.1-flash': { input: 0.30, output: 1.20, source: 'together_ai', refModel: 'deepseek-v4.1-flash' },
  'auto:free': { input: 0.30, output: 1.20, source: 'together_ai', refModel: 'deepseek-v4.1-flash' },
  'vaaya/free': { input: 0.30, output: 1.20, source: 'together_ai', refModel: 'deepseek-v4.1-flash' },
  'nemotron-3.5-lightning-free': { input: 0.15, output: 0.50, source: 'together_ai', refModel: 'nvidia/nemotron-3.5-super' },
  'nemotron-3.5-lightning': { input: 0.15, output: 0.50, source: 'together_ai', refModel: 'nvidia/nemotron-3.5-super' },
  'nemotron': { input: 0.15, output: 0.50, source: 'together_ai', refModel: 'nvidia/nemotron-3.5-super' },
  'glm-5.3-flash': { input: 0.10, output: 0.20, source: 'fera_ai_ref', refModel: 'glm-5.3-flash' },
  'sarvam-m': { input: 0.30, output: 0.60, source: 'sarvam_ref', refModel: 'sarvam-m' },
};

/**
 * Translation capability registry.
 * Explicitly separates:
 * 1. supportedIndianLanguages (canonical short codes)
 * 2. supportedInputLanguages (BCP-47 codes supported as translation source)
 * 3. supportedOutputLanguages (BCP-47 codes supported as translation target)
 *
 * Configured according to the Sarvam Translate API (mayura:v1 / sarvam-translate:v1).
 */
export const TRANSLATION_CAPABILITIES = {
  sarvamTranslate: {
    provider: 'sarvam',
    model: 'mayura:v1',
    type: 'bidirectional',
    maxCharactersPerRequest: 1000,
    pricingUsdPer1kChars: 0.005,
    // Canonical 2-letter / ISO language keys recognised across FeraSetu
    supportedIndianLanguages: [
      'hi', 'bn', 'gu', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te', 'ur',
      'as', 'brx', 'doi', 'gom', 'ks', 'mai', 'mni', 'ne', 'sa', 'sat', 'sd'
    ],
    // Explicit list of source language codes supported by the active translate model
    supportedInputLanguages: [
      'en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
      'as-IN', 'brx-IN', 'doi-IN', 'gom-IN', 'ks-IN', 'mai-IN', 'mni-IN', 'ne-IN', 'sa-IN', 'sat-IN', 'sd-IN', 'ur-IN'
    ],
    // Explicit list of target language codes supported by the active translate model
    supportedOutputLanguages: [
      'en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
      'as-IN', 'brx-IN', 'doi-IN', 'gom-IN', 'ks-IN', 'mai-IN', 'mni-IN', 'ne-IN', 'sa-IN', 'sat-IN', 'sd-IN', 'ur-IN'
    ],
  },
};

/**
 * Mapping from short language code or alias to Sarvam BCP-47 locale.
 */
export const LANGUAGE_CODE_MAP = {
  hi: 'hi-IN',
  hindi: 'hi-IN',
  en: 'en-IN',
  english: 'en-IN',
  gu: 'gu-IN',
  gujarati: 'gu-IN',
  mr: 'mr-IN',
  marathi: 'mr-IN',
  bn: 'bn-IN',
  bengali: 'bn-IN',
  kn: 'kn-IN',
  kannada: 'kn-IN',
  ta: 'ta-IN',
  tamil: 'ta-IN',
  te: 'te-IN',
  telugu: 'te-IN',
  ml: 'ml-IN',
  malayalam: 'ml-IN',
  pa: 'pa-IN',
  punjabi: 'pa-IN',
  or: 'od-IN',
  od: 'od-IN',
  odia: 'od-IN',
  ur: 'ur-IN',
  urdu: 'ur-IN',
  as: 'as-IN',
  assamese: 'as-IN',
  brx: 'brx-IN',
  doi: 'doi-IN',
  gom: 'gom-IN',
  ks: 'ks-IN',
  mai: 'mai-IN',
  mni: 'mni-IN',
  ne: 'ne-IN',
  nepali: 'ne-IN',
  sa: 'sa-IN',
  sanskrit: 'sa-IN',
  sat: 'sat-IN',
  sd: 'sd-IN',
};

/**
 * Reverse mapping from BCP-47 to short language code.
 */
export const BCP47_TO_SHORT = {
  'hi-IN': 'hi',
  'en-IN': 'en',
  'gu-IN': 'gu',
  'mr-IN': 'mr',
  'bn-IN': 'bn',
  'kn-IN': 'kn',
  'ta-IN': 'ta',
  'te-IN': 'te',
  'ml-IN': 'ml',
  'pa-IN': 'pa',
  'od-IN': 'or',
  'ur-IN': 'ur',
  'as-IN': 'as',
  'brx-IN': 'brx',
  'doi-IN': 'doi',
  'gom-IN': 'gom',
  'ks-IN': 'ks',
  'mai-IN': 'mai',
  'mni-IN': 'mni',
  'ne-IN': 'ne',
  'sa-IN': 'sa',
  'sat-IN': 'sat',
  'sd-IN': 'sd',
};

/**
 * Verify whether an input language is supported as a translation source.
 * @param {string} langCode - Short code (e.g. 'hi') or BCP-47 (e.g. 'hi-IN')
 * @returns {boolean}
 */
export function isInputLanguageSupported(langCode) {
  const bcp47 = LANGUAGE_CODE_MAP[langCode?.toLowerCase()] || langCode;
  return TRANSLATION_CAPABILITIES.sarvamTranslate.supportedInputLanguages.includes(bcp47);
}

/**
 * Verify whether an output language is supported as a translation target.
 * @param {string} langCode - Short code (e.g. 'hi') or BCP-47 (e.g. 'hi-IN')
 * @returns {boolean}
 */
export function isOutputLanguageSupported(langCode) {
  const bcp47 = LANGUAGE_CODE_MAP[langCode?.toLowerCase()] || langCode;
  return TRANSLATION_CAPABILITIES.sarvamTranslate.supportedOutputLanguages.includes(bcp47);
}

/**
 * Get canonical BCP-47 code for Sarvam API.
 * @param {string} langCode
 * @returns {string}
 */
export function toSarvamBCP47(langCode) {
  return LANGUAGE_CODE_MAP[langCode?.toLowerCase()] || (langCode?.includes('-') ? langCode : `${langCode}-IN`);
}

/**
 * Convert BCP-47 code back to short code.
 * @param {string} bcp47
 * @returns {string}
 */
export function fromSarvamBCP47(bcp47) {
  return BCP47_TO_SHORT[bcp47] || bcp47?.split('-')[0] || 'en';
}
