// src/api.ts
import type { APIKeys, ModelId, TavilyResult, AHFPhaseInfo, Attachment } from './types';
import { MODELS } from './config';
import { GoogleGenAI } from '@google/genai';

// ============================================
// ENDPOINTS & HELPERS
// ============================================
const ENDPOINTS: Record<string, string> = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  sambanova: 'https://api.sambanova.ai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  mistral: 'https://api.mistral.ai/v1/chat/completions',
};

function getKey(provider: string, keys: APIKeys) {
  if (provider === 'groq') return keys.groq;
  if (provider === 'sambanova') return keys.sambanova;
  if (provider === 'mistral') return keys.mistral;
  return keys.openrouter;
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const TODAY = () => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

// ============================================
// CORE: fetch with timeout
// ============================================
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = 30000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const originalSignal = options.signal;
  if (originalSignal) {
    originalSignal.addEventListener('abort', () => controller.abort());
  }
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    // Do not clear timeout here, let it protect the body parsing as well
    // We will wrap the json/text methods to clear the timeout when done
    const originalJson = res.json.bind(res);
    const originalText = res.text.bind(res);
    
    res.json = async () => {
      try { 
        return await originalJson(); 
      } catch (err: unknown) {
        if (controller.signal.aborted && !originalSignal?.aborted) {
          throw new Error('Request timed out while reading response. Try again.');
        }
        throw err;
      } finally { 
        clearTimeout(timeoutId); 
      }
    };
    res.text = async () => {
      try { 
        return await originalText(); 
      } catch (err: unknown) {
        if (controller.signal.aborted && !originalSignal?.aborted) {
          throw new Error('Request timed out while reading response. Try again.');
        }
        throw err;
      } finally { 
        clearTimeout(timeoutId); 
      }
    };
    
    return res;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    const error = err as Error;
    if (controller.signal.aborted && !originalSignal?.aborted) {
      throw new Error('Request timed out. Try again.');
    }
    throw error;
  }
}

// ============================================
// Extract text from response
// Handles thinking/reasoning models that return
// content in reasoning fields instead of content
// ============================================
function extractText(data: Record<string, unknown>): string {
  const choices = data?.choices as Array<Record<string, unknown>> | undefined;
  const msg = choices?.[0]?.message as Record<string, unknown> | undefined;
  if (!msg) return '';

  const content = ((msg.content as string) || '').trim();
  const reasoning = ((msg.reasoning as string) || '').trim();
  const reasoningContent = ((msg.reasoning_content as string) || '').trim();
  const reasoningDetails = msg.reasoning_details as Array<Record<string, unknown>> | undefined;
  const detailsText = (Array.isArray(reasoningDetails) && reasoningDetails.length > 0)
    ? ((reasoningDetails[0]?.text as string) || '').trim()
    : '';

  // Priority 1: If content has real text, use it
  if (content && content.length > 5) {
    return content;
  }

  // Priority 2: If content is empty/short but reasoning exists,
  // the model was in "thinking mode" — return the reasoning as the answer
  const thinkingText = reasoning || reasoningContent || detailsText;
  if (thinkingText) {
    // Clean up thinking markers if present
    let cleaned = thinkingText;
    // Remove <think>...</think> tags but keep content
    cleaned = cleaned.replace(/<think>/gi, '').replace(/<\/think>/gi, '');
    // Remove common thinking prefixes
    cleaned = cleaned.replace(/^(thinking|let me think|let me reason|reasoning)[:.\s]*/i, '');
    cleaned = cleaned.trim();

    // If we also have some content, combine them
    if (content) {
      return content + '\n\n' + cleaned;
    }
    return cleaned;
  }

  // Priority 3: Return whatever content we have, even if short
  return content || '';
}

