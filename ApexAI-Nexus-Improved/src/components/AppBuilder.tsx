import { useState, useRef, useEffect } from 'react';
import { Play, Code2, Sparkles, Maximize2, Minimize2, Layers, Download, RefreshCw, PanelLeftClose, PanelLeft, ArrowLeft, Send, X, Globe, Plus } from 'lucide-react';
import Editor from '@monaco-editor/react';
import { get, set } from 'idb-keyval';
import { streamModelResponse, searchTavily, formatSearchResults, runAHFFusion } from '../api';
import { MODELS } from '../config';
import type { APIKeys, ModelId } from '../types';

interface AppBuilderProps {
  keys: APIKeys;
  onClose: () => void;
  sessionId?: string;
  onSaveMessage?: (sessionId: string, prompt: string, code: string) => void;
  onNewApp?: () => void;
}

const BUILDER_MODELS: ModelId[] = ['deepseek-r1', 'gemini-3.1-pro-math', 'deepseek-v3.2', 'gemini-3.1-pro', 'codestral'];

const DEFAULT_CODE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My App</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: white; }
  </style>
</head>
<body class="flex items-center justify-center min-h-screen">
  <div class="text-center">
    <h1 class="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">App Builder Ready</h1>
    <p class="text-slate-400">Enter a prompt to generate your application.</p>
  </div>
