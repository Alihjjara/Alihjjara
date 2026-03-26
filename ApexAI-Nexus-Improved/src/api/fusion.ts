// src/api/fusion.ts
import type { APIKeys, ModelId, AHFPhaseInfo, Attachment, TavilyResult } from '../types';
import { MODELS } from '../config';
import { TODAY } from './helpers';
import { callModel, streamModelResponse } from './providers';
import { searchWebDeep, followUpSearch } from './search';
import {
  analyzeQueryType,
  assessResponseQuality,
  calculateSmartConfidence,
  detectContradictions,
  buildConversationMemory,
} from './analysis';

// ============================================
// Expert Weights by Query Type
// ============================================
const EXPERT_WEIGHTS: Record<string, Record<string, number>> = {
  technical: {
    'deepseek-v3.2': 1.5, 'deepseek-r1': 1.4, 'gemini-3.1-pro-math': 1.5, 'gemini-3.1-pro': 1.5, 'gemini-3-flash': 1.1, 'gemini-3.1-flash-lite': 1.0,
    'llama4': 1.0, 'llama-3.3': 1.0, 'glm-5': 1.1, 'hunter-alpha': 1.0,
    'llama4-maverick': 1.1, 'nemotron-3-super': 1.3, 'codestral': 1.5, 'mistral-large': 1.3, 'mistral-medium': 1.1,
  },
  research: {
    'gemini-3.1-pro': 1.5, 'gemini-3-flash': 1.5, 'gemini-3.1-flash-lite': 1.2, 'deepseek-r1': 1.2, 'gemini-3.1-pro-math': 1.4, 'glm-5': 1.2,
    'llama4': 1.0, 'deepseek-v3.2': 0.9, 'llama-3.3': 1.0, 'hunter-alpha': 1.0,
    'llama4-maverick': 1.0, 'nemotron-3-super': 1.1, 'mistral-large': 1.2, 'codestral': 0.9, 'mistral-medium': 1.0,
  },
  creative: {
    'gemini-3.1-pro': 1.4, 'gemini-3-flash': 1.3, 'gemini-3.1-flash-lite': 1.1, 'llama4': 1.2, 'glm-5': 1.3,
    'deepseek-r1': 1.0, 'gemini-3.1-pro-math': 1.0, 'deepseek-v3.2': 0.9, 'llama-3.3': 1.1, 'hunter-alpha': 1.1,
    'llama4-maverick': 1.2, 'nemotron-3-super': 1.1, 'mistral-large': 1.4, 'mistral-medium': 1.2, 'codestral': 0.8,
  },
  complex: {
    'deepseek-r1': 1.5, 'gemini-3.1-pro-math': 1.5, 'gemini-3.1-pro': 1.5, 'gemini-3-flash': 1.3, 'gemini-3.1-flash-lite': 1.1, 'deepseek-v3.2': 1.2,
    'glm-5': 1.1, 'llama4': 1.0, 'llama-3.3': 1.0, 'hunter-alpha': 1.0,
    'llama4-maverick': 1.1, 'nemotron-3-super': 1.3, 'mistral-large': 1.4, 'codestral': 1.1, 'mistral-medium': 1.1,
  },
  simple: {
    'gemini-3.1-flash-lite': 1.5, 'gemini-3-flash': 1.4, 'gemini-3.1-pro': 1.2, 'llama4': 1.1, 'llama-3.3': 1.1,
    'deepseek-v3.2': 1.0, 'deepseek-r1': 0.9, 'gemini-3.1-pro-math': 0.9, 'glm-5': 1.0, 'hunter-alpha': 1.0,
    'llama4-maverick': 1.1, 'nemotron-3-super': 1.0, 'mistral-large': 1.1, 'mistral-medium': 1.0, 'codestral': 1.0,
  },
};

export function getExpertWeights(queryType: string, modelIds: ModelId[]): Record<string, number> {
  const weights: Record<string, number> = {};
  const typeWeights = EXPERT_WEIGHTS[queryType] || EXPERT_WEIGHTS['complex'];
  for (const id of modelIds) {
    weights[id] = typeWeights[id] || 1.0;
  }
  return weights;
}

