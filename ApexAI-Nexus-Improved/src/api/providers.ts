// src/api/providers.ts
import type { APIKeys, ModelId, Attachment } from '../types';
import { MODELS } from '../config';
import { ENDPOINTS, getKey, sleep, fetchWithTimeout, extractText, formatMessagesForOpenAI, TODAY } from './helpers';
import { streamGemini, callGemini } from './gemini';

// ============================================
// CORE: Call model (non-streaming)
// ============================================
export async function callModel(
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

// ============================================
// Stream OpenAI-compatible models
// ============================================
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
            } catch {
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

interface SearchResult {
  url: string;
  title: string;
}

export async function streamModelResponse(
  modelId: ModelId,
  chatMessages: { role: string; content: string; attachments?: Attachment[] }[],
  keys: APIKeys,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  webContext?: string,
  customSystemPrompt?: string,
  webSearchOn?: boolean,
  onSearchResults?: (results: SearchResult[]) => void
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

  const messages = [
    { role: 'system', content: systemContent },
    ...chatMessages.filter(m => m.content?.trim() || (m.attachments && m.attachments.length > 0)),
  ];

  if (model.provider === 'google') {
    return streamGemini(model, messages, onChunk, signal, webSearchOn, keys, onSearchResults);
  }

  return streamOpenAICompatible(model, messages, keys, onChunk, signal);
}
