import React, { useState, useRef, useEffect } from 'react';
import {
  Send, Sparkles, Copy, Check, FileCheck, Trash2,
  Download, Terminal, ChevronDown, Bot, User, Code, Square,
} from 'lucide-react';
import type { ChatMessage } from '../utils/nvidiaApi';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string, includeContext: boolean) => void;
  onStopGeneration: () => void;
  isLoading: boolean;
  models: string[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  onRefreshModels: () => void;
  hasActiveFile: boolean;
  activeFileName: string | null;
  onApplyCode: (code: string) => void;
  onClearChat: () => void;
}

interface CodeFileInfo {
  file: string;
  startLine: number;
  endLine: number;
}

interface Block {
  type: 'text' | 'code';
  content: string;
  language?: string;
  fileInfo?: CodeFileInfo;
}

const quickActions = [
  { icon: Code, label: 'Refactor', text: 'Refactorise ce code pour le rendre plus propre et maintenable.' },
  { icon: Terminal, label: 'Debug', text: 'Analyse ce code et liste les bugs potentiels.' },
  { icon: Sparkles, label: 'Tests', text: 'Écris des tests unitaires pour ce fichier.' },
  { icon: Download, label: 'Optimize', text: 'Optimise ce code pour la performance.' },
];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages, onSendMessage, onStopGeneration, isLoading, models, selectedModel,
  onModelChange, hasActiveFile, activeFileName,
  onApplyCode, onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [showModelPicker, setShowModelPicker] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 104)}px`;
    }
  }, [input]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowModelPicker(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    onSendMessage(input.trim(), includeContext);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const parseBlocks = (text: string): Block[] => {
    const blocks: Block[] = [];
    const lines = text.split('\n');
    let isCode = false;
    let codeLang = '';
    let codeBuf: string[] = [];
    let textBuf: string[] = [];
    let pendingFile: string | null = null;
    let pendingStart = 0;
    let pendingEnd = 0;

    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        if (isCode) {
          const fi: CodeFileInfo | undefined = pendingFile ? { file: pendingFile, startLine: pendingStart, endLine: pendingEnd } : undefined;
          blocks.push({ type: 'code', content: codeBuf.join('\n'), language: codeLang, fileInfo: fi });
          pendingFile = null; pendingStart = 0; pendingEnd = 0;
          codeBuf = [];
          isCode = false;
        } else {
          if (textBuf.length) { blocks.push({ type: 'text', content: textBuf.join('\n') }); textBuf = []; }
          const m = line.trim().match(/^```([\w-]*)/);
          codeLang = m ? m[1] : '';
          isCode = true;
        }
      } else if (isCode) {
        codeBuf.push(line);
      } else {
        const fileMatch = line.match(/^(?:FICHIER|FILE)\s*[:：]\s*(.+)/i);
        const linesMatch = line.match(/^LINES:\s*(\d+)\s*-\s*(\d+)/i);
        if (fileMatch) {
          if (textBuf.length) { blocks.push({ type: 'text', content: textBuf.join('\n') }); textBuf = []; }
          pendingFile = fileMatch[1].trim();
        } else if (linesMatch) {
          if (textBuf.length) { blocks.push({ type: 'text', content: textBuf.join('\n') }); textBuf = []; }
          pendingStart = parseInt(linesMatch[1]);
          pendingEnd = parseInt(linesMatch[2]);
        } else {
          textBuf.push(line);
        }
      }
    }
    if (isCode && codeBuf.length) {
      const fi: CodeFileInfo | undefined = pendingFile ? { file: pendingFile, startLine: pendingStart, endLine: pendingEnd } : undefined;
      blocks.push({ type: 'code', content: codeBuf.join('\n'), language: codeLang, fileInfo: fi });
    } else if (textBuf.length) {
      blocks.push({ type: 'text', content: textBuf.join('\n') });
    }
    return blocks;
  };

  const copyToClipboard = async (code: string, id: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const applyCode = (code: string, id: string) => {
    onApplyCode(code);
    setAppliedId(id);
    setTimeout(() => setAppliedId(null), 2000);
  };

  const exportChat = async () => {
    const text = messages.map(m => `## ${m.role.toUpperCase()}\n\n${m.content}`).join('\n\n---\n\n');
    await navigator.clipboard.writeText(text || 'Conversation vide.');
  };

  return (
    <div className="flex flex-col h-full bg-[#090b0d] border-l border-zinc-800/80">
      {/* Header */}
      <div className="shrink-0 border-b border-zinc-800/60 bg-zinc-900/40">
        <div className="flex items-center justify-between px-4 h-11">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-indigo-400" />
            <span className="text-sm font-medium text-zinc-200">AI Chat</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={exportChat} className="p-1.5 rounded hover:bg-zinc-800/60 text-zinc-500 hover:text-zinc-300 transition-all cursor-pointer" title="Exporter la conversation">
              <Download className="w-3.5 h-3.5" />
            </button>
            <button onClick={onClearChat} disabled={isLoading || messages.length === 0} className="p-1.5 rounded hover:bg-zinc-800/60 text-zinc-500 hover:text-zinc-300 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed" title="Effacer la conversation">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {/* Model selector */}
        <div className="px-4 pb-2.5 relative" ref={pickerRef}>
          <button
            onClick={() => setShowModelPicker(!showModelPicker)}
            className="flex items-center justify-between w-full bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-md px-3 py-1.5 text-xs transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3 h-3 text-indigo-400 shrink-0" />
              <span className="text-zinc-200 font-medium truncate">{selectedModel.split('/').pop()}</span>
            </div>
            <ChevronDown className={`w-3 h-3 text-zinc-500 shrink-0 transition-transform ${showModelPicker ? 'rotate-180' : ''}`} />
          </button>
          {showModelPicker && (
            <div className="absolute left-4 right-4 top-full mt-1 bg-zinc-900 border border-zinc-800 rounded-md shadow-xl z-20 max-h-48 overflow-y-auto">
              {models.map((model) => (
                <button
                  key={model}
                  onClick={() => { onModelChange(model); setShowModelPicker(false); }}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                    model === selectedModel
                      ? 'bg-indigo-600/20 text-indigo-300'
                      : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                  }`}
                >
                  <span className="font-mono">{model}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin select-text">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center px-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6 text-indigo-400" />
            </div>
            <h3 className="text-sm font-medium text-zinc-300 mb-1">Assistant IA prêt</h3>
            <p className="text-[11px] text-zinc-600 max-w-[240px] mb-5 leading-relaxed">
              Sélectionne un modèle et un fichier, puis lance une action rapide.
            </p>
            <div className="grid grid-cols-2 gap-2 w-full max-w-[280px]">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    onClick={() => setInput(action.text)}
                    className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800/60 rounded-md text-[11px] text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-3 py-3 space-y-3">
            {messages.map((msg, i) => {
              const blocks = parseBlocks(msg.content);
              const isUser = msg.role === 'user';
              return (
                <div key={i} className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isUser ? 'bg-indigo-600/20' : 'bg-zinc-800'}`}>
                    {isUser ? <User className="w-3.5 h-3.5 text-indigo-400" /> : <Bot className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                  <div className={`flex-1 min-w-0 space-y-2 ${isUser ? 'items-end' : ''}`}>
                    <div className={`text-[11px] font-medium text-zinc-500 ${isUser ? 'text-right' : ''}`}>
                      {isUser ? 'Vous' : selectedModel.split('/').pop()}
                    </div>
                    {blocks.map((block, bi) => {
                      const blockId = `${i}-${bi}`;
                      if (block.type === 'code') {
                        return (
                          <div key={bi} className="rounded-lg border border-zinc-800 overflow-hidden bg-[#0b0f12]">
                            <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900/80 border-b border-zinc-800 text-[10px] text-zinc-500">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Code className="w-3 h-3 shrink-0" />
                                <span className="font-mono uppercase shrink-0">{block.language || 'code'}</span>
                                {block.fileInfo && (
                                  <span className="truncate text-zinc-600 ml-1.5 pl-1.5 border-l border-zinc-800 flex items-center gap-1">
                                    <span>{block.fileInfo.file}</span>
                                    <span className="text-zinc-700">:</span>
                                    <span className="text-indigo-400/60">{block.fileInfo.startLine}-{block.fileInfo.endLine}</span>
                                    <span className="text-emerald-500/50 text-[9px]">+{block.content.split('\n').length}</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button onClick={() => copyToClipboard(block.content, blockId)} className="flex items-center gap-1 hover:text-zinc-200 transition-colors cursor-pointer">
                                  {copiedId === blockId
                                    ? <><Check className="w-3 h-3 text-emerald-500" /><span className="text-emerald-500">Copié</span></>
                                    : <><Copy className="w-3 h-3" /><span>Copier</span></>
                                  }
                                </button>
                                {hasActiveFile && (
                                  <button onClick={() => applyCode(block.content, blockId)} className="flex items-center gap-1 hover:text-zinc-200 transition-colors cursor-pointer border-l border-zinc-800 pl-2">
                                    {appliedId === blockId
                                      ? <><FileCheck className="w-3 h-3 text-emerald-500" /><span className="text-emerald-500">Appliqué</span></>
                                      : <><Sparkles className="w-3 h-3 text-indigo-400" /><span className="text-indigo-400">Appliquer</span></>
                                    }
                                  </button>
                                )}
                              </div>
                            </div>
                            <pre className="p-3 overflow-x-auto text-[12px] leading-[1.6] font-mono text-zinc-200 select-text"><code>{block.content}</code></pre>
                          </div>
                        );
                      }
                      return <p key={bi} className="text-[13px] leading-relaxed text-zinc-300 whitespace-pre-wrap">{block.content}</p>;
                    })}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-2.5">
                <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="flex-1">
                  <div className="text-[11px] font-medium text-zinc-500 mb-2">{selectedModel.split('/').pop()}</div>
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-zinc-900/50 border border-zinc-800/60">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                    <span className="text-[11px] text-zinc-500 italic">Génération...</span>
                    <button onClick={onStopGeneration} className="ml-auto p-1 rounded hover:bg-zinc-800 text-zinc-500 hover:text-red-400 transition-all cursor-pointer" title="Arrêter">
                      <Square className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-zinc-800/60 bg-zinc-900/30 px-3 py-2.5">
        {hasActiveFile && (
          <label className="flex items-center gap-2 mb-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="w-3 h-3 rounded border-zinc-700 bg-zinc-900 accent-indigo-500 cursor-pointer"
            />
            <span className="text-[10px] text-zinc-500">
              Contexte: <span className="text-indigo-400 font-medium">{activeFileName}</span>
            </span>
          </label>
        )}
        <div className="flex items-end gap-2 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 focus-within:border-indigo-500/50 transition-colors">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Écris ton message... (Enter pour envoyer)"
            rows={1}
            className="flex-1 bg-transparent outline-none resize-none text-sm text-zinc-200 leading-relaxed min-h-[22px] max-h-[104px] placeholder-zinc-600 scrollbar-none"
          />
          <button
            onClick={isLoading ? onStopGeneration : handleSend}
            className={`shrink-0 p-1.5 rounded-md transition-all cursor-pointer ${
              isLoading
                ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30'
                : input.trim()
                  ? 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm'
                  : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
            }`}
            title={isLoading ? 'Arrêter' : 'Envoyer'}
          >
            {isLoading ? <Square className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
