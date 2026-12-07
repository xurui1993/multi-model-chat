import { ModelConfig, LocalModelConfig, AccountProvider } from '../types';

export interface AccountProviderPreset {
  id: AccountProvider;
  label: string;
  defaultBaseUrl: string;
  keyPlaceholder: string;
  docsUrl?: string;
  docsLabel?: string;
}

export const ACCOUNT_PROVIDER_PRESETS: AccountProviderPreset[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter（聚合多模型）',
    defaultBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: '前往 OpenRouter 获取密钥',
  },
  {
    id: 'openai',
    label: 'OpenAI 官方接口',
    defaultBaseUrl: 'https://api.openai.com/v1/chat/completions',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    docsLabel: '前往 OpenAI 获取密钥',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek 官方接口',
    defaultBaseUrl: 'https://api.deepseek.com/v1/chat/completions',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    docsLabel: '前往 DeepSeek 获取密钥',
  },
  {
    id: 'custom',
    label: '自定义 OpenAI 兼容接口',
    defaultBaseUrl: 'https://api.example.com/v1/chat/completions',
    keyPlaceholder: '输入你的 API Key',
  },
];

export const getProviderLabel = (provider: AccountProvider): string => {
  const preset = ACCOUNT_PROVIDER_PRESETS.find(p => p.id === provider);
  if (!preset) return '自定义';
  switch (provider) {
    case 'openrouter':
      return 'OpenRouter';
    case 'openai':
      return 'OpenAI';
    case 'deepseek':
      return 'DeepSeek';
    default:
      return '自定义';
  }
};

export const AVAILABLE_MODELS: ModelConfig[] = [
  {
    id: 'x-ai/grok-4.3',
    name: 'Grok 4.3',
    provider: 'xAI',
    description: 'xAI 前沿推理模型，支持 100 万 Token 超长上下文，专为复杂多步任务、智能体工作流与深度推理优化。',
    maxTokens: 1000000,
    costPer1kTokens: 0.00125,
    type: 'remote'
  },
  {
    id: 'openai/gpt-oss-120b',
    name: 'GPT-OSS 120B',
    provider: 'OpenAI',
    description: 'OpenAI 推出的 117B 参数混合专家（MoE）开源权重语言模型，擅长高难度推理、智能体任务与通用生产场景。',
    maxTokens: 131000,
    costPer1kTokens: 0.00028,
    type: 'remote'
  },
  {
    id: 'openai/gpt-4o-mini',
    name: 'GPT-4.1 Mini',
    provider: 'OpenAI',
    description: 'OpenAI 轻量高速模型，兼具高效率与高性价比，适用于日常文本与多模态处理。',
    maxTokens: 128000,
    costPer1kTokens: 0.0006,
    type: 'remote'
  },
  {
    id: 'anthropic/claude-3-haiku',
    name: 'Claude 3 Haiku',
    provider: 'Anthropic',
    description: 'Anthropic 响应最快、体量最轻巧的模型，能够提供近乎即时的精准回复。',
    maxTokens: 200000,
    costPer1kTokens: 0.00125,
    type: 'remote'
  },
  {
    id: 'mistralai/codestral-2508',
    name: 'Mistral Codestral 2508',
    provider: 'Mistral AI',
    description: 'Mistral 高性能代码生成模型，专注低延迟代码补全（FIM）、代码纠错与单元测试生成。',
    maxTokens: 256000,
    costPer1kTokens: 0.0009,
    type: 'remote'
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    name: 'LLaMA 3.3 70B',
    provider: 'Meta',
    description: 'Meta 旗舰级 Llama 3.3 70B 指令微调模型，具备出色的推理、指令遵循、编程与多语言能力，支持 128K 上下文。',
    maxTokens: 128000,
    costPer1kTokens: 0.0003,
    type: 'remote'
  },
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    description: 'Google 轻量高速推理模型，针对高频推理、编程、数学和多模态任务优化，支持 100 万 Token 上下文。',
    maxTokens: 1048576,
    costPer1kTokens: 0.0003,
    type: 'remote'
  },
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    name: 'Nemotron 3 Ultra (免费)',
    provider: 'Nvidia',
    description: 'NVIDIA 前沿推理与编排模型，采用 Transformer-Mamba 混合 MoE 架构，擅长多步推理、编程与复杂工作流。',
    maxTokens: 1000000,
    costPer1kTokens: 0.0,
    type: 'remote'
  },
  {
    id: 'google/gemma-4-31b-it:free',
    name: 'Gemma 4 31B (免费)',
    provider: 'Google',
    description: 'Google DeepMind 推出的 30.7B 稠密多模态模型，支持可配置思考推理、原生函数调用与多语言能力。',
    maxTokens: 262144,
    costPer1kTokens: 0.0,
    type: 'remote'
  }
];

export const DEFAULT_LOCAL_MODELS: LocalModelConfig[] = [
  {
    id: 'local-ollama-llama2',
    name: '本地 LLaMA 2',
    description: '通过 Ollama 在本地运行的 LLaMA 2 模型',
    endpoint: 'http://localhost:11434/api/generate',
    maxTokens: 4096,
    temperature: 0.7,
    isEnabled: false,
    modelType: 'ollama'
  },
  {
    id: 'local-ollama-mistral',
    name: '本地 Mistral',
    description: '通过 Ollama 在本地运行的 Mistral 模型',
    endpoint: 'http://localhost:11434/api/generate',
    maxTokens: 4096,
    temperature: 0.7,
    isEnabled: false,
    modelType: 'ollama'
  },
  {
    id: 'local-openai-compatible',
    name: '本地 OpenAI 兼容接口',
    description: '任意兼容 OpenAI 格式的本地或自托管 API 服务',
    endpoint: 'http://localhost:8000/v1/chat/completions',
    maxTokens: 4096,
    temperature: 0.7,
    isEnabled: false,
    modelType: 'openai-compatible'
  }
];

export const getModelById = (id: string): ModelConfig | undefined => {
  return AVAILABLE_MODELS.find(model => model.id === id);
};

export const getLocalModelById = (id: string): LocalModelConfig | undefined => {
  return DEFAULT_LOCAL_MODELS.find(model => model.id === id);
};

export const getDefaultModels = (count: number = 3): ModelConfig[] => {
  return AVAILABLE_MODELS.slice(0, Math.min(count, AVAILABLE_MODELS.length));
};

export const getAllModels = (): (ModelConfig | LocalModelConfig)[] => {
  return [...AVAILABLE_MODELS, ...DEFAULT_LOCAL_MODELS];
};
