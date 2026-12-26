// =============================================================================
// FeraSetu AI — Autonomous Assistant Actions
// 1. Satisfaction check-in cadence helper
// 2. Merchant feedback & churn-risk detector (writes to survey_submissions for AdminFeedbackPage)
// 3. Real support ticket creator (writes to tickets table for SupportPage & AdminTicketsPage)
// =============================================================================

const COMPETITORS = [
  { name: 'Shopify', pattern: /\bshopify\b/i },
  { name: 'WooCommerce', pattern: /\bwoocommerce|woo\s*commerce|wordpress\b/i },
  { name: 'Dukaan', pattern: /\bdukaan\b/i },
  { name: 'Wix', pattern: /\bwix\b/i },
  { name: 'Squarespace', pattern: /\bsquarespace\b/i },
  { name: 'BigCommerce', pattern: /\bbigcommerce\b/i },
  { name: 'Amazon', pattern: /\bamazon\b/i },
  { name: 'Flipkart', pattern: /\bflipkart\b/i },
  { name: 'Meesho', pattern: /\bmeesho\b/i },
];

const CHURN_INTENT_PATTERN =
  /\b(going to|moving to|switching to|switch to|leaving for|leave ferasetu|cancel(l?ing)? my|quit(ting)?|migrate to|moving back to|better than ferasetu|prefer shopify|use shopify instead|trying shopify)\b/i;

