// src/api/image.ts
import type { APIKeys } from '../types';
import { GoogleGenAI } from '@google/genai';

// ============================================
// Image Generation (Gemini)
// ============================================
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
