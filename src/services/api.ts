import { ModelResponse, LocalModelConfig, TokenUsage } from '../types';
import { SettingsService } from './settings';
import { estimateTokens } from './usage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const resolveUsage = (
  rawUsage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined,
  promptText: string,
  completionText: string
): TokenUsage => {
  if (
    rawUsage &&
    ((rawUsage.total_tokens && rawUsage.total_tokens > 0) ||
      (rawUsage.prompt_tokens && rawUsage.prompt_tokens > 0) ||
      (rawUsage.completion_tokens && rawUsage.completion_tokens > 0))
  ) {
    const prompt_tokens = rawUsage.prompt_tokens || 0;
    const completion_tokens = rawUsage.completion_tokens || 0;
    const total_tokens = rawUsage.total_tokens || prompt_tokens + completion_tokens;
    return {
      prompt_tokens,
      completion_tokens,
      total_tokens,
      estimated: false,
    };
  }

  const prompt_tokens = estimateTokens(promptText);
  const completion_tokens = estimateTokens(completionText);
  return {
    prompt_tokens,
    completion_tokens,
    total_tokens: prompt_tokens + completion_tokens,
    estimated: true,
  };
};

export class ApiService {
  private static async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const isExternalUrl = endpoint.startsWith('http');
    const url = isExternalUrl ? endpoint : `${API_BASE_URL}${endpoint}`;

    const defaultOptions: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, defaultOptions);

      if (!response.ok) {
        const errorBody = await response.text();
        console.error(`HTTP 请求失败! 状态码: ${response.status}, URL: ${url}, 响应: ${errorBody}`);
        throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorBody}`);
      }

      const text = await response.text();
      return text ? JSON.parse(text) : ({} as T);
    } catch (error) {
      console.error(`API 请求失败 (${url}):`, error);
      throw error;
    }
  }

  static async queryModels(
    message: string,
    models: string[]
  ): Promise<ModelResponse[]> {
    const settings = SettingsService.getSettings();
    const activeAccount = SettingsService.getActiveAccount();
    const endpoint = activeAccount.baseUrl || 'https://openrouter.ai/api/v1/chat/completions';
    const apiKey = activeAccount.apiKey?.trim();
    const timeout = settings.remoteModelTimeout || 30000;

    if (!apiKey) {
      console.error('当前账户未配置 API Key，无法请求云端模型。');
      return models.map(model => ({
        model,
        content: '',
        accountId: activeAccount.id,
        accountName: activeAccount.name,
        error: `当前账户「${activeAccount.name}」尚未配置 API 密钥，请先在右上角切换账户或进入「设置 → 账户管理」配置。`,
      }));
    }

    SettingsService.touchAccountLastUsed(activeAccount.id);

    const promises = models.map(async (model) => {
      try {
        const data = await ApiService.makeRequest<any>(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: message }],
            max_tokens: settings.maxTokens || undefined,
            temperature: settings.temperature,
          }),
          signal: AbortSignal.timeout(timeout),
        });

        const content = data.choices?.[0]?.message?.content || '模型未返回任何内容';
        const usage = resolveUsage(data.usage, message, content);

        return {
          model,
          content,
          usage,
          accountId: activeAccount.id,
          accountName: activeAccount.name,
        };
      } catch (error) {
        console.error(`请求云端模型 ${model} 失败:`, error);
        return {
          model,
          content: '',
          accountId: activeAccount.id,
          accountName: activeAccount.name,
          error: error instanceof Error ? error.message : '发生未知错误',
        };
      }
    });

    return Promise.all(promises);
  }

  // Fallback method for development/testing without external API
  static async mockQueryModels(
    message: string,
    models: string[]
  ): Promise<ModelResponse[]> {
    const activeAccount = SettingsService.getActiveAccount();
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

    return models.map(model => {
      const promptTokens = Math.floor(Math.random() * 100) + 50;
      const completionTokens = Math.floor(Math.random() * 200) + 100;
      return {
        model,
        content: `这是来自 ${model} 的模拟回复，针对你的问题：「${message}」\n\n配置真实 API Key 后，模型将返回实际生成内容。`,
        accountId: activeAccount.id,
        accountName: activeAccount.name,
        usage: {
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          total_tokens: promptTokens + completionTokens,
          estimated: false,
        },
      };
    });
  }

  // Query local models
  static async queryLocalModels(
    message: string,
    localModels: LocalModelConfig[]
  ): Promise<ModelResponse[]> {
    const enabledModels = localModels.filter(model => model.isEnabled);

    if (enabledModels.length === 0) {
      return [];
    }

    const promises = enabledModels.map(async (model) => {
      try {
        if (model.modelType === 'ollama') {
          let endpointToUse = model.endpoint;
          if (!endpointToUse.includes('/api/')) {
            endpointToUse = new URL('/api/chat', endpointToUse).href;
          }
          const isChatEndpoint = endpointToUse.includes('/api/chat');

          const response = await fetch(endpointToUse, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: model.name,
              ...(isChatEndpoint
                ? { messages: [{ role: 'user', content: message }] }
                : { prompt: message }),
              stream: false,
              options: {
                temperature: model.temperature,
                num_predict: model.maxTokens,
              },
            }),
            signal: AbortSignal.timeout(SettingsService.getSettings().localModelTimeout),
          });

          const data = await response.json();
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${data.error || 'Ollama 未知错误'}`);
          }

          const content = (isChatEndpoint ? data.message?.content : data.response) || '模型未返回任何内容';
          const rawUsage =
            data.prompt_eval_count || data.eval_count
              ? {
                  prompt_tokens: data.prompt_eval_count || 0,
                  completion_tokens: data.eval_count || 0,
                  total_tokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
                }
              : undefined;

          return {
            model: model.id,
            content,
            accountId: 'local-models',
            accountName: '本地模型',
            usage: resolveUsage(rawUsage, message, content),
          };
        } else {
          // OpenAI-compatible or custom
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (model.apiKey) {
            headers['Authorization'] = `Bearer ${model.apiKey}`;
          }

          const response = await fetch(model.endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              model: model.name,
              messages: [{ role: 'user', content: message }],
              max_tokens: model.maxTokens,
              temperature: model.temperature,
              stream: false,
            }),
            signal: AbortSignal.timeout(SettingsService.getSettings().localModelTimeout),
          });

          if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText}`);
          }

          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || '模型未返回任何内容';

          return {
            model: model.id,
            content,
            accountId: 'local-models',
            accountName: '本地模型',
            usage: resolveUsage(data.usage, message, content),
          };
        }
      } catch (error) {
        console.error(`请求本地模型 ${model.name} 失败:`, error);
        return {
          model: model.id,
          content: '',
          accountId: 'local-models',
          accountName: '本地模型',
          error: error instanceof Error ? error.message : '发生未知错误',
        };
      }
    });

    return Promise.all(promises);
  }
}