// ============================================
// Google Gemini API
// ============================================
async function streamGemini(
  model: { apiModel: string; name: string },
  messages: { role: string; content: string; attachments?: Attachment[] }[],
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  webSearchOn?: boolean,
  keys?: APIKeys,
  onSearchResults?: (results: any[]) => void
): Promise<string> {
  const systemMsg = messages.find(m => m.role === 'system');
  const chatMsgs = messages.filter(m => m.role !== 'system');
  
  let apiKey = keys?.gemini || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error(`❌ ${model.name}: Missing API Key. Please click 'Switch Google Account' to select a key.`);
  }

  const ai = new GoogleGenAI({ apiKey });

  const mergedMsgs: { role: string; content: string; attachments?: Attachment[] }[] = [];
  for (const m of chatMsgs) {
    if (mergedMsgs.length > 0 && mergedMsgs[mergedMsgs.length - 1].role === m.role) {
      mergedMsgs[mergedMsgs.length - 1].content += '\n\n' + m.content;
      if (m.attachments) {
        mergedMsgs[mergedMsgs.length - 1].attachments = [
          ...(mergedMsgs[mergedMsgs.length - 1].attachments || []),
          ...m.attachments
        ];
      }
    } else {
      mergedMsgs.push({ ...m });
    }
  }

  const contents = mergedMsgs.map(m => {
    const parts: any[] = [];
    if (m.attachments) {
      for (const att of m.attachments) {
        parts.push({
          inlineData: {
            data: att.data,
            mimeType: att.mimeType
          }
        });
      }
    }
    if (m.content) {
      parts.push({ text: m.content });
    }
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  let attempt = 0;
  while (attempt < 3) {
    attempt++;
    try {
      if (signal?.aborted) throw new Error('Aborted');
      
      const responseStream = await ai.models.generateContentStream({
        model: model.apiModel,
        contents: contents as any,
        config: {
          systemInstruction: systemMsg?.content,
          tools: webSearchOn ? [{ googleSearch: {} }] : undefined,
        }
      });

      let fullText = '';
      let searchResultsSent = false;
      for await (const chunk of responseStream) {
        if (signal?.aborted) throw new Error('Aborted');
        const text = (chunk as any).text || '';
        if (text) {
          fullText += text;
          onChunk(text);
        }
        if (!searchResultsSent && onSearchResults) {
          const chunks = (chunk as any).candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (chunks) {
            const results = chunks.map((c: any) => ({ url: c.web?.uri, title: c.web?.title })).filter((c: any) => c.url);
            if (results.length > 0) {
              onSearchResults(results);
              searchResultsSent = true;
            }
          }
        }
      }

      if (!fullText) {
        throw new Error(`❌ ${model.name} returned empty response`);
      }
      return fullText;
    } catch (err: unknown) {
      const error = err as Error & { name?: string };
      if (error.name === 'AbortError' || error.message === 'Aborted') throw err;
      if (error.message === 'Failed to fetch' || error.message?.includes('timed out')) {
        if (attempt < 2) { await sleep(3000); continue; }
        throw new Error(`❌ ${model.name}: Connection failed.`);
      }
      if (attempt >= 2) throw err;
      await sleep(3000);
    }
  }
  throw new Error(`❌ ${model.name} failed after 3 attempts`);
}

async function callGemini(
  model: { apiModel: string; name: string },
  messages: { role: string; content: string; attachments?: Attachment[] }[],
  signal?: AbortSignal,
  webSearchOn?: boolean,
  keys?: APIKeys
): Promise<string> {
  const systemMsg = messages.find(m => m.role === 'system');
  const chatMsgs = messages.filter(m => m.role !== 'system');
  
  let apiKey = keys?.gemini || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error(`❌ ${model.name}: Missing API Key. Please click 'Switch Google Account' to select a key.`);
  }

  const ai = new GoogleGenAI({ apiKey: apiKey });

  const mergedMsgs: { role: string; content: string; attachments?: Attachment[] }[] = [];
  for (const m of chatMsgs) {
    if (mergedMsgs.length > 0 && mergedMsgs[mergedMsgs.length - 1].role === m.role) {
      mergedMsgs[mergedMsgs.length - 1].content += '\n\n' + m.content;
      if (m.attachments) {
        mergedMsgs[mergedMsgs.length - 1].attachments = [
          ...(mergedMsgs[mergedMsgs.length - 1].attachments || []),
          ...m.attachments
        ];
      }
    } else {
      mergedMsgs.push({ ...m });
    }
  }

  const contents = mergedMsgs.map(m => {
    const parts: any[] = [];
    if (m.attachments) {
      for (const att of m.attachments) {
        parts.push({
          inlineData: {
            data: att.data,
            mimeType: att.mimeType
          }
        });
      }
    }
    if (m.content) {
      parts.push({ text: m.content });
    }
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const response = await ai.models.generateContent({
        model: model.apiModel,
        contents: contents as any,
        config: {
          systemInstruction: systemMsg ? systemMsg.content : undefined,
          temperature: 0.7,
          tools: webSearchOn ? [{ googleSearch: {} }] : undefined,
        }
      });
      return response.text || '';
    } catch (err: any) {
      if (err.message?.includes('429') || err.message?.includes('Rate limit')) {
        if (attempt < 2) { await sleep((attempt + 1) * 10000); continue; }
        throw new Error(`❌ ${model.name}: Rate limit. Wait and try again.`);
      }
      if (err.name === 'AbortError') throw err;
      if (err.message?.includes('❌')) throw err;
      if (attempt >= 2) throw new Error(`❌ ${model.name}: Connection failed. ${err.message}`);
      await sleep(3000);
    }
  }
  throw new Error(`❌ ${model.name} failed after 3 attempts`);
}

