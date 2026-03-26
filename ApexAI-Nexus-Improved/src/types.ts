export interface APIKeys {
  groq: string;
  sambanova: string;
  openrouter: string;
  tavily: string;
  mistral: string;
  gemini: string;
}

export type ModelId = 
  | 'llama4' | 'deepseek-v3.2' | 'gemini-3.1-pro-math' | 'deepseek-r1' | 'llama-3.3' 
  | 'hunter-alpha' | 'glm-5' | 'gemini-3-flash' | 'gemini-3.1-pro' | 'gemini-3.1-flash-lite' | 'llama4-maverick' 
  | 'nemotron-3-super' | 'mistral-large' | 'mistral-medium' | 'codestral';

export interface ModelConfig {
  id: ModelId;
  name: string;
  fullName: string;
  provider: 'groq' | 'sambanova' | 'openrouter' | 'google' | 'mistral';
  apiModel: string;
  color: string;
  colorClass: string;
  icon: string;
  description: string;
  vision?: boolean;
}

export interface AHFPhaseInfo {
  currentPhase: number;
  totalPhases: number;
  phaseLabel: string;
  modelSearchResults?: Record<string, string>;
  confidenceScores?: Record<string, number>;
  qualityScores?: Record<string, number>;
  contradictions?: string[];
  resolvedContradictions?: string[];
  conversationMemory?: string;
  queryType?: 'simple' | 'complex' | 'research' | 'technical' | 'creative';
  expertWeights?: Record<string, number>;
  selfReportedConfidence?: Record<string, 'HIGH' | 'MEDIUM' | 'LOW'>;
  followUpSearchDone?: boolean;
  followUpSearchQuery?: string;
  verificationStatus?: 'passed' | 'warnings' | 'failed';
  verificationNotes?: string[];
}

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // Base64 encoded data
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  models?: ModelId[];
  modelResponses?: Record<string, string>;
  searchResults?: string;
  isFusion?: boolean;
  isStreaming?: boolean;
  editedAt?: number;
  ahfInfo?: AHFPhaseInfo;
  attachments?: Attachment[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  type?: 'chat' | 'app-builder' | 'image-generator' | 'university-hub';
}

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
}

// University Learning Mode Types
export interface CourseMaterial {
  id: string;
  title: string;
  type: 'textbook' | 'article' | 'notes' | 'handout';
  content: string;
  metadata?: {
    author?: string;
    year?: number;
    subject?: string;
    tags?: string[];
  };
}

export interface LearningModule {
  id: string;
  title: string;
  description: string;
  materials: CourseMaterial[];
  createdAt: number;
  updatedAt: number;
}

export interface LearningAnalysis {
  moduleId: string;
  keyPoints: string[];
  summary: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  topics: string[];
  confidence: number;
  hallucinationFlags: string[];
  verifiedFacts: string[];
}

export interface LearningQuery {
  query: string;
  context?: LearningModule;
  modules?: LearningModule[];
}