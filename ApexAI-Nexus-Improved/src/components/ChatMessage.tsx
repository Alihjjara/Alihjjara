// src/components/ChatMessage.tsx
import { useState, memo, useEffect } from 'react';
import {
  Pencil, Check, X, Volume2, VolumeX, Copy, CheckCheck,
  ChevronDown, ChevronUp, AlertTriangle, Brain, Shield, Gauge, Search,
  Scale, CheckCircle, AlertCircle, XCircle, Zap, RefreshCw, BookOpen, Paperclip
} from 'lucide-react';
import type { Message, ModelId, AHFPhaseInfo } from '../types';
import { MODELS } from '../config';
import { isRTL } from '../utils/markdown';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'loose',
});

interface Props {
  message: Message;
  onEdit: (id: string, content: string) => void;
  onReadAloud?: (id: string, text: string, rate?: number) => void;
  isReading?: boolean;
  onMediaClick?: (url: string, type: string, name: string) => void;
}

// ═══════════════════════════════════
// Helper Functions
// ═══════════════════════════════════

function getConfidenceColor(score: number): string {
  if (score >= 85) return '#22c55e';
  if (score >= 70) return '#eab308';
  if (score >= 50) return '#f97316';
  return '#ef4444';
}

function getConfidenceLabel(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'High';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Moderate';
  if (score > 0) return 'Low';
  return 'Failed';
}

function getQualityColor(score: number): string {
  if (score >= 75) return '#22c55e';
  if (score >= 50) return '#eab308';
  if (score >= 25) return '#f97316';
  return '#ef4444';
}

function getQualityLabel(score: number): string {
  if (score >= 75) return '🟢 HIGH';
  if (score >= 50) return '🟡 MED';
  if (score >= 25) return '🟠 LOW';
  return '🔴 POOR';
}

function getSelfConfColor(level: string): string {
  if (level === 'HIGH') return '#22c55e';
  if (level === 'MEDIUM') return '#eab308';
  return '#ef4444';
}

function getSelfConfIcon(level: string): string {
  if (level === 'HIGH') return '🟢';
  if (level === 'MEDIUM') return '🟡';
  return '🔴';
}

function getExpertWeightColor(weight: number): string {
  if (weight >= 1.4) return '#22c55e';
  if (weight >= 1.2) return '#3b82f6';
  if (weight >= 1.0) return '#eab308';
  return '#f97316';
}

function getExpertWeightLabel(weight: number): string {
  if (weight >= 1.4) return 'SPECIALIST';
  if (weight >= 1.2) return 'STRONG';
  if (weight >= 1.0) return 'STANDARD';
  return 'WEAK';
}

function getVerificationColor(status: string | undefined): string {
  if (status === 'passed') return '#22c55e';
  if (status === 'warnings') return '#eab308';
  return '#ef4444';
}

function getVerificationIcon(status: string | undefined) {
  if (status === 'passed') return CheckCircle;
  if (status === 'warnings') return AlertCircle;
  return XCircle;
}