function decodeBase64Text(base64: string): string {
  try {
    const binString = atob(base64);
    const bytes = new Uint8Array(binString.length);
    for (let i = 0; i < binString.length; i++) {
      bytes[i] = binString.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch (e) {
    return "[Error decoding file content]";
  }
}

function formatMessagesForOpenAI(
  model: { vision?: boolean },
  messages: { role: string; content: string; attachments?: Attachment[] }[]
) {
  return messages.map(m => {
    let textContent = m.content || '';
    let hasImages = false;
    let hasUnreadableFiles = false;
    const imageContents: any[] = [];

    if (m.attachments && m.attachments.length > 0) {
      for (const att of m.attachments) {
        if (att.mimeType.startsWith('image/')) {
          hasImages = true;
          if (model.vision) {
            imageContents.push({
              type: 'image_url',
              image_url: { url: `data:${att.mimeType};base64,${att.data}` }
            });
          }
        } else if (
          att.mimeType.startsWith('text/') || 
          att.mimeType === 'application/json' ||
          att.mimeType === 'application/javascript' ||
          att.name.endsWith('.md') ||
          att.name.endsWith('.csv') ||
          att.name.endsWith('.ts') ||
          att.name.endsWith('.tsx') ||
          att.name.endsWith('.py')
        ) {
          // Decode text file and append to text content
          const decodedText = decodeBase64Text(att.data);
          textContent += `\n\n--- File: ${att.name} ---\n${decodedText}\n--- End of File ---\n`;
        } else {
          hasUnreadableFiles = true;
        }
      }
    }

    if (hasImages && !model.vision) {
      const visionWarning = "[System Note: The user attached an image, but you (this model) do not have vision capabilities to see it. Please politely inform the user that you cannot see images.]";
      textContent = textContent.trim() ? `${textContent}\n\n${visionWarning}` : visionWarning;
    }
    
    if (hasUnreadableFiles) {
      const fileWarning = "[System Note: The user attached a file (like a PDF or binary) that you cannot read directly. Please inform the user that you cannot read this type of file and suggest they copy-paste the text or use a model with native document support like Gemini 3.1 Pro.]";
      textContent = textContent.trim() ? `${textContent}\n\n${fileWarning}` : fileWarning;
    }

    if (hasImages && model.vision) {
      const content: any[] = [];
      if (textContent.trim()) content.push({ type: 'text', text: textContent });
      content.push(...imageContents);
      return { role: m.role, content };
    }

    return { role: m.role, content: textContent };
  });
}

// ============================================
// CORE: Call model (non-streaming)
// ============================================
async function callModel(
  modelId: ModelId,
  messages: { role: string; content: string; attachments?: Attachment[] }[],
  keys: APIKeys,
  signal?: AbortSignal,
  webSearchOn?: boolean
): Promise<string> {
  const model = MODELS.find(m => m.id === modelId);
  if (!model) throw new Error(`Unknown model: ${modelId}`);

  if (model.provider === 'google') {
    return callGemini(model, messages, signal, webSearchOn, keys);
  }

  const apiKey = getKey(model.provider, keys);
  if (!apiKey) throw new Error(`❌ Missing API key for ${model.provider}. Open Settings.`);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  };
  if (model.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://apexai-nexus.app';
    headers['X-Title'] = 'ApexAI Nexus';
  }
  const endpoint = ENDPOINTS[model.provider];

  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const maxTokens = 4000;

      const formattedMessages = formatMessagesForOpenAI(model, messages);

      const res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model.apiModel,
          messages: formattedMessages,
          stream: false,
          max_tokens: maxTokens,
          temperature: 0.7,
        }),
        signal,
      }, 90000);

      if (res.status === 429) {
        if (attempt < 2) { await sleep((attempt + 1) * 3000); continue; }
        throw new Error(`❌ ${model.name}: Rate limit.`);
      }
      if (res.status >= 500) {
        if (attempt < 2) { await sleep(5000); continue; }
        const txt = await res.text();
        throw new Error(`❌ ${model.name} server error (${res.status}): ${txt}`);
      }
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`❌ ${model.name} error (${res.status}): ${txt}`);
      }
      const data = await res.json();
      const text = extractText(data);
      if (!text) {
        if (attempt < 2) { await sleep(2000); continue; }
        throw new Error(`❌ ${model.name} returned empty response`);
      }
      return text;
    } catch (err: unknown) {
      const error = err as Error & { name?: string };
      if (error.name === 'AbortError') throw err;
      if (error.message === 'Failed to fetch' || error.message?.includes('timed out')) {
        if (attempt < 2) { await sleep(3000); continue; }
        throw new Error(`❌ ${model.name}: Connection failed.`);
      }
      if (attempt >= 2) throw err;
      await sleep(3000);
    }
  }
  throw new Error(`❌ ${model.name} failed after 3 attempts`);
}

