import type { APIKeys } from '../types';

/**
 * Anti-Hallucination Verification System
 * Detects and flags potential hallucinations in AI-generated content
 */

export interface VerificationResult {
  isReliable: boolean;
  confidenceScore: number;
  flags: HallucinationFlag[];
  verifiedStatements: string[];
  suggestions: string[];
}

export interface HallucinationFlag {
  type: 'uncertain' | 'contradictory' | 'unverifiable' | 'speculative';
  severity: 'low' | 'medium' | 'high';
  text: string;
  reason: string;
}

/**
 * Verify AI-generated content for potential hallucinations
 */
export async function verifyContent(
  content: string,
  context?: string,
  _keys?: APIKeys
): Promise<VerificationResult> {
  const flags: HallucinationFlag[] = [];
  let reliabilityScore = 1.0;

  // Check for common hallucination patterns
  flags.push(...checkForUncertaintyMarkers(content));
  flags.push(...checkForSpeculativeLanguage(content));
  flags.push(...checkForUnverifiableClaims(content));

  // Check for contradictions if context is provided
  if (context) {
    flags.push(...checkForContradictions(content, context));
  }

  // Calculate overall reliability score based on flags
  reliabilityScore = calculateReliabilityScore(flags);

  // Extract potentially verified statements
  const verifiedStatements = extractVerifiedStatements(content);

  // Generate suggestions for improvement
  const suggestions = generateSuggestions(flags);

  return {
    isReliable: reliabilityScore >= 0.7,
    confidenceScore: reliabilityScore,
    flags,
    verifiedStatements,
    suggestions,
  };
}

/**
 * Check for uncertainty markers in text
 */
function checkForUncertaintyMarkers(content: string): HallucinationFlag[] {
  const flags: HallucinationFlag[] = [];
  const uncertaintyPatterns = [
    /\b(might be|possibly|perhaps|maybe|could be|seems like|appears to)\b/gi,
    /\b(I think|I believe|I'm not sure|I guess)\b/gi,
    /\b(probably|likely|potentially)\b/gi,
  ];

  uncertaintyPatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches && matches.length > 3) { // Threshold for flagging
      flags.push({
        type: 'uncertain',
        severity: 'low',
        text: matches.slice(0, 3).join(', '),
        reason: 'Multiple uncertainty markers detected',
      });
    }
  });

  return flags;
}

/**
 * Check for speculative language
 */
function checkForSpeculativeLanguage(content: string): HallucinationFlag[] {
  const flags: HallucinationFlag[] = [];
  const speculativePatterns = [
    /\b(would suggest|implies|suggests that|may indicate)\b/gi,
    /\b(theoretically|hypothetically|in theory)\b/gi,
    /\b(could possibly|might suggest)\b/gi,
  ];

  speculativePatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches && matches.length > 0) {
      flags.push({
        type: 'speculative',
        severity: 'medium',
        text: matches[0],
        reason: 'Speculative language detected',
      });
    }
  });

  return flags;
}

/**
 * Check for unverifiable claims
 */
function checkForUnverifiableClaims(content: string): HallucinationFlag[] {
  const flags: HallucinationFlag[] = [];
  
  // Check for claims about future events or predictions
  const futurePatterns = [
    /\b(will happen|will become|is going to|shall)\b/gi,
    /\b(in the future|eventually|someday)\b/gi,
  ];

  futurePatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches && matches.length > 2) {
      flags.push({
        type: 'unverifiable',
        severity: 'medium',
        text: matches.slice(0, 2).join(', '),
        reason: 'Unverifiable future predictions detected',
      });
    }
  });

  return flags;
}

/**
 * Check for contradictions with provided context
 */
function checkForContradictions(content: string, context: string): HallucinationFlag[] {
  const flags: HallucinationFlag[] = [];
  
  // Extract key statements from both texts
  const contentStatements = extractKeyStatements(content);
  const contextStatements = extractKeyStatements(context);

  // Check for contradictions
  contentStatements.forEach(statement => {
    contextStatements.forEach(contextStatement => {
      if (areContradictory(statement, contextStatement)) {
        flags.push({
          type: 'contradictory',
          severity: 'high',
          text: statement,
          reason: `Contradicts: ${contextStatement}`,
        });
      }
    });
  });

  return flags;
}

/**
 * Extract key statements from text
 */
function extractKeyStatements(text: string): string[] {
  // Split into sentences and return complete sentences
  return text
    .split(/[.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 20 && s.length < 200);
}

/**
 * Check if two statements are contradictory
 */
function areContradictory(stmt1: string, stmt2: string): boolean {
  // Simple contradiction detection
  const negationWords = ['not', 'never', 'no', 'neither', 'nor', 'cannot'];
  
  const hasNegation1 = negationWords.some(word => 
    new RegExp(`\\b${word}\\b`, 'i').test(stmt1)
  );
  const hasNegation2 = negationWords.some(word => 
    new RegExp(`\\b${word}\\b`, 'i').test(stmt2)
  );

  // Check if they contain similar content but different negation
  const words1 = stmt1.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const words2 = stmt2.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  
  const commonWords = words1.filter(w => words2.includes(w));
  const similarityScore = commonWords.length / Math.max(words1.length, words2.length);

  return similarityScore > 0.5 && (hasNegation1 !== hasNegation2);
}

/**
 * Calculate overall reliability score
 */
function calculateReliabilityScore(flags: HallucinationFlag[]): number {
  let score = 1.0;
  
  flags.forEach(flag => {
    const penalty = flag.severity === 'high' ? 0.3 : 
                    flag.severity === 'medium' ? 0.15 : 0.05;
    score -= penalty;
  });

  return Math.max(0, Math.min(1, score));
}

/**
 * Extract potentially verified statements
 */
function extractVerifiedStatements(content: string): string[] {
  const statements = extractKeyStatements(content);
  
  // Filter statements that look verifiable
  return statements.filter(stmt => {
    // Statements with specific data, numbers, or citations
    return /\d+/.test(stmt) || 
           /\b(study|research|data|statistics|according|source|reference)\b/i.test(stmt);
  });
}

/**
 * Generate improvement suggestions
 */
function generateSuggestions(flags: HallucinationFlag[]): string[] {
  const suggestions: string[] = [];
  
  if (flags.some(f => f.type === 'uncertain')) {
    suggestions.push('Consider providing more definitive language with supporting evidence');
  }
  
  if (flags.some(f => f.type === 'contradictory')) {
    suggestions.push('Review and resolve contradictory statements');
  }
  
  if (flags.some(f => f.type === 'unverifiable')) {
    suggestions.push('Avoid making claims about future events without clear evidence');
  }
  
  if (flags.some(f => f.type === 'speculative')) {
    suggestions.push('Label speculative content clearly or provide evidence');
  }

  if (suggestions.length === 0) {
    suggestions.push('Content appears reliable based on initial analysis');
  }

  return suggestions;
}

/**
 * Batch verify multiple pieces of content
 */
export async function verifyBatch(
  contents: Array<{ content: string; context?: string }>,
  _keys?: APIKeys
): Promise<VerificationResult[]> {
  return Promise.all(contents.map(item =>
    verifyContent(item.content, item.context)
  ));
}