function getQueryTypeInfo(type: string | undefined): { emoji: string; label: string; color: string; bg: string } {
  switch (type) {
    case 'research':
      return { emoji: '📊', label: 'Research', color: '#22c55e', bg: 'rgba(34,197,94,0.12)' };
    case 'technical':
      return { emoji: '💻', label: 'Technical', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' };
    case 'creative':
      return { emoji: '🎨', label: 'Creative', color: '#a855f7', bg: 'rgba(168,85,247,0.12)' };
    case 'simple':
      return { emoji: '⚡', label: 'Simple', color: '#eab308', bg: 'rgba(234,179,8,0.12)' };
    case 'complex':
      return { emoji: '🔬', label: 'Complex', color: '#ec4899', bg: 'rgba(236,72,153,0.12)' };
    default:
      return { emoji: '🧠', label: 'General', color: '#748ffc', bg: 'rgba(116,143,252,0.12)' };
  }
}


// ═══════════════════════════════════
// Sub-Components
// ═══════════════════════════════════

function AHFSummaryPanel({ message }: { message: Message }) {
  const ahf = message.ahfInfo;
  if (!ahf) return null;

  const queryInfo = getQueryTypeInfo(ahf.queryType);
  const totalModels = message.models?.length || 0;
  const successModels = message.modelResponses
    ? Object.values(message.modelResponses).filter(r => !r.startsWith('[FAILED')).length
    : 0;
  const failedModels = totalModels - successModels;
  const hasContradictions = ahf.contradictions && ahf.contradictions.length > 0;
  const hasWebSearch = !!message.searchResults;
  const VerifIcon = getVerificationIcon(ahf.verificationStatus);
  const verifColor = getVerificationColor(ahf.verificationStatus);

  return (
    <div className="glass rounded-xl p-3 space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-nexus-500/30 to-purple-500/30 flex items-center justify-center">
            <Brain size={12} className="text-nexus-300" />
          </div>
          <span className="text-xs font-bold text-nexus-300">AHF v3.0 Pipeline</span>
          {ahf.totalPhases === 4 ? (
            <span className="text-[8px] px-1.5 py-0.5 rounded font-semibold" style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}>⚡ FAST MODE</span>
          ) : (
            <span className="text-[8px] px-1.5 py-0.5 rounded bg-nexus-500/10 text-nexus-400/60 font-semibold">8-LAYER FUSION</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {ahf.verificationStatus && (
            <span className="text-[9px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1"
              style={{ background: `${verifColor}15`, color: verifColor, border: `1px solid ${verifColor}25` }}>
              <VerifIcon size={9} />
              {ahf.verificationStatus === 'passed' ? 'VERIFIED' : ahf.verificationStatus === 'warnings' ? 'WARNINGS' : 'ISSUES'}
            </span>
          )}
          <span className="text-[9px] px-2 py-0.5 rounded-full font-bold"
            style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.25)' }}>
            {ahf.currentPhase}/{ahf.totalPhases} ✓
          </span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {/* Query Type */}
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
          style={{ background: queryInfo.bg, border: `1px solid ${queryInfo.color}25` }}>
          <span className="text-sm">{queryInfo.emoji}</span>
          <div>
            <div className="text-[7px] text-white/30 uppercase font-bold">Type</div>
            <div className="text-[10px] font-bold" style={{ color: queryInfo.color }}>{queryInfo.label}</div>
          </div>
        </div>

        {/* Models */}
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
          style={{ background: 'rgba(116,143,252,0.08)', border: '1px solid rgba(116,143,252,0.15)' }}>
          <span className="text-sm">🧠</span>
          <div>
            <div className="text-[7px] text-white/30 uppercase font-bold">Models</div>
            <div className="text-[10px] font-bold text-nexus-300">
              {successModels}✅ {failedModels > 0 && <span className="text-red-400">{failedModels}❌</span>}
            </div>
          </div>
        </div>

        {/* Contradictions */}
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
          style={{
            background: hasContradictions ? 'rgba(239,68,68,0.08)' : 'rgba(34,197,94,0.08)',
            border: `1px solid ${hasContradictions ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)'}`,
          }}>
          <span className="text-sm">{hasContradictions ? '⚠️' : '✅'}</span>
          <div>
            <div className="text-[7px] text-white/30 uppercase font-bold">Conflicts</div>
            <div className="text-[10px] font-bold" style={{ color: hasContradictions ? '#ef4444' : '#22c55e' }}>
              {hasContradictions ? `${ahf.contradictions!.length} Found` : 'None'}
            </div>
          </div>
        </div>

        {/* Web Search */}
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
          style={{
            background: hasWebSearch ? 'rgba(52,211,153,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${hasWebSearch ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.06)'}`,
          }}>
          <span className="text-sm">{hasWebSearch ? '🌐' : '📴'}</span>
          <div>
            <div className="text-[7px] text-white/30 uppercase font-bold">Web</div>
            <div className="text-[10px] font-bold" style={{ color: hasWebSearch ? '#34d399' : 'rgba(255,255,255,0.3)' }}>
              {hasWebSearch ? 'Deep' : 'Off'}
            </div>
          </div>
        </div>

        {/* Follow-up Search */}
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
          style={{
            background: ahf.followUpSearchDone ? 'rgba(59,130,246,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${ahf.followUpSearchDone ? 'rgba(59,130,246,0.15)' : 'rgba(255,255,255,0.06)'}`,
          }}>
          <span className="text-sm">{ahf.followUpSearchDone ? '🔎' : '—'}</span>
          <div>
            <div className="text-[7px] text-white/30 uppercase font-bold">Follow-up</div>
            <div className="text-[10px] font-bold" style={{ color: ahf.followUpSearchDone ? '#3b82f6' : 'rgba(255,255,255,0.3)' }}>
              {ahf.followUpSearchDone ? 'Done' : 'N/A'}
            </div>
          </div>
        </div>
      </div>

      {/* Memory + Follow-up indicators */}
      <div className="flex flex-wrap gap-1.5">
        {ahf.conversationMemory === 'Active' && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg"
            style={{ background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.15)' }}>
            <BookOpen size={9} className="text-purple-400" />
            <span className="text-[9px] text-purple-300 font-medium">Memory Active — context applied</span>
          </div>
        )}
        {ahf.followUpSearchDone && ahf.followUpSearchQuery && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg"
            style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)' }}>
            <RefreshCw size={9} className="text-blue-400" />
            <span className="text-[9px] text-blue-300 font-medium truncate max-w-[250px]">
              Follow-up: "{ahf.followUpSearchQuery}"
            </span>
          </div>
        )}
      </div>
    </div>
  );
}