async function streamOpenAICompatible(
  model: { apiModel: string; name: string; provider: string; vision?: boolean },
  messages: { role: string; content: string; attachments?: Attachment[] }[],
  keys: APIKeys,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const apiKey = getKey(model.provider, keys);
  if (!apiKey) throw new Error(`❌ Missing API key for ${model.provider}. Open Settings.`);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  };
  if (model.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://apexai-nexus.app';
    headers['X-Title'] = 'ApexAI Nexus';
  }
  const endpoint = ENDPOINTS[model.provider];

  const formattedMessages = formatMessagesForOpenAI(model, messages);

  let attempt = 0;
  while (attempt < 3) {
    attempt++;
    try {
      if (signal?.aborted) throw new Error('Aborted');
      
      const maxTokens = 4000;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model.apiModel,
          messages: formattedMessages,
          stream: true,
          max_tokens: maxTokens,
          temperature: 0.7,
        }),
        signal,
      });

      if (!res.ok) {
        const txt = await res.text();
        if (res.status === 429 && attempt < 3) { await sleep(3000 * attempt); continue; }
        throw new Error(`❌ ${model.name} error (${res.status}): ${txt}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No reader available');

      const decoder = new TextDecoder();
      let fullText = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (signal?.aborted) {
          reader.cancel();
          throw new Error('Aborted');
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;
          if (trimmed.startsWith('data: ')) {
            try {
              const data = JSON.parse(trimmed.slice(6));
              const chunk = data.choices?.[0]?.delta?.content || data.choices?.[0]?.delta?.reasoning_content || '';
              if (chunk) {
                fullText += chunk;
                onChunk(chunk);
              }
            } catch (e) {
              // Ignore parse errors for incomplete chunks
            }
          }
        }
      }
      
      if (!fullText) throw new Error(`❌ ${model.name} returned empty response`);
      return fullText;

    } catch (err: unknown) {
      const error = err as Error & { name?: string };
      if (error.name === 'AbortError' || error.message === 'Aborted') throw err;
      if (attempt >= 3) throw err;
      await sleep(3000);
    }
  }
  throw new Error(`❌ ${model.name} failed after 3 attempts`);
}

// ============================================
// Stream model response (for UI) — true streaming
// ============================================
export async function streamModelResponse(
  modelId: ModelId,
  chatMessages: { role: string; content: string; attachments?: Attachment[] }[],
  keys: APIKeys,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  webContext?: string,
  customSystemPrompt?: string,
  webSearchOn?: boolean,
  onSearchResults?: (results: any[]) => void
): Promise<string> {
  const model = MODELS.find(m => m.id === modelId);
  if (!model) throw new Error(`Unknown model: ${modelId}`);

  let systemContent = customSystemPrompt
    ? customSystemPrompt
    : `You are ${model.fullName}. Be helpful, accurate, and direct. Provide a clear and correct answer FIRST, then you may provide more details if necessary. Reply in the user's language. Today: ${TODAY()}. If the user provides any attachments (images, videos, etc.), you MUST analyze them and include relevant information in your response.`;

  if (webContext && !(webSearchOn && model.provider === 'google')) {
    systemContent += `\n\n[🌐 LIVE WEB DATA - USE THIS FOR CURRENT INFO]\n${webContext}\n⚠️ ALWAYS use this live data for current facts, scores, prices, news.`;
  } else if (webSearchOn && model.provider === 'google') {
    systemContent += `\n\n[🌐 LIVE WEB SEARCH ENABLED]\nYou have access to the Google Search tool. You MUST use it to search for current events, real-time information, news, or any facts you are unsure about. Do not guess current information.`;
  }

  const messages =[
    { role: 'system', content: systemContent },
    ...chatMessages.filter(m => m.content?.trim() || (m.attachments && m.attachments.length > 0)),
  ];

  if (model.provider === 'google') {
    return streamGemini(model, messages, onChunk, signal, webSearchOn, keys, onSearchResults);
  }

  return streamOpenAICompatible(model, messages, keys, onChunk, signal);
}


// ══════════════════════════════════════════════════════════════
// ✨ Expert Weighting System
// ══════════════════════════════════════════════════════════════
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

function getExpertWeights(queryType: string, modelIds: ModelId[]): Record<string, number> {
  const weights: Record<string, number> = {};
  const typeWeights = EXPERT_WEIGHTS[queryType] || EXPERT_WEIGHTS['complex'];
  for (const id of modelIds) {
    weights[id] = typeWeights[id] || 1.0;
  }
  return weights;
}


// ══════════════════════════════════════════════════════════════
// Structured Response Protocol
// ══════════════════════════════════════════════════════════════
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


// ══════════════════════════════════════════════════════════════
// Parse Self-Reported Confidence from response
// ══════════════════════════════════════════════════════════════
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
// 🌐 TAVILY WEB SEARCH — DEEP MODE
// ============================================
export async function searchTavily(
  query: string,
  apiKey: string,
  signal?: AbortSignal,
  depth: 'basic' | 'advanced' = 'basic',
  maxResults: number = 5
): Promise<TavilyResult[]> {
  if (!apiKey) return[];
  try {
    const res = await fetchWithTimeout('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        max_results: maxResults,
        search_depth: depth,
      }),
      signal,
    }, 15000);
    if (!res.ok) return[];
    const data = await res.json();
    return (data.results ||[]).map((r: Record<string, string>) => ({
      title: r.title,
      url: r.url,
      content: r.content,
    }));
  } catch { return[]; }
}

