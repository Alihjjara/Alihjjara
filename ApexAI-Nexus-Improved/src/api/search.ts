// src/api/search.ts
import type { ModelId, TavilyResult } from '../types';
import { fetchWithTimeout, TODAY } from './helpers';

// ============================================
// Tavily Web Search
// ============================================
export async function searchTavily(
  query: string,
  apiKey: string,
  signal?: AbortSignal,
  depth: 'basic' | 'advanced' = 'basic',
  maxResults: number = 5
): Promise<TavilyResult[]> {
  if (!apiKey) return [];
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
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((r: Record<string, string>) => ({
      title: r.title,
      url: r.url,
      content: r.content,
    }));
  } catch { return []; }
}

export function formatSearchResults(results: TavilyResult[]): string {
  if (!results.length) return '';
  return results.map((r, i) =>
    `[${i + 1}] ${r.title}\n   ${r.content.slice(0, 600)}\n   🔗 ${r.url}`
  ).join('\n\n');
}

// ============================================
// Smart + Context-Aware Web Queries
// ============================================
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
      const topArabic = [...new Set(arabicEntities)].slice(0, 3).join(' ');
      queries.splice(1, 0, `${topArabic} ${originalQuery}`);
    }
  }

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long' });

  queries.push(`${originalQuery} latest news update ${currentMonth} ${currentYear}`);

  const unique = [...new Set(queries)];
  return unique.slice(0, 5);
}

// ============================================
// Multi-Query Deep Web Search
// ============================================
export async function searchWebDeep(
  originalQuery: string,
  modelIds: ModelId[],
  apiKey: string,
  queryType: string,
  conversationContext: string,
  signal?: AbortSignal
): Promise<{ combined: string; perModel: Record<string, string>; rawResults: TavilyResult[] }> {
  if (!apiKey) return { combined: '', perModel: {}, rawResults: [] };

  const queries = generateSmartSearchQueries(originalQuery, queryType, conversationContext).slice(0, 2);
  const allResults: TavilyResult[] = [];
  const perModel: Record<string, string> = {};

  const searchPromises = queries.map((q, i) => searchTavily(q, apiKey, signal, i === 0 ? 'advanced' : 'basic', 5));
  const results = await Promise.all(searchPromises);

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
    const modelSpecificResults = results[i % results.length] || [];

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

// ============================================
// Follow-up Search for Contradiction Resolution
// ============================================
export async function followUpSearch(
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