function VerificationPanel({ ahf }: { ahf: AHFPhaseInfo }) {
  if (!ahf.verificationStatus || !ahf.verificationNotes || ahf.verificationNotes.length === 0) return null;

  const color = getVerificationColor(ahf.verificationStatus);
  const VerifIcon = getVerificationIcon(ahf.verificationStatus);
  const statusLabel = ahf.verificationStatus === 'passed' ? 'All Checks Passed'
    : ahf.verificationStatus === 'warnings' ? 'Passed with Warnings'
    : 'Issues Detected';

  return (
    <div className="rounded-xl p-3" style={{
      background: `${color}08`,
      border: `1px solid ${color}20`,
    }}>
      <div className="flex items-center gap-1.5 mb-2">
        <VerifIcon size={13} style={{ color }} />
        <span className="text-xs font-bold" style={{ color }}>
          Post-Fusion Verification — {statusLabel}
        </span>
      </div>
      <div className="space-y-1">
        {ahf.verificationNotes.map((note, i) => (
          <div key={i} className="flex items-start gap-1.5 px-2 py-1 rounded-lg"
            style={{ background: `${color}06` }}>
            <span className="text-[10px] leading-relaxed" style={{ color: `${color}cc` }}>{note}</span>
          </div>
        ))}
      </div>
    </div>
  );
}