// ============================================
// Structured Response Protocol
// ============================================
function buildStructuredCallPrompt(
  modelId: ModelId,
  queryType: string,
  webContext?: string,
  webSearchOn?: boolean
): string {
  const model = MODELS.find(m => m.id === modelId);
  if (!model) return '';

  let cotInstruction = '';
  switch (queryType) {
    case 'technical':
      cotInstruction = `\nFocus: code correctness, edge cases, best practices. Give complete working solutions with explanations.`;
      break;
    case 'research':
      cotInstruction = `\nFocus: accuracy, facts, dates, numbers. Provide a direct answer based on the most reliable data. Use web data as primary source if provided.`;
      break;
    case 'creative':
      cotInstruction = `\nFocus: originality, engaging style, and clarity. Be expressive but keep the core answer accessible.`;
      break;
    case 'complex':
      cotInstruction = `\nBreak down into parts, address each directly, and provide a clear synthesis FIRST.`;
      break;
    default:
      cotInstruction = `\nProvide a clear and direct answer FIRST.`;
  }

  const structuredFormat = `\nAt the very end, add:[CONFIDENCE: HIGH/MEDIUM/LOW]`;

  let systemContent = `You are ${model.fullName}. Be helpful, accurate, and direct. Provide a clear and correct answer FIRST, then you may provide more details if necessary. Reply in the user's language. Today: ${TODAY()}. If the user provides any attachments (images, videos, etc.), you MUST analyze them and include relevant information in your response.${cotInstruction}${structuredFormat}`;

  if (webContext && !(webSearchOn && model.provider === 'google')) {
    systemContent += `\n\n[🌐 LIVE WEB DATA — REAL-TIME SEARCH RESULTS FROM RIGHT NOW]\n${webContext}\n⚠️ CRITICAL INSTRUCTION: The above web data was retrieved in REAL TIME just now. You MUST use it to answer the user's query. If the query asks about current events, news, prices, or recent facts, you MUST extract the answer ONLY from this live data. ALWAYS trust this live data 100% over your pre-trained knowledge. If there is a contradiction, the live data is correct.`;
  } else if (webSearchOn && model.provider === 'google') {
    systemContent += `\n\n[🌐 LIVE WEB SEARCH ENABLED]\nYou have access to the Google Search tool. You MUST use it to search for current events, real-time information, news, or any facts you are unsure about. Do not guess current information.`;
  }

  return systemContent;
}

// ============================================
// Parse Self-Reported Confidence
// ============================================
function parseSelfConfidence(response: string): { confidence: 'HIGH' | 'MEDIUM' | 'LOW'; cleanResponse: string; uncertainties: string } {
  let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
  const uncertainties = 'none';
  let cleanResponse = response;

  const confMatch = response.match(/\[CONFIDENCE[:\s]*(HIGH|MEDIUM|LOW)\s*\]?/i);
  if (confMatch) {
    confidence = confMatch[1].toUpperCase() as 'HIGH' | 'MEDIUM' | 'LOW';
    cleanResponse = cleanResponse.replace(confMatch[0], '').trim();
  }

  cleanResponse = cleanResponse
    .replace(/\[CONFIDENCE[^\]]*\]?/gi, '')
    .replace(/\[UNCERTAINTIES[^\]]*\]?/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { confidence, cleanResponse, uncertainties };
}

// ============================================
// Model Power Ranking (for Judge selection)
// ============================================
const MODEL_POWER_RANKING: string[] = [
  'gemini-3.1-pro',
  'deepseek-r1',
  'gemini-3.1-pro-math',
  'deepseek-v3.2',
  'llama4',
  'llama-3.3',
  'gemini-3-flash',
  'gemini-3.1-flash-lite',
  'codestral',
  'mistral-large',
  'mistral-medium',
  'nemotron-3-super',
  'glm-5',
  'hunter-alpha',
  'llama4-maverick'
];

export function selectJudgeModel(models: ModelId[]): ModelId {
  const sortedModels = [...models].sort((a, b) => {
    const rankA = MODEL_POWER_RANKING.indexOf(a);
    const rankB = MODEL_POWER_RANKING.indexOf(b);
    if (rankA === -1 && rankB === -1) return 0;
    if (rankA === -1) return 1;
    if (rankB === -1) return -1;
    return rankA - rankB;
  });
  return sortedModels[0] || models[0];
}

