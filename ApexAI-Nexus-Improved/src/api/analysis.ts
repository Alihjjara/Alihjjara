// src/api/analysis.ts
import { MODELS } from '../config';

// ============================================
// Query Type Analysis
// ============================================
export function analyzeQueryType(query: string): 'simple' | 'complex' | 'research' | 'technical' | 'creative' {
  const q = query.toLowerCase();

  if (q.match(/\b(code|python|javascript|typescript|react|vue|angular|node|sql|css|html|api|docker|kubernetes|git|linux|aws|azure|rust|go|java|c\+\+|swift|kotlin|next\.?js|tailwind|prisma|graphql|mongodb|postgresql|redis|firebase|error|bug|fix|solution|output|return|function|class|algorithm|math|equation|calculate|solve)\b/)) {
    return 'technical';
  }

  if (q.match(/\b(who|what|where|when|how|why|news|latest|update|current|today|price|stock|weather|score|statistics|data|facts|official|research|analysis|report|study|happen|event|من|ما|أين|متى|كيف|كم|لماذا|أخبار|أحدث|تحديث|اليوم|سعر|سهم|طقس|نتيجة|إحصائيات|حقائق|رسمي|بحث|تحليل|تقرير|دراسة|حدث)\b/)) {
    return 'research';
  }

  if (q.match(/\b(write|create|story|poem|song|lyrics|script|creative|imagine|design|art|style|rich|engaging|expressive|أكتب|أنشئ|قصة|قصيدة|أغنية|كلمات|سيناريو|إبداعي|تخيل|تصميم|فن|أسلوب|غني|جذاب|معبر)\b/)) {
    return 'creative';
  }

  if (query.length > 100 || q.includes('compare') || q.includes('contrast') || q.includes('explain') || q.includes('detail') || q.includes('thorough') || q.includes('comprehensive')) {
    return 'complex';
  }

  return 'simple';
}

