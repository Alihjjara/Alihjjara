// src/api/gemini.ts
import type { APIKeys, Attachment } from '../types';
import { GoogleGenAI } from '@google/genai';
import { sleep } from './helpers';

// ============================================
// Google Gemini Streaming API
// ============================================

interface GeminiContentPart {
  text?: string;
  inlineData?: { data: string; mimeType: string };
}

interface GeminiContent {
  role: string;
  parts: GeminiContentPart[];
}

function mergeConsecutiveMessages(
  chatMsgs: { role: string; content: string; attachments?: Attachment[] }[]
): { role: string; content: string; attachments?: Attachment[] }[] {
  const merged: { role: string; content: string; attachments?: Attachment[] }[] = [];
  for (const m of chatMsgs) {
    if (merged.length > 0 && merged[merged.length - 1].role === m.role) {
      merged[merged.length - 1].content += '\n\n' + m.content;
      if (m.attachments) {
        merged[merged.length - 1].attachments = [
          ...(merged[merged.length - 1].attachments || []),
          ...m.attachments
        ];
      }
    } else {
      merged.push({ ...m });
    }
  }
  return merged;
}

function buildGeminiContents(
  mergedMsgs: { role: string; content: string; attachments?: Attachment[] }[]
): GeminiContent[] {
  return mergedMsgs.map(m => {
    const parts: GeminiContentPart[] = [];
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
}

interface SearchResult {
  url: string;
  title: string;
}

export async function streamGemini(
  model: { apiModel: string; name: string },
  messages: { role: string; content: string; attachments?: Attachment[] }[],
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  webSearchOn?: boolean,
  keys?: APIKeys,
  onSearchResults?: (results: SearchResult[]) => void
): Promise<string> {
  const systemMsg = messages.find(m => m.role === 'system');
  const chatMsgs = messages.filter(m => m.role !== 'system');

  const apiKey = keys?.gemini || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error(`❌ ${model.name}: Missing API Key. Please click 'Switch Google Account' to select a key.`);
  }

  const ai = new GoogleGenAI({ apiKey });
  const mergedMsgs = mergeConsecutiveMessages(chatMsgs);
  const contents = buildGeminiContents(mergedMsgs);

  let attempt = 0;
  while (attempt < 3) {
    attempt++;
    try {
      if (signal?.aborted) throw new Error('Aborted');

      const responseStream = await ai.models.generateContentStream({
        model: model.apiModel,
        contents: contents as Parameters<typeof ai.models.generateContentStream>[0]['contents'],
        config: {
          systemInstruction: systemMsg?.content,
          tools: webSearchOn ? [{ googleSearch: {} }] : undefined,
        }
      });

      let fullText = '';
      let searchResultsSent = false;
      for await (const chunk of responseStream) {
        if (signal?.aborted) throw new Error('Aborted');
        const text = chunk.text || '';
        if (text) {
          fullText += text;
          onChunk(text);
        }
        if (!searchResultsSent && onSearchResults) {
          const candidates = chunk.candidates as Array<Record<string, unknown>> | undefined;
          const groundingMetadata = candidates?.[0]?.groundingMetadata as Record<string, unknown> | undefined;
          const chunks = groundingMetadata?.groundingChunks as Array<Record<string, unknown>> | undefined;
          if (chunks) {
            const results = chunks
              .map((c) => {
                const web = c.web as Record<string, string> | undefined;
                return { url: web?.uri || '', title: web?.title || '' };
              })
              .filter((c) => c.url);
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

// ============================================
// Google Gemini Non-Streaming API
// ============================================
export async function callGemini(
  model: { apiModel: string; name: string },
  messages: { role: string; content: string; attachments?: Attachment[] }[],
  signal?: AbortSignal,
  webSearchOn?: boolean,
  keys?: APIKeys
): Promise<string> {
  const systemMsg = messages.find(m => m.role === 'system');
  const chatMsgs = messages.filter(m => m.role !== 'system');

  const apiKey = keys?.gemini || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error(`❌ ${model.name}: Missing API Key. Please click 'Switch Google Account' to select a key.`);
  }

  const ai = new GoogleGenAI({ apiKey });
  const mergedMsgs = mergeConsecutiveMessages(chatMsgs);
  const contents = buildGeminiContents(mergedMsgs);

  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const response = await ai.models.generateContent({
        model: model.apiModel,
        contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
        config: {
          systemInstruction: systemMsg ? systemMsg.content : undefined,
          temperature: 0.7,
          tools: webSearchOn ? [{ googleSearch: {} }] : undefined,
        }
      });
      return response.text || '';
    } catch (err: unknown) {
      const error = err as Error & { name?: string; message?: string };
      if (error.message?.includes('429') || error.message?.includes('Rate limit')) {
        if (attempt < 2) { await sleep((attempt + 1) * 10000); continue; }
        throw new Error(`❌ ${model.name}: Rate limit. Wait and try again.`);
      }
      if (error.name === 'AbortError') throw err;
      if (error.message?.includes('❌')) throw err;
      if (attempt >= 2) throw new Error(`❌ ${model.name}: Connection failed. ${error.message}`);
      await sleep(3000);
    }
  }
  throw new Error(`❌ ${model.name} failed after 3 attempts`);
}
