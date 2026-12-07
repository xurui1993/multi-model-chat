import { useState, useCallback } from 'react';
import { ChatMessage } from '../types';
import { ApiService } from '../services/api';
import { SettingsService } from '../services/settings';
import { UsageService } from '../services/usage';
import { getModelById } from '../config/models';

export const useChat = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages(prev => [...prev, message]);
  }, []);

  const updateMessage = useCallback((messageId: string, updates: Partial<ChatMessage>) => {
    setMessages(prev =>
      prev.map(msg =>
        msg.id === messageId ? { ...msg, ...updates } : msg
      )
    );
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || selectedModels.length === 0) return;

    const userMessageId = `user-${Date.now()}`;
    const userMessage: ChatMessage = {
      id: userMessageId,
      content: content.trim(),
      role: 'user',
      timestamp: new Date(),
    };

    addMessage(userMessage);

    const settings = SettingsService.getSettings();
    const activeAccount = SettingsService.getActiveAccount();
    const enabledLocalModels = settings.localModels.filter(model => model.isEnabled);

    // Separate remote and local models
    const remoteModels = selectedModels.filter(modelId =>
      !enabledLocalModels.some(local => local.id === modelId)
    );
    const localModels = enabledLocalModels.filter(model =>
      selectedModels.includes(model.id)
    );

    // Create loading messages only for selected models
    const loadingMessages: ChatMessage[] = selectedModels.map((modelId, index) => ({
      id: `loading-${modelId}-${Date.now()}-${index}`,
      content: '',
      role: 'assistant',
      model: modelId,
      timestamp: new Date(),
      isLoading: true,
    }));

    setMessages(prev => [...prev, ...loadingMessages]);
    setIsLoading(true);

    try {
      const updatePromises: Promise<void>[] = [];

      // Handle remote models individually
      remoteModels.forEach(modelId => {
        const loadingMessage = loadingMessages.find(msg => msg.model === modelId);
        if (!loadingMessage) return;

        const promise = ApiService.queryModels(content, [modelId])
          .then(responses => {
            const response = responses[0];
            if (response) {
              let estimatedCost: number | undefined;
              if (!response.error && response.usage) {
                const modelMeta = getModelById(modelId);
                const record = UsageService.recordUsage({
                  accountId: response.accountId || activeAccount.id,
                  accountName: response.accountName || activeAccount.name,
                  modelId,
                  modelName: modelMeta?.name || modelId,
                  provider: modelMeta?.provider || '云端模型',
                  usage: response.usage,
                });
                estimatedCost = record.estimatedCost;
              }

              updateMessage(loadingMessage.id, {
                content: response.content,
                isLoading: false,
                error: response.error,
                usage: response.usage,
                estimatedCost,
                accountId: response.accountId || activeAccount.id,
                accountName: response.accountName || activeAccount.name,
              });
            }
          })
          .catch(error => {
            console.error(`云端模型 ${modelId} 请求失败:`, error);
            updateMessage(loadingMessage.id, {
              isLoading: false,
              error: '获取模型回复失败',
            });
          });

        updatePromises.push(promise);
      });

      // Handle local models individually
      localModels.forEach(model => {
        const loadingMessage = loadingMessages.find(msg => msg.model === model.id);
        if (!loadingMessage) return;

        const promise = ApiService.queryLocalModels(content, [model])
          .then(responses => {
            const response = responses[0];
            if (response) {
              let estimatedCost: number | undefined;
              if (!response.error && response.usage) {
                const record = UsageService.recordUsage({
                  accountId: 'local-models',
                  accountName: '本地模型',
                  modelId: model.id,
                  modelName: model.name,
                  provider: '本地',
                  usage: response.usage,
                });
                estimatedCost = record.estimatedCost;
              }

              updateMessage(loadingMessage.id, {
                content: response.content,
                isLoading: false,
                error: response.error,
                usage: response.usage,
                estimatedCost,
                accountId: 'local-models',
                accountName: '本地模型',
              });
            }
          })
          .catch(error => {
            console.error(`本地模型 ${model.name} 请求失败:`, error);
            updateMessage(loadingMessage.id, {
              isLoading: false,
              error: '获取本地模型回复失败',
            });
          });

        updatePromises.push(promise);
      });

      await Promise.all(updatePromises);
    } catch (error) {
      console.error('发送消息时出现异常:', error);
      loadingMessages.forEach(loadingMessage => {
        updateMessage(loadingMessage.id, {
          content: '',
          isLoading: false,
          error: '发生意外错误：' + (error instanceof Error ? error.message : '未知错误'),
        });
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedModels, addMessage, updateMessage]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const setModels = useCallback((modelIds: string[]) => {
    setSelectedModels(modelIds);
  }, []);

  return {
    messages,
    selectedModels,
    isLoading,
    sendMessage,
    clearMessages,
    setModels,
  };
};
