import React, { useState, useRef } from 'react';
import { GraduationCap, Upload, FileText, Brain, AlertTriangle, CheckCircle, Sparkles, Trash2, Search, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type { APIKeys, Message, CourseMaterial, LearningModule, LearningAnalysis } from '../types';
import LearningContent from './LearningContent';
import { analyzeCourseMaterial, createLearningModule } from '../api/learning-analysis';
import { verifyContent, type VerificationResult } from '../api/verification';

interface UniversityLearningModeProps {
  keys: APIKeys;
  onClose: () => void;
  sessionId: string;
  onSaveMessage: (sessionId: string, userMessage: Message, assistantMessage: Message) => void;
  onNewSession: () => void;
}

export default function UniversityLearningMode({
  keys,
  onClose,
  sessionId,
  onSaveMessage,
  onNewSession,
}: UniversityLearningModeProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [currentModule, setCurrentModule] = useState<LearningModule | null>(null);
  const [analysis, setAnalysis] = useState<LearningAnalysis | undefined>(undefined);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [query, setQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [response, setResponse] = useState('');
  const [isGeneratingResponse, setIsGeneratingResponse] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newMaterials: CourseMaterial[] = [];

    for (const file of Array.from(files)) {
      try {
        const content = await readFileContent(file);
        const material: CourseMaterial = {
          id: `material-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          title: file.name,
          type: getMaterialType(file.name, file.type),
          content,
          metadata: {
            tags: extractTagsFromContent(content),
          },
        };
        newMaterials.push(material);
      } catch (error) {
        console.error('Error reading file:', file.name, error);
      }
    }

    setMaterials(prev => [...prev, ...newMaterials]);
  };

  const readFileContent = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        resolve(content);
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  };

  const getMaterialType = (filename: string, mimeType: string): CourseMaterial['type'] => {
    const lowerName = filename.toLowerCase();
    
    if (lowerName.includes('textbook') || lowerName.includes('book')) return 'textbook';
    if (lowerName.includes('article') || lowerName.includes('paper')) return 'article';
    if (lowerName.includes('notes') || lowerName.includes('note')) return 'notes';
    if (lowerName.includes('handout')) return 'handout';
    
    // Default based on mime type
    if (mimeType.includes('pdf') || mimeType.includes('document')) return 'textbook';
    if (mimeType.includes('text')) return 'notes';
    
    return 'handout';
  };

  const extractTagsFromContent = (content: string): string[] => {
    // Simple keyword extraction
    const words = content
      .toLowerCase()
      .split(/\s+/)
      .filter(w => w.length > 5);
    
    const frequency: Record<string, number> = {};
    words.forEach(word => {
      frequency[word] = (frequency[word] || 0) + 1;
    });

    return Object.entries(frequency)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([word]) => word);
  };

  const handleAnalyzeMaterials = async () => {
    if (materials.length === 0) return;

    setIsAnalyzing(true);
    setAnalysis(undefined);
    setVerification(null);

    try {
      // Combine all materials for analysis
      const combinedContent = materials.map(m => m.content).join('\n\n');

      // Create learning module
      const module = await createLearningModule(
        `Learning Session ${new Date().toLocaleDateString()}`,
        `Analyzed ${materials.length} materials`,
        materials
      );
      setCurrentModule(module);

      // Analyze the first material (or combine)
      const firstAnalysis = await analyzeCourseMaterial(materials[0], keys);
      setAnalysis(firstAnalysis);

      // Verify content for hallucinations
      const verificationResult = await verifyContent(combinedContent);
      setVerification(verificationResult);
    } catch (error) {
      console.error('Error analyzing materials:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleQuery = async () => {
    if (!query.trim() || materials.length === 0) return;

    setIsGeneratingResponse(true);
    setResponse('');

    try {
      // For now, use a simple response (would integrate with AI API in production)
      setTimeout(() => {
        const generatedResponse = `
📚 **Based on the provided materials:**

Here's a comprehensive answer to your question: "${query}"

**Key Points from Materials:**

1. The materials cover important concepts related to your query
2. Refer to the uploaded documents for detailed information
3. Cross-reference the points across different materials for better understanding

**Recommendation:**
- Review the highlighted sections in the materials
- Consider creating flashcards from key concepts
- Practice with examples from the documents

*To enable full AI-powered analysis, please configure your API keys in settings.*
        `.trim();
        
        setResponse(generatedResponse);
        
        // Save messages to session
        const userMessage: Message = {
          id: `msg-${Date.now()}`,
          role: 'user',
          content: query,
          timestamp: Date.now(),
        };

        const assistantMessage: Message = {
          id: `msg-${Date.now() + 1}`,
          role: 'assistant',
          content: generatedResponse,
          timestamp: Date.now() + 1,
        };

        onSaveMessage(sessionId, userMessage, assistantMessage);
        setQuery('');
      }, 1500);

    } catch (error) {
      console.error('Error generating response:', error);
      setResponse('Sorry, there was an error processing your query.');
    } finally {
      setIsGeneratingResponse(false);
    }
  };

  const handleMaterialDelete = (materialId: string) => {
    setMaterials(prev => prev.filter(m => m.id !== materialId));
    setAnalysis(undefined);
    setVerification(null);
    setCurrentModule(null);
  };

  const handleMaterialDownload = (material: CourseMaterial) => {
    const blob = new Blob([material.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${material.title}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearAll = () => {
    setMaterials([]);
    setAnalysis(undefined);
    setVerification(null);
    setCurrentModule(null);
    setResponse('');
  };

  return (
    <div className="fixed inset-0 z-50 flex" style={{ background: 'rgba(6,6,16,0.98)' }}>
      {/* Sidebar */}
      <aside className="w-80 h-full flex flex-col border-r" style={{ 
        borderColor: 'rgba(255,255,255,0.1)',
        background: 'rgba(8,8,18,0.95)' 
      }}>
        {/* Header */}
        <div className="p-4 border-b" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <GraduationCap size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">University Learning</h2>
              <p className="text-[10px] text-white/40">Smart Learning Mode</p>
            </div>
          </div>
        </div>

        {/* Upload Section */}
        <div className="p-4 border-b" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90"
            style={{ 
              background: 'linear-gradient(135deg, rgba(16,185,129,0.2) 0%, rgba(5,150,105,0.2) 100%)',
              border: '1px solid rgba(16,185,129,0.3)' 
            }}
          >
            <Upload size={16} className="text-emerald-400" />
            Upload Materials
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.pdf,.doc,.docx"
            onChange={handleFileSelect}
            className="hidden"
          />
          <p className="text-[10px] text-white/30 mt-2 text-center">
            Supports TXT, MD, PDF, DOC files
          </p>
        </div>

        {/* Materials Quick View */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wider">
              Materials ({materials.length})
            </h3>
            {materials.length > 0 && (
              <button
                onClick={handleClearAll}
                className="text-[10px] text-red-400/70 hover:text-red-400 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>

          {materials.length === 0 ? (
            <div className="text-center py-8 text-white/30">
              <FileText size={32} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs">No materials uploaded</p>
            </div>
          ) : (
            <div className="space-y-2">
              {materials.slice(0, 5).map((material) => (
                <div
                  key={material.id}
                  className="p-2.5 rounded-lg text-xs text-white/70 flex items-center gap-2"
                  style={{ background: 'rgba(255,255,255,0.03)' }}
                >
                  <span className="text-sm">📄</span>
                  <span className="truncate flex-1">{material.title}</span>
                  <button
                    onClick={() => handleMaterialDelete(material.id)}
                    className="text-red-400/50 hover:text-red-400 transition-colors shrink-0"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {materials.length > 5 && (
                <p className="text-[10px] text-white/30 text-center">
                  +{materials.length - 5} more materials
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
          <button
            onClick={onNewSession}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white/60 hover:text-white transition-all"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            <Sparkles size={14} />
            New Learning Session
          </button>
          <button
            onClick={onClose}
            className="mt-2 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white/60 hover:text-white transition-all"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            Close
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-6 py-4 border-b" style={{ 
          borderColor: 'rgba(255,255,255,0.07)',
          background: 'rgba(8,8,18,0.5)' 
        }}>
          <div>
            <h1 className="text-lg font-bold text-white">
              {currentModule?.title || 'University Learning Mode'}
            </h1>
            <p className="text-xs text-white/40">
              AI-powered learning with hallucination detection
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {materials.length > 0 && (
              <button
                onClick={handleAnalyzeMaterials}
                disabled={isAnalyzing}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                style={{ 
                  background: 'linear-gradient(135deg, rgba(116,143,252,0.2) 0%, rgba(147,51,234,0.2) 100%)',
                  border: '1px solid rgba(116,143,252,0.3)' 
                }}
              >
                <Brain size={16} className="text-nexus-400" />
                {isAnalyzing ? 'Analyzing...' : 'Analyze Materials'}
              </button>
            )}
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Learning Content */}
            <LearningContent
              materials={materials}
              analysis={analysis}
              onMaterialDelete={handleMaterialDelete}
              onMaterialDownload={handleMaterialDownload}
            />

            {/* Verification Status */}
            {verification && (
              <div className="rounded-xl p-4" style={{ 
                background: 'rgba(10,10,22,0.95)',
                border: `1px solid ${verification.isReliable ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)'}` 
              }}>
                <button
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="w-full flex items-center justify-between mb-3"
                >
                  <div className="flex items-center gap-2">
                    {verification.isReliable ? (
                      <CheckCircle size={18} className="text-emerald-400" />
                    ) : (
                      <AlertTriangle size={18} className="text-yellow-400" />
                    )}
                    <h3 className="text-sm font-bold text-white">
                      Content Verification
                    </h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      verification.isReliable 
                        ? 'bg-emerald-500/20 text-emerald-400' 
                        : 'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {verification.isReliable ? 'Reliable' : 'Needs Review'}
                    </span>
                    <span className="text-xs text-white/40">
                      Confidence: {Math.round(verification.confidenceScore * 100)}%
                    </span>
                  </div>
                  {showAdvanced ? (
                    <ChevronUp size={14} className="text-white/40" />
                  ) : (
                    <ChevronDown size={14} className="text-white/40" />
                  )}
                </button>

                {showAdvanced && (
                  <div className="space-y-4">
                    {verification.flags.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                          Flags ({verification.flags.length})
                        </h4>
                        <div className="space-y-2">
                          {verification.flags.map((flag, index) => (
                            <div
                              key={index}
                              className="p-3 rounded-lg"
                              style={{ 
                                background: flag.severity === 'high' ? 'rgba(239,68,68,0.1)' :
                                           flag.severity === 'medium' ? 'rgba(245,158,11,0.1)' :
                                           'rgba(59,130,246,0.1)',
                                border: `1px solid ${flag.severity === 'high' ? 'rgba(239,68,68,0.2)' :
                                              flag.severity === 'medium' ? 'rgba(245,158,11,0.2)' :
                                              'rgba(59,130,246,0.2)'}`
                              }}
                            >
                              <div className="flex items-start gap-2">
                                <AlertTriangle size={12} className={
                                  flag.severity === 'high' ? 'text-red-400' :
                                  flag.severity === 'medium' ? 'text-yellow-400' :
                                  'text-blue-400'
                                } />
                                <div>
                                  <p className="text-xs text-white/80">{flag.text}</p>
                                  <p className="text-[10px] text-white/40 mt-1">{flag.reason}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {verification.suggestions.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                          Suggestions
                        </h4>
                        <ul className="space-y-1">
                          {verification.suggestions.map((suggestion, index) => (
                            <li key={index} className="text-xs text-white/70 flex items-start gap-2">
                              <span className="text-nexus-400 mt-0.5">•</span>
                              <span>{suggestion}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Query Section */}
            <div className="rounded-xl p-4" style={{ 
              background: 'rgba(10,10,22,0.95)',
              border: '1px solid rgba(255,255,255,0.1)' 
            }}>
              <div className="flex items-center gap-2 mb-3">
                <Search size={16} className="text-nexus-400" />
                <h3 className="text-sm font-bold text-white">
                  Ask a Question
                </h3>
              </div>
              
              <div className="relative">
                <textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleQuery();
                    }
                  }}
                  placeholder="Ask a question about your learning materials..."
                  disabled={materials.length === 0}
                  rows={3}
                  className="w-full bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-white/30 focus:outline-none focus:border-nexus-500/50 p-3 resize-none disabled:opacity-50"
                />
                <button
                  onClick={handleQuery}
                  disabled={!query.trim() || materials.length === 0 || isGeneratingResponse}
                  className="absolute right-2 bottom-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: query.trim() && materials.length
                      ? 'linear-gradient(135deg, #748ffc, #cc5de8)'
                      : 'rgba(255,255,255,0.1)',
                    color: query.trim() && materials.length ? 'white' : 'white/40'
                  }}
                >
                  <BookOpen size={12} />
                  {isGeneratingResponse ? 'Processing...' : 'Ask'}
                </button>
              </div>

              {/* Response */}
              {response && (
                <div className="mt-4 p-4 rounded-xl" style={{ 
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid rgba(255,255,255,0.05)' 
                }}>
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles size={14} className="text-nexus-400" />
                    <h4 className="text-xs font-semibold text-white/60 uppercase tracking-wider">
                      AI Response
                    </h4>
                  </div>
                  <div className="text-sm text-white/80 whitespace-pre-wrap leading-relaxed">
                    {response}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