// ============================================
// Response Quality Filtering
// ============================================
export function assessResponseQuality(
  modelResponses: Record<string, string>,
  queryType: string,
  expertWeights: Record<string, number>
): Record<string, number> {
  const scores: Record<string, number> = {};

  const weakPhrases = [
    'i don\'t know', 'i\'m not sure', 'i cannot', 'i can\'t',
    'أعتذر', 'لا أعرف', 'لست متأكد', 'لا أستطيع', 'عذراً',
    'i apologize', 'sorry, i', 'unfortunately, i cannot',
    'as an ai', 'as a language model',
  ];

  for (const [modelId, response] of Object.entries(modelResponses)) {
    if (response.startsWith('[FAILED')) {
      scores[modelId] = 0;
      continue;
    }

    let score = 50;
    const lower = response.toLowerCase();
    const len = response.length;

    if (len < 30) score -= 30;
    else if (len < 80) score -= 15;
    else if (len > 200) score += 10;
    else if (len > 500) score += 15;
    else if (len > 1000) score += 20;
    else if (len > 2000) score += 25;

    for (const phrase of weakPhrases) {
      if (lower.includes(phrase)) { score -= 15; break; }
    }

    const numberCount = (response.match(/\d+/g) || []).length;
    if (numberCount >= 8) score += 20;
    else if (numberCount >= 5) score += 15;
    else if (numberCount >= 2) score += 8;

    if (response.includes('```')) score += 10;
    if ((response.match(/^[-*•]\s/gm) || []).length >= 3) score += 8;
    if ((response.match(/^#{1,3}\s/gm) || []).length >= 2) score += 5;

    if (queryType === 'technical') {
      if (response.includes('```')) score += 15;
      if (lower.includes('example') || lower.includes('مثال')) score += 5;
      if (lower.match(/\b(error|bug|fix|solution|output|return|function|class)\b/)) score += 5;
    } else if (queryType === 'research') {
      if (response.match(/https?:\/\//)) score += 10;
      if (numberCount >= 3) score += 10;
      if (lower.includes('according to') || lower.includes('source') || lower.includes('حسب') || lower.includes('مصدر')) score += 8;
    } else if (queryType === 'creative') {
      if (len > 300) score += 10;
      const uniqueWords = new Set(lower.split(/\s+/).filter(w => w.length > 3));
      if (uniqueWords.size > 50) score += 10;
      if (uniqueWords.size > 100) score += 5;
    }

    const expertMultiplier = expertWeights[modelId] || 1.0;
    score = Math.round(score * expertMultiplier);

    scores[modelId] = Math.max(0, Math.min(100, score));
  }

  return scores;
}

// ============================================
// Bigram Extraction (for similarity)
// ============================================
function extractBigrams(text: string): string[] {
  const words = text.toLowerCase()
    .replace(/[^\w\s\u0600-\u06FF]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2);

  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }
  return bigrams;
}

// ============================================
// Semantic Confidence Scoring
// ============================================
export function calculateSmartConfidence(
  modelResponses: Record<string, string>,
  qualityScores: Record<string, number>,
  webContext: string,
  selfReported: Record<string, 'HIGH' | 'MEDIUM' | 'LOW'>,
  expertWeights: Record<string, number>
): Record<string, number> {
  const scores: Record<string, number> = {};
  const validResponses = Object.entries(modelResponses).filter(
    ([, r]) => !r.startsWith('[FAILED') && r.length > 10
  );

  if (validResponses.length === 0) return scores;
  if (validResponses.length === 1) {
    const selfConf = selfReported[validResponses[0][0]];
    scores[validResponses[0][0]] = selfConf === 'HIGH' ? 75 : selfConf === 'LOW' ? 45 : 60;
    return scores;
  }

  // Extract key claims
  const modelClaims: Record<string, string[]> = {};
  for (const [modelId, response] of validResponses) {
    const sentences = response
      .replace(/```[\s\S]*?```/g, '')
      .replace(/\[CONFIDENCE:[\s\S]*?\]/gi, '')
      .split(/[.!?\n]+/)
      .map(s => s.trim().toLowerCase())
      .filter(s => s.length > 15 && s.length < 300);

    const claims = sentences.filter(s => {
      const hasNumber = /\d/.test(s);
      const hasName = /[A-Z][a-z]{2,}/.test(s) || /[\u0600-\u06FF]{3,}/.test(s);
      const hasKeyword = /\b(is|are|was|were|has|have|can|will|should|must|هو|هي|يمكن|كان|يكون|يجب)\b/.test(s);
      return hasNumber || hasName || hasKeyword;
    });

    modelClaims[modelId] = claims.slice(0, 25);
  }

  // Cross-verify claims
  for (const [modelId, claims] of Object.entries(modelClaims)) {
    let totalAgreement = 0;
    let totalComparisons = 0;

    const modelBigrams = extractBigrams(modelResponses[modelId]);

    for (const [otherId] of validResponses) {
      if (modelId === otherId) continue;
      const otherBigrams = extractBigrams(modelResponses[otherId]);

      const intersection = modelBigrams.filter(b => otherBigrams.includes(b));
      const similarity = modelBigrams.length > 0
        ? intersection.length / Math.max(modelBigrams.length, otherBigrams.length)
        : 0;

      let claimAgreement = 0;
      const otherClaims = modelClaims[otherId] || [];
      for (const claim of claims) {
        const claimWords = new Set(claim.split(/\s+/).filter(w => w.length > 3));
        for (const otherClaim of otherClaims) {
          const otherWords = new Set(otherClaim.split(/\s+/).filter(w => w.length > 3));
          const overlap = [...claimWords].filter(w => otherWords.has(w)).length;
          if (claimWords.size > 0 && overlap / claimWords.size > 0.35) {
            claimAgreement++;
            break;
          }
        }
      }

      const claimRatio = claims.length > 0 ? claimAgreement / claims.length : 0;
      totalAgreement += (similarity * 0.35) + (claimRatio * 0.65);
      totalComparisons++;
    }

    const avgAgreement = totalComparisons > 0 ? totalAgreement / totalComparisons : 0;

    let webBonus = 0;
    if (webContext) {
      const webWords = new Set(webContext.toLowerCase().split(/\s+/).filter(w => w.length > 3));
      const responseWords = modelResponses[modelId].toLowerCase().split(/\s+/).filter(w => w.length > 3);
      const webOverlap = responseWords.filter(w => webWords.has(w)).length;
      webBonus = Math.min(18, (webOverlap / Math.max(responseWords.length, 1)) * 60);
    }

    const qualityBonus = ((qualityScores[modelId] || 50) - 50) * 0.2;
    const selfConf = selfReported[modelId];
    const selfBonus = selfConf === 'HIGH' ? 8 : selfConf === 'LOW' ? -5 : 0;
    const expertBonus = ((expertWeights[modelId] || 1.0) - 1.0) * 10;

    const rawScore = 30 + (avgAgreement * 45) + webBonus + qualityBonus + selfBonus + expertBonus;
    scores[modelId] = Math.max(0, Math.min(99, Math.round(rawScore)));
  }

  for (const [modelId, response] of Object.entries(modelResponses)) {
    if (response.startsWith('[FAILED')) scores[modelId] = 0;
  }

  return scores;
}

// ============================================
// Contradiction Detection
// ============================================
export function detectContradictions(
  modelResponses: Record<string, string>
): string[] {
  const contradictions: string[] = [];
  const validResponses = Object.entries(modelResponses).filter(
    ([, r]) => !r.startsWith('[FAILED') && r.length > 20
  );

  if (validResponses.length < 2) return [];

  const modelNumbers: Record<string, Array<{ context: string; value: string }>> = {};
  const modelDates: Record<string, Array<{ context: string; value: string }>> = {};

  for (const [modelId, response] of validResponses) {
    const sentences = response.split(/[.!?\n]+/).filter(s => s.trim().length > 10);
    const numbers: Array<{ context: string; value: string }> = [];
    const dates: Array<{ context: string; value: string }> = [];

    for (const sentence of sentences) {
      const numMatches = sentence.match(/\b(\d[\d,.]*\s*(?:%|percent|million|billion|trillion|km|kg|m|USD|EUR|\$|€|£|ألف|مليون|مليار)?)\b/gi);
      if (numMatches) {
        for (const num of numMatches) {
          numbers.push({ context: sentence.trim().slice(0, 120), value: num.trim() });
        }
      }

      const dateMatches = sentence.match(/\b(\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s*\d{4}|(?:يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)\s+\d{4})\b/gi);
      if (dateMatches) {
        for (const date of dateMatches) {
          dates.push({ context: sentence.trim().slice(0, 120), value: date.trim() });
        }
      }
    }

    modelNumbers[modelId] = numbers;
    modelDates[modelId] = dates;
  }

  const modelIds = validResponses.map(([id]) => id);
  for (let i = 0; i < modelIds.length; i++) {
    for (let j = i + 1; j < modelIds.length; j++) {
      const id1 = modelIds[i];
      const id2 = modelIds[j];
      const m1 = MODELS.find(m => m.id === id1);
      const m2 = MODELS.find(m => m.id === id2);

      const nums1 = modelNumbers[id1] || [];
      const nums2 = modelNumbers[id2] || [];

      for (const n1 of nums1) {
        for (const n2 of nums2) {
          const ctx1Words = new Set(n1.context.toLowerCase().split(/\s+/).filter(w => w.length > 3));
          const ctx2Words = new Set(n2.context.toLowerCase().split(/\s+/).filter(w => w.length > 3));
          const overlap = [...ctx1Words].filter(w => ctx2Words.has(w)).length;

          if (overlap >= 3 && n1.value !== n2.value) {
            const v1 = parseFloat(n1.value.replace(/[^0-9.]/g, ''));
            const v2 = parseFloat(n2.value.replace(/[^0-9.]/g, ''));
            if (!isNaN(v1) && !isNaN(v2) && Math.abs(v1 - v2) > 0.01 * Math.max(v1, v2)) {
              contradictions.push(
                `⚠️ ${m1?.icon || ''} ${m1?.name} says "${n1.value}" but ${m2?.icon || ''} ${m2?.name} says "${n2.value}" — Context: "${n1.context.slice(0, 80)}..."`
              );
            }
          }
        }
      }

      const dates1 = modelDates[id1] || [];
      const dates2 = modelDates[id2] || [];
      for (const d1 of dates1) {
        for (const d2 of dates2) {
          const ctx1Words = new Set(d1.context.toLowerCase().split(/\s+/).filter(w => w.length > 3));
          const ctx2Words = new Set(d2.context.toLowerCase().split(/\s+/).filter(w => w.length > 3));
          const overlap = [...ctx1Words].filter(w => ctx2Words.has(w)).length;
          if (overlap >= 3 && d1.value.toLowerCase() !== d2.value.toLowerCase()) {
            contradictions.push(
              `📅 ${m1?.icon || ''} ${m1?.name} says "${d1.value}" but ${m2?.icon || ''} ${m2?.name} says "${d2.value}" — Context: "${d1.context.slice(0, 80)}..."`
            );
          }
        }
      }
    }
  }

  // Yes/No contradictions
  const yesNoMap: Record<string, boolean | null> = {};
  for (const [modelId, response] of validResponses) {
    const lower = response.toLowerCase().slice(0, 300);
    if (lower.match(/\b(yes|نعم|صحيح|بالتأكيد|correct|true)\b/)) yesNoMap[modelId] = true;
    else if (lower.match(/\b(no|لا|خطأ|غير صحيح|incorrect|false)\b/)) yesNoMap[modelId] = false;
    else yesNoMap[modelId] = null;
  }

  const yesModels = Object.entries(yesNoMap).filter(([, v]) => v === true).map(([id]) => id);
  const noModels = Object.entries(yesNoMap).filter(([, v]) => v === false).map(([id]) => id);
  if (yesModels.length > 0 && noModels.length > 0) {
    const yesNames = yesModels.map(id => MODELS.find(m => m.id === id)?.name || id).join(', ');
    const noNames = noModels.map(id => MODELS.find(m => m.id === id)?.name || id).join(', ');
    contradictions.push(`🔴 Direct disagreement: ${yesNames} say YES but ${noNames} say NO`);
  }

  return contradictions.slice(0, 10);
}

// ============================================
// Memory-Aware Fusion
// ============================================
export function buildConversationMemory(
  conversationHistory: { role: string; content: string }[]
): string {
  if (conversationHistory.length === 0) return '';

  const recent = conversationHistory.slice(-30);
  const topics = new Set<string>();
  const keyDecisions: string[] = [];
  const userPreferences: string[] = [];
  const confirmedFacts: string[] = [];

  for (const msg of recent) {
    const content = msg.content.toLowerCase();

    const topicMatches = msg.content.match(/\b[A-Z][a-z]{3,}(?:\s[A-Z][a-z]{3,})*/g);
    if (topicMatches) topicMatches.slice(0, 5).forEach(t => topics.add(t));

    const arabicTopics = msg.content.match(/[\u0600-\u06FF]{4,}/g);
    if (arabicTopics) arabicTopics.slice(0, 5).forEach(t => topics.add(t));

    if (msg.role === 'assistant') {
      if (content.includes('therefore') || content.includes('in conclusion') ||
          content.includes('the answer is') || content.includes('لذلك') ||
          content.includes('الجواب') || content.includes('النتيجة')) {
        const sentence = msg.content.split(/[.!?\n]/).find(s =>
          s.toLowerCase().includes('therefore') || s.toLowerCase().includes('conclusion') ||
          s.includes('لذلك') || s.includes('الجواب') || s.includes('النتيجة')
        );
        if (sentence) keyDecisions.push(sentence.trim().slice(0, 150));
      }

      const factSentences = msg.content.split(/[.!?\n]/).filter(s =>
        /\d/.test(s) && s.trim().length > 20 && s.trim().length < 200
      );
      factSentences.slice(0, 2).forEach(f => confirmedFacts.push(f.trim()));
    }

    if (msg.role === 'user') {
      if (content.includes('i prefer') || content.includes('i want') || content.includes('i like') ||
          content.includes('أفضل') || content.includes('أريد') || content.includes('أحب') ||
          content.includes('بدي') || content.includes('أبغى')) {
        userPreferences.push(msg.content.slice(0, 100));
      }
    }
  }

  let memory = '## 📜 CONVERSATION MEMORY:\n';

  memory += '### Recent Context:\n';
  const lastMsgs = recent.slice(-6);
  for (const msg of lastMsgs) {
    if (msg.role === 'user') memory += `👤 User: ${msg.content.slice(0, 150)}\n`;
    else if (msg.role === 'assistant') memory += `🤖 AI: ${msg.content.slice(0, 150)}\n`;
  }

  if (topics.size > 0) {
    memory += `\n### Topics Discussed: ${[...topics].slice(0, 12).join(', ')}\n`;
  }
  if (keyDecisions.length > 0) {
    memory += `\n### Key Conclusions Reached:\n`;
    keyDecisions.slice(-3).forEach(d => { memory += `• ${d}\n`; });
  }
  if (confirmedFacts.length > 0) {
    memory += `\n### Previously Confirmed Facts:\n`;
    confirmedFacts.slice(-3).forEach(f => { memory += `• ${f}\n`; });
  }
  if (userPreferences.length > 0) {
    memory += `\n### User Preferences:\n`;
    userPreferences.slice(-3).forEach(p => { memory += `• ${p}\n`; });
  }

  memory += '---\n';
  return memory;
}