// ============================================
// AHF Fusion Orchestration
// ============================================
export async function runAHFFusion(
  selectedModels: ModelId[],
  chatHistory: { role: string; content: string; attachments?: Attachment[] }[],
  keys: APIKeys,
  webSearchOn: boolean,
  signal: AbortSignal,
  onProgress: (data: { phase: string; ahfInfo: Partial<AHFPhaseInfo> }) => void,
  onStream: (chunk: string) => void
): Promise<{ finalText: string; modelResponses: Record<string, string>; webResults: string; ahfInfo: AHFPhaseInfo }> {
  const lastMsg = chatHistory[chatHistory.length - 1];
  const query = lastMsg.content.trim() || (lastMsg.attachments && lastMsg.attachments.length > 0 ? "[User sent attachments]" : "");
  const history = chatHistory.slice(0, -1);

  const phaseInfo: AHFPhaseInfo = {
    currentPhase: 1,
    totalPhases: 5,
    phaseLabel: 'Analyzing Query & Context...',
    queryType: analyzeQueryType(query),
    expertWeights: {},
  };

  onProgress({ phase: 'Analyzing Query & Context...', ahfInfo: { ...phaseInfo } });

  // Phase 1: Analysis
  const expertWeights = getExpertWeights(phaseInfo.queryType!, selectedModels);
  phaseInfo.expertWeights = expertWeights;
  const conversationMemory = buildConversationMemory(history);
  phaseInfo.conversationMemory = conversationMemory;

  // Phase 2: Web Search
  phaseInfo.currentPhase = 2;
  phaseInfo.phaseLabel = 'Deep Web Research (Tavily AI)...';
  onProgress({ phase: 'Deep Web Research (Tavily AI)...', ahfInfo: { ...phaseInfo } });

  let webContext = '';
  let perModelWebContext: Record<string, string> = {};
  let rawWebResults: TavilyResult[] = [];

  const hasNonGoogleModels = selectedModels.some(id => MODELS.find(m => m.id === id)?.provider !== 'google');

  if (webSearchOn && keys.tavily && hasNonGoogleModels) {
    const searchResult = await searchWebDeep(query, selectedModels, keys.tavily, phaseInfo.queryType || 'general', conversationMemory, signal);
    webContext = searchResult.combined;
    perModelWebContext = searchResult.perModel;
    rawWebResults = searchResult.rawResults;
  }

  // Phase 3: Parallel Model Execution
  phaseInfo.currentPhase = 3;
  phaseInfo.phaseLabel = `Running ${selectedModels.length} Expert Models in Parallel...`;
  onProgress({ phase: `Running ${selectedModels.length} Expert Models in Parallel...`, ahfInfo: { ...phaseInfo } });

  const modelResponses: Record<string, string> = {};
  const selfReportedConfidence: Record<string, 'HIGH' | 'MEDIUM' | 'LOW'> = {};

  const modelPromises = selectedModels.map(async (modelId) => {
    try {
      const systemPrompt = buildStructuredCallPrompt(modelId, phaseInfo.queryType!, perModelWebContext[modelId] || webContext, webSearchOn);
      const messages = [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: query, attachments: chatHistory[chatHistory.length - 1].attachments }
      ];

      const rawResponse = await callModel(modelId, messages, keys, signal, webSearchOn);
      const { confidence, cleanResponse } = parseSelfConfidence(rawResponse);

      modelResponses[modelId] = cleanResponse;
      selfReportedConfidence[modelId] = confidence;
    } catch (err) {
      modelResponses[modelId] = `[FAILED] ${err instanceof Error ? err.message : String(err)}`;
      selfReportedConfidence[modelId] = 'LOW';
    }
  });

  await Promise.all(modelPromises);
  phaseInfo.selfReportedConfidence = selfReportedConfidence;

  // Phase 4: Quality & Contradiction Analysis
  phaseInfo.currentPhase = 4;
  phaseInfo.phaseLabel = 'Analyzing Responses & Detecting Contradictions...';
  onProgress({ phase: 'Analyzing Responses & Detecting Contradictions...', ahfInfo: { ...phaseInfo } });

  const qualityScores = assessResponseQuality(modelResponses, phaseInfo.queryType!, expertWeights);
  const confidenceScores = calculateSmartConfidence(modelResponses, qualityScores, webContext, selfReportedConfidence, expertWeights);
  const contradictions = detectContradictions(modelResponses);

  phaseInfo.qualityScores = qualityScores;
  phaseInfo.confidenceScores = confidenceScores;
  phaseInfo.contradictions = contradictions;

  // Follow-up search if contradictions found
  if (contradictions.length > 0 && keys.tavily && webSearchOn) {
    phaseInfo.phaseLabel = 'Resolving Contradictions with Follow-up Search...';
    onProgress({ phase: 'Resolving Contradictions with Follow-up Search...', ahfInfo: { ...phaseInfo } });
    const followUp = await followUpSearch(contradictions, keys.tavily, signal);
    if (followUp.results) {
      webContext += `\n\n[CONTRADICTION RESOLUTION DATA]\n${followUp.results}`;
      phaseInfo.followUpSearchDone = true;
      phaseInfo.followUpSearchQuery = followUp.query;
    }
  }

  onProgress({ phase: 'Final Synthesis preparing...', ahfInfo: { ...phaseInfo } });

  // Phase 5: Synthesis (Judge Model)
  phaseInfo.currentPhase = 5;
  const judgeModelId = selectJudgeModel(selectedModels);
  const judgeModel = MODELS.find(m => m.id === judgeModelId);
  phaseInfo.phaseLabel = `Final Synthesis by ${judgeModel?.name || 'Judge Model'}...`;
  onProgress({ phase: `Final Synthesis by ${judgeModel?.name || 'Judge Model'}...`, ahfInfo: { ...phaseInfo } });

  // Build synthesis prompt
  let synthesisPrompt = `You are the ApexAI Nexus Synthesis Judge (${judgeModel?.fullName || 'Expert AI'}).
Your task is to synthesize a final, authoritative, and direct response based on the expert model outputs AND your own superior knowledge. If the user has provided any attachments (images, videos, etc.), you MUST analyze them and include relevant information in your response.

CRITICAL INSTRUCTIONS:
1. You are the smartest model. Do NOT just summarize the weaker models.
2. If the experts missed something important, ADD IT from your own knowledge.
3. If an expert is wrong, OVERRULE IT and explain the correct answer.
4. Create the ultimate, most accurate, and comprehensive master answer.
5. Provide a clear, direct, and well-structured response. Avoid unnecessary fluff and repetition.
6. Reply in the user's language.

### ORIGINAL QUERY:
${query}

### CONTEXT & MEMORY:
${conversationMemory}

### WEB RESEARCH CONTEXT:
${webContext || 'No web data available.'}

### EXPERT MODEL RESPONSES:
`;

  for (const modelId of selectedModels) {
    const model = MODELS.find(m => m.id === modelId);
    const response = modelResponses[modelId];
    const quality = qualityScores[modelId] || 0;
    const confidence = confidenceScores[modelId] || 0;
    synthesisPrompt += `\n--- EXPERT: ${model?.name} (Quality: ${quality}%, Confidence: ${confidence}%) ---\n${response}\n`;
  }

  if (contradictions.length > 0) {
    synthesisPrompt += `\n### DETECTED CONTRADICTIONS:\n${contradictions.join('\n')}\n⚠️ RESOLVE THESE CONTRADICTIONS using the web data and logical reasoning.`;
  }

  const synthesisMessages = [
    { role: 'system', content: synthesisPrompt },
    { role: 'user', content: `Please provide the final synthesized response for the query: "${query}"`, attachments: chatHistory[chatHistory.length - 1].attachments }
  ];

  interface FinalSearchResult {
    url: string;
    title: string;
  }

  let finalSearchResults: FinalSearchResult[] | undefined;

  const finalResponse = await streamModelResponse(
    judgeModelId,
    synthesisMessages,
    keys,
    onStream,
    signal,
    undefined,
    synthesisPrompt,
    webSearchOn,
    (results) => { finalSearchResults = results; }
  );

  return {
    finalText: finalResponse,
    modelResponses,
    webResults: finalSearchResults ? JSON.stringify(finalSearchResults) : (rawWebResults.length > 0 ? JSON.stringify(rawWebResults) : ''),
    ahfInfo: phaseInfo as AHFPhaseInfo
  };
}
