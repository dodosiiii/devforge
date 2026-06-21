import React, { useState } from 'react';
import { X, Key, CheckCircle, XCircle, RefreshCw, Info } from 'lucide-react';
import { RECOMMENDED_MODELS } from '../utils/nvidiaApi';

interface SettingsPanelProps {
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  apiKeyStatus: 'empty' | 'valid' | 'invalid';
  models: string[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  onRefreshModels: () => void;
  onClose: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  apiKey,
  onApiKeyChange,
  apiKeyStatus,
  models,
  selectedModel,
  onModelChange,
  onRefreshModels,
  onClose,
}) => {
  const [showKey, setShowKey] = useState(false);

  return (
    <div className="border-b border-zinc-800/80 bg-zinc-900/95 backdrop-blur-md animate-in slide-in-from-top-2 duration-200">
      <div className="max-w-2xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-zinc-100">Paramètres</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-zinc-800 text-zinc-500 hover:text-zinc-300 transition-all cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* API Key */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <Key className="w-3 h-3" />
              Clé API NVIDIA Build
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => onApiKeyChange(e.target.value)}
                  placeholder="nvapi-..."
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500 rounded-md px-3 py-1.5 text-xs text-white outline-none font-mono tracking-widest placeholder-zinc-700 transition-colors pr-8"
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 cursor-pointer text-[10px]"
                >
                  {showKey ? '🙈' : '👁'}
                </button>
              </div>
              <span className={`shrink-0 ${
                apiKeyStatus === 'valid' ? 'text-emerald-500' :
                apiKeyStatus === 'invalid' ? 'text-red-500' :
                'text-zinc-600'
              }`}>
                {apiKeyStatus === 'valid' ? <CheckCircle className="w-4 h-4" /> :
                 apiKeyStatus === 'invalid' ? <XCircle className="w-4 h-4" /> :
                 <span className="w-4 h-4 block" />}
              </span>
            </div>
            <p className="text-[10px] text-zinc-600">
              Générée sur <a href="https://build.nvidia.com" target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline">build.nvidia.com</a>
            </p>
          </div>

          {/* Model Selection */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3 h-3" />
              Modèle IA
            </label>
            <div className="flex items-center gap-2">
              <select
                value={selectedModel}
                onChange={(e) => onModelChange(e.target.value)}
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-200 outline-none cursor-pointer focus:border-indigo-500 transition-colors"
              >
                <optgroup label="Recommandés">
                  {RECOMMENDED_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} — {m.badge}</option>
                  ))}
                </optgroup>
                {models.filter(m => !RECOMMENDED_MODELS.some(r => r.id === m)).length > 0 && (
                  <optgroup label="Découverts">
                    {models.filter(m => !RECOMMENDED_MODELS.some(r => r.id === m)).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </optgroup>
                )}
              </select>
              <button
                onClick={onRefreshModels}
                className="p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer"
                title="Rafraîchir les modèles"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-zinc-800/60 flex items-center justify-between text-[10px] text-zinc-600">
          <span>Dodosi DevForge v0.0.1</span>
          <span>© 2026 dodosi</span>
        </div>
      </div>
    </div>
  );
};