</body>
</html>`;

export function AppBuilder({ keys, onClose, sessionId, onSaveMessage, onNewApp }: AppBuilderProps) {
  const [chatInput, setChatInput] = useState(() => sessionStorage.getItem(`nexus-builder-input-${sessionId}`) || '');
  const [chatMessages, setChatMessages] = useState<{role: 'user'|'assistant', content: string}[]>([]);
  const [code, setCode] = useState(DEFAULT_CODE);
  const [loadedSessionId, setLoadedSessionId] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState('');
  const [selectedModel, setSelectedModel] = useState<ModelId>('deepseek-v3.2');
  const [isFusionMode, setIsFusionMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [isResizing, setIsResizing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [webSearchOn, setWebSearchOn] = useState(false);
  
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    if (sessionId) {
      setLoadedSessionId(null);
      setChatInput(sessionStorage.getItem(`nexus-builder-input-${sessionId}`) || '');
      get(`nexus-builder-${sessionId}`).then((val) => {
        if (val) {
          setChatMessages(val.chatMessages || []);
          setCode(val.code || DEFAULT_CODE);
        } else {
          setChatMessages([]);
          setCode(DEFAULT_CODE);
          setChatInput('');
        }
        setLoadedSessionId(sessionId);
      }).catch((err) => {
        console.error(err);
        setLoadedSessionId(sessionId);
      });
    } else {
      setLoadedSessionId(null);
    }
  }, [sessionId]);

  useEffect(() => {
    if (loadedSessionId === sessionId && sessionId) {
      set(`nexus-builder-${sessionId}`, { chatMessages, code }).catch(console.error);
    }
  }, [chatMessages, code, loadedSessionId, sessionId]);

  useEffect(() => {
    if (loadedSessionId === sessionId && sessionId) {
      sessionStorage.setItem(`nexus-builder-input-${sessionId}`, chatInput);
    }
  }, [chatInput, loadedSessionId, sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isGenerating]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent | TouchEvent) => {
      if (!isResizing) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const newWidth = Math.max(150, Math.min(clientX, window.innerWidth - 50));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleMouseMove);
      document.addEventListener('touchend', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleMouseMove);
      document.removeEventListener('touchend', handleMouseUp);
    };
  }, [isResizing]);

  // Update iframe when code changes
  useEffect(() => {
    if (iframeRef.current && activeTab === 'preview') {
      const iframe = iframeRef.current;
      iframe.srcdoc = code;
    }
  }, [code, activeTab]);

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isGenerating) return;
    
    const userPrompt = chatInput.trim();
    const wantsSearch = webSearchOn || /search|ابحث|بحث|دور على|find/i.test(userPrompt);
    setChatInput('');
    
    const newChatMessages = [...chatMessages, { role: 'user' as const, content: userPrompt }];
    setChatMessages(newChatMessages);
    
    setIsGenerating(true);
    setActiveTab('code'); // Switch to code view to see it streaming
    abortControllerRef.current = new AbortController();
    
    const isUpdate = code !== DEFAULT_CODE && chatMessages.length > 0;
    
    // Add empty assistant message
    setChatMessages(prev => [...prev, { role: 'assistant', content: '' }]);
    
    try {
      let fullResponse = '';
      let lastUpdateTime = Date.now();
      
      const handleChunk = (chunk: string) => {
        fullResponse += chunk;
        
        const now = Date.now();
        if (now - lastUpdateTime > 100) {
          lastUpdateTime = now;
          setChatMessages(prev => {
            const newMsgs = [...prev];
            newMsgs[newMsgs.length - 1].content = fullResponse;
            return newMsgs;
          });
          
          // Extract code
          const hasHtmlBlock = fullResponse.includes('```html');
          if (hasHtmlBlock) {
            const match = fullResponse.match(/```html\s*\n([\s\S]*?)```/);
            if (match) {
              setCode(match[1]);
            } else {
              const partialMatch = fullResponse.match(/```html\s*\n([\s\S]*)/);
              if (partialMatch) setCode(partialMatch[1]);
            }
          }
        }
      };

      const systemContext = isUpdate
        ? `You are an expert, senior full-stack developer and software architect. The user is currently viewing the following HTML code in the editor:\n\n\`\`\`html\n${code}\n\`\`\`\n\nCRITICAL INSTRUCTIONS:\n1. ALWAYS respond conversationally FIRST in the user's language.\n2. If the user asks to modify the app, explain what you will do, and then provide the COMPLETE, EXHAUSTIVE, and FULLY FUNCTIONAL updated HTML code enclosed in \`\`\`html ... \`\`\`.\n3. NEVER truncate code. NEVER use placeholders like "<!-- rest of the code -->". You have a massive context window and must output the entire file from <!DOCTYPE html> to </html> every single time.\n4. Build robust, scalable, and complex features if requested. Do not simplify unless asked.`
        : `You are an expert, senior full-stack developer and software architect. CRITICAL INSTRUCTIONS:\n1. ALWAYS respond conversationally FIRST in the user's language.\n2. If the user asks to build an app, explain what you will build, and then provide a COMPLETE, EXHAUSTIVE, and FULLY FUNCTIONAL single-file HTML application using Tailwind CSS enclosed in \`\`\`html ... \`\`\`.\n3. Include all necessary CSS and JS within the file.\n4. NEVER truncate code. NEVER use placeholders. Output the entire file from <!DOCTYPE html> to </html>.\n5. Build robust, scalable, and complex features. Do not simplify.`;

      if (isFusionMode) {
        // Fusion Mode using AHF
        const fusionModels: ModelId[] = ['deepseek-r1', 'gemini-3.1-pro-math', 'deepseek-v3.2', 'gemini-3.1-pro'];
        
        // Map messages to the format expected by runAHFFusion
        const mappedMessages = newChatMessages.map((m) => ({
          id: Math.random().toString(),
          role: m.role,
          content: m.content,
          timestamp: Date.now()
        }));
        
        // Inject system context into the last user message
        mappedMessages[mappedMessages.length - 1].content = `${systemContext}\n\nUser Request: ${mappedMessages[mappedMessages.length - 1].content}`;

        const { finalText } = await runAHFFusion(
          fusionModels,
          mappedMessages as any,
          keys,
          wantsSearch,
          abortControllerRef.current.signal,
          ({ phase }) => setGenerationStep(phase),
          handleChunk
        );
        
        fullResponse = finalText;
        
      } else {
        // Single Model Mode
        setGenerationStep(`Generating with ${MODELS.find(m => m.id === selectedModel)?.name}...`);
        
        let webContext = '';
        if (wantsSearch && keys.tavily) {
          setGenerationStep('Searching the web...');
          try {
            const webResults = await searchTavily(userPrompt, keys.tavily, abortControllerRef.current.signal, 'advanced', 5);
            webContext = formatSearchResults(webResults);
          } catch (e) { console.error('Web search error', e); }
          setGenerationStep(`Generating with ${MODELS.find(m => m.id === selectedModel)?.name}...`);
        }
        
        await streamModelResponse(
          selectedModel,
          newChatMessages,
          keys,
          handleChunk,
          abortControllerRef.current.signal,
          webContext || undefined,
          systemContext,
          wantsSearch
        );
      }
      
      // Final code extraction and state update
      setChatMessages(prev => {
        const newMsgs = [...prev];
        newMsgs[newMsgs.length - 1].content = fullResponse;
        return newMsgs;
      });

      const hasHtmlBlock = fullResponse.includes('```html');
      if (hasHtmlBlock) {
        const match = fullResponse.match(/```html\s*\n([\s\S]*?)```/);
        if (match) {
          setCode(match[1]);
          if (onSaveMessage && sessionId) {
            onSaveMessage(sessionId, userPrompt, match[1]);
          }
        } else {
          const partialMatch = fullResponse.match(/```html\s*\n([\s\S]*)/);
          if (partialMatch) setCode(partialMatch[1]);
        }
      }
      
      setActiveTab('preview');
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        console.error('Generation error:', error);
        alert('Error generating app: ' + error.message);
      }
    } finally {
      setIsGenerating(false);
      setGenerationStep('');
      abortControllerRef.current = null;
    }
  };

  const renderMessageContent = (content: string) => {
    let displayContent = content;
    if (displayContent.includes('```html')) {
      displayContent = displayContent.replace(/```html\s*\n[\s\S]*?(```|$)/, '\n\n*[Code updated - Check Preview]*\n\n');
    }
    if (displayContent.includes('<think>')) {
      displayContent = displayContent.replace(/<think>[\s\S]*?(<\/think>|$)/, '\n\n*[Thought process hidden]*\n\n');
    }
    return displayContent.trim();
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  const downloadApp = () => {
    const blob = new Blob([code], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'app.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0f] flex flex-col font-sans text-slate-200">
      {/* Header */}
      <header className="h-14 border-b border-white/10 flex items-center justify-between px-2 sm:px-4 bg-[#0f111a] flex-shrink-0">
        <div className="flex items-center gap-1 sm:gap-3 flex-shrink-0">
          <button 
            onClick={onClose} 
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
            title="Back to Chat"
          >
            <ArrowLeft size={18} />
            <span className="hidden sm:inline text-sm font-medium">Chat</span>
          </button>

          <button 
            onClick={() => {
              if (onNewApp) {
                onNewApp();
              } else if (window.confirm('Start a new app? This will clear the current builder conversation.')) {
                setChatMessages([]);
                setCode(DEFAULT_CODE);
                setChatInput('');
              }
            }}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
            title="New App"
          >
            <Plus size={18} />
            <span className="hidden sm:inline text-sm font-medium">New App</span>
          </button>

          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title={isSidebarOpen ? "Close Sidebar" : "Open Sidebar"}
          >
            {isSidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeft size={18} />}
          </button>
          
          <div className="hidden md:flex items-center gap-3 ml-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Code2 size={18} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-white">ApexAI App Builder</h1>
              <p className="text-[10px] text-slate-400">Professional Development Environment</p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0 ml-auto">
          <div className="flex items-center bg-black/30 rounded-lg p-1 border border-white/5">
            <button
              onClick={() => setIsFusionMode(false)}
              className={`px-2 sm:px-3 py-1.5 rounded-md text-[10px] sm:text-xs font-medium transition-all ${!isFusionMode ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Single
            </button>
            <button
              onClick={() => setIsFusionMode(true)}
              className={`px-2 sm:px-3 py-1.5 rounded-md text-[10px] sm:text-xs font-medium transition-all flex items-center gap-1.5 ${isFusionMode ? 'bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-blue-300 border border-blue-500/30 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Layers size={12} />
              Fusion
            </button>
          </div>

          {!isFusionMode && (
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as ModelId)}
              className="bg-black/30 border border-white/10 rounded-lg px-2 sm:px-3 py-1.5 text-[10px] sm:text-xs text-slate-200 focus:outline-none focus:border-blue-500 max-w-[120px] sm:max-w-none truncate"
            >
              {BUILDER_MODELS.map(id => {
                const m = MODELS.find(mod => mod.id === id);
                return m ? <option key={id} value={id}>{m.name}</option> : null;
              })}
            </select>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className={`flex-1 flex overflow-hidden ${isResizing ? 'select-none' : ''}`}>
        {/* Left Panel: Prompt & Settings */}
        {isSidebarOpen && (
          <>
            <div 
              style={{ width: sidebarWidth }}
              className="border-r border-white/10 bg-[#0f111a] flex flex-col flex-shrink-0"
            >
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {chatMessages.length === 0 && !isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
                    <Sparkles size={32} className="mb-3 text-blue-400" />
                    <h3 className="text-sm font-bold text-white mb-1">App Builder Chat</h3>
                    <p className="text-xs text-slate-400 max-w-[200px]">Describe the app you want to build, and ask for changes iteratively.</p>
                  </div>
                )}
                
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-xl p-3 text-sm whitespace-pre-wrap ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-200'}`}>
                      {renderMessageContent(msg.content)}
                    </div>
                  </div>
                ))}
                
                {isGenerating && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-xl p-3 text-sm bg-white/10 text-slate-200 flex flex-col gap-2">
                      <div className="flex items-center gap-2 text-blue-400 font-medium">
                        <RefreshCw size={14} className="animate-spin" />
                        {generationStep}
                      </div>
                      
                      {isFusionMode && (
                        <div className="mt-2 text-[11px] text-slate-400 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${generationStep.includes('Architecting') ? 'bg-blue-400 animate-pulse' : 'bg-slate-600'}`} />
                            1. Architect (DeepSeek R1)
                          </div>
                          <div className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${generationStep.includes('Developing') ? 'bg-purple-400 animate-pulse' : 'bg-slate-600'}`} />
                            2. Developer (DeepSeek V3.2)
                          </div>
                          <div className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${generationStep.includes('Reviewing') ? 'bg-pink-400 animate-pulse' : 'bg-slate-600'}`} />
                            3. Reviewer (Gemini 3.1 Pro)
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>

              <div className="p-3 border-t border-white/5 bg-black/20">
                <div className="relative flex items-end gap-2">
                  <button
                    onClick={() => setWebSearchOn(!webSearchOn)}
                    title={webSearchOn ? 'Web Search ON' : 'Web Search OFF'}
                    className={`absolute left-2 bottom-2 p-1.5 rounded-lg transition-colors z-10 ${
                      webSearchOn ? 'text-emerald-400 bg-emerald-400/10' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Globe size={18} />
                  </button>
                  <textarea
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Describe the app or ask for changes..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 pl-10 pr-10 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none min-h-[44px] max-h-[120px]"
                    rows={1}
                    onInput={(e) => {
                      const t = e.currentTarget;
                      t.style.height = 'auto';
                      t.style.height = Math.min(t.scrollHeight, 120) + 'px';
                    }}
                  />
                  <button
                    onClick={isGenerating ? handleStop : handleSendMessage}
                    disabled={!chatInput.trim() && !isGenerating}
                    className={`absolute right-2 bottom-2 p-1.5 rounded-lg transition-colors ${
                      isGenerating ? 'text-red-400 hover:bg-red-400/20' : 
                      chatInput.trim() ? 'text-blue-400 hover:bg-blue-400/20' : 'text-slate-500'
                    }`}
                  >
                    {isGenerating ? <X size={18} /> : <Send size={18} />}
                  </button>
                </div>
                <div className="mt-1.5 text-center">
                  <span className="text-[10px] text-slate-500">Shift+Enter for new line</span>
                </div>
              </div>
            </div>

            {/* Resizer Handle */}
            <div
              onMouseDown={() => setIsResizing(true)}
              onTouchStart={() => setIsResizing(true)}
              className="w-4 cursor-col-resize flex justify-center flex-shrink-0 z-10 group relative"
            >
              <div className={`w-1 h-full bg-white/10 group-hover:bg-blue-500/50 transition-colors ${isResizing ? 'bg-blue-500/50' : ''}`} />
            </div>
          </>
        )}

        {/* Right Panel: Editor & Preview */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#0a0a0f]">
          {/* Tabs */}
          <div className="h-12 border-b border-white/10 flex items-center justify-between px-4 bg-[#0f111a]">
            <div className="flex items-center gap-1 bg-black/30 p-1 rounded-lg border border-white/5">
              <button
                onClick={() => setActiveTab('preview')}
                className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-2 ${activeTab === 'preview' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Play size={14} />
                Live Preview
              </button>
              <button
                onClick={() => setActiveTab('code')}
                className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-2 ${activeTab === 'code' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Code2 size={14} />
                Code
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={downloadApp} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Download HTML">
                <Download size={16} />
              </button>
              <button onClick={toggleFullscreen} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Toggle Fullscreen">
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 relative">
            {activeTab === 'preview' ? (
              <iframe
                ref={iframeRef}
                className="w-full h-full bg-white border-none"
                sandbox="allow-scripts allow-forms allow-popups allow-modals"
                title="App Preview"
              />
            ) : (
              <Editor
                height="100%"
                defaultLanguage="html"
                theme="vs-dark"
                value={code}
                onChange={(value) => setCode(value || '')}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  wordWrap: 'on',
                  padding: { top: 16 },
                  scrollBeyondLastLine: false,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
