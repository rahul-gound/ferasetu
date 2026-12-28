// =============================================================================
// FeraSetu AI — Usage, Official API Pricing Comparison & Dynamic Credit Billing
// Deducts credits based on task complexity, selected model, and token volume
// using official API pricing (Together AI benchmark), even when served via
// free/cheap gateways like GrexLabs or Cheaper Inference.
// STRICT PRIVACY: Never logs raw user prompts or customer PII.
// =============================================================================

import { OFFICIAL_API_PRICING_PER_1M_USD, TRANSLATION_CAPABILITIES } from './capabilities.js';

// INTERNAL ONLY — NEVER disclose dollar-to-credit conversion to customers.
// 20 credits = $2.00 USD internal value => 1 credit = $0.10 USD.
export const CREDIT_UNIT_USD = 0.10;
export const MIN_CREDITS_PER_MESSAGE = 0.01;
export const MAX_CREDITS_PER_MESSAGE = 20;

export function roundCredits(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 1000) / 1000;
}

export const COMPLEXITY_MULTIPLIERS = {
  simple: 1.0,
  standard: 1.25,
  complex: 1.5,
};

/**
 * Resolve official API reference pricing (USD per 1M tokens) for any model ID.
 * Falls back to Together AI DeepSeek V4.1 Flash benchmark if model ID is unknown/dynamic.
 *
 * @param {string} modelId
 * @returns {{ input: number, output: number, source: string, refModel: string }}
 */
export function resolveOfficialModelPricing(modelId = '') {
  const key = String(modelId || '').toLowerCase().trim();

  if (OFFICIAL_API_PRICING_PER_1M_USD[key]) {
    return OFFICIAL_API_PRICING_PER_1M_USD[key];
  }

  // Fuzzy match dynamic provider-returned model names
  if (key.includes('deepseek-v4-pro') || key.includes('deepseek-v4') || key.includes('r1')) {
    return OFFICIAL_API_PRICING_PER_1M_USD['deepseek-v4-pro'];
  }
  if (key.includes('deepseek') && key.includes('flash')) {
    return OFFICIAL_API_PRICING_PER_1M_USD['deepseek-v4.1-flash'];
  }
  if (key.includes('nemotron')) {
    return OFFICIAL_API_PRICING_PER_1M_USD['nemotron-3.5-lightning-free'];
  }
  if (key.includes('vaaya')) {
    return OFFICIAL_API_PRICING_PER_1M_USD['vaaya/free'];
  }
  if (key.includes('glm')) {
    return OFFICIAL_API_PRICING_PER_1M_USD['glm-5.3-flash'];
  }
  if (key.includes('sarvam')) {
    return OFFICIAL_API_PRICING_PER_1M_USD['sarvam-m'];
  }

  // Default benchmark: Together AI DeepSeek V4.1 Flash
  return OFFICIAL_API_PRICING_PER_1M_USD['auto:free'];
}

/**
 * Calculate dynamic AI credits to deduct from a merchant's balance.
 * Always bills against official API pricing (e.g. Together AI), even if the
 * upstream gateway (GrexLabs / Cheaper Inference) served the response for $0.
 */
