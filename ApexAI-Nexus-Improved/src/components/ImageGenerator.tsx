import { useState, useEffect } from 'react';
import { Image as ImageIcon, Download, RefreshCw, PanelLeftClose, PanelLeft, ArrowLeft, X, Sparkles, Plus } from 'lucide-react';
import { get, set } from 'idb-keyval';
import { generateImage } from '../api';
import type { APIKeys } from '../types';

interface ImageGeneratorProps {
  keys: APIKeys;
  onClose: () => void;
  sessionId?: string;
  onSaveMessage?: (sessionId: string, prompt: string, imageUrl: string) => void;
  onNewImage?: () => void;
}

export function ImageGenerator({ keys, onClose, sessionId, onSaveMessage, onNewImage }: ImageGeneratorProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedSessionId, setLoadedSessionId] = useState<string | null>(null);
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    if (sessionId) {
      setLoadedSessionId(null);
      get(`nexus-image-${sessionId}`).then((val) => {
        if (val) {
          setPrompt(val.prompt || '');
          setGeneratedImage(val.generatedImage || null);
        } else {
          setPrompt('');
          setGeneratedImage(null);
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
      set(`nexus-image-${sessionId}`, { prompt, generatedImage }).catch(console.error);
    }
  }, [prompt, generatedImage, loadedSessionId, sessionId]);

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

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    setError(null);
    
    try {
      const imageUrl = await generateImage(prompt, keys);
      setGeneratedImage(imageUrl);
      if (sessionId && onSaveMessage) {
        onSaveMessage(sessionId, prompt, imageUrl);
      }
    } catch (err: any) {
      console.error('Image generation error:', err);
      setError(err.message || 'Failed to generate image.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const a = document.createElement('a');
    a.href = generatedImage;
    a.download = `generated-image-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex bg-[#0f172a] text-slate-300">
      {/* Sidebar */}
      {isSidebarOpen && (
        <div 
          className="flex flex-col border-r border-slate-800 bg-[#1e293b] relative flex-shrink-0"
          style={{ width: sidebarWidth }}
        >
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-semibold text-white flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-purple-400" />
                Image Generator
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={() => {
                  if (onNewImage) {
                    onNewImage();
                  } else {
                    setPrompt('');
                    setGeneratedImage(null);
                    setError(null);
                  }
                }} 
                className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-emerald-400"
                title="New Image"
              >
                <Plus className="w-5 h-5" />
              </button>
              <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-slate-700 rounded-lg transition-colors">
                <PanelLeftClose className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
              <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-yellow-400" />
                Nano Banana Model
              </h3>
              <p className="text-xs text-slate-400">
                Powered by Gemini 3.1 Flash Image Preview. Describe the image you want to generate in detail.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-300">Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A futuristic city at sunset..."
                className="w-full h-32 bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <ImageIcon className="w-5 h-5" />
                  Generate Image
                </>
              )}
            </button>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                {error}
              </div>
            )}
          </div>

          <div
            className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-purple-500/50 transition-colors z-10"
            onMouseDown={() => setIsResizing(true)}
            onTouchStart={() => setIsResizing(true)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0f172a]">
        {/* Header */}
        <div className="h-14 border-b border-slate-800 flex items-center justify-between px-4 bg-[#1e293b]">
          <div className="flex items-center gap-3">
            {!isSidebarOpen && (
              <button onClick={() => setIsSidebarOpen(true)} className="p-2 hover:bg-slate-700 rounded-lg transition-colors">
                <PanelLeft className="w-5 h-5" />
              </button>
            )}
            <h1 className="font-medium text-white">Preview</h1>
          </div>
          
          <div className="flex items-center gap-2">
            {generatedImage && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors text-sm"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
            )}
            <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Image Display Area */}
        <div className="flex-1 overflow-auto p-8 flex items-center justify-center bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+CjxyZWN0IHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgZmlsbD0iIzBmMTcyYSI+PC9yZWN0Pgo8Y2lyY2xlIGN4PSIxMCIgY3k9IjEwIiByPSIxIiBmaWxsPSIjMWUyOTNiIj48L2NpcmNsZT4KPC9zdmc+')]">
          {isGenerating ? (
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
              <p className="text-purple-400 font-medium animate-pulse">Generating your image...</p>
            </div>
          ) : generatedImage ? (
            <div className="relative group max-w-full max-h-full">
              <img 
                src={generatedImage} 
                alt={prompt} 
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl border border-slate-700"
              />
            </div>
          ) : (
            <div className="text-center max-w-md">
              <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
                <ImageIcon className="w-10 h-10 text-slate-500" />
              </div>
              <h2 className="text-2xl font-semibold text-white mb-2">Image Generator</h2>
              <p className="text-slate-400">
                Enter a prompt in the sidebar to generate stunning images using the Nano Banana model.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
