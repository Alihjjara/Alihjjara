import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Settings, Plus, Download, Upload, FileJson, FileText, BookOpen,
  Trash2, Zap, Sparkles, Globe, Menu, X, MessageSquare, ChevronDown, ChevronUp, Paperclip, Code2, Image as ImageIcon,
  Mic, MicOff, Search, GraduationCap
} from 'lucide-react';
import type { APIKeys, ModelId, Message, TavilyResult } from './types';
import { MODELS } from './config';
import {
  streamModelResponse, searchTavily, formatSearchResults,
  selectJudgeModel, runAHFFusion
} from './api';
import { exportToJSON, exportToPDF, importFromJSON } from './utils/export';
import SettingsModal from './components/SettingsModal';
import ChatMessage from './components/ChatMessage';
import { AppBuilder } from './components/AppBuilder';
import { ImageGenerator } from './components/ImageGenerator';
import { UniversityMode } from './components/UniversityMode';
import UniversityLearningMode from './components/UniversityLearningMode';
import { useSessionManager, generateId } from './hooks/useSessionManager';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { useFileAttachments } from './hooks/useFileAttachments';

function loadKeys(): APIKeys {
  try {
    const stored = localStorage.getItem('nexus-keys');
    return stored ? { groq: '', sambanova: '', openrouter: '', mistral: '', tavily: '', gemini: '', ...JSON.parse(stored) } : { groq: '', sambanova: '', openrouter: '', mistral: '', tavily: '', gemini: '' };
  } catch { return { groq: '', sambanova: '', openrouter: '', mistral: '', tavily: '', gemini: '' }; }
}

function loadSelectedModels(): ModelId[] {
  try {
    const stored = localStorage.getItem('nexus-selected-models');
    return stored ? JSON.parse(stored) : ['llama4'];
  } catch { return ['llama4']; }
}

