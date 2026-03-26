import { useState } from 'react';
import { BookOpen, FileText, Download, Trash2, ChevronDown, ChevronUp, AlertTriangle, CheckCircle } from 'lucide-react';
import type { CourseMaterial, LearningAnalysis } from '../types';

interface LearningContentProps {
  materials: CourseMaterial[];
  analysis?: LearningAnalysis;
  onMaterialDelete?: (materialId: string) => void;
  onMaterialDownload?: (material: CourseMaterial) => void;
}

export default function LearningContent({
  materials,
  analysis,
  onMaterialDelete,
  onMaterialDownload,
}: LearningContentProps) {
  const [expandedMaterial, setExpandedMaterial] = useState<string | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const getMaterialIcon = (type: string) => {
    switch (type) {
      case 'textbook':
        return '📚';
      case 'article':
        return '📄';
      case 'notes':
        return '📝';
      case 'handout':
        return '📋';
      default:
        return '📄';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'textbook':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'article':
        return 'text-green-400 bg-green-500/10 border-green-500/30';
      case 'notes':
        return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      case 'handout':
        return 'text-purple-400 bg-purple-500/10 border-purple-500/30';
      default:
        return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
    }
  };

  return (
    <div className="space-y-4">
      {/* Materials Section */}
      <div className="rounded-xl p-4" style={{ 
        background: 'rgba(10,10,22,0.95)',
        border: '1px solid rgba(255,255,255,0.1)' 
      }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              Course Materials ({materials.length})
            </h3>
          </div>
        </div>

        {materials.length === 0 ? (
          <div className="text-center py-8 text-white/40">
            <FileText size={32} className="mx-auto mb-2 opacity-50" />
            <p className="text-xs">No materials uploaded yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {materials.map((material) => (
              <div
                key={material.id}
                className="rounded-lg overflow-hidden"
                style={{ 
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.05)' 
                }}
              >
                <button
                  onClick={() => setExpandedMaterial(
                    expandedMaterial === material.id ? null : material.id
                  )}
                  className="w-full flex items-center justify-between p-3 text-left hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-xl">{getMaterialIcon(material.type)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white/90 truncate">
                        {material.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${getTypeColor(material.type)}`}>
                          {material.type}
                        </span>
                        {material.metadata?.author && (
                          <span className="text-[10px] text-white/30">
                            {material.metadata.author}
                          </span>
                        )}
                      </div>
                    </div>
                    {expandedMaterial === material.id ? (
                      <ChevronUp size={14} className="text-white/40 shrink-0" />
                    ) : (
                      <ChevronDown size={14} className="text-white/40 shrink-0" />
                    )}
                  </div>
                </button>

                {expandedMaterial === material.id && (
                  <div className="px-3 pb-3 border-t border-white/5">
                    <div className="mt-3 p-3 rounded-lg" style={{ 
                      background: 'rgba(0,0,0,0.3)',
                      maxHeight: '300px',
                      overflowY: 'auto' 
                    }}>
                      <pre className="text-xs text-white/70 whitespace-pre-wrap font-mono">
                        {material.content}
                      </pre>
                    </div>
                    
                    {material.metadata?.tags && material.metadata.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {material.metadata.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="text-[10px] px-2 py-1 rounded-full text-white/50 bg-white/5"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-2">
                      {onMaterialDownload && (
                        <button
                          onClick={() => onMaterialDownload(material)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          <Download size={12} />
                          Download
                        </button>
                      )}
                      {onMaterialDelete && (
                        <button
                          onClick={() => onMaterialDelete(material.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Analysis Section */}
      {analysis && (
        <div className="rounded-xl p-4" style={{ 
          background: 'rgba(10,10,22,0.95)',
          border: '1px solid rgba(255,255,255,0.1)' 
        }}>
          <button
            onClick={() => setShowAnalysis(!showAnalysis)}
            className="w-full flex items-center justify-between mb-4"
          >
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-nexus-400" />
              <h3 className="text-sm font-bold text-white">
                Learning Analysis
              </h3>
            </div>
            {showAnalysis ? (
              <ChevronUp size={14} className="text-white/40" />
            ) : (
              <ChevronDown size={14} className="text-white/40" />
            )}
          </button>

          {showAnalysis && (
            <div className="space-y-4">
              {/* Summary */}
              <div>
                <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                  Summary
                </h4>
                <p className="text-sm text-white/80 leading-relaxed">
                  {analysis.summary}
                </p>
              </div>

              {/* Key Points */}
              <div>
                <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                  Key Points
                </h4>
                <ul className="space-y-1.5">
                  {analysis.keyPoints.map((point, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2 text-xs text-white/70"
                    >
                      <span className="text-emerald-400 mt-0.5">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Difficulty & Topics */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                    Difficulty
                  </h4>
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                    analysis.difficulty === 'beginner' ? 'bg-green-500/20 text-green-400' :
                    analysis.difficulty === 'intermediate' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {analysis.difficulty}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                    Confidence
                  </h4>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${analysis.confidence * 100}%`,
                          background: analysis.confidence > 0.7 ? '#10b981' : 
                                     analysis.confidence > 0.4 ? '#f59e0b' : '#ef4444'
                        }}
                      />
                    </div>
                    <span className="text-xs text-white/60 font-mono">
                      {Math.round(analysis.confidence * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Topics */}
              {analysis.topics.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                    Topics Covered
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.topics.map((topic, index) => (
                      <span
                        key={index}
                        className="text-[11px] px-2.5 py-1 rounded-full text-white/70 bg-white/5 border border-white/10"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Hallucination Flags */}
              {analysis.hallucinationFlags.length > 0 && (
                <div className="p-3 rounded-lg" style={{ 
                  background: 'rgba(245,158,11,0.1)',
                  border: '1px solid rgba(245,158,11,0.2)' 
                }}>
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle size={14} className="text-yellow-400" />
                    <h4 className="text-xs font-semibold text-yellow-400 uppercase tracking-wider">
                      Potential Issues ({analysis.hallucinationFlags.length})
                    </h4>
                  </div>
                  <ul className="space-y-1">
                    {analysis.hallucinationFlags.map((flag, index) => (
                      <li key={index} className="text-xs text-yellow-200/80">
                        ⚠️ {flag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Verified Facts */}
              {analysis.verifiedFacts.length > 0 && (
                <div className="p-3 rounded-lg" style={{ 
                  background: 'rgba(16,185,129,0.1)',
                  border: '1px solid rgba(16,185,129,0.2)' 
                }}>
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle size={14} className="text-emerald-400" />
                    <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                      Verified Facts ({analysis.verifiedFacts.length})
                    </h4>
                  </div>
                  <ul className="space-y-1">
                    {analysis.verifiedFacts.map((fact, index) => (
                      <li key={index} className="text-xs text-emerald-200/80">
                        ✓ {fact}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
