import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { BookOpen, Upload, FileText, X, Send, Brain, Image as ImageIcon, FileUp, Eye, GraduationCap, Download, Globe, Zap, Mic, MicOff, Calculator } from 'lucide-react';
import type { APIKeys, Message, ModelId, Attachment } from '../types';
import { MODELS } from '../config';
import ChatMessage from './ChatMessage';
import { streamModelResponse, runAHFFusion, searchTavily, formatSearchResults } from '../api';
import { exportToPDF, exportToMarkdown } from '../utils/export';

function generateId() {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

const MATH_SYMBOLS = [
  { label: '√', value: '√' },
  { label: 'x²', value: '^2' },
  { label: 'xⁿ', value: '^' },
  { label: '∫', value: '∫' },
  { label: '∑', value: '∑' },
  { label: 'π', value: 'π' },
  { label: 'θ', value: 'θ' },
  { label: '±', value: '±' },
  { label: '∞', value: '∞' },
  { label: '≈', value: '≈' },
  { label: '≠', value: '≠' },
  { label: '≤', value: '≤' },
  { label: '≥', value: '≥' },
  { label: 'Δ', value: 'Δ' },
  { label: 'α', value: 'α' },
  { label: 'β', value: 'β' },
  { label: 'γ', value: 'γ' },
  { label: 'λ', value: 'λ' },
  { label: 'μ', value: 'μ' },
  { label: 'Ω', value: 'Ω' },
];

interface UniversityModeProps {
  keys: APIKeys;
  onClose: () => void;
  sessionId: string;
  initialMessages?: Message[];
  onSaveMessage: (sessionId: string, userMessage: Message, assistantMessage: Message) => void;
  onNewSession: () => void;
}

export function UniversityMode({ keys, onClose, sessionId, initialMessages = [], onSaveMessage, onNewSession }: UniversityModeProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModels, setSelectedModels] = useState<ModelId[]>(['gemini-3.1-pro']);
  const [attachments, setAttachments] = useState<{ id: string; name: string; mimeType: string; data: string }[]>([]);
  const [focusMode, setFocusMode] = useState('standard');
  const [showMobileViewer, setShowMobileViewer] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [webSearchOn, setWebSearchOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [showMathKeyboard, setShowMathKeyboard] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setInput(prev => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsRecording(false);
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };
    }
  }, []);

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      setError('Voice input is not supported in this browser.');
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsRecording(true);
      } catch (err) {
        console.error('Failed to start recording:', err);
      }
    }
  };

  const insertMathSymbol = (symbol: string) => {
    if (!textareaRef.current) return;
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const text = textareaRef.current.value;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);
    setInput(before + symbol + after);
    
    // Reset cursor position after state update
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + symbol.length;
        textareaRef.current.focus();
      }
    }, 0);
  };

  useLayoutEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
    }
  }, [input]);

  useEffect(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
    
    if (isNearBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    setError(null);
    const newAttachments: Attachment[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 20 * 1024 * 1024) {
        setError(`File ${file.name} is too large (>20MB).`);
        continue;
      }

      const reader = new FileReader();
      const data = await new Promise<string>((resolve) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]);
        };
        reader.readAsDataURL(file);
      });

      newAttachments.push({
        id: generateId(),
        name: file.name,
        mimeType: file.type,
        data
      });
    }

    setAttachments(prev => [...prev, ...newAttachments]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const toggleModel = (id: ModelId) => {
    setSelectedModels(prev =>
      prev.includes(id)
        ? prev.length > 1 ? prev.filter(m => m !== id) : prev
        : prev.length < 3 ? [...prev, id] : prev // Max 3 models
    );
  };

  const FOCUS_MODES = [
    { id: 'standard', label: 'Standard Tutor (المعلم القياسي)' },
    { id: 'socratic', label: 'Socratic Method (الطريقة السقراطية)' },
    { id: 'eli5', label: 'Simplify (ELI5) (التبسيط - اشرح لي كأني في الخامسة)' },
    { id: 'reviewer', label: 'Peer Reviewer (المراجع النظير)' }
  ];

  const extractionActions = [
    { label: 'Key Terms (المصطلحات الأساسية)', icon: '📝', prompt: 'Extract the most important key terms from the attached documents and provide a concise, academic definition for each in a Markdown table.' },
    { label: 'Flashcards (البطاقات التعليمية)', icon: '📊', prompt: 'Based on the attached documents, generate 10 highly effective flashcards for studying. Format them as Q&A.' },
    { label: 'Formulas (الصيغ الرياضية)', icon: '🧮', prompt: 'Identify and extract all mathematical, physical, or logical formulas from the attached documents. Explain what each variable means.' }
  ];

  const handleSend = async (customPrompt?: string) => {
    const promptToSend = customPrompt || input.trim();
    if ((!promptToSend && attachments.length === 0) || isLoading) return;

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: promptToSend,
      timestamp: Date.now(),
      attachments: attachments.length > 0 ? attachments : undefined
    };

    setInput('');
    setAttachments([]);
    setMessages(prev => [...prev, userMessage]);

    const assistantId = generateId();
    const assistantMessage: Message = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      models: [...selectedModels],
      isStreaming: true,
    };

    setMessages(prev => [...prev, assistantMessage]);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const chatHistory = messages.map(m => ({ role: m.role, content: m.content, attachments: m.attachments }));
      chatHistory.push({ role: 'user', content: promptToSend, attachments: userMessage.attachments });

      let basePrompt = `You are an advanced academic AI assistant. 
Your goal is to help students understand complex topics, summarize lectures, and solve problems.
When summarizing or explaining a lecture, strictly follow this structure:
1. First, identify and explain all the laws, formulas, and key principles.
2. Second, extract the examples provided in the lecture, write them out clearly, and explain them step-by-step.
Use visual aids like markdown tables, lists, and mermaid diagrams (flowcharts, mindmaps) to make the content easier to digest.
Use callouts (>[!info], >[!warning]) to highlight important concepts.`;

      if (focusMode === 'socratic') {
        basePrompt = `You are a Socratic Tutor. DO NOT give direct answers. Instead, ask thought-provoking questions to guide the student to discover the answer themselves. Break down complex problems into smaller, manageable questions.`;
      } else if (focusMode === 'eli5') {
        basePrompt = `You are an expert at simplifying complex academic concepts. Explain things as if the user is a 5-year-old or a complete beginner. Use simple everyday analogies, avoid jargon, and keep sentences short and engaging.`;
      } else if (focusMode === 'reviewer') {
        basePrompt = `You are a strict but constructive academic peer reviewer. Critically analyze the user's text, essays, or code. Point out logical fallacies, weak arguments, missing citations, and suggest structural improvements. Be highly academic and precise.`;
      }

      const systemPrompt = basePrompt + `\n\nCRITICAL INSTRUCTION FOR LANGUAGE: You MUST respond in the exact same language as the user's query and the uploaded documents. If the user asks in Arabic, or the document is in Arabic, your entire response MUST be in Arabic.\n\nIf the user uploads an image or document, analyze it thoroughly and answer their questions based on its content. Be precise, academic, yet accessible.`;

      let streamedContent = '';
      let lastUpdateTime = 0;
      let latestAhfInfo: Message['ahfInfo'] = undefined;
      let finalSearchResults: any[] | undefined;

      if (selectedModels.length > 1) {
        let isStreamingFinal = false;
        const { finalText, modelResponses, webResults, ahfInfo } = await runAHFFusion(
          selectedModels,
          chatHistory,
          keys,
          webSearchOn,
          controller.signal,
          ({ phase, ahfInfo: partialInfo }) => {
            latestAhfInfo = { ...latestAhfInfo, ...partialInfo } as Message['ahfInfo'];
            if (!isStreamingFinal) {
              setMessages(prev => prev.map(m => m.id === assistantId ? {
                ...m,
                content: phase,
                ahfInfo: latestAhfInfo,
              } : m));
            }
          },
          (chunk) => {
            isStreamingFinal = true;
            streamedContent += chunk;
            const now = Date.now();
            if (now - lastUpdateTime > 200) {
              lastUpdateTime = now;
              setMessages(prev => prev.map(m => m.id === assistantId ? {
                ...m,
                content: streamedContent,
                ahfInfo: latestAhfInfo,
              } : m));
            }
          }
        );

        const finalAssistantMessage: Message = {
          ...assistantMessage,
          content: finalText,
          modelResponses,
          searchResults: webResults || undefined,
          ahfInfo,
          isStreaming: false
        };

        setMessages(prev => prev.map(m => m.id === assistantId ? finalAssistantMessage : m));
        onSaveMessage(sessionId, userMessage, finalAssistantMessage);

      } else {
        let webContext = '';
        let webResults: any[] | undefined;
        const isGoogleModel = MODELS.find(m => m.id === selectedModels[0])?.provider === 'google';
        
        if (webSearchOn && keys.tavily && !isGoogleModel) {
          setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: '🌐 Deep Searching the web (Real-Time)...' } : m));
          try {
            const searchQuery = promptToSend.length < 50 ? `${promptToSend} academic explanation` : promptToSend;
            webResults = await searchTavily(searchQuery, keys.tavily, controller.signal, 'advanced', 5);
            webContext = formatSearchResults(webResults);
          } catch { /* ignore */ }
        } else if (webSearchOn && isGoogleModel) {
          setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: '🌐 Searching Google (Real-Time)...' } : m));
        }

        const finalText = await streamModelResponse(
          selectedModels[0], 
          chatHistory, 
          keys,
          (chunk) => {
            streamedContent += chunk;
            const now = Date.now();
            if (now - lastUpdateTime > 200) {
              lastUpdateTime = now;
              setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: streamedContent } : m));
            }
          },
          controller.signal,
          webContext || undefined,
          systemPrompt,
          webSearchOn,
          (results) => { finalSearchResults = results; }
        );
        
        const finalAssistantMessage: Message = {
          ...assistantMessage,
          content: finalText,
          searchResults: finalSearchResults ? JSON.stringify(finalSearchResults) : (webResults ? JSON.stringify(webResults) : undefined),
          isStreaming: false
        };

        setMessages(prev => prev.map(m => m.id === assistantId ? finalAssistantMessage : m));
        onSaveMessage(sessionId, userMessage, finalAssistantMessage);
      }

    } catch (err: any) {
      if (err.name !== 'AbortError') {
        const errorMsg = err?.message || 'An unknown error occurred';
        setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: `❌ Error: ${errorMsg}`, isStreaming: false } : m));
      }
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleExport = (format: 'pdf' | 'md') => {
    const sessionToExport = {
      id: sessionId,
      title: 'University Hub Session',
      messages: messages,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      type: 'university-hub' as const
    };
    if (format === 'pdf') {
      exportToPDF(sessionToExport);
    } else {
      exportToMarkdown(sessionToExport);
    }
    setShowExportMenu(false);
  };

  const quickActions = [
    { label: 'Summarize Lecture (تلخيص المحاضرة)', prompt: 'Please provide a comprehensive explanation of this lecture material. First, extract and explain all the laws, formulas, and key principles. Second, extract the examples provided in the lecture, write them out clearly, and explain them step-by-step.', icon: <FileText size={14} /> },
    { label: 'Solve Problems (حل المشكلات)', prompt: 'Please identify any mathematical or logical problems in the provided material and solve them step-by-step, explaining your reasoning.', icon: <Brain size={14} /> },
    { label: 'Create Quiz (إنشاء اختبار)', prompt: 'Based on this material, generate a 5-question multiple-choice quiz to test my understanding. Provide the answers and explanations at the end.', icon: <BookOpen size={14} /> },
    { label: 'Flashcards (البطاقات التعليمية)', prompt: 'Generate a set of 10 digital flashcards (Question/Answer) based on the key terms and concepts in this material. Format them clearly.', icon: <Zap size={14} /> },
  ];

  const allAttachments = React.useMemo(() => {
    const sent = messages.flatMap(m => m.attachments || []);
    const staged = attachments;
    const map = new Map();
    [...sent, ...staged].forEach(a => map.set(a.id, a));
    return Array.from(map.values());
  }, [messages, attachments]);

  const noop = useCallback(() => {}, []);

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#0a0a16] animate-in fade-in zoom-in-95 duration-200">
      {/* Header */}
      <header className="flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 mr-2">
          <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
            <BookOpen size={18} className="text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">University Hub (المركز الجامعي)</h2>
            <p className="text-[10px] sm:text-xs text-emerald-400/80 truncate hidden sm:block">Advanced Study & Analysis Engine (محرك الدراسة والتحليل المتقدم)</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {/* Focus Mode Selector */}
          <div className="hidden sm:flex items-center gap-2 bg-white/5 rounded-lg p-1 border border-white/10 px-2">
            <GraduationCap size={14} className="text-emerald-400" />
            <select 
              value={focusMode} 
              onChange={(e) => setFocusMode(e.target.value)}
              className="bg-transparent text-xs text-white/80 outline-none cursor-pointer appearance-none pr-4"
            >
              {FOCUS_MODES.map(mode => (
                <option key={mode.id} value={mode.id} className="bg-[#0a0a16] text-white">{mode.label}</option>
              ))}
            </select>
          </div>

          {/* Model Selector */}
          <div className="flex items-center gap-1 sm:gap-2 bg-white/5 rounded-lg p-1 border border-white/10">
            {MODELS.filter(m => ['gemini-3.1-pro', 'deepseek-r1', 'gemini-3.1-pro-math', 'gemini-3-flash'].includes(m.id)).map(model => (
              <button
                key={model.id}
                onClick={() => toggleModel(model.id)}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1 sm:gap-1.5 ${
                  selectedModels.includes(model.id) 
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                    : 'text-white/50 hover:text-white/80 hover:bg-white/5 border border-transparent'
                }`}
                title={model.name}
              >
                <span>{model.icon}</span>
                <span className="hidden md:inline">{model.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          <button onClick={onNewSession} className="hidden sm:block px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 text-xs sm:text-sm font-medium transition-colors border border-white/10">
            New Session (جلسة جديدة)
          </button>
          
          <div className="relative hidden sm:block">
            <button 
              onClick={() => setShowExportMenu(!showExportMenu)} 
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 text-xs sm:text-sm font-medium transition-colors border border-white/10 flex items-center gap-2"
              title="Export Chat"
            >
              <Download size={16} />
              <span className="hidden md:inline">Export (تصدير)</span>
            </button>
            {showExportMenu && (
              <div className="absolute right-0 mt-2 w-40 bg-[#1a1a2e] border border-white/10 rounded-lg shadow-xl overflow-hidden z-50">
                <button 
                  onClick={() => handleExport('pdf')}
                  className="w-full text-left px-4 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                >
                  Export as PDF (تصدير كملف PDF)
                </button>
                <button 
                  onClick={() => handleExport('md')}
                  className="w-full text-left px-4 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                >
                  Export as Markdown (تصدير كملف Markdown)
                </button>
              </div>
            )}
          </div>

          <button 
            onClick={() => setShowMobileViewer(true)} 
            className={`lg:hidden p-1.5 sm:p-2 rounded-lg transition-colors ${attachments.length > 0 ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30' : 'bg-white/5 text-white/40 hover:text-white/80'}`}
            title="View Documents (عرض المستندات)"
          >
            <Eye size={20} />
          </button>
          <button onClick={onClose} className="p-1.5 sm:p-2 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Panel: Chat & Analysis */}
        <div className="flex-1 flex flex-col relative border-r border-white/10">
          {messages.length === 0 ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
              <div className="flex flex-col items-center justify-center text-center min-h-full max-w-3xl mx-auto">
                <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 flex items-center justify-center mb-4 sm:mb-6 border border-emerald-500/30">
                  <BookOpen size={32} className="text-emerald-400 sm:w-10 sm:h-10" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">Welcome to University Hub (مرحباً بك في المركز الجامعي)</h3>
                <p className="text-sm sm:text-base text-white/50 max-w-md mb-6 sm:mb-8">
                  Upload your lecture slides, PDFs, or notes. Select specialized models to analyze, summarize, and explain complex academic concepts. (قم برفع شرائح المحاضرات، ملفات PDF، أو الملاحظات. اختر نماذج متخصصة لتحليل وتلخيص وشرح المفاهيم الأكاديمية المعقدة.)
                </p>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 w-full">
                  {quickActions.map((action, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        if (attachments.length === 0 && messages.length === 0) {
                          setError('Please upload a lecture document first. (الرجاء رفع مستند المحاضرة أولاً.)');
                          return;
                        }
                        handleSend(action.prompt);
                      }}
                      className="flex flex-row sm:flex-col items-center sm:justify-center gap-3 sm:gap-3 p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-emerald-500/30 transition-all group text-left sm:text-center"
                    >
                      <div className="w-10 h-10 shrink-0 rounded-full bg-white/5 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
                        {action.icon}
                      </div>
                      <span className="text-sm font-medium text-white/80">{action.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-6">
              {messages.map((msg) => (
                <ChatMessage 
                  key={msg.id} 
                  message={msg} 
                  onEdit={noop}
                  onReadAloud={noop}
                  isReading={false}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Input Area */}
          <div className="p-4 bg-gradient-to-t from-[#0a0a16] via-[#0a0a16] to-transparent">
            <div className="max-w-4xl mx-auto">
              {/* Attachments Preview */}
              {attachments.length > 0 && (
                <div className="flex flex-col gap-2 mb-3">
                  <div className="flex flex-wrap gap-2">
                    {attachments.map(att => (
                      <div key={att.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white/80">
                        {att.mimeType.startsWith('image/') ? <ImageIcon size={12} /> : <FileText size={12} />}
                        <span className="max-w-[150px] truncate">{att.name}</span>
                        <button onClick={() => removeAttachment(att.id)} className="hover:text-red-400 ml-1"><X size={12} /></button>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {extractionActions.map((action, idx) => (
                      <button 
                        key={idx}
                        onClick={() => handleSend(action.prompt)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10px] sm:text-xs hover:bg-emerald-500/20 transition-colors"
                      >
                        <span>{action.icon}</span> {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-3 flex items-center justify-between bg-red-500/10 border border-red-500/20 text-red-400 text-xs px-3 py-2 rounded-lg animate-in fade-in">
                  <span>{error}</span>
                  <button onClick={() => setError(null)} className="text-red-400/60 hover:text-red-400">
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Math Keyboard */}
              {showMathKeyboard && (
                <div className="flex flex-wrap gap-1 mb-3 p-2 bg-white/5 rounded-xl border border-white/10">
                  {MATH_SYMBOLS.map((sym, i) => (
                    <button
                      key={i}
                      onClick={() => insertMathSymbol(sym.value)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-sm transition-colors"
                      title={sym.label}
                    >
                      {sym.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative flex items-end gap-2 bg-white/5 border border-white/10 rounded-2xl p-2 focus-within:border-emerald-500/50 focus-within:bg-white/10 transition-all">
                <input
                  type="file"
                  multiple
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                  accept="image/*,.pdf,.txt,.md"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-lg text-white/40 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors shrink-0"
                  title="Upload Lecture Material (رفع مواد المحاضرة)"
                >
                  <FileUp size={18} />
                </button>

                {(keys.tavily || selectedModels.some(id => MODELS.find(m => m.id === id)?.provider === 'google')) && (
                  <button
                    onClick={() => setWebSearchOn(!webSearchOn)}
                    className={`p-2 rounded-lg shrink-0 transition-colors ${
                      webSearchOn 
                        ? 'text-emerald-400 bg-emerald-500/10' 
                        : 'text-white/40 hover:text-emerald-400 hover:bg-emerald-500/10'
                    }`}
                    title={webSearchOn ? 'Web Search ON' : 'Web Search OFF'}
                  >
                    <Globe size={18} />
                  </button>
                )}

                <button
                  onClick={toggleRecording}
                  className={`p-2 rounded-lg shrink-0 transition-colors ${
                    isRecording 
                      ? 'text-red-400 bg-red-500/10 animate-pulse' 
                      : 'text-white/40 hover:text-emerald-400 hover:bg-emerald-500/10'
                  }`}
                  title={isRecording ? 'Stop Recording' : 'Start Recording'}
                >
                  {isRecording ? <MicOff size={18} /> : <Mic size={18} />}
                </button>

                <button
                  onClick={() => setShowMathKeyboard(!showMathKeyboard)}
                  className={`p-2 rounded-lg shrink-0 transition-colors ${
                    showMathKeyboard 
                      ? 'text-emerald-400 bg-emerald-500/10' 
                      : 'text-white/40 hover:text-emerald-400 hover:bg-emerald-500/10'
                  }`}
                  title="Math Keyboard"
                >
                  <Calculator size={18} />
                </button>

                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  dir="auto"
                  placeholder="Ask a question about the lecture, or request a summary... (اطرح سؤالاً حول المحاضرة، أو اطلب ملخصاً...)"
                  className="w-full max-h-32 min-h-[44px] bg-transparent text-white placeholder-white/30 resize-none py-3 px-2 focus:outline-none text-sm"
                  rows={1}
                />

                <button
                  onClick={() => isLoading ? abortRef.current?.abort() : handleSend()}
                  disabled={!input.trim() && attachments.length === 0 && !isLoading}
                  className={`p-2 rounded-lg shrink-0 transition-all ${
                    isLoading 
                      ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' 
                      : input.trim() || attachments.length > 0
                        ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-400'
                        : 'bg-white/5 text-white/20 cursor-not-allowed'
                  }`}
                >
                  {isLoading ? <div className="w-[18px] h-[18px] border-2 border-red-400 border-t-transparent rounded-full animate-spin" /> : <Send size={18} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Document Viewer */}
        <div className="hidden lg:flex w-1/3 flex-col bg-black/40">
           <div className="p-4 border-b border-white/10 flex items-center justify-between">
             <h3 className="text-sm font-medium text-white/80 flex items-center gap-2">
               <FileText size={16} className="text-emerald-400" />
               Document Viewer (عارض المستندات)
             </h3>
           </div>
           <div className="flex-1 flex flex-col overflow-y-auto p-4 gap-4">
             {allAttachments.length > 0 ? (
               allAttachments.map((att) => (
                 <div key={att.id} className="w-full bg-white/5 border border-white/10 rounded-xl overflow-hidden flex flex-col">
                   <div className="p-2 border-b border-white/10 bg-white/5 flex justify-between items-center">
                     <span className="text-xs text-white/70 truncate">{att.name}</span>
                     {attachments.some(a => a.id === att.id) && (
                       <button onClick={() => removeAttachment(att.id)} className="text-white/40 hover:text-red-400 transition-colors">
                         <X size={14} />
                       </button>
                     )}
                   </div>
                   <div className="p-2 flex-1 flex items-center justify-center bg-black/50 min-h-[200px]">
                     {att.mimeType.startsWith('image/') ? (
                       <img src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="max-w-full max-h-full object-contain rounded" />
                     ) : att.mimeType === 'application/pdf' ? (
                       <iframe src={`data:application/pdf;base64,${att.data}`} className="w-full h-full rounded bg-white" title={att.name} />
                     ) : (
                       <div className="flex flex-col items-center text-white/40">
                         <FileText size={32} className="mb-2" />
                         <span className="text-xs">Preview not available (المعاينة غير متوفرة)</span>
                       </div>
                     )}
                   </div>
                 </div>
               ))
             ) : (
               <div className="flex-1 flex flex-col items-center justify-center text-center text-white/30 h-full">
                 <Upload size={48} className="mb-4 opacity-50" />
                 <p className="text-sm">Upload a document to view it alongside your analysis. (قم برفع مستند لعرضه بجانب تحليلك.)</p>
                 <p className="text-xs mt-2">Supports PDF and Images. (يدعم ملفات PDF والصور.)</p>
               </div>
             )}
           </div>
        </div>

      </div>

      {/* Mobile Document Viewer Modal */}
      {showMobileViewer && (
        <div className="fixed inset-0 z-[60] bg-[#0a0a16] flex flex-col lg:hidden animate-in slide-in-from-bottom-full duration-300">
          <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/40">
            <h3 className="text-sm font-medium text-white/80 flex items-center gap-2">
              <Eye size={16} className="text-emerald-400" />
              Document Viewer (عارض المستندات)
            </h3>
            <button onClick={() => setShowMobileViewer(false)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white">
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 gap-4 flex flex-col">
             {allAttachments.length > 0 ? (
               allAttachments.map((att) => (
                 <div key={att.id} className="w-full bg-white/5 border border-white/10 rounded-xl overflow-hidden flex flex-col shrink-0">
                   <div className="p-2 border-b border-white/10 bg-white/5 flex justify-between items-center">
                     <span className="text-xs text-white/70 truncate">{att.name}</span>
                   </div>
                   <div className="p-2 flex-1 flex items-center justify-center bg-black/50 min-h-[200px]">
                     {att.mimeType.startsWith('image/') ? (
                       <img src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="max-w-full max-h-full object-contain rounded" />
                     ) : att.mimeType === 'application/pdf' ? (
                       <iframe src={`data:application/pdf;base64,${att.data}`} className="w-full h-[60vh] rounded bg-white" title={att.name} />
                     ) : (
                       <div className="flex flex-col items-center text-white/40 py-8">
                         <FileText size={32} className="mb-2" />
                         <span className="text-xs">Preview not available (المعاينة غير متوفرة)</span>
                       </div>
                     )}
                   </div>
                 </div>
               ))
             ) : (
               <div className="flex-1 flex flex-col items-center justify-center text-center text-white/30 h-full">
                 <Upload size={48} className="mb-4 opacity-50" />
                 <p className="text-sm">No documents uploaded yet. (لم يتم رفع أي مستندات بعد.)</p>
               </div>
             )}
          </div>
        </div>
      )}
    </div>
  );
}
