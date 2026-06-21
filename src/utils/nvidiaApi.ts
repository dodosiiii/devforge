export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface NvidiaModel {
  id: string;
  object: string;
  created: number;
  owned_by: string;
}

export interface RecommendedModel {
  id: string;
  name: string;
  provider: string;
  badge: string;
  description: string;
  bestFor: string;
  sourceUrl: string;
}

// Top coding-focused models found on NVIDIA Build Models in June 2026.
export const RECOMMENDED_MODELS: RecommendedModel[] = [
  {
    id: 'deepseek-ai/deepseek-v4-pro',
    name: 'DeepSeek V4 Pro',
    provider: 'DeepSeek AI',
    badge: 'Deep code',
    description: '1M-token MoE model for demanding coding, reasoning, and agentic tasks.',
    bestFor: 'Large refactors, architecture, complex debugging',
    sourceUrl: 'https://build.nvidia.com/deepseek-ai/deepseek-v4-pro',
  },
  {
    id: 'moonshotai/kimi-k2.6',
    name: 'Kimi K2.6',
    provider: 'Moonshot AI',
    badge: 'Long horizon',
    description: '1T multimodal MoE built for long-horizon coding and tool use.',
    bestFor: 'Multi-file work, agents, long tasks',
    sourceUrl: 'https://build.nvidia.com/moonshotai/kimi-k2.6',
  },
  {
    id: 'z-ai/glm-5.1',
    name: 'GLM 5.1',
    provider: 'Z.ai',
    badge: 'Agentic',
    description: 'Flagship LLM for coding, tool use, and long-horizon reasoning.',
    bestFor: 'Agent workflows, planning, iterative fixes',
    sourceUrl: 'https://build.nvidia.com/z-ai/glm-5.1',
  },
  {
    id: 'deepseek-ai/deepseek-v4-flash',
    name: 'DeepSeek V4 Flash',
    provider: 'DeepSeek AI',
    badge: 'Fast code',
    description: '284B MoE with 1M-token context optimized for fast coding and agents.',
    bestFor: 'Quick fixes, reviews, rapid iteration',
    sourceUrl: 'https://build.nvidia.com/deepseek-ai/deepseek-v4-flash',
  },
  {
    id: 'mistralai/mistral-medium-3.5-128b',
    name: 'Mistral Medium 3.5',
    provider: 'Mistral AI',
    badge: 'Balanced',
    description: 'High-performing model for text generation, coding, and agentic use cases.',
    bestFor: 'Balanced code generation and refactoring',
    sourceUrl: 'https://build.nvidia.com/mistralai/mistral-medium-3.5-128b',
  },
];

const codingModelHints = [
  'code',
  'coder',
  'coding',
  'deepseek',
  'kimi',
  'glm',
  'mistral',
  'qwen',
  'nemotron',
  'llama',
  'instruct',
  'chat',
];

export async function fetchNvidiaModels(apiKey: string): Promise<string[]> {
  try {
    const response = await fetch('/api/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const models: NvidiaModel[] = data.data || [];
    const modelIds = models.map((model) => model.id);

    const filteredModels = modelIds
      .filter((id) => {
        const lower = id.toLowerCase();
        return codingModelHints.some((hint) => lower.includes(hint));
      })
      .sort((a, b) => a.localeCompare(b));

    const recommendedIds = RECOMMENDED_MODELS.map((model) => model.id);
    const merged = [...recommendedIds, ...filteredModels, ...modelIds];

    return Array.from(new Set(merged));
  } catch (error) {
    console.error('Unable to fetch NVIDIA models:', error);
    return RECOMMENDED_MODELS.map((model) => model.id);
  }
}

export async function streamChatCompletion(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch('/api/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      max_tokens: 4096,
      stream: true,
    }),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text();
    let errorMessage = `API error (${response.status})`;
    try {
      const parsedErr = JSON.parse(errText);
      if (parsedErr.detail) errorMessage += `: ${parsedErr.detail}`;
      else if (parsedErr.message) errorMessage += `: ${parsedErr.message}`;
    } catch {
      errorMessage += `: ${errText}`;
    }
    throw new Error(errorMessage);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Unable to read the response stream.');
  }

  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const cleanedLine = line.trim();
        if (!cleanedLine || cleanedLine === 'data: [DONE]') continue;

        if (cleanedLine.startsWith('data: ')) {
          const jsonStr = cleanedLine.slice(6);
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content || '';
            if (content) {
              fullText += content;
              onChunk(content);
            }
          } catch (error) {
            console.warn('Could not parse streamed JSON chunk:', error, jsonStr);
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return fullText;
}

export async function validateApiKey(apiKey: string): Promise<boolean> {
  try {
    const response = await fetch('/api/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });
    return response.ok;
  } catch {
    return false;
  }
}