export function formatSearchResults(results: TavilyResult[]): string {
  if (!results.length) return '';
  return results.map((r, i) =>
    `[${i + 1}] ${r.title}\n   ${r.content.slice(0, 600)}\n   🔗 ${r.url}`
  ).join('\n\n');
}


// ══════════════════════════════════════════════════════════════
// Smart + Context-Aware Web Queries
// ══════════════════════════════════════════════════════════════
function generateSmartSearchQueries(
  originalQuery: string,
  queryType: string,
  conversationContext: string
): string[] {
  const queries: string[] = [originalQuery];
  const q = originalQuery.toLowerCase();
  const words = originalQuery.split(' ');

  switch (queryType) {
    case 'technical': {
      const techKeywords = q.match(/\b(python|javascript|typescript|react|vue|angular|node|sql|css|html|api|docker|kubernetes|git|linux|aws|azure|rust|go|java|c\+\+|swift|kotlin|next\.?js|tailwind|prisma|graphql|mongodb|postgresql|redis|firebase)\b/gi);
      if (techKeywords && techKeywords.length > 0) {
        queries.push(`${originalQuery} ${techKeywords[0]} solution example code`);
      } else {
        queries.push(`${originalQuery} programming solution example`);
      }
      break;
    }
    case 'research': {
      const entityMatch = originalQuery.match(/(?:who|what|where|when|how|من|ما|أين|متى|كيف|كم)\s+(.+)/i);
      if (entityMatch) {
        queries.push(`${entityMatch[1].trim()} latest update details 2025`);
      } else if (q.match(/\b(price|سعر|cost|score|نتيجة|stock|weather|طقس)\b/i)) {
        queries.push(`${originalQuery} today real-time current live`);
      } else {
        queries.push(`${originalQuery} latest news statistics facts 2025`);
      }
      break;
    }
    case 'creative': {
      queries.push(`${originalQuery} examples inspiration creative ideas`);
      break;
    }
    default: {
      if (words.length > 3) {
        queries.push(`${originalQuery} explained analysis comprehensive`);
      } else {
        queries.push(`what is ${originalQuery} complete guide overview`);
      }
    }
  }

  // Context-Aware: extract entities from conversation history
  if (conversationContext && conversationContext.length > 20) {
    const contextEntities = conversationContext.match(/[A-Z][a-z]{2,}(?:\s[A-Z][a-z]{2,})*/g);
    const arabicEntities = conversationContext.match(/[\u0600-\u06FF]{3,}/g);

    if (contextEntities && contextEntities.length > 0) {
      const topEntities = [...new Set(contextEntities)].slice(0, 3).join(' ');
      queries.splice(1, 0, `${topEntities} ${originalQuery}`);
    } else if (arabicEntities && arabicEntities.length > 0) {
      const topArabic =[...new Set(arabicEntities)].slice(0, 3).join(' ');
      queries.splice(1, 0, `${topArabic} ${originalQuery}`);
    }
  }

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long' });
  
  // Force adding current time context to ensure freshest results
  queries.push(`${originalQuery} latest news update ${currentMonth} ${currentYear}`);

  const unique = [...new Set(queries)];
  return unique.slice(0, 5);
}


