// src/utils/markdown.ts

// Detect if text contains Arabic/RTL characters
export function isRTL(text: string): boolean {
  if (!text) return false;
  const arabicPattern = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  // Check first 200 chars for Arabic content
  const sample = text.slice(0, 200);
  const arabicChars = (sample.match(new RegExp(arabicPattern.source, 'g')) || []).length;
  const latinChars = (sample.match(/[a-zA-Z]/g) || []).length;
  return arabicChars > latinChars;
}