const NEGATIVE_SENTIMENT_PATTERN =
  /\b(not satisfied|unsatisfied|unhappy|disappointed|frustrated|angry|terrible|worst|bad experience|hate|annoyed|useless|broken|too hard|confusing|not working|doesn'?t work|slow|expensive|missing feature|fed up|waste of time|poor support|scam|fraud|cheat|rip ?off|horrible|pathetic|disgusting|stupid|idiot|trash|rubbish|sucks|shit|fuck|damn|refund|crash(ed|ing)?|bug|stuck|not happy|bad app|very bad|bad service|no reply|worst app|bakwas|bekar|bekaar|kharab|pareshan|pasand nahi|ganda|faltu|dhoka|loot|naraz|gussa|band karo|bekar app|chutiya|bewakoof)\b/i;

const ANGRY_SENTIMENT_PATTERN =
  /\b(scam|fraud|cheat|rip ?off|hate|worst|terrible|horrible|pathetic|disgusting|stupid|idiot|shit|fuck|trash|rubbish|sucks|bakwas|dhoka|loot|chutiya|bewakoof|gussa|band karo|waste of time|fed up)\b/i;

const ISSUE_COMPLAINT_PATTERN =
  /\b(not working|doesn'?t work|broken|bug|error|crash(ed|ing)?|stuck|failed|problem|issue|can'?t login|cannot login|payment failed|invoice wrong|order missing|slow|refund)\b/i;

const POSITIVE_SENTIMENT_PATTERN =
  /\b(love (it|ferasetu|this)|really like|very happy|super happy|satisfied|great app|awesome|amazing|helpful|easy to use|best platform|thank you so much|thanks a lot|working great|works great|perfect|excellent|fantastic|bahut accha|bahut achha|badhiya|mast|khush|shukriya|badiya)\b/i;

const DELIGHTED_SENTIMENT_PATTERN =
  /\b(love (it|ferasetu|this)|awesome|amazing|best platform|super happy|fantastic|excellent|thank you so much|bahut accha|bahut achha|mast)\b/i;

const FEEDBACK_CONTEXT_PATTERN =
  /\b(ferasetu|this app|this platform|your app|your platform|review|feedback|experience|overall|so far)\b/i;

const TICKET_REQUEST_PATTERN =
  /\b(open|create|raise|file|submit|start|log)\s+(a\s+|an\s+|new\s+|me\s+a\s+)?(support\s+)?ticket\b|\bneed a ticket\b|\bticket for this\b/i;

/**
 * Determine whether FeraSetu AI should casually ask how the merchant likes FeraSetu.
 * Tasteful cadence: only after a few messages, never repeatedly, never during complaints/tickets.
 */
export function shouldAskSatisfactionCheckIn(conversationHistory = [], currentMessage = '') {
  const history = Array.isArray(conversationHistory) ? conversationHistory : [];
  // Require at least 2 prior exchanges (4 messages) before asking
  if (history.length < 4) return false;

  // Never ask if we already asked in the last 6 messages
  const recentAssistant = history.slice(-6).filter((m) => m?.role === 'assistant');
  const alreadyAsked = recentAssistant.some((m) =>
    /how are you liking ferasetu|how is ferasetu working|enjoying ferasetu/i.test(String(m?.content || ''))
  );
  if (alreadyAsked) return false;

  // Never ask right when they are complaining, churning, or opening a ticket
  if (TICKET_REQUEST_PATTERN.test(currentMessage)) return false;
  if (NEGATIVE_SENTIMENT_PATTERN.test(currentMessage) || CHURN_INTENT_PATTERN.test(currentMessage)) return false;

  // Ask deterministically on turn 3, 7, 11... (never random flicker)
  const userTurnCount = history.filter((m) => m?.role === 'user').length + 1;
  return userTurnCount === 3 || (userTurnCount > 3 && (userTurnCount - 3) % 4 === 0);
}

/**
 * Analyze a message to detect genuine merchant feedback, unhappiness, or competitor churn intent.
 * Returns null if the message is not product feedback.
 */
export function analyzeMerchantFeedback(message = '', conversationHistory = []) {
  const text = String(message || '').trim();
  if (text.length < 5) return null;

  const matchedCompetitor = COMPETITORS.find((c) => c.pattern.test(text))?.name || null;
  const hasChurnIntent = CHURN_INTENT_PATTERN.test(text) || Boolean(matchedCompetitor && /\b(because|reason|switch|move|go|leave|cancel|better|instead)\b/i.test(text));
  const hasAngry = ANGRY_SENTIMENT_PATTERN.test(text);
  const hasNegative = NEGATIVE_SENTIMENT_PATTERN.test(text) || hasAngry;
  const hasIssue = ISSUE_COMPLAINT_PATTERN.test(text);
  const hasDelighted = DELIGHTED_SENTIMENT_PATTERN.test(text);
  const hasPositive = POSITIVE_SENTIMENT_PATTERN.test(text) || hasDelighted;
  const hasFeedbackContext = FEEDBACK_CONTEXT_PATTERN.test(text);

  // Also treat any direct reply right after FeraSetu AI's satisfaction check-in as feedback
  const lastAssistant = [...(Array.isArray(conversationHistory) ? conversationHistory : [])]
    .reverse()
    .find((m) => m?.role === 'assistant');
  const replyingToCheckIn = Boolean(
    lastAssistant &&
    /how are you liking ferasetu|how is ferasetu working|enjoying ferasetu/i.test(String(lastAssistant.content || ''))
  );

  // Skip ordinary non-feedback messages (no bad chat, no issue, no churn, no feedback/check-in)
  if (
    !hasChurnIntent &&
    !hasNegative &&
    !hasIssue &&
    !(hasPositive && (hasFeedbackContext || replyingToCheckIn || hasDelighted)) &&
    !replyingToCheckIn
  ) {
    return null;
  }

  let sentiment = 'neutral';
  let feeling = 'Neutral';
  let feelingScore = 55;
  let flagType = 'feedback';
  let churnRisk = 'none';
  let rating = 3;
  let category = 'ai_review';

  if (hasChurnIntent || (matchedCompetitor && hasNegative)) {
    sentiment = 'negative';
    feeling = 'At Risk';
    feelingScore = 15;
    flagType = 'churn_risk';
    churnRisk = 'high';
    rating = 1;
    category = 'churn_risk';
  } else if (hasAngry) {
    sentiment = 'negative';
    feeling = 'Angry';
    feelingScore = 10;
    flagType = 'bad_chat';
    churnRisk = 'high';
    rating = 1;
    category = 'bad_chat';
  } else if (hasNegative) {
    sentiment = 'negative';
    feeling = hasIssue ? 'Frustrated' : 'Unhappy';
    feelingScore = hasIssue ? 30 : 30;
    flagType = hasIssue && !/\b(hate|useless|terrible|worst|bad experience|not satisfied|unsatisfied|unhappy|disappointed|annoyed|fed up|poor support|bakwas|bekar|bekaar|kharab|pasand nahi|ganda|faltu|naraz|gussa)\b/i.test(text)
      ? 'issue_report'
      : 'bad_chat';
    churnRisk = matchedCompetitor ? 'high' : flagType === 'issue_report' ? 'low' : 'medium';
    rating = 2;
    category = flagType === 'issue_report' ? 'issue_report' : 'unsatisfied';
  } else if (hasIssue && !hasPositive) {
    sentiment = 'negative';
    feeling = 'Frustrated';
    feelingScore = 35;
    flagType = 'issue_report';
    churnRisk = 'low';
    rating = 2;
    category = 'issue_report';
  } else if (hasDelighted && !hasNegative) {
    sentiment = 'positive';
    feeling = 'Delighted';
    feelingScore = 95;
    flagType = 'praise';
    churnRisk = 'none';
    rating = 5;
    category = 'satisfied';
  } else if (hasPositive && !hasNegative) {
    sentiment = 'positive';
    feeling = 'Happy';
    feelingScore = 82;
    flagType = 'praise';
    churnRisk = 'none';
    rating = 5;
    category = 'satisfied';
  } else {
    sentiment = 'neutral';
    feeling = 'Neutral';
    feelingScore = 55;
    flagType = 'feedback';
    churnRisk = 'low';
    rating = 3;
    category = 'ai_review';
  }

  // Extract concise reason if present ("because ...", "due to ...", "reason: ...", "but ...")
  let reason = '';
  const becauseMatch = text.match(/\b(?:because|due to|since|reason(?:\s+is)?|issue(?:\s+is)?|problem(?:\s+is)?|but)\s+(.{4,180})/i);
  if (becauseMatch?.[1]) {
    reason = becauseMatch[1].replace(/[.!?]+$/, '').trim();
  } else {
    reason = text.slice(0, 180);
  }

  let summary = '';
  if (churnRisk === 'high' && matchedCompetitor) {
    summary = `Churn risk: Merchant considering moving to ${matchedCompetitor}. Reason: "${reason}"`;
  } else if (flagType === 'bad_chat' && feeling === 'Angry') {
    summary = `Bad chat flagged (Angry): "${reason}"`;
  } else if (flagType === 'bad_chat') {
    summary = `Unhappy comment flagged (${feeling}): "${reason}"`;
  } else if (flagType === 'issue_report') {
    summary = `Issue reported in chat: "${reason}"`;
  } else if (churnRisk === 'high') {
    summary = `High churn risk: Merchant expressed intent to leave. Reason: "${reason}"`;
  } else if (sentiment === 'positive') {
    summary = `Happy merchant (${feeling}): "${reason}"`;
  } else {
    summary = `Merchant shared feedback: "${reason}"`;
  }

  return {
    sentiment,
    feeling,
    feelingScore,
    flagType,
    churnRisk,
    competitor: matchedCompetitor,
    rating,
    category,
    reason,
    summary,
    source: 'ferasetu_ai',
    reportedBy: 'FeraSetu AI',
    creditsCharged: 0,
    zeroCreditReport: true,
    isGoingToCompetitor: Boolean(matchedCompetitor && (hasChurnIntent || hasNegative)),
  };
}

/**
 * Save an AI-detected merchant feedback review / bad chat report into survey_submissions
 * (100% free background report — never deducts from the merchant's AI credits).
 */
export async function saveAiFeedbackReview(
  db,
  { userId, email, businessName, message, analysis, conversationId, conversationSnippet = [], aiReply = '' }
) {
  if (!db || !analysis) return null;

  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS survey_submissions (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        answers_json TEXT,
        feedback TEXT,
        contact TEXT,
        ai_summary_json TEXT,
        created_at TEXT NOT NULL
      )
    `).run();

    const id = `aifb_${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    const safeSnippet = Array.isArray(conversationSnippet)
      ? conversationSnippet
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
          .slice(-8)
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content).slice(0, 600),
            flagged: Boolean(m.flagged),
          }))
      : [];

    const answersPayload = {
      source: 'ferasetu_ai',
      reported_by: 'FeraSetu AI',
      credits_charged: 0,
      zero_credit_report: true,
      conversationId: conversationId || null,
      category: analysis.category,
      flag_type: analysis.flagType || analysis.category,
      rating: analysis.rating,
      feeling: analysis.feeling || analysis.sentiment,
      feeling_score: typeof analysis.feelingScore === 'number' ? analysis.feelingScore : 50,
      business_name: businessName || null,
      competitor: analysis.competitor || null,
      going_to_competitor: analysis.isGoingToCompetitor,
      reason: analysis.reason,
      conversation_snippet: safeSnippet,
      ai_reply: aiReply ? String(aiReply).slice(0, 800) : null,
    };

    const aiSummaryPayload = {
      sentiment: analysis.sentiment,
      feeling: analysis.feeling || analysis.sentiment,
      feeling_score: typeof analysis.feelingScore === 'number' ? analysis.feelingScore : 50,
      flag_type: analysis.flagType || analysis.category,
      churn_risk: analysis.churnRisk,
      competitor: analysis.competitor || null,
      reason: analysis.reason,
      summary: analysis.summary,
      rating: analysis.rating,
      category: analysis.category,
      source: 'ferasetu_ai',
      reported_by: 'FeraSetu AI',
      credits_charged: 0,
      zero_credit_report: true,
      going_to_competitor: analysis.isGoingToCompetitor,
    };

    await db.prepare(`
      INSERT INTO survey_submissions (id, user_id, answers_json, feedback, contact, ai_summary_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      userId || null,
      JSON.stringify(answersPayload),
      String(message || '').slice(0, 2000),
      email || null,
      JSON.stringify(aiSummaryPayload),
      now
    ).run();

    return {
      id,
      ...aiSummaryPayload,
      conversation_snippet: safeSnippet,
      ai_reply: answersPayload.ai_reply,
      created_at: now,
    };
  } catch (err) {
    console.warn('[ai-feedback] Could not save AI feedback review:', err?.message || err);
    return null;
  }
}

/**
 * Detect if the user explicitly asked FeraSetu AI to open/create a support ticket.
 */
export function isTicketRequest(message = '') {
  return TICKET_REQUEST_PATTERN.test(String(message || ''));
}

/**
 * Build clean ticket subject and description from user message and recent context.
 */
function parseTicketContent(message = '', conversationHistory = []) {
  const cleanMsg = String(message || '').trim();
  const stripped = cleanMsg
    .replace(/\b(please|can you|could you|help me|i want to|i need to)\b/gi, '')
    .replace(/\b(open|create|raise|file|submit|start|log)\s+(a\s+|an\s+|new\s+|me\s+a\s+)?(support\s+)?ticket\b/gi, '')
    .replace(/^\s*(for|about|saying|that|:|-)\s*/i, '')
    .trim();

  let subject = stripped.length >= 4
    ? stripped.split(/[.!?\n]/)[0].trim().slice(0, 90)
    : 'Support request from FeraSetu AI chat';

  if (subject.length < 4) subject = 'Support request from FeraSetu AI chat';

  const recentUserNotes = (Array.isArray(conversationHistory) ? conversationHistory : [])
    .filter((m) => m?.role === 'user' && m?.content)
    .slice(-3)
    .map((m) => `- ${String(m.content).slice(0, 240)}`)
    .join('\n');

  const descriptionParts = [
    `Opened via FeraSetu AI chat:`,
    cleanMsg,
  ];
  if (recentUserNotes) {
    descriptionParts.push('', 'Recent context from conversation:', recentUserNotes);
  }

  return {
    subject,
    description: descriptionParts.join('\n').slice(0, 3000),
  };
}

/**
 * Create a real support ticket in the D1 `tickets` table.
 */
export async function createTicketFromAi(db, { userId, organizationId, message, conversationHistory }) {
  if (!db || !userId) return null;

  const { subject, description } = parseTicketContent(message, conversationHistory);
  const ticketId = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS tickets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        organization_id TEXT,
        subject TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `).run();

    try {
      await db.prepare(`
        INSERT INTO tickets (id, user_id, organization_id, subject, description, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'open', ?, ?)
      `).bind(ticketId, userId, organizationId || null, subject, description, now, now).run();
    } catch {
      await db.prepare(`
        INSERT INTO tickets (id, user_id, subject, description, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'open', ?, ?)
      `).bind(ticketId, userId, subject, description, now, now).run();
    }

    return {
      id: ticketId,
      subject,
      description,
      status: 'open',
      created_at: now,
    };
  } catch (err) {
    console.error('[ai-ticket] Failed to create ticket from AI chat:', err?.message || err);
    return null;
  }
}