// ══════════════════════════════════════════════════════════════
// Multi-Query Deep Web Search
// ══════════════════════════════════════════════════════════════
export async function searchWebDeep(
  originalQuery: string,
  modelIds: ModelId[],
  apiKey: string,
  queryType: string,
  conversationContext: string,
  signal?: AbortSignal
): Promise<{ combined: string; perModel: Record<string, string>; rawResults: TavilyResult[] }> {
  if (!apiKey) return { combined: '', perModel: {}, rawResults:[] };

  const queries = generateSmartSearchQueries(originalQuery, queryType, conversationContext).slice(0, 2);
  const allResults: TavilyResult[] =[];
  const perModel: Record<string, string> = {};

  // All search queries in parallel
  const searchPromises = queries.map((q, i) => searchTavily(q, apiKey, signal, i === 0 ? 'advanced' : 'basic', 5));
  const results = await Promise.all(searchPromises);

  // Deduplicate by URL
  const seenUrls = new Set<string>();
  for (const resultSet of results) {
    for (const r of resultSet) {
      if (!seenUrls.has(r.url)) {
        seenUrls.add(r.url);
        allResults.push(r);
      }
    }
  }

  const combined = formatSearchResults(allResults);

  // Distribute results per model with specific angles
  for (let i = 0; i < modelIds.length; i++) {
    const modelQuery = queries[i % queries.length];
    const modelSpecificResults = results[i % results.length] ||[];

    let modelContext = `🔍 Search Query: "${modelQuery}"\n📅 Searched: ${TODAY()} — REAL TIME\n\n`;
    modelContext += `📊 Total web results found: ${allResults.length}\n\n`;
    modelContext += formatSearchResults(allResults);

    if (modelSpecificResults.length > 0) {
      modelContext += `\n\n📌 Priority results for your analysis angle:\n`;
      modelContext += formatSearchResults(modelSpecificResults.slice(0, 3));
    }

    perModel[modelIds[i]] = modelContext;
  }

  return { combined, perModel, rawResults: allResults };
}