export default function App() {
  // Session management (with debounced IndexedDB persistence)
  const {
    sessions, setSessions,
    activeSessionId, setActiveSessionId,
    activeSession, messages,
    createSession, updateSessionMessages, updateSessionTitle, deleteSession,
  } = useSessionManager();

  // File attachments (with IndexedDB persistence)
  const { attachments, setAttachments, fileInputRef, handleFileSelect } = useFileAttachments();

  const [keys, setKeys] = useState<APIKeys>(loadKeys);
  const [selectedModels, setSelectedModels] = useState<ModelId[]>(loadSelectedModels);
  const [input, setInput] = useState(() => sessionStorage.getItem('nexus-current-input') || '');
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showAppBuilder, setShowAppBuilder] = useState(false);
  const [showImageGenerator, setShowImageGenerator] = useState(false);
  const [showUniversityHub, setShowUniversityHub] = useState(false);
  const [showUniversityLearning, setShowUniversityLearning] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showModelPanel, setShowModelPanel] = useState(false);
  const [webSearchOn, setWebSearchOn] = useState(false);
  const [readingId, setReadingId] = useState<string | null>(null);
  const [systemPrompt, setSystemPrompt] = useState(() => localStorage.getItem('nexus-system-prompt') || '');
  const [mediaModal, setMediaModal] = useState<{ url: string; type: string; name: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Speech recognition
  const onTranscript = useCallback((text: string) => {
    setInput(prev => {
      const separator = prev.endsWith(' ') || prev === '' ? '' : ' ';
      return prev + separator + text;
    });
  }, []);
  const { isListening, toggleListening } = useSpeechRecognition(onTranscript);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const filteredSessions = sessions.filter(s => s.title.toLowerCase().includes(searchQuery.toLowerCase()));

  useEffect(() => { localStorage.setItem('nexus-keys', JSON.stringify(keys)); }, [keys]);
  useEffect(() => { sessionStorage.setItem('nexus-current-input', input); }, [input]);
  useEffect(() => { localStorage.setItem('nexus-selected-models', JSON.stringify(selectedModels)); }, [selectedModels]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  useEffect(() => {
    if (activeSession) {
      if (activeSession.type === 'app-builder') {
        setShowAppBuilder(true);
        setShowImageGenerator(false);
        setShowUniversityHub(false);
        setShowUniversityLearning(false);
      } else if (activeSession.type === 'image-generator') {
        setShowImageGenerator(true);
        setShowAppBuilder(false);
        setShowUniversityHub(false);
        setShowUniversityLearning(false);
      } else if (activeSession.type === 'university-hub') {
        setShowUniversityHub(true);
        setShowAppBuilder(false);
        setShowImageGenerator(false);
        setShowUniversityLearning(false);
      } else {
        setShowAppBuilder(false);
        setShowImageGenerator(false);
        setShowUniversityHub(false);
        setShowUniversityLearning(false);
      }
    } else {
      setShowAppBuilder(false);
      setShowImageGenerator(false);
      setShowUniversityHub(false);
      setShowUniversityLearning(false);
    }
  }, [activeSession?.type, activeSession?.id]);

  useEffect(() => {
    if (!keys.groq && !keys.sambanova && !keys.openrouter && !keys.mistral) setShowSettings(true);
  },[]);

  const toggleModel = (id: ModelId) => {
    setSelectedModels(prev =>
      prev.includes(id)
        ? prev.length > 1 ? prev.filter(m => m !== id) : prev
        : [...prev, id]
    );
  };

  const editMessage = useCallback((msgId: string, content: string) => {
    if (!activeSessionId) return;
    updateSessionMessages(activeSessionId, (msgs) =>
      msgs.map(m => m.id === msgId ? { ...m, content, editedAt: Date.now() } : m)
    );
  },[activeSessionId, updateSessionMessages]);

  const readAloud = useCallback((msgId: string, text: string, rate: number = 0.95) => {
    setReadingId(prev => {
      if (prev === msgId) {
        window.speechSynthesis.cancel();
        return null;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/[#*`]/g, ''));
      utter.lang = /[\u0600-\u06FF]/.test(text) ? 'ar-SA' : 'en-US';
      utter.rate = rate;
      utter.onend = () => setReadingId(null);
      utter.onerror = () => setReadingId(null);
      speechRef.current = utter;
      window.speechSynthesis.speak(utter);
      return msgId;
    });
  }, []);

  const handleSaveAppBuilderMessage = useCallback((sessionId: string, prompt: string, code: string) => {
    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: `Build an app: ${prompt}`,
      timestamp: Date.now(),
    };

    const assistantMessage: Message = {
      id: generateId(),
      role: 'assistant',
      content: `Here is the generated application based on your request:\n\n\`\`\`html\n${code}\n\`\`\``,
      timestamp: Date.now() + 1,
    };

    updateSessionMessages(sessionId, (msgs) => [...msgs, userMessage, assistantMessage]);

    if (!sessions.find(s => s.id === sessionId)?.messages.length) {
      updateSessionTitle(sessionId, `App: ${prompt.slice(0, 50)}${prompt.length > 50 ? '...' : ''}`);
    }
  }, [updateSessionMessages, sessions, updateSessionTitle]);

  const handleSaveImageMessage = useCallback((sessionId: string, prompt: string, imageUrl: string) => {
    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: `Generate an image: ${prompt}`,
      timestamp: Date.now(),
    };

    const assistantMessage: Message = {
      id: generateId(),
      role: 'assistant',
      content: `Here is the generated image based on your request:\n\n![Generated Image](${imageUrl})`,
      timestamp: Date.now() + 1,
    };

    updateSessionMessages(sessionId, (msgs) => [...msgs, userMessage, assistantMessage]);

    if (!sessions.find(s => s.id === sessionId)?.messages.length) {
      updateSessionTitle(sessionId, `Image: ${prompt.slice(0, 50)}${prompt.length > 50 ? '...' : ''}`);
    }
  }, [updateSessionMessages, sessions, updateSessionTitle]);

  const handleMediaClick = useCallback((url: string, type: string, name: string) => {
    setMediaModal({ url, type, name });
  }, []);

  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;

    let sessionId = activeSessionId;
    if (!sessionId) sessionId = createSession();

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: input.trim(),
      timestamp: Date.now(),
      attachments: attachments.length > 0 ? attachments : undefined
    };

    const prompt = input.trim();
    setInput('');
    setAttachments([]);
    updateSessionMessages(sessionId, (msgs) => [...msgs, userMessage]);

    if (!sessions.find(s => s.id === sessionId)?.messages.length) {
      updateSessionTitle(sessionId, prompt.slice(0, 60) + (prompt.length > 60 ? '...' : ''));
    }

    const isFusion = selectedModels.length >= 2;
    const assistantId = generateId();
    const assistantMessage: Message = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      models: [...selectedModels],
      isFusion,
      isStreaming: true,
      modelResponses: isFusion ? {} : undefined,
    };

    updateSessionMessages(sessionId, (msgs) => [...msgs, assistantMessage]);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const session = sessions.find(s => s.id === sessionId);
      // Get history BEFORE the current turn
      const historyMsgs = session?.messages || [];
      const chatHistory = historyMsgs
        .filter(m => m.role !== 'system' && m.id !== assistantId)
        .map(m => ({ role: m.role, content: m.content, attachments: m.attachments }));
      
      // If the last message in history is the same as userMessage, don't add it again
      const lastMsgInHistory = chatHistory[chatHistory.length - 1];
      const isDuplicate = lastMsgInHistory && 
                         lastMsgInHistory.role === 'user' && 
                         lastMsgInHistory.content === prompt &&
                         JSON.stringify(lastMsgInHistory.attachments) === JSON.stringify(userMessage.attachments);

      if (!isDuplicate) {
        chatHistory.push({ role: 'user', content: prompt, attachments: userMessage.attachments });
      }

      if (!isFusion) {
        // ═══════════════════════════════════════════
        // 🔹 STANDALONE MODE (single model)
        // ═══════════════════════════════════════════

        // Web search for standalone mode (only if toggled ON)
        let webContext = '';
        let webResults: TavilyResult[] | undefined;
        const isGoogleModel = MODELS.find(m => m.id === selectedModels[0])?.provider === 'google';
        if (webSearchOn && keys.tavily && !isGoogleModel) {
          updateSessionMessages(sessionId, (msgs) =>
            msgs.map(m => m.id === assistantId ? { ...m, content: '🌐 Deep Searching the web (Real-Time)...' } : m)
          );
          try {
            // Force advanced search with current date context for maximum accuracy
            const todayStr = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            const searchQuery = prompt.length < 50 ? `${prompt} latest current news ${todayStr}` : prompt;
            webResults = await searchTavily(searchQuery, keys.tavily, controller.signal, 'advanced', 5);
            webContext = formatSearchResults(webResults);
          } catch { /* ignore */ }
        } else if (webSearchOn && isGoogleModel) {
          updateSessionMessages(sessionId, (msgs) =>
            msgs.map(m => m.id === assistantId ? { ...m, content: '🌐 Searching Google (Real-Time)...' } : m)
          );
        }

        let lastUpdateTime = 0;
        let streamedContent = '';
        let finalSearchResults: TavilyResult[] | undefined;
        await streamModelResponse(
          selectedModels[0], chatHistory, keys,
          (chunk) => {
            streamedContent += chunk;
            const now = Date.now();
            if (now - lastUpdateTime > 100) {
              lastUpdateTime = now;
              updateSessionMessages(sessionId, (msgs) =>
                msgs.map(m => m.id === assistantId ? { ...m, content: streamedContent } : m)
              );
            }
          },
          controller.signal,
          webContext || undefined,
          systemPrompt || undefined,
          webSearchOn,
          (results) => { finalSearchResults = results; }
        ).then(finalText => {
          updateSessionMessages(sessionId, (msgs) =>
            msgs.map(m => m.id === assistantId ? { 
              ...m, 
              content: finalText,
              searchResults: finalSearchResults ? JSON.stringify(finalSearchResults) : (webResults ? JSON.stringify(webResults) : undefined)
            } : m)
          );
        });

      } else {
        // ═══════════════════════════════════════════
        // ⚡ AHF: ADAPTIVE HIERARCHICAL FUSION v3.0
        // Speed-Optimized with 7 improvements
        // ═══════════════════════════════════════════

        let latestAhfInfo: Message['ahfInfo'] = undefined;
        let isStreamingFinal = false;
        let streamedContent = '';

        let lastUpdateTime = 0;
        const { finalText, modelResponses, webResults, ahfInfo } = await runAHFFusion(
          selectedModels,
          chatHistory,
          keys,
          webSearchOn,
          controller.signal,
          // onProgress — update phase display
          ({ phase, ahfInfo: partialInfo }) => {
            latestAhfInfo = { ...latestAhfInfo, ...partialInfo } as Message['ahfInfo'];
            if (!isStreamingFinal) {
              updateSessionMessages(sessionId, (msgs) =>
                msgs.map(m => m.id === assistantId ? {
                  ...m,
                  content: phase,
                  ahfInfo: latestAhfInfo,
                } : m)
              );
            }
          },
          // ⚡ SPEED #4: Stream judge answer directly to UI
          (chunk) => {
            isStreamingFinal = true;
            streamedContent += chunk;
            const now = Date.now();
            if (now - lastUpdateTime > 100) {
              lastUpdateTime = now;
              updateSessionMessages(sessionId, (msgs) =>
                msgs.map(m => m.id === assistantId ? {
                  ...m,
                  content: streamedContent,
                  ahfInfo: latestAhfInfo,
                } : m)
              );
            }
          }
        );

        // Set final result with all metadata
        updateSessionMessages(sessionId, (msgs) =>
          msgs.map(m => m.id === assistantId ? {
            ...m,
            content: finalText,
            modelResponses,
            searchResults: webResults || undefined,
            ahfInfo,
          } : m)
        );
      }

      updateSessionMessages(sessionId, (msgs) =>
        msgs.map(m => m.id === assistantId ? { ...m, isStreaming: false } : m)
      );
    } catch (err: unknown) {
      const error = err as Error & { name?: string };
      if (error.name !== 'AbortError') {
        updateSessionMessages(sessionId, (msgs) =>
          msgs.map(m => m.id === assistantId ? {
            ...m, content: `❌ Error: ${error.message}`, isStreaming: false,
          } : m)
        );
      }
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => { abortRef.current?.abort(); setIsLoading(false); };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const session = await importFromJSON(file);
      session.id = generateId();
      setSessions(prev => [session, ...prev]);
      setActiveSessionId(session.id);
    } catch { alert('Failed to import chat'); }
  };

  const hasKeys = selectedModels.every(id => {
    const model = MODELS.find(m => m.id === id);
    if (!model) return false;
    if (model.provider === 'google') return true;
    return !!keys[model.provider as keyof APIKeys];
  });
  const isFusionMode = selectedModels.length >= 2;

  // Get judge model name for display
  const judgeModel = isFusionMode ? selectJudgeModel(selectedModels) : null;
  const judgeName = judgeModel ? MODELS.find(m => m.id === judgeModel)?.name : null;

  return (
    <div className="h-full flex relative overflow-hidden">
      {/* Animated background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-[0.03]"
          style={{ background: 'radial-gradient(circle, #748ffc, transparent)', animation: 'float 20s ease-in-out infinite' }} />
        <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-[0.03]"
          style={{ background: 'radial-gradient(circle, #cc5de8, transparent)', animation: 'float 25s ease-in-out infinite 5s' }} />
        <div className="absolute top-[30%] right-[20%] w-[400px] h-[400px] rounded-full opacity-[0.02]"
          style={{ background: 'radial-gradient(circle, #20c997, transparent)', animation: 'float 30s ease-in-out infinite 10s' }} />
      </div>

      {/* ═══════════════════════════════════════
          SIDEBAR
      ═══════════════════════════════════════ */}
      <aside className={`fixed lg:relative z-40 h-full w-72 flex flex-col transition-transform duration-300 ${showSidebar ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        style={{ background: 'rgba(6,6,16,0.99)', borderRight: '1px solid rgba(255,255,255,0.1)' }}>

        {/* Brand */}
        <div className="p-4 border-b" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-nexus-500 via-purple-500 to-pink-500 flex items-center justify-center shrink-0">
                <Sparkles size={18} className="text-white" />
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-nexus-500 via-purple-500 to-pink-500 opacity-50 blur-lg" />
              </div>
              <div>
                <h1 className="text-sm font-black tracking-tight text-gradient">ApexAI Nexus</h1>
                <p className="text-[10px] text-white/30 font-medium">AHF Engine v3.0 — 2026</p>
              </div>
            </div>
            <button onClick={() => setShowSidebar(false)} className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <X size={16} className="text-white/40" />
            </button>
          </div>
        </div>

        {/* New Chat */}
        <div className="p-3">
          <button
            onClick={() => createSession('chat')}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl transition-all text-sm font-medium text-white/70 hover:text-white"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <Plus size={16} />
            New Chat
          </button>
        </div>

        {/* MODEL SELECTOR */}
        <div className="px-3 pb-2 flex-shrink-0">
          <button
            onClick={() => setShowModelPanel(!showModelPanel)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all text-xs font-semibold"
            style={{
              background: isFusionMode ? 'rgba(116,143,252,0.15)' : 'rgba(255,255,255,0.06)',
              border: `1px solid ${isFusionMode ? 'rgba(116,143,252,0.35)' : 'rgba(255,255,255,0.1)'}`,
            }}
          >
            <div className="flex items-center gap-2">
              {isFusionMode
                ? <Zap size={13} className="text-nexus-400" />
                : <MessageSquare size={13} className="text-white/50" />
              }
              <span className={isFusionMode ? 'text-nexus-300 font-bold' : 'text-white/60'}>
                {isFusionMode ? `⚡ AHF Fusion — ${selectedModels.length} Models` : `${MODELS.find(m => m.id === selectedModels[0])?.name || 'Select Model'}`}
              </span>
            </div>
            {showModelPanel
              ? <ChevronUp size={13} className="text-white/40" />
              : <ChevronDown size={13} className="text-white/40" />}
          </button>

          {showModelPanel && (
            <div className="mt-2 rounded-xl" style={{ border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(10,10,22,0.95)' }}>
              <div className="p-1.5">
                <p className="text-[10px] text-white/25 px-2 py-1.5 font-bold uppercase tracking-widest">🤖 Select Models</p>
                <div className="space-y-0.5 max-h-[280px] overflow-y-auto pr-0.5">
                  {MODELS.map(model => {
                    const isSelected = selectedModels.includes(model.id);
                    const hasKey = model.provider === 'groq' ? !!keys.groq
                      : model.provider === 'sambanova' ? !!keys.sambanova
                      : model.provider === 'google' ? true // Handled by AI Studio
                      : model.provider === 'mistral' ? !!keys.mistral
                      : !!keys.openrouter;
                    return (
                      <button
                        key={model.id}
                        onClick={() => toggleModel(model.id)}
                        disabled={!hasKey}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg transition-all text-left group"
                        style={{
                          background: isSelected ? `${model.color}20` : 'transparent',
                          border: `1px solid ${isSelected ? `${model.color}50` : 'rgba(255,255,255,0.04)'}`,
                          opacity: hasKey ? 1 : 0.35,
                          cursor: hasKey ? 'pointer' : 'not-allowed',
                        }}
                      >
                        <span className="text-lg leading-none">{model.icon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold truncate" style={{ color: isSelected ? model.color : 'rgba(255,255,255,0.65)' }}>
                            {model.name}
                          </div>
                          <div className="text-[10px] truncate mt-0.5" style={{ color: isSelected ? `${model.color}90` : 'rgba(255,255,255,0.2)' }}>
                            {model.provider} · {!hasKey ? '🔑 No Key' : isSelected ? '✓ Active' : 'Click to add'}
                          </div>
                        </div>
                        <div className="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all"
                          style={{
                            borderColor: isSelected ? model.color : 'rgba(255,255,255,0.15)',
                            background: isSelected ? model.color : 'transparent',
                          }}>
                          {isSelected && <span className="text-white text-[10px] font-black">✓</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {isFusionMode && (
                  <div className="mt-2 mx-0.5 px-3 py-2 rounded-lg"
                    style={{ background: 'rgba(116,143,252,0.1)', border: '1px solid rgba(116,143,252,0.2)' }}>
                    <div className="flex items-center gap-2 mb-1">
                      <Zap size={11} className="text-nexus-400 shrink-0" />
                     <span className="text-[10px] text-nexus-300 font-bold">
                         ⚡ AHF v3.0 Engine Active
                       </span>
                    </div>
                     <p className="text-[9px] text-white/30 leading-relaxed">
                       {selectedModels.length} models → CoT + Quality Filter → Contradiction Detection → {judgeName} (Judge) → Adaptive Synthesis
                     </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-3 pb-1 flex-shrink-0">
          <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)' }} />
        </div>

        {/* University Hub Button */}
        <div className="px-3 py-2 flex-shrink-0">
          <button
            onClick={() => { 
              if (!activeSessionId || (activeSession?.type !== 'university-hub' && activeSession?.messages.length !== 0)) {
                createSession('university-hub');
              } else if (activeSession?.type !== 'university-hub') {
                setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, type: 'university-hub', title: 'New Study Session' } : s));
              }
              setShowUniversityHub(true);
              setShowAppBuilder(false); 
              setShowImageGenerator(false);
              setShowUniversityLearning(false);
              setShowSidebar(false); 
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/90 hover:text-white transition-all group relative overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.15) 0%, rgba(5,150,105,0.15) 100%)', border: '1px solid rgba(5,150,105,0.2)' }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <BookOpen size={14} className="text-white" />
            </div>
            <div className="flex-1 text-left">
              <div className="text-xs font-bold">University Hub</div>
              <div className="text-[10px] text-white/50">Study & Analyze</div>
            </div>
          </button>
        </div>

        {/* University Learning Mode Button */}
        <div className="px-3 pb-2 flex-shrink-0">
          <button
            onClick={() => { 
              setShowUniversityLearning(true);
              setShowAppBuilder(false);
              setShowImageGenerator(false);
              setShowUniversityHub(false);
              setShowSidebar(false); 
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/90 hover:text-white transition-all group relative overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15) 0%, rgba(139,92,246,0.15) 100%)', border: '1px solid rgba(139,92,246,0.2)' }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <GraduationCap size={14} className="text-white" />
            </div>
            <div className="flex-1 text-left">
              <div className="text-xs font-bold">التعلم الجامعي الذكي</div>
              <div className="text-[10px] text-white/50">Smart Learning</div>
            </div>
          </button>
        </div>

        {/* App Builder Button */}
        <div className="px-3 pb-2 flex-shrink-0">
          <button
            onClick={() => { 
              if (!activeSessionId || (activeSession?.type !== 'app-builder' && activeSession?.messages.length !== 0)) {
                createSession('app-builder');
              } else if (activeSession?.type !== 'app-builder') {
                // Update empty session to be an app-builder session
                setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, type: 'app-builder', title: 'New App' } : s));
              }
              setShowAppBuilder(true); 
              setShowSidebar(false); 
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/90 hover:text-white transition-all group relative overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.15) 0%, rgba(147,51,234,0.15) 100%)', border: '1px solid rgba(147,51,234,0.2)' }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <Code2 size={14} className="text-white" />
            </div>
            <div className="flex-1 text-left">
              <div className="text-xs font-bold">App Builder</div>
              <div className="text-[10px] text-white/50">Create & Preview Apps</div>
            </div>
          </button>
        </div>

        {/* Image Generator Button */}
        <div className="px-3 pb-2 flex-shrink-0">
          <button
            onClick={() => { 
              if (!activeSessionId || (activeSession?.type !== 'image-generator' && activeSession?.messages.length !== 0)) {
                createSession('image-generator');
              } else if (activeSession?.type !== 'image-generator') {
                // Update empty session to be an image-generator session
                setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, type: 'image-generator', title: 'New Image' } : s));
              }
              setShowImageGenerator(true); 
              setShowSidebar(false); 
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/90 hover:text-white transition-all group relative overflow-hidden"
            style={{ background: 'linear-gradient(135deg, rgba(234,179,8,0.15) 0%, rgba(249,115,22,0.15) 100%)', border: '1px solid rgba(249,115,22,0.2)' }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/10 to-orange-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-yellow-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <ImageIcon size={14} className="text-white" />
            </div>
            <div className="flex-1 text-left">
              <div className="text-xs font-bold">Nano Banana</div>
              <div className="text-[10px] text-white/50">Generate Images</div>
            </div>
          </button>
        </div>

        <div className="px-3 pb-1 flex-shrink-0">
          <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)' }} />
        </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
          <div className="relative mb-2">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              placeholder="Search chats..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-white/20 transition-colors"
            />
          </div>
          <p className="text-[10px] text-white/20 px-2 pb-1 font-medium uppercase tracking-wider">Recent Chats</p>
          {filteredSessions.length === 0 && (
            <p className="text-[11px] text-white/20 px-2 py-4 text-center">
              {searchQuery ? "No chats found." : "No chats yet. Start a new one!"}
            </p>
          )}
          {filteredSessions.map((session) => (
            <div
              key={session.id}
              className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                activeSessionId === session.id
                  ? 'text-white'
                  : 'text-white/45 hover:text-white/70'
              }`}
              style={{
                background: activeSessionId === session.id ? 'rgba(116,143,252,0.15)' : 'transparent',
                border: `1px solid ${activeSessionId === session.id ? 'rgba(116,143,252,0.2)' : 'transparent'}`,
              }}
              onClick={() => { 
                setActiveSessionId(session.id); 
                setShowSidebar(false); 
                if (session.type === 'app-builder') {
                  setShowAppBuilder(true);
                  setShowImageGenerator(false);
                } else if (session.type === 'image-generator') {
                  setShowImageGenerator(true);
                  setShowAppBuilder(false);
                } else {
                  setShowAppBuilder(false);
                  setShowImageGenerator(false);
                }
              }}
            >
              {session.type === 'app-builder' ? (
                <Code2 size={13} className="shrink-0 opacity-60 text-blue-400" />
              ) : session.type === 'image-generator' ? (
                <ImageIcon size={13} className="shrink-0 opacity-60 text-yellow-400" />
              ) : session.type === 'university-hub' ? (
                <BookOpen size={13} className="shrink-0 opacity-60 text-emerald-400" />
              ) : (
                <MessageSquare size={13} className="shrink-0 opacity-60" />
              )}
              <span className="text-xs truncate flex-1">{session.title}</span>
              <button
                onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/10 transition-all"
              >
                <Trash2 size={11} className="text-white/30" />
              </button>
            </div>
          ))}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 space-y-1.5" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="relative">
            <button
              onClick={() => setShowExport(!showExport)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-white/40 hover:text-white/60 transition-colors"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
            >
              <Download size={13} />
              Export / Import
            </button>
            {showExport && activeSession && (
              <div className="absolute bottom-full left-0 w-full mb-1 rounded-xl p-2 space-y-1 animate-slide-up z-50"
                style={{ background: 'rgba(12,12,24,0.98)', border: '1px solid rgba(255,255,255,0.1)' }}>
                <button onClick={() => { exportToJSON(activeSession); setShowExport(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 text-xs text-white/60 transition-colors">
                  <FileJson size={13} /> Export JSON
                </button>
                <button onClick={() => { exportToPDF(activeSession); setShowExport(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 text-xs text-white/60 transition-colors">
                  <FileText size={13} /> Export PDF
                </button>
                <button onClick={() => { importInputRef.current?.click(); setShowExport(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 text-xs text-white/60 transition-colors">
                  <Upload size={13} /> Import JSON
                </button>
              </div>
            )}
          </div>
          <button
            onClick={() => setShowSettings(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-white/40 hover:text-white/60 transition-colors"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <Settings size={13} />
            API Keys & Settings
            {hasKeys && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-green-400" />}
          </button>
          <input ref={importInputRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
        </div>
      </aside>

      {/* Sidebar Overlay */}
      {showSidebar && (
        <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setShowSidebar(false)} />
      )}

      {/* ═══════════════════════════════════════
          MAIN CONTENT
      ═══════════════════════════════════════ */}
      <main className="flex-1 flex flex-col h-full min-w-0">
        {/* Top Bar */}
        <header className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(8,8,18,0.85)', backdropFilter: 'blur(20px)' }}>
          <button
            onClick={() => setShowSidebar(true)}
            className="lg:hidden p-2 rounded-lg hover:bg-white/5 transition-colors"
          >
            <Menu size={18} className="text-white/60" />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold text-white/90 truncate">
              {activeSession?.title || 'ApexAI Nexus'}
            </h2>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              {selectedModels.map(id => {
                const m = MODELS.find(mod => mod.id === id);
                return m ? (
                  <span key={id} className="text-[10px] font-medium" style={{ color: m.color }}>
                    {m.icon} {m.name}
                  </span>
                ) : null;
              })}
              {isFusionMode && (
                <span className="text-[10px] font-bold text-nexus-400 flex items-center gap-1">
                  <Zap size={10} /> AHF Fusion
                </span>
              )}
              {webSearchOn && keys.tavily && (
                <span className="text-[10px] font-medium text-emerald-400 flex items-center gap-1">
                  <Globe size={9} /> Live Web
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isLoading && (
              <button
                onClick={handleStop}
                className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/30 text-xs font-medium text-red-400 hover:bg-red-500/30 transition-colors"
              >
                Stop
              </button>
            )}
          </div>
        </header>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="relative mb-6">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-nexus-500/20 via-purple-500/20 to-pink-500/20 flex items-center justify-center border border-white/5">
                  <Sparkles size={32} className="text-nexus-400" />
                </div>
                <div className="absolute inset-0 w-20 h-20 rounded-2xl bg-gradient-to-br from-nexus-500 via-purple-500 to-pink-500 opacity-20 blur-2xl" />
              </div>
              <h2 className="text-2xl font-bold text-gradient mb-2">ApexAI Nexus — AHF v3.0</h2>
              <p className="text-sm text-white/40 max-w-md mb-2">
                Adaptive Hierarchical Fusion v3.0 — 8-Layer Intelligence Engine
              </p>
              <p className="text-xs text-white/25 max-w-md mb-6">
                اختر النماذج من القائمة الجانبية • فعّل البحث عن الويب بالزر 🌐 عند الحاجة
              </p>

              {/* Selected models */}
              <div className="flex flex-wrap gap-2 justify-center mb-6">
                {selectedModels.map(id => {
                  const m = MODELS.find(mod => mod.id === id);
                  return m ? (
                    <div key={id} className="flex items-center gap-2 px-3 py-2 rounded-xl"
                      style={{ background: `${m.color}15`, border: `1px solid ${m.color}40` }}>
                      <span className="text-lg">{m.icon}</span>
                      <span className="text-xs font-bold" style={{ color: m.color }}>{m.name}</span>
                    </div>
                  ) : null;
                })}
              </div>

              {isFusionMode && (
                <div className="max-w-sm w-full mb-4">
                  <div className="flex items-center gap-2 px-4 py-3 rounded-xl mb-2"
                    style={{ background: 'rgba(116,143,252,0.1)', border: '1px solid rgba(116,143,252,0.25)' }}>
                    <Zap size={14} className="text-nexus-400" />
                    <span className="text-xs text-nexus-300 font-semibold">⚡ AHF Engine Ready</span>
                  </div>
                   <div className="text-[10px] text-white/20 space-y-1 text-left px-2">
                     <p>📋 Phase 0: Smart Classification + Expert Weights</p>
                     <p>🧠 Phase 1: ⚡ True Parallel Models + Web (simultaneous)</p>
                     <p>📊 Phase 2: Quality + Expert-Weighted Confidence</p>
                     <p>🔍 Phase 3: Contradiction Detection (conditional follow-up)</p>
                     <p>⚡ Phase 4: {judgeName} — Streaming Synthesis</p>
                     <p>✅ Phase 5: Self-Verification</p>
                     {selectedModels.length === 2 && (
                       <p className="text-emerald-400/60 font-semibold mt-1">⚡ 2-Model Fast Mode — optimized pipeline</p>
                     )}
                   </div>
                </div>
              )}

              {!hasKeys && (
                <button
                  onClick={() => setShowSettings(true)}
                  className="mt-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-nexus-600 to-purple-600 text-sm font-semibold text-white hover:opacity-90 transition-opacity flex items-center gap-2"
                >
                  <Settings size={16} />
                  أضف مفاتيح API أولاً
                </button>
              )}
            </div>
          ) : (
            <div className="max-w-7xl mx-auto space-y-6">
              {messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onEdit={editMessage}
                  onReadAloud={readAloud}
                  isReading={readingId === msg.id}
                  onMediaClick={handleMediaClick}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="border-t px-1 sm:px-4 pt-1 sm:pt-3 pb-1 sm:pb-4" style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(8,8,18,0.85)', backdropFilter: 'blur(20px)' }}>
          <div className="max-w-7xl mx-auto">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2 px-2">
                {attachments.map((att, i) => (
                  <div key={i} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white/80">
                    <Paperclip size={12} className="text-nexus-400" />
                    <span className="truncate max-w-[150px]">{att.name}</span>
                    <button onClick={() => setAttachments(prev => prev.filter((_, index) => index !== i))} className="text-white/40 hover:text-red-400 ml-1">
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="relative">
              <div className="flex items-end gap-0.5 sm:gap-2 rounded-2xl p-0.5 sm:p-2" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)' }}>
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  dir="auto"
                  placeholder={
                    !hasKeys
                      ? 'Configure your API keys first...'
                      : isFusionMode
                      ? `⚡ AHF Fusion — ${selectedModels.length} models with cross-verification...`
                      : `Ask ${MODELS.find(m => m.id === selectedModels[0])?.name || 'the model'} anything...`
                  }
                  disabled={!hasKeys}
                  rows={1}
                  className="flex-1 bg-transparent resize-none text-sm text-white placeholder-white/20 focus:outline-none py-1 sm:py-2 px-2 sm:px-3 min-h-[32px] sm:min-h-[40px] max-h-[100px] sm:max-h-[140px]"
                  style={{ height: 'auto' }}
                  onInput={(e) => {
                    const t = e.currentTarget;
                    t.style.height = 'auto';
                    t.style.height = Math.min(t.scrollHeight, 140) + 'px';
                  }}
                />
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*,application/pdf,text/*,application/zip,.zip"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach files"
                  className="shrink-0 w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center transition-all text-white/25 hover:text-white/50"
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <Paperclip className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" />
                </button>
                <button
                  onClick={toggleListening}
                  title={isListening ? "Stop listening" : "Start voice input"}
                  className={`shrink-0 w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center transition-all ${
                    isListening
                      ? 'text-red-400 animate-pulse'
                      : 'text-white/25 hover:text-white/50'
                  }`}
                  style={{
                    background: isListening ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${isListening ? 'rgba(239,68,68,0.3)' : 'rgba(255,255,255,0.06)'}`,
                  }}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" /> : <Mic className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" />}
                </button>
                {(keys.tavily || selectedModels.some(id => MODELS.find(m => m.id === id)?.provider === 'google')) && (
                  <button
                    onClick={() => setWebSearchOn(!webSearchOn)}
                    title={webSearchOn ? '🌐 Web Search ON — Click to turn OFF' : '🌐 Web Search OFF — Click to turn ON'}
                    className={`shrink-0 w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center transition-all ${
                      webSearchOn
                        ? 'text-emerald-400'
                        : 'text-white/25 hover:text-white/50'
                    }`}
                    style={{
                      background: webSearchOn ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${webSearchOn ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.06)'}`,
                    }}
                  >
                    <Globe className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px]" />
                  </button>
                )}
                <button
                  onClick={isLoading ? handleStop : handleSend}
                  disabled={!hasKeys || (!input.trim() && !isLoading)}
                  className="shrink-0 w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center transition-all"
                  style={{
                    background: isLoading
                      ? 'rgba(239,68,68,0.2)'
                      : input.trim() && hasKeys
                      ? 'linear-gradient(135deg, #748ffc, #cc5de8)'
                      : 'rgba(255,255,255,0.04)',
                    border: isLoading ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  {isLoading
                    ? <X className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-red-400" />
                    : <Send className={`w-3 h-3 sm:w-[15px] sm:h-[15px] ${input.trim() && hasKeys ? 'text-white' : 'text-white/20'}`} />
                  }
                </button>
              </div>

              {/* Status bar */}
              <div className="flex items-center justify-between mt-0.5 sm:mt-2 px-1">
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="text-[9px] sm:text-[10px] text-white/20">
                    {isFusionMode ? '⚡ AHF Fusion' : '🚀 Standalone'} <span className="hidden sm:inline">Mode</span>
                  </span>
                  {webSearchOn && (keys.tavily || selectedModels.some(id => MODELS.find(m => m.id === id)?.provider === 'google')) && (
                    <span className="text-[9px] sm:text-[10px] text-emerald-400 flex items-center gap-1">
                      <Globe size={9} /> <span className="hidden sm:inline">Web Search ON</span><span className="sm:hidden">Web ON</span>
                    </span>
                  )}
                  {!webSearchOn && (keys.tavily || selectedModels.some(id => MODELS.find(m => m.id === id)?.provider === 'google')) && (
                    <span className="text-[9px] sm:text-[10px] text-white/15 flex items-center gap-1">
                      <Globe size={9} /> <span className="hidden sm:inline">Web Search OFF</span><span className="sm:hidden">Web OFF</span>
                    </span>
                  )}
                </div>
                <span className="hidden sm:inline text-[10px] text-white/15">Shift+Enter for new line</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Settings Modal */}
      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        keys={keys}
        systemPrompt={systemPrompt}
        onSave={(newKeys, newPrompt) => {
          setKeys(newKeys);
          setSystemPrompt(newPrompt);
          localStorage.setItem('nexus-keys', JSON.stringify(newKeys));
          localStorage.setItem('nexus-system-prompt', newPrompt);
        }}
      />

      {/* Media Modal */}
      {mediaModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4" onClick={() => setMediaModal(null)}>
          <div className="relative max-w-5xl w-full max-h-full flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <button onClick={() => setMediaModal(null)} className="absolute -top-12 right-0 text-white/60 hover:text-white transition-colors">
              <X size={32} />
            </button>
            {mediaModal.type.startsWith('image/') ? (
              <img src={mediaModal.url} alt={mediaModal.name} className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl" />
            ) : (
              <video src={mediaModal.url} controls autoPlay className="max-w-full max-h-[80vh] rounded-lg shadow-2xl" />
            )}
            <div className="mt-4 text-white/80 text-sm font-medium bg-black/40 px-4 py-2 rounded-full backdrop-blur-md">{mediaModal.name}</div>
          </div>
        </div>
      )}

      {/* App Builder */}
      {showAppBuilder && activeSessionId && (
        <AppBuilder 
          key={activeSessionId}
          keys={keys} 
          onClose={() => setShowAppBuilder(false)} 
          sessionId={activeSessionId}
          onSaveMessage={handleSaveAppBuilderMessage}
          onNewApp={() => createSession('app-builder')}
        />
      )}

      {/* Image Generator */}
      {showImageGenerator && activeSessionId && (
        <ImageGenerator 
          key={activeSessionId}
          keys={keys} 
          onClose={() => setShowImageGenerator(false)} 
          sessionId={activeSessionId}
          onSaveMessage={handleSaveImageMessage}
          onNewImage={() => createSession('image-generator')}
        />
      )}

      {/* University Hub */}
      {showUniversityHub && activeSessionId && (
        <UniversityMode
          key={activeSessionId}
          keys={keys}
          onClose={() => setShowUniversityHub(false)}
          sessionId={activeSessionId}
          initialMessages={sessions.find(s => s.id === activeSessionId)?.messages || []}
          onSaveMessage={(sessionId, userMessage, assistantMessage) => {
            updateSessionMessages(sessionId, (msgs) => [...msgs, userMessage, assistantMessage]);
            if (!sessions.find(s => s.id === sessionId)?.messages.length) {
              updateSessionTitle(sessionId, `Study: ${userMessage.content.slice(0, 50)}${userMessage.content.length > 50 ? '...' : ''}`);
            }
          }}
          onNewSession={() => createSession('university-hub')}
        />
      )}

      {/* University Learning Mode */}
      {showUniversityLearning && activeSessionId && (
        <UniversityLearningMode
          key={activeSessionId}
          keys={keys}
          onClose={() => setShowUniversityLearning(false)}
          sessionId={activeSessionId}
          onSaveMessage={(sessionId, userMessage, assistantMessage) => {
            updateSessionMessages(sessionId, (msgs) => [...msgs, userMessage, assistantMessage]);
            if (!sessions.find(s => s.id === sessionId)?.messages.length) {
              updateSessionTitle(sessionId, `Learning: ${userMessage.content.slice(0, 50)}${userMessage.content.length > 50 ? '...' : ''}`);
            }
          }}
          onNewSession={() => createSession('university-hub')}
        />
      )}
    </div>
  );
}
