export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated?: boolean;
}

export interface ChatMessage {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  model?: string;
  timestamp: Date;
  isLoading?: boolean;
  error?: string;
  usage?: TokenUsage;
  estimatedCost?: number;
  accountId?: string;
  accountName?: string;
}

export interface ModelConfig {
  id: string;
  name: string;
  provider: string;
  description: string;
  maxTokens: number;
  costPer1kTokens: number;
  type: 'remote' | 'local';
  endpoint?: string;
  apiKey?: string;
  isEnabled?: boolean;
}

export interface LocalModelConfig {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  apiKey?: string;
  maxTokens: number;
  temperature: number;
  isEnabled: boolean;
  modelType: 'ollama' | 'openai-compatible' | 'custom';
}

export type AccountProvider = 'openrouter' | 'openai' | 'deepseek' | 'custom';

export interface ApiAccount {
  id: string;
  name: string;
  provider: AccountProvider;
  apiKey: string;
  baseUrl: string;
  note?: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface TokenUsageRecord {
  id: string;
  timestamp: string;
  accountId: string;
  accountName: string;
  modelId: string;
  modelName: string;
  provider: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
  isEstimated: boolean;
}

export type UsageTimeRange = 'all' | 'today' | '7d' | '30d';

export interface UsageSummary {
  totalRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
}

export interface AccountUsageStat extends UsageSummary {
  accountId: string;
  accountName: string;
}

export interface ModelUsageStat extends UsageSummary {
  modelId: string;
  modelName: string;
  provider: string;
}

export interface AppSettings {
  openRouterApiKey: string;
  accounts: ApiAccount[];
  activeAccountId: string;
  localModels: LocalModelConfig[];
  defaultModels: string[];
  maxTokens: number;
  temperature: number;
  theme: 'light' | 'dark' | 'auto';
  autoSave: boolean;
  localModelTimeout: number;
  remoteModelTimeout: number;
}

export interface ModelResponse {
  model: string;
  content: string;
  usage?: TokenUsage;
  error?: string;
  accountId?: string;
  accountName?: string;
}

export interface ChatRequest {
  message: string;
  models: string[];
  maxTokens?: number;
  temperature?: number;
}

export interface ChatResponse {
  responses: ModelResponse[];
  timestamp: Date;
}

export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  max_tokens?: number;
  temperature?: number;
  stream?: boolean;
}

export interface OpenRouterResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}
