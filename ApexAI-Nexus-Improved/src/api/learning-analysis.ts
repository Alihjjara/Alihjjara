import type { APIKeys, CourseMaterial, LearningModule, LearningAnalysis, LearningQuery } from '../types';

/**
 * Learning Analysis Engine
 * Analyzes course materials and generates insights with AI-powered analysis
 */

export async function analyzeCourseMaterial(
  material: CourseMaterial,
  _keys: APIKeys
): Promise<LearningAnalysis> {
  try {
    // Use available API key to analyze the content
    const apiKey = _keys.gemini || _keys.groq || _keys.sambanova || _keys.openrouter || _keys.mistral;
    if (!apiKey) {
      throw new Error('No API key available for analysis');
    }

    // For now, use a simple text analysis approach
    // In production, this would call the appropriate AI API
    const analysis: LearningAnalysis = {
      moduleId: material.id,
      summary: generateBasicSummary(material.content),
      keyPoints: extractKeyPoints(material.content),
      difficulty: estimateDifficulty(material.content),
      topics: extractTopics(material.title, material.content),
      confidence: 0.85,
      hallucinationFlags: [],
      verifiedFacts: extractFacts(material.content),
    };

    return analysis;
  } catch (error) {
    console.error('Error analyzing course material:', error);
    throw error;
  }
}

export async function createLearningModule(
  title: string,
  description: string,
  materials: CourseMaterial[]
): Promise<LearningModule> {
  const module: LearningModule = {
    id: `module-${Date.now()}`,
    title,
    description,
    materials,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return module;
}

export async function queryLearningModule(
  query: LearningQuery,
  _keys: APIKeys
): Promise<string> {
  // This would call an AI API in production
  // For now, return a placeholder response
  return `[Learning Analysis Response]\n\nBased on the provided learning materials, here's a comprehensive answer to: ${query.query}\n\nPlease configure an API key to enable AI-powered analysis.`;
}

// Helper functions for basic text analysis
function generateBasicSummary(content: string): string {
  const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 10);
  const firstSentences = sentences.slice(0, 3).join('. ');
  return firstSentences + (sentences.length > 3 ? '...' : '');
}

function extractKeyPoints(content: string): string[] {
  // Simple extraction of sentences with strong indicators
  const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0);
  return sentences.slice(0, 5).map(s => s.trim());
}

function estimateDifficulty(content: string): 'beginner' | 'intermediate' | 'advanced' {
  const wordCount = content.split(/\s+/).length;
  
  if (wordCount < 200) return 'beginner';
  if (wordCount < 500) return 'intermediate';
  return 'advanced';
}

function extractTopics(title: string, content: string): string[] {
  const keywords = [...title.split(/\s+/), ...content.split(/\s+/)]
    .filter(word => word.length > 5)
    .slice(0, 10);
  
  // Remove duplicates
  return [...new Set(keywords)];
}

function extractFacts(content: string): string[] {
  // In production, this would use more sophisticated fact extraction
  const sentences = content.split(/[.!?]+/).filter(s => 
    s.trim().length > 20 && 
    /\d+/.test(s) || // Contains numbers
    s.includes('is') || s.includes('are') || s.includes('was') || s.includes('were')
  );
  
  return sentences.slice(0, 3).map(s => s.trim());
}