// ══════════════════════════════════════════════════════════════
// Follow-up Search for Contradiction Resolution
// ══════════════════════════════════════════════════════════════
async function followUpSearch(
  contradictions: string[],
  apiKey: string,
  signal?: AbortSignal
): Promise<{ results: string; query: string }> {
  if (!apiKey || contradictions.length === 0) return { results: '', query: '' };

  const disputedFacts = contradictions.map(c => {
    const contextMatch = c.match(/Context:\s*"([^"]+)"/);
    const valueMatch = c.match(/says\s+"([^"]+)"/g);
    if (contextMatch) return contextMatch[1];
    if (valueMatch) return valueMatch.join(' vs ');
    return c.replace(/[⚠️📅🔴]/g, '').slice(0, 80);
  });

  const followUpQuery = `${disputedFacts[0]} verified facts accurate data 2025`;

  try {
    const results = await searchTavily(followUpQuery, apiKey, signal, 'basic', 5);
    return {
      results: formatSearchResults(results),
      query: followUpQuery,
    };
  } catch {
    return { results: '', query: followUpQuery };
  }
}


// ══════════════════════════════════════════════════════════════
// Response Quality Filtering
// ══════════════════════════════════════════════════════════════
function assessResponseQuality(
  modelResponses: Record<string, string>,
  queryType: string,
  expertWeights: Record<string, number>
): Record<string, number> {
  const scores: Record<string, number> = {};

  const weakPhrases =[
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

    const numberCount = (response.match(/\d+/g) ||[]).length;
    if (numberCount >= 8) score += 20;
    else if (numberCount >= 5) score += 15;
    else if (numberCount >= 2) score += 8;

    if (response.includes('```')) score += 10;
    if ((response.match(/^[-*•]\s/gm) ||[]).length >= 3) score += 8;
    if ((response.match(/^#{1,3}\s/gm) ||[]).length >= 2) score += 5;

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


// ══════════════════════════════════════════════════════════════
// Semantic Confidence Scoring
// ══════════════════════════════════════════════════════════════
function calculateSmartConfidence(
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
  for (const[modelId, claims] of Object.entries(modelClaims)) {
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
      const otherClaims = modelClaims[otherId] ||[];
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

function extractBigrams(text: string): string[] {
  const words = text.toLowerCase()
    .replace(/[^\w\s\u0600-\u06FF]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2);

  const bigrams: string[] =[];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }
  return bigrams;
}


// ══════════════════════════════════════════════════════════════
// Contradiction Detection
// ══════════════════════════════════════════════════════════════
function detectContradictions(
  modelResponses: Record<string, string>
): string[] {
  const contradictions: string[] =[];
  const validResponses = Object.entries(modelResponses).filter(
    ([, r]) => !r.startsWith('[FAILED') && r.length > 20
  );

  if (validResponses.length < 2) return [];

  const modelNumbers: Record<string, Array<{ context: string; value: string }>> = {};
  const modelDates: Record<string, Array<{ context: string; value: string }>> = {};

  for (const [modelId, response] of validResponses) {
    const sentences = response.split(/[.!?\n]+/).filter(s => s.trim().length > 10);
    const numbers: Array<{ context: string; value: string }> =[];
    const dates: Array<{ context: string; value: string }> =[];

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

      const nums1 = modelNumbers[id1] ||[];
      const nums2 = modelNumbers[id2] ||[];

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
      const dates2 = modelDates[id2] ||[];
      for (const d1 of dates1) {
        for (const d2 of dates2) {
          const ctx1Words = new Set(d1.context.toLowerCase().split(/\s+/).filter(w => w.length > 3));
          const ctx2Words = new Set(d2.context.toLowerCase().split(/\s+/).filter(w => w.length > 3));
          const overlap =[...ctx1Words].filter(w => ctx2Words.has(w)).length;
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


// ══════════════════════════════════════════════════════════════
// Memory-Aware Fusion
// ══════════════════════════════════════════════════════════════
function buildConversationMemory(
  conversationHistory: { role: string; content: string }[]
): string {
  if (conversationHistory.length === 0) return '';

  const recent = conversationHistory.slice(-30);
  const topics = new Set<string>();
  const keyDecisions: string[] = [];
  const userPreferences: string[] = [];
  const confirmedFacts: string[] =[];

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


// ══════════════════════════════════════════════════════════════
// AHF v3.0 Core Orchestration
// ══════════════════════════════════════════════════════════════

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

const MODEL_POWER_RANKING = [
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
  // Sort selected models by their power ranking (lower index = higher power)
  const sortedModels = [...models].sort((a, b) => {
    const rankA = MODEL_POWER_RANKING.indexOf(a);
    const rankB = MODEL_POWER_RANKING.indexOf(b);
    
    // If a model is not in the ranking array, put it at the end
    if (rankA === -1 && rankB === -1) return 0;
    if (rankA === -1) return 1;
    if (rankB === -1) return -1;
    
    return rankA - rankB;
  });

  // The strongest model is always the judge
  return sortedModels[0] || models[0];
}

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
  
  // Phase 2: Web Search (if research or technical)
  phaseInfo.currentPhase = 2;
  phaseInfo.phaseLabel = 'Deep Web Research (Tavily AI)...';
  onProgress({ phase: 'Deep Web Research (Tavily AI)...', ahfInfo: { ...phaseInfo } });
  
  let webContext = '';
  let perModelWebContext: Record<string, string> = {};
  let rawWebResults: any[] = [];
  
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
    
    // Pass the FULL response to the Judge to ensure maximum detail and accuracy
    synthesisPrompt += `\n--- EXPERT: ${model?.name} (Quality: ${quality}%, Confidence: ${confidence}%) ---\n${response}\n`;
  }

  if (contradictions.length > 0) {
    synthesisPrompt += `\n### DETECTED CONTRADICTIONS:\n${contradictions.join('\n')}\n⚠️ RESOLVE THESE CONTRADICTIONS using the web data and logical reasoning.`;
  }

  const synthesisMessages = [
    { role: 'system', content: synthesisPrompt },
    { role: 'user', content: `Please provide the final synthesized response for the query: "${query}"`, attachments: chatHistory[chatHistory.length - 1].attachments }
  ];

  let finalSearchResults: any[] | undefined;

  // Call judge model with streaming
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

export async function generateImage(
  prompt: string,
  keys: APIKeys,
  modelId: string = 'gemini-2.5-flash-image'
): Promise<string> {
  const apiKey = keys.gemini || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) throw new Error('Gemini API key is required for image generation.');

  const ai = new GoogleGenAI({ apiKey });
  
  const response = await ai.models.generateContent({
    model: modelId,
    contents: {
      parts: [
        {
          text: prompt,
        },
      ],
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const base64EncodeString = part.inlineData.data;
      return `data:${part.inlineData.mimeType || 'image/png'};base64,${base64EncodeString}`;
    }
  }

  throw new Error('No image generated in the response.');
}
