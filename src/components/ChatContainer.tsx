import React, { useRef, useEffect } from 'react';
import { ChatMessage as ChatMessageType } from '../types';
import { ChatMessage } from './ChatMessage';
import { getModelById } from '../config/models';
import { SettingsService } from '../services/settings';
import { formatCost } from '../services/usage';

interface ChatContainerProps {
  messages: ChatMessageType[];
}

const getGridColsClass = (count: number) => {
  if (count === 1) return 'grid-cols-1';
  if (count === 2) return 'grid-cols-1 md:grid-cols-2';
  if (count === 3) return 'grid-cols-1 md:grid-cols-3';
  return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4';
};

export const ChatContainer: React.FC<ChatContainerProps> = ({ messages }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages]);

  const groupedMessages = React.useMemo(() => {
    const groups: Array<{
      id: string;
      userMessage: ChatMessageType;
      modelResponses: ChatMessageType[];
    }> = [];

    let currentGroup: {
      id: string;
      userMessage: ChatMessageType;
      modelResponses: ChatMessageType[];
    } | null = null;

    messages.forEach((message) => {
      if (message.role === 'user') {
        if (currentGroup) {
          groups.push(currentGroup);
        }
        currentGroup = {
          id: message.id,
          userMessage: message,
          modelResponses: []
        };
      } else if (message.role === 'assistant' && currentGroup) {
        currentGroup.modelResponses.push(message);
      }
    });

    if (currentGroup) {
      groups.push(currentGroup);
    }

    return groups;
  }, [messages]);

  const getModelName = (modelId: string) => {
    const settings = SettingsService.getSettings();
    const remoteModel = getModelById(modelId);
    const localModel = settings.localModels.find(local => local.id === modelId);

    if (remoteModel) return remoteModel.name;
    if (localModel) return localModel.name;
    return modelId;
  };

  const getModelProvider = (modelId: string) => {
    const settings = SettingsService.getSettings();
    const remoteModel = getModelById(modelId);
    const localModel = settings.localModels.find(local => local.id === modelId);

    if (remoteModel) return remoteModel.provider;
    if (localModel) return '本地';
    return '未知';
  };

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            欢迎使用多模型 AI 对话工作台
          </h3>
          <p className="text-gray-600 max-w-md text-sm leading-relaxed">
            在上方选择一个或多个 AI 模型即可开始对话。你可以并排对比不同模型的回答质量，随时在右上角切换多个 API 账户，并实时查看每次请求的 Token 消耗。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto p-4 space-y-8"
    >
      {groupedMessages.map((group) => (
        <div key={group.id} className="space-y-4">
          {/* User message */}
          <div className="flex justify-end">
            <div className="max-w-2xl">
              <div className="whitespace-pre-wrap bg-primary-600 text-white rounded-lg px-4 py-3">
                {group.userMessage.content}
              </div>
              <div className="text-xs text-gray-500 mt-1.5 text-right">
                {group.userMessage.timestamp.toLocaleTimeString('zh-CN', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </div>
            </div>
          </div>

          {/* Model responses comparison table */}
          {group.modelResponses.length > 0 && (() => {
            const gridClass = getGridColsClass(group.modelResponses.length);
            return (
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
                {/* Table header */}
                <div className="bg-gray-50 border-b border-gray-200">
                  <div className={`grid gap-0 ${gridClass}`}>
                    {group.modelResponses.map((response) => (
                      <div key={response.model} className="p-4 border-b md:border-b-0 md:border-r border-gray-200 last:border-0">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <h4 className="text-sm font-semibold text-gray-900 truncate">
                            {getModelName(response.model || '')}
                          </h4>
                          <span className="text-xs text-gray-600 bg-gray-200/80 px-2 py-0.5 rounded flex-shrink-0">
                            {getModelProvider(response.model || '')}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-500">
                          <span>
                            {response.timestamp.toLocaleTimeString('zh-CN', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                          {response.accountName && (
                            <span className="text-[11px] text-gray-500 truncate max-w-[140px]">
                              账户：{response.accountName}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Table content */}
                <div className={`grid gap-0 ${gridClass}`}>
                  {group.modelResponses.map((response) => (
                    <div
                      key={response.model}
                      className="p-4 border-b md:border-b-0 md:border-r border-gray-200 last:border-0 min-h-[200px] flex flex-col justify-between"
                    >
                      <div>
                        {response.isLoading ? (
                          <div className="flex items-center justify-center h-32">
                            <div className="text-center">
                              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-2"></div>
                              <span className="text-sm text-gray-500">思考中...</span>
                            </div>
                          </div>
                        ) : response.error ? (
                          <div className="text-red-600 text-sm p-3 bg-red-50 rounded border border-red-100">
                            错误：{response.error}
                          </div>
                        ) : (
                          <div className="prose prose-sm max-w-none">
                            <ChatMessage message={response} />
                          </div>
                        )}
                      </div>

                      {/* Per-response Token Usage Footer */}
                      {!response.isLoading && !response.error && response.usage && (
                        <div className="mt-4 pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                          <div className="flex flex-wrap items-center gap-2 font-mono">
                            <span>输入 {response.usage.prompt_tokens.toLocaleString('zh-CN')}</span>
                            <span>·</span>
                            <span>输出 {response.usage.completion_tokens.toLocaleString('zh-CN')}</span>
                            <span>·</span>
                            <span className="font-semibold text-gray-700">
                              总计 {response.usage.total_tokens.toLocaleString('zh-CN')} Tokens
                            </span>
                            {response.usage.estimated && (
                              <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-700 font-sans">
                                估算
                              </span>
                            )}
                          </div>
                          {typeof response.estimatedCost === 'number' && response.estimatedCost > 0 && (
                            <span className="font-mono text-amber-700">
                              ≈ {formatCost(response.estimatedCost)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Loading state when waiting for responses */}
          {group.modelResponses.length === 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-4"></div>
                <span className="text-sm text-gray-500">正在等待模型响应...</span>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