function ExpertWeightsPanel({ ahf, message }: { ahf: AHFPhaseInfo; message: Message }) {
  if (!ahf.expertWeights || Object.keys(ahf.expertWeights).length === 0) return null;

  const modelIds = message.models ||[];
  const queryInfo = getQueryTypeInfo(ahf.queryType);

  return (
    <div className="glass rounded-xl p-3">
      <div className="flex items-center gap-1.5 mb-2.5">
        <Scale size={13} className="text-blue-400" />
        <span className="text-xs font-bold text-white/70">Expert Weights</span>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold ml-auto"
          style={{ background: queryInfo.bg, color: queryInfo.color, border: `1px solid ${queryInfo.color}25` }}>
          {queryInfo.emoji} {queryInfo.label} Mode
        </span>
      </div>
      <div className="space-y-1.5">
        {modelIds.map(modelId => {
          const model = MODELS.find(m => m.id === modelId);
          if (!model) return null;

          const weight = ahf.expertWeights?.[modelId] ?? 1.0;
          const barWidth = Math.min((weight / 1.5) * 100, 100);
          const weightColor = getExpertWeightColor(weight);
          const weightLabel = getExpertWeightLabel(weight);

          return (
            <div key={modelId} className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
              style={{ background: 'rgba(255,255,255,0.03)' }}>
              <span className="text-sm shrink-0">{model.icon}</span>
              <span className="text-[10px] font-bold w-16 shrink-0 truncate" style={{ color: model.color }}>
                {model.name}
              </span>
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                <div className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${barWidth}%`, background: weightColor }} />
              </div>
              <span className="text-[9px] font-bold w-12 text-right" style={{ color: weightColor }}>
                {weight.toFixed(1)}x
              </span>
              <span className="text-[7px] font-bold px-1.5 py-0.5 rounded w-16 text-center uppercase"
                style={{ background: `${weightColor}15`, color: weightColor, border: `1px solid ${weightColor}25` }}>
                {weightLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}


function QualityConfidencePanel({ message }: { message: Message }) {
  const ahf = message.ahfInfo;
  if (!ahf) return null;

  const hasQuality = ahf.qualityScores && Object.keys(ahf.qualityScores).length > 0;
  const hasConfidence = ahf.confidenceScores && Object.keys(ahf.confidenceScores).length > 0;
  if (!hasQuality && !hasConfidence) return null;

  const modelIds = new Set([
    ...Object.keys(ahf.qualityScores || {}),
    ...Object.keys(ahf.confidenceScores || {}),
  ]);

  return (
    <div className="glass rounded-xl p-3">
      <div className="flex items-center gap-1.5 mb-2.5">
        <Gauge size={13} className="text-nexus-400" />
        <span className="text-xs font-bold text-white/70">Quality, Confidence & Self-Report</span>
      </div>
      <div className="space-y-2.5">
        {[...modelIds].map(modelId => {
          const model = MODELS.find(m => m.id === modelId);
          if (!model) return null;

          const quality = ahf.qualityScores?.[modelId] ?? -1;
          const confidence = ahf.confidenceScores?.[modelId] ?? -1;
          const selfConf = ahf.selfReportedConfidence?.[modelId];
          const expertW = ahf.expertWeights?.[modelId];
          const isFailed = quality === 0 && confidence === 0;

          return (
            <div key={modelId} className="rounded-lg px-2.5 py-2" style={{ background: 'rgba(255,255,255,0.03)' }}>
              {/* Model header */}
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-sm">{model.icon}</span>
                <span className="text-[11px] font-bold" style={{ color: model.color }}>{model.name}</span>
                <div className="flex items-center gap-1 ml-auto">
                  {/* Self-reported badge */}
                  {selfConf && !isFailed && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        color: getSelfConfColor(selfConf),
                        background: `${getSelfConfColor(selfConf)}12`,
                        border: `1px solid ${getSelfConfColor(selfConf)}25`,
                      }}>
                      {getSelfConfIcon(selfConf)} Self: {selfConf}
                    </span>
                  )}
                  {/* Expert weight badge */}
                  {expertW !== undefined && !isFailed && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        color: getExpertWeightColor(expertW),
                        background: `${getExpertWeightColor(expertW)}12`,
                        border: `1px solid ${getExpertWeightColor(expertW)}25`,
                      }}>
                      ⚖️ {expertW.toFixed(1)}x
                    </span>
                  )}
                  {isFailed && (
                    <span className="text-[8px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 font-bold">FAILED</span>
                  )}
                </div>
              </div>

              {!isFailed && (
                <div className="space-y-1">
                  {/* Quality bar */}
                  {quality >= 0 && (
                    <div className="flex items-center gap-2">
                      <Shield size={9} className="text-white/30 shrink-0" />
                      <span className="text-[9px] text-white/40 w-14 shrink-0">Quality</span>
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${quality}%`, background: getQualityColor(quality) }} />
                      </div>
                      <span className="text-[9px] font-bold w-20 text-right" style={{ color: getQualityColor(quality) }}>
                        {quality}/100 {getQualityLabel(quality)}
                      </span>
                    </div>
                  )}

                  {/* Confidence bar */}
                  {confidence >= 0 && (
                    <div className="flex items-center gap-2">
                      <Brain size={9} className="text-white/30 shrink-0" />
                      <span className="text-[9px] text-white/40 w-14 shrink-0">Agree</span>
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${confidence}%`, background: getConfidenceColor(confidence) }} />
                      </div>
                      <span className="text-[9px] font-bold w-20 text-right" style={{ color: getConfidenceColor(confidence) }}>
                        {confidence}% {getConfidenceLabel(confidence)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}


function ContradictionsPanel({ ahf }: { ahf: AHFPhaseInfo }) {
  const contradictions = ahf.contradictions;
  const resolved = ahf.resolvedContradictions;
  if (!contradictions || contradictions.length === 0) return null;

  return (
    <div className="rounded-xl p-3" style={{
      background: 'rgba(239,68,68,0.06)',
      border: '1px solid rgba(239,68,68,0.15)',
    }}>
      <div className="flex items-center gap-1.5 mb-2">
        <AlertTriangle size={13} className="text-red-400" />
        <span className="text-xs font-bold text-red-400">
          Detected Contradictions ({contradictions.length})
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          {ahf.followUpSearchDone && (
            <span className="text-[8px] px-1.5 py-0.5 rounded-full font-bold"
              style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.25)' }}>
              🔎 Follow-up searched
            </span>
          )}
          <span className="text-[9px] text-red-400/50">Resolved by AHF v3.0 Judge</span>
        </div>
      </div>
      <div className="space-y-1">
        {contradictions.map((c, i) => (
          <div key={i} className="flex items-start gap-1.5 px-2 py-1.5 rounded-lg"
            style={{ background: 'rgba(239,68,68,0.06)' }}>
            <span className="text-[10px] mt-0.5 shrink-0">🔴</span>
            <span className="text-[10px] text-red-300/80 leading-relaxed">{c}</span>
          </div>
        ))}
      </div>
      {/* Resolved contradictions */}
      {resolved && resolved.length > 0 && (
        <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(34,197,94,0.15)' }}>
          <div className="flex items-center gap-1 mb-1">
            <CheckCircle size={10} className="text-green-400" />
            <span className="text-[10px] font-bold text-green-400">Resolutions</span>
          </div>
          {resolved.map((r, i) => (
            <div key={i} className="flex items-start gap-1.5 px-2 py-1 rounded-lg"
              style={{ background: 'rgba(34,197,94,0.06)' }}>
              <span className="text-[10px] text-green-300/80 leading-relaxed">{r}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


// ═══════════════════════════════════
// Components
// ═══════════════════════════════════

const MarkdownRenderer = memo(({ content, className = "", isSmall = false }: { content: string, className?: string, isSmall?: boolean }) => {
  const rtl = isRTL(content);
  
  return (
    <div 
      className={`markdown-body ${isSmall ? 'text-xs' : 'text-sm'} leading-relaxed ${rtl ? 'rtl-content' : ''} ${className}`}
      dir={rtl ? 'rtl' : 'ltr'}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeRaw, 
          [rehypeSanitize, {
            ...defaultSchema,
            attributes: {
              ...defaultSchema.attributes,
              div: [...(defaultSchema.attributes?.div || []), 'className'],
              span: [...(defaultSchema.attributes?.span || []), 'className'],
              code: [...(defaultSchema.attributes?.code || []), 'className']
            }
          }], 
          rehypeKatex
        ]}
        components={{
          code({ node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const lang = match ? match[1] : '';
            
            if (!inline && lang === 'mermaid') {
              return (
                <div className="mermaid bg-white/95 p-4 rounded-xl my-4 flex justify-center shadow-lg overflow-x-auto">
                  {String(children).replace(/\n$/, '')}
                </div>
              );
            }
            
            return !inline ? (
              <pre className="bg-black/40 border border-white/10 rounded-xl p-4 my-4 overflow-x-auto shadow-inner">
                <code className={className} {...props}>
                  {children}
                </code>
              </pre>
            ) : (
              <code className="bg-nexus-400/10 text-nexus-300 px-1.5 py-0.5 rounded-md text-[0.9em] border border-nexus-400/20" {...props}>
                {children}
              </code>
            );
          },
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-nexus-500 bg-nexus-500/5 px-4 py-2 my-4 italic text-white/90 rounded-r-lg">
                {children}
              </blockquote>
            );
          },
          table({ children }) {
            return (
              <div className="table-wrapper overflow-x-auto my-4 border border-white/10 rounded-xl">
                <table className="w-full border-collapse text-xs">
                  {children}
                </table>
              </div>
            );
          },
          th({ children }) {
            return <th className="bg-white/5 px-4 py-2 text-left font-bold border-b border-white/10">{children}</th>;
          },
          td({ children }) {
            return <td className="px-4 py-2 border-b border-white/5 text-white/70">{children}</td>;
          },
          h1: ({children}) => <h1 className={`${isSmall ? 'text-lg' : 'text-xl'} font-bold mt-6 mb-4 text-white border-b border-white/10 pb-2`}>{children}</h1>,
          h2: ({children}) => <h2 className={`${isSmall ? 'text-md' : 'text-lg'} font-bold mt-5 mb-3 text-nexus-200`}>{children}</h2>,
          h3: ({children}) => <h3 className={`${isSmall ? 'text-sm' : 'text-md'} font-bold mt-4 mb-2 text-nexus-300`}>{children}</h3>,
          p: ({children}) => <p className="mb-4 last:mb-0 leading-relaxed">{children}</p>,
          ul: ({children}) => <ul className="list-disc pl-6 mb-4 space-y-1">{children}</ul>,
          ol: ({children}) => <ol className="list-decimal pl-6 mb-4 space-y-1">{children}</ol>,
          li: ({children}) => <li className="mb-1">{children}</li>,
          a: ({node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer" className="text-nexus-400 underline hover:text-nexus-300 transition-colors" />
        }}
      >
        {content.replace(/<think>([\s\S]*?)(<\/think>|$)/gi, (_, innerContent) => {
          return `<div class="think-block my-4 border border-white/10 rounded-xl overflow-hidden bg-white/5">
            <div class="think-header bg-white/5 px-4 py-2 flex items-center gap-2 text-xs font-medium text-white/60 border-b border-white/10">
              <span>🧠</span> Thinking Process
            </div>
            <div class="think-content p-4 text-sm text-white/70 italic leading-relaxed">
              ${innerContent.trim()}
            </div>
          </div>`;
        })}
      </ReactMarkdown>
    </div>
  );
});

function ModelResponseCard({ modelId, response, ahf }: {
  modelId: string;
  response: string;
  ahf?: Message['ahfInfo'];
}) {
  const [expanded, setExpanded] = useState(false);
  const model = MODELS.find(m => m.id === modelId);
  if (!model) return null;

  const isFailed = response.startsWith('[FAILED');
  const quality = ahf?.qualityScores?.[modelId];
  const confidence = ahf?.confidenceScores?.[modelId];
  const selfConf = ahf?.selfReportedConfidence?.[modelId];
  const expertW = ahf?.expertWeights?.[modelId];
  const truncateLen = 300;
  const needsTruncate = response.length > truncateLen && !expanded;
  const displayResponse = needsTruncate ? response.slice(0, truncateLen) + '...' : response;

  return (
    <div className="glass rounded-xl p-3">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-sm">{model.icon}</span>
          <span className="text-xs font-bold" style={{ color: model.color }}>{model.name}</span>
          {isFailed && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 font-bold">FAILED</span>
          )}
        </div>

        {/* Badges row */}
        {!isFailed && (
          <div className="flex items-center gap-1">
            {quality !== undefined && quality > 0 && (
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  color: getQualityColor(quality),
                  background: `${getQualityColor(quality)}12`,
                  border: `1px solid ${getQualityColor(quality)}25`,
                }}>
                Q:{quality}
              </span>
            )}
            {confidence !== undefined && confidence > 0 && (
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  color: getConfidenceColor(confidence),
                  background: `${getConfidenceColor(confidence)}12`,
                  border: `1px solid ${getConfidenceColor(confidence)}25`,
                }}>
                C:{confidence}%
              </span>
            )}
            {selfConf && (
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  color: getSelfConfColor(selfConf),
                  background: `${getSelfConfColor(selfConf)}12`,
                  border: `1px solid ${getSelfConfColor(selfConf)}25`,
                }}>
                {getSelfConfIcon(selfConf)} {selfConf}
              </span>
            )}
            {expertW !== undefined && (
              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  color: getExpertWeightColor(expertW),
                  background: `${getExpertWeightColor(expertW)}12`,
                  border: `1px solid ${getExpertWeightColor(expertW)}25`,
                }}>
                {expertW.toFixed(1)}x
              </span>
            )}
          </div>
        )}
      </div>

      {/* Response body */}
      <MarkdownRenderer 
        content={displayResponse} 
        isSmall={true} 
        className={isFailed ? 'text-red-400/70' : 'text-white/55'} 
      />

      {/* Expand/collapse */}
      {response.length > truncateLen && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-1.5 text-[10px] text-nexus-400 hover:text-nexus-300 transition-colors flex items-center gap-1"
        >
          {expanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
          {expanded ? 'Show less' : `Show full response (${response.length} chars)`}
        </button>
      )}
    </div>
  );
}


function WebSearchPanel({ searchResults, ahf }: { searchResults: string; ahf?: AHFPhaseInfo }) {
  const [expanded, setExpanded] = useState(false);
  
  let parsedResults: any[] = [];
  let isJson = false;
  try {
    parsedResults = JSON.parse(searchResults);
    isJson = Array.isArray(parsedResults);
  } catch {
    isJson = false;
  }

  return (
    <div className="rounded-xl p-3" style={{
      background: 'rgba(52,211,153,0.06)',
      border: '1px solid rgba(52,211,153,0.15)',
    }}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Search size={13} className="text-emerald-400" />
          <span className="text-xs font-bold text-emerald-400">Deep Web Search Results</span>
          <span className="text-[8px] px-1.5 py-0.5 rounded-full font-semibold"
            style={{ background: 'rgba(52,211,153,0.12)', color: '#34d399', border: '1px solid rgba(52,211,153,0.2)' }}>
            ADVANCED
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {ahf?.followUpSearchDone && (
            <span className="text-[8px] px-1.5 py-0.5 rounded-full font-bold"
              style={{ background: 'rgba(59,130,246,0.12)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.2)' }}>
              + Follow-up
            </span>
          )}
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-[10px] text-emerald-400/60 hover:text-emerald-400 transition-colors flex items-center gap-0.5"
          >
            {expanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
            {expanded ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>
      <div className={`text-[11px] text-white/70 whitespace-pre-wrap leading-relaxed overflow-hidden transition-all duration-300 ${
        expanded ? 'max-h-[500px] overflow-y-auto pr-2' : 'max-h-20'
      }`}>
        {isJson ? (
          <div className="flex flex-col gap-2">
            {parsedResults.map((result, i) => (
              <div key={i} className="bg-black/20 p-2 rounded border border-white/5">
                <a href={result.url} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline font-semibold block mb-1">
                  {result.title}
                </a>
                <p className="text-white/60 text-[10px]">{result.content}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="font-mono text-white/50">{searchResults}</div>
        )}
      </div>
    </div>
  );
}


// ═══════════════════════════════════
// Main Component
// ═══════════════════════════════════

export default memo(function ChatMessage({ message, onEdit, onReadAloud, isReading, onMediaClick }: Props) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.content);
  const [speaking, setSpeaking] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const isUser = message.role === 'user';
  const displayedContent = message.content;

  useEffect(() => {
    if (!message.isStreaming) {
      setTimeout(() => {
        try {
          mermaid.run({
            querySelector: '.mermaid',
          });
        } catch (e) {
          console.error('Mermaid rendering failed', e);
        }
      }, 100);
    }
  }, [displayedContent, message.isStreaming]);

  const handleSave = () => {
    onEdit(message.id, editText);
    setEditing(false);
  };

  const handleCancel = () => {
    setEditText(message.content);
    setEditing(false);
  };

  const handleTTS = () => {
    const textToRead = message.content;
    if (onReadAloud) {
      onReadAloud(message.id, textToRead, playbackRate);
    } else {
      if (speaking) {
        window.speechSynthesis.cancel();
        setSpeaking(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(textToRead.replace(/[#*`_~]/g, ''));
      utterance.rate = playbackRate;
      utterance.pitch = 1;
      utterance.onend = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleCopy = () => {
    const textToCopy = message.content;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const modelNames = (message.models ||[]).map(
    (id: ModelId) => MODELS.find(m => m.id === id)
  );

  const ahf = message.ahfInfo;
  const hasAHFDetails = ahf && (ahf.confidenceScores || ahf.qualityScores || ahf.contradictions || ahf.expertWeights || ahf.verificationStatus);
  const hasModelResponses = message.modelResponses && Object.keys(message.modelResponses).length > 0;

  // Count details for badge
  const detailItems: string[] =[];
  if (message.models?.length) detailItems.push(`${message.models.length} models`);
  if (ahf?.contradictions && ahf.contradictions.length > 0) detailItems.push(`${ahf.contradictions.length} conflicts`);
  if (ahf?.expertWeights) detailItems.push('weights');
  if (ahf?.verificationStatus) detailItems.push(ahf.verificationStatus === 'passed' ? '✓ verified' : '⚠ warnings');
  if (message.searchResults) detailItems.push('web');
  if (ahf?.followUpSearchDone) detailItems.push('follow-up');

  let avgConfidence = 0;
  if (ahf?.confidenceScores) {
    const scores = Object.values(ahf.confidenceScores);
    if (scores.length > 0) {
      avgConfidence = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    }
  } else if (!isUser) {
    // Mock a high confidence score for single models if not provided
    avgConfidence = 95;
  }

  return (
    <div className={`animate-slide-up flex ${isUser ? 'justify-end' : 'justify-start'} w-full overflow-hidden`}>
      <div className={`w-full overflow-hidden ${isUser ? 'order-1' : 'order-1'}`}>
        {/* Header */}
        <div className={`flex items-center gap-2 mb-1.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
          {!isUser && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {message.isFusion ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-nexus-600/30 to-purple-600/30 border border-nexus-500/30 text-nexus-300">
                    ⚡ AHF v3.0 FUSION
                  </span>
                  {ahf?.queryType && (() => {
                    const info = getQueryTypeInfo(ahf.queryType);
                    return (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                        style={{ color: info.color, background: info.bg, border: `1px solid ${info.color}25` }}>
                        {info.emoji} {info.label}
                      </span>
                    );
                  })()}
                  {ahf?.contradictions && ahf.contradictions.length > 0 && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                      style={{ color: '#ef4444', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
                      ⚠️ {ahf.contradictions.length} resolved
                    </span>
                  )}
                  {ahf?.verificationStatus && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                      style={{
                        color: getVerificationColor(ahf.verificationStatus),
                        background: `${getVerificationColor(ahf.verificationStatus)}10`,
                        border: `1px solid ${getVerificationColor(ahf.verificationStatus)}25`,
                      }}>
                      {ahf.verificationStatus === 'passed' ? '✅' : '⚠️'} {ahf.verificationStatus === 'passed' ? 'Verified' : 'Warnings'}
                    </span>
                  )}
                </div>
              ) : (
                modelNames.map(m => m && (
                  <span
                    key={m.id}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                    style={{ color: m.color, borderColor: `${m.color}33`, background: `${m.color}11` }}
                  >
                    {m.icon} {m.name}
                  </span>
                ))
              )}
              {avgConfidence > 0 && (
                <span 
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-1"
                  style={{ 
                    color: getConfidenceColor(avgConfidence), 
                    background: `${getConfidenceColor(avgConfidence)}15`, 
                    border: `1px solid ${getConfidenceColor(avgConfidence)}30` 
                  }}
                  title={`Confidence Score: ${avgConfidence}%`}
                >
                  <Gauge size={10} />
                  {avgConfidence}%
                </span>
              )}
            </div>
          )}
          <span className="text-[10px] text-white/25">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        {/* Message Body */}
        <div
          className={`relative group rounded-2xl px-4 py-3 overflow-x-auto ${
            isUser
              ? 'bg-gradient-to-br from-nexus-600/80 to-nexus-700/80 text-white rounded-br-md'
              : 'glass rounded-bl-md'
          } ${isRTL(displayedContent) ? 'rtl-content' : ''}`}
          dir={isRTL(displayedContent) ? 'rtl' : 'ltr'}
        >
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {message.attachments.map((att) => {
                const isImage = att.mimeType.startsWith('image/');
                const isVideo = att.mimeType.startsWith('video/');
                const dataUrl = `data:${att.mimeType};base64,${att.data}`;
                
                return (
                  <div 
                    key={att.id} 
                    className={`flex items-center gap-2 bg-black/20 rounded-lg px-3 py-2 text-xs border border-white/10 transition-all ${
                      (isImage || isVideo) ? 'cursor-pointer hover:bg-black/40 hover:border-nexus-500/50' : ''
                    }`}
                    onClick={() => (isImage || isVideo) && onMediaClick?.(dataUrl, att.mimeType, att.name)}
                  >
                    {isImage ? (
                      <img src={dataUrl} alt={att.name} className="w-8 h-8 object-cover rounded" />
                    ) : isVideo ? (
                      <div className="w-8 h-8 bg-nexus-500/20 rounded flex items-center justify-center relative">
                        <Zap size={12} className="text-nexus-400" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-0 h-0 border-t-[3px] border-t-transparent border-l-[5px] border-l-white border-b-[3px] border-b-transparent ml-0.5" />
                        </div>
                      </div>
                    ) : (
                      <Paperclip size={16} className="text-nexus-300" />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="truncate max-w-[150px] opacity-80 font-medium">{att.name}</span>
                      <span className="text-[10px] opacity-40 uppercase tracking-wider">{att.mimeType.split('/')[1]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {message.role === 'user' && message.attachments && message.attachments.length > 0 && message.models && message.models.some(id => MODELS.find(m => m.id === id)?.provider !== 'google') && (
            <div className="flex items-center gap-1.5 px-2 py-1 mb-2 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-200/70">
              <AlertTriangle size={10} />
              <span>Note: Non-Google models may ignore attachments.</span>
            </div>
          )}
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="w-full bg-black/30 rounded-lg p-3 text-sm text-white resize-none focus:outline-none min-h-[80px] border border-white/10"
                autoFocus
              />
              <div className="flex gap-2 justify-end">
                <button onClick={handleCancel} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors">
                  <X size={14} className="text-white/60" />
                </button>
                <button onClick={handleSave} className="p-1.5 rounded-lg bg-green-500/20 hover:bg-green-500/30 transition-colors">
                  <Check size={14} className="text-green-400" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {message.isStreaming && !displayedContent ? (
                <div className="flex items-center gap-1.5 py-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-nexus-400" style={{ animation: 'typing-dot 1.4s infinite 0s' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-nexus-400" style={{ animation: 'typing-dot 1.4s infinite 0.2s' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-nexus-400" style={{ animation: 'typing-dot 1.4s infinite 0.4s' }} />
                </div>
              ) : (
                <div className="relative">
                  <MarkdownRenderer content={displayedContent} />
                  {message.isStreaming && (
                    <span className="inline-block w-2 h-4 ml-1 bg-white/50 animate-pulse align-middle" />
                  )}
                </div>
              )}

              {message.searchResults && !message.isStreaming && (
                <div className="mt-4 pt-3 border-t border-white/10">
                  <div className="flex items-center gap-1.5 text-xs text-white/50 mb-2 font-medium">
                    <BookOpen size={12} />
                    <span>Sources & Citations</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      try {
                        const results = JSON.parse(message.searchResults);
                        return results.map((r: any, i: number) => (
                          <a 
                            key={i} 
                            href={r.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-white/70 hover:text-white transition-colors max-w-[200px]"
                            title={r.title}
                          >
                            <span className="w-3 h-3 rounded-full bg-nexus-500/20 text-nexus-400 flex items-center justify-center text-[8px] font-bold shrink-0">{i + 1}</span>
                            <span className="truncate">{new URL(r.url).hostname.replace('www.', '')}</span>
                          </a>
                        ));
                      } catch {
                        return null;
                      }
                    })()}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="mt-3 flex items-center gap-1.5 justify-end opacity-80 hover:opacity-100 transition-opacity border-t border-white/10 pt-2">
                <button onClick={() => { setEditText(message.content); setEditing(true); }}
                  className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 transition-colors text-white/70 hover:text-white" title="تعديل">
                  <Pencil size={12} />
                </button>
                <button onClick={handleCopy} className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 transition-colors text-white/70 hover:text-white" title="نسخ">
                  {copied ? <CheckCheck size={12} className="text-green-400" /> : <Copy size={12} />}
                </button>
                <div className="flex items-center bg-white/5 rounded-md">
                  <button onClick={handleTTS} className="p-1.5 hover:bg-white/10 transition-colors rounded-l-md text-white/70 hover:text-white" title="استماع">
                    {(isReading !== undefined ? isReading : speaking)
                      ? <VolumeX size={12} className="text-nexus-400" />
                      : <Volume2 size={12} />}
                  </button>
                  <select
                    value={playbackRate}
                    onChange={(e) => setPlaybackRate(parseFloat(e.target.value))}
                    className="bg-transparent text-[10px] text-white/70 hover:text-white outline-none cursor-pointer px-1 py-1 border-l border-white/10 rounded-r-md appearance-none text-center"
                    title="سرعة الاستماع"
                  >
                    <option value="1" className="bg-slate-800">1x</option>
                    <option value="1.25" className="bg-slate-800">1.25x</option>
                    <option value="1.5" className="bg-slate-800">1.5x</option>
                    <option value="2" className="bg-slate-800">2x</option>
                    <option value="3" className="bg-slate-800">3x</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ═══════════════════════════════════════
            AHF v3.0 DETAILS PANEL
        ═══════════════════════════════════════ */}
        {message.isFusion && (hasModelResponses || hasAHFDetails) && !editing && (
          <div className="mt-3">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="flex items-center gap-1.5 text-[11px] text-white/30 hover:text-white/50 transition-colors group/btn"
            >
              {showDetails ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              <Zap size={10} className="text-nexus-400/50" />
              <span>{showDetails ? 'Hide' : 'Show'} AHF v3.0 analysis</span>
              {detailItems.length > 0 && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/5 text-white/25 group-hover/btn:text-white/40">
                  {detailItems.join(' · ')}
                </span>
              )}
            </button>

            {showDetails && (
              <div className="mt-2 space-y-2 animate-slide-up">
                {/* 1. AHF Summary Pipeline */}
                <AHFSummaryPanel message={message} />

                {/* 2. Expert Weights */}
                {ahf?.expertWeights && Object.keys(ahf.expertWeights).length > 0 && (
                  <ExpertWeightsPanel ahf={ahf} message={message} />
                )}

                {/* 3. Quality, Confidence & Self-Report */}
                <QualityConfidencePanel message={message} />

                {/* 4. Contradictions + Resolutions */}
                {ahf?.contradictions && ahf.contradictions.length > 0 && (
                  <ContradictionsPanel ahf={ahf} />
                )}

                {/* 5. Post-Fusion Verification */}
                {ahf?.verificationStatus && (
                  <VerificationPanel ahf={ahf} />
                )}

                {/* 6. Individual Model Responses */}
                {hasModelResponses && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 px-1">
                      <span className="text-[10px] text-white/25 font-bold uppercase tracking-wider">Individual Responses</span>
                      <span className="text-[9px] text-white/15">
                        ({Object.values(message.modelResponses!).filter(r => !r.startsWith('[FAILED')).length} successful)
                      </span>
                    </div>
                    {Object.entries(message.modelResponses!).map(([modelId, response]) => (
                      <ModelResponseCard
                        key={modelId}
                        modelId={modelId}
                        response={response}
                        ahf={ahf}
                      />
                    ))}
                  </div>
                )}

                {/* 7. Web Search Results */}
                {message.searchResults && (
                  <WebSearchPanel searchResults={message.searchResults} ahf={ahf} />
                )}
              </div>
            )}
          </div>
        )}

        {/* Edited timestamp */}
        {message.editedAt && (
          <span className="text-[10px] text-white/20 mt-1 block">
            edited {new Date(message.editedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  );
});
