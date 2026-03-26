import { useState } from 'react';
import { X, Key, ExternalLink, Check, AlertCircle } from 'lucide-react';
import type { APIKeys } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  keys: APIKeys;
  systemPrompt: string;
  onSave: (keys: APIKeys, systemPrompt: string) => void;
}

export default function SettingsModal({ open, onClose, keys, systemPrompt, onSave }: Props) {
  const [local, setLocal] = useState<APIKeys>({ ...keys });
  const [localPrompt, setLocalPrompt] = useState(systemPrompt);

  if (!open) return null;

  const handleSave = () => {
    onSave(local, localPrompt);
    onClose();
  };

  const providers =[
    {
      key: 'groq' as const,
      label: 'Groq Cloud API Key',
      models: 'Llama 4 Scout & Llama 3.3 70B',
      url: 'https://console.groq.com/',
      color: '#f59f00',
    },
    {
      key: 'sambanova' as const,
      label: 'SambaNova Cloud API Key',
      models: 'DeepSeek V3.2 & DeepSeek R1',
      url: 'https://cloud.sambanova.ai/',
      color: '#cc5de8',
    },
    {
      key: 'openrouter' as const,
      label: 'OpenRouter API Key',
      models: 'Hunter Alpha, GLM-5, Llama 4 Maverick & Nemotron 3 Super',
      url: 'https://openrouter.ai/keys',
      color: '#4fc3f7',
    },
    {
      key: 'mistral' as const,
      label: 'Mistral AI API Key',
      models: 'Mistral Large 3, Medium & Codestral',
      url: 'https://console.mistral.ai/home',
      color: '#ff7043',
    },
    {
      key: 'tavily' as const,
      label: 'Tavily AI Search Key',
      models: 'Real-time Web Search Grounding',
      url: 'https://tavily.com/',
      color: '#20c997',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-lg glass-strong rounded-2xl flex flex-col animate-slide-up"
        style={{ maxHeight: 'calc(100vh - 2rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-nexus-500 to-purple-500 flex items-center justify-center">
              <Key size={18} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">API Keys & Settings</h2>
              <p className="text-xs text-white/40">Configure your model providers</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10 transition-colors">
            <X size={18} className="text-white/60" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-2" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.15) transparent' }}>
          <div className="space-y-4">
            <div className="glass rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-white/90">🧠 Custom System Prompt</label>
                <span className="text-[10px] text-white/30">Like ChatGPT Custom Instructions</span>
              </div>
              <p className="text-xs text-white/40 mb-2">Define the AI's personality, language, and behavior for all models.</p>
              <textarea
                value={localPrompt}
                onChange={(e) => setLocalPrompt(e.target.value)}
                placeholder="e.g. You are an expert programmer. Always reply in Arabic. Be concise and direct..."
                rows={3}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-white/25 transition-colors resize-none"
              />
              {localPrompt && (
                <p className="text-[10px] text-nexus-400 mt-1 flex items-center gap-1">
                  <Check size={10} /> Custom prompt active — will apply to all models
                </p>
              )}
            </div>

            <div className="text-xs text-white/30 font-semibold uppercase tracking-wider px-1">API Keys</div>

            <div className="glass rounded-xl p-4 border border-blue-500/30 bg-blue-500/5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-white/90">Google AI Studio Account</label>
                <button
                  onClick={async () => {
                    if (window.aistudio?.openSelectKey) {
                      await window.aistudio.openSelectKey();
                    } else {
                      alert('Google AI Studio environment not detected.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 text-xs font-medium transition-colors border border-blue-500/30"
                >
                  Switch Google Account
                </button>
              </div>
              <p className="text-xs text-white/40">Powers: Gemini 3.1 Pro, Gemini 3.1 Flash Lite, Gemini 3.0 Flash</p>
              <p className="text-[10px] text-blue-300/60 mt-2">
                Uses your built-in Google AI Studio environment quota. No manual API key required.
              </p>
            </div>

            {providers.map((p) => (
              <div key={p.key} className="glass rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-white/90">{p.label}</label>
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs hover:text-white transition-colors"
                    style={{ color: p.color }}
                  >
                    Get Key <ExternalLink size={10} />
                  </a>
                </div>
                <p className="text-xs text-white/40 mb-2">Powers: {p.models}</p>
                <div className="relative">
                  <input
                    type="password"
                    value={local[p.key]}
                    onChange={(e) => setLocal({ ...local, [p.key]: e.target.value })}
                    placeholder="Paste your API key here..."
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/25 transition-colors font-mono pr-10"
                  />
                  {local[p.key] && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <Check size={14} className="text-green-400" />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {(!local.groq && !local.sambanova && !local.openrouter && !local.mistral) && (
            <div className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <AlertCircle size={14} className="text-amber-400 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-300/80">
                At least one provider key is required to use the models.
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-3 p-6 pt-4 shrink-0 border-t border-white/5">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm font-medium text-white/60 hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-nexus-600 to-purple-600 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