export function calculateDynamicCredits({
  model = 'auto:free',
  provider = 'grexlabs',
  complexity = 'simple',
  promptTokens = 0,
  completionTokens = 0,
  translationUsed = false,
  translationInputCharacters = 0,
  translationOutputCharacters = 0,
  isFreeTier = false,
}) {
  const safePromptTokens = Math.max(0, Math.round(Number(promptTokens) || 0));
  const safeCompletionTokens = Math.max(0, Math.round(Number(completionTokens) || 0));
  const officialPricing = resolveOfficialModelPricing(model);

  const referenceInputUsd = (safePromptTokens / 1_000_000) * officialPricing.input;
  const referenceOutputUsd = (safeCompletionTokens / 1_000_000) * officialPricing.output;
  const reasoningRefCostUsd = referenceInputUsd + referenceOutputUsd;

  const translationPricingPer1k = TRANSLATION_CAPABILITIES.sarvamTranslate.pricingUsdPer1kChars;
  const totalTranslationChars = Math.max(0, (Number(translationInputCharacters) || 0) + (Number(translationOutputCharacters) || 0));
  const translationCostUsd = translationUsed
    ? (totalTranslationChars / 1000) * translationPricingPer1k
    : 0;

  const referenceCostUsd = reasoningRefCostUsd + translationCostUsd;

  // Determine whether upstream gateway actually charged us $0 (free tier)
  const upstreamFree = Boolean(
    isFreeTier ||
    String(model).includes(':free') ||
    String(model).endsWith('-free') ||
    String(model).endsWith('/free') ||
    provider === 'fera_ai_simulation' ||
    provider === 'modal_simulation'
  );
  const actualCostUsd = upstreamFree ? translationCostUsd : referenceCostUsd;
  const savedUsd = Math.max(0, referenceCostUsd - actualCostUsd);

  const normComplexity = COMPLEXITY_MULTIPLIERS[complexity] ? complexity : 'simple';
  const multiplier = COMPLEXITY_MULTIPLIERS[normComplexity];
  const rawCredits = (referenceCostUsd / CREDIT_UNIT_USD) * multiplier;

  // Round UP to 3 decimal places (0.001 precision) so decimal credits accurately reflect token usage
  const ceilToThousandth = Math.ceil(rawCredits * 1000) / 1000;
  const creditsToDeduct = roundCredits(
    Math.min(MAX_CREDITS_PER_MESSAGE, Math.max(MIN_CREDITS_PER_MESSAGE, ceilToThousandth))
  );

  return {
    creditsToDeduct,
    complexity: normComplexity,
    complexityMultiplier: multiplier,
    officialPricingSource: officialPricing.source,
    officialModelRef: officialPricing.refModel,
    officialInputPer1MUsd: officialPricing.input,
    officialOutputPer1MUsd: officialPricing.output,
    promptTokens: safePromptTokens,
    completionTokens: safeCompletionTokens,
    totalTokens: safePromptTokens + safeCompletionTokens,
    referenceCostUsd: Number(referenceCostUsd.toFixed(6)),
    actualCostUsd: Number(actualCostUsd.toFixed(6)),
    savedUsd: Number(savedUsd.toFixed(6)),
    upstreamFree,
  };
}

/**
 * Generate structured usage, pricing comparison, and cost telemetry metadata.
 *
 * @param {object} params
 * @returns {object}
 */
export function buildUsageMetadata({
  requestId,
  userId,
  market,
  plan,
  inputLanguage,
  reasoningModel,
  provider,
  complexity = 'simple',
  promptTokens = 0,
  completionTokens = 0,
  translationUsed = false,
  translationInputCharacters = 0,
  translationOutputCharacters = 0,
  latencyMs = 0,
  status = 'success',
  fallbackUsed = false,
  isFreeTier = false,
}) {
  const billing = calculateDynamicCredits({
    model: reasoningModel,
    provider,
    complexity,
    promptTokens,
    completionTokens,
    translationUsed,
    translationInputCharacters,
    translationOutputCharacters,
    isFreeTier,
  });

  return {
    requestId,
    userId,
    market,
    plan,
    inputLanguage,
    translationUsed,
    translationInputCharacters,
    translationOutputCharacters,
    reasoningModel,
    provider,
    complexity: billing.complexity,
    promptTokens: billing.promptTokens,
    completionTokens: billing.completionTokens,
    totalTokens: billing.totalTokens,
    estimatedCostUsd: billing.referenceCostUsd,
    actualCostUsd: billing.actualCostUsd,
    savedUsd: billing.savedUsd,
    officialPricingSource: billing.officialPricingSource,
    officialModelRef: billing.officialModelRef,
    creditsToDeduct: billing.creditsToDeduct,
    upstreamFree: billing.upstreamFree,
    latencyMs,
    status,
    fallbackUsed,
    timestamp: new Date().toISOString(),
  };
}
