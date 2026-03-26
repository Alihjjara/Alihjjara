// src/api/helpers.ts
import type { APIKeys, Attachment } from '../types';

// ============================================
// ENDPOINTS & HELPERS
// ============================================
export const ENDPOINTS: Record<string, string> = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  sambanova: 'https://api.sambanova.ai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  mistral: 'https://api.mistral.ai/v1/chat/completions',
};

export function getKey(provider: string, keys: APIKeys): string {
  if (provider === 'groq') return keys.groq;
  if (provider === 'sambanova') return keys.sambanova;
  if (provider === 'mistral') return keys.mistral;
  return keys.openrouter;
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export const TODAY = (): string =>
  new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

// ============================================
// CORE: fetch with timeout
// ============================================
export async function fetchWithTimeout(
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
// ============================================
export function extractText(data: Record<string, unknown>): string {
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

  if (content && content.length > 5) {
    return content;
  }

  const thinkingText = reasoning || reasoningContent || detailsText;
  if (thinkingText) {
    let cleaned = thinkingText;
    cleaned = cleaned.replace(/<think>/gi, '').replace(/<\/think>/gi, '');
    cleaned = cleaned.replace(/^(thinking|let me think|let me reason|reasoning)[:.\s]*/i, '');
    cleaned = cleaned.trim();

    if (content) {
      return content + '\n\n' + cleaned;
    }
    return cleaned;
  }

  return content || '';
}

// ============================================
// Base64 text decoder
// ============================================
export function decodeBase64Text(base64: string): string {
  try {
    const binString = atob(base64);
    const bytes = new Uint8Array(binString.length);
    for (let i = 0; i < binString.length; i++) {
      bytes[i] = binString.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return "[Error decoding file content]";
  }
}

// ============================================
// Format messages for OpenAI-compatible APIs
// ============================================

interface ContentPart {
  type: string;
  text?: string;
  image_url?: { url: string };
}

export function formatMessagesForOpenAI(
  model: { vision?: boolean },
  messages: { role: string; content: string; attachments?: Attachment[] }[]
): Array<{ role: string; content: string | ContentPart[] }> {
  return messages.map(m => {
    let textContent = m.content || '';
    let hasImages = false;
    let hasUnreadableFiles = false;
    const imageContents: ContentPart[] = [];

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
      const content: ContentPart[] = [];
      if (textContent.trim()) content.push({ type: 'text', text: textContent });
      content.push(...imageContents);
      return { role: m.role, content };
    }

    return { role: m.role, content: textContent };
  });
}
