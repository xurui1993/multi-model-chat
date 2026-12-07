import { useState, useEffect, useMemo } from 'react';
import { ChatContainer } from './components/ChatContainer';
import { ChatInput } from './components/ChatInput';
import { ModelSelector } from './components/ModelSelector';
import { SettingsPage, SettingsTab } from './components/SettingsPage';
import { AccountSwitcher } from './components/AccountSwitcher';
import { TokenUsageModal } from './components/TokenUsageModal';
import { useChat } from './hooks/useChat';
import { SettingsService } from './services/settings';
import { UsageService, formatTokenCount } from './services/usage';
import { Trash2, Settings, BarChart3 } from 'lucide-react';

function App() {
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('general');
  const [showUsageModal, setShowUsageModal] = useState(false);
  const [settings, setSettings] = useState(() => SettingsService.getSettings());
  const [usageRecords, setUsageRecords] = useState(() => UsageService.getAllRecords());

  const {
    messages,
    selectedModels,
    isLoading,
    sendMessage,
    clearMessages,
    setModels,
  } = useChat();

  useEffect(() => {
    const unsubSettings = SettingsService.subscribe(setSettings);
    const unsubUsage = UsageService.subscribe(setUsageRecords);
    return () => {
      unsubSettings();
      unsubUsage();
    };
  }, []);

  const totalTokens = useMemo(
    () => usageRecords.reduce((sum, r) => sum + r.totalTokens, 0),
    [usageRecords]
  );

  const openSettings = (tab: SettingsTab = 'general') => {
    setSettingsInitialTab(tab);
    setShowSettings(true);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-gray-200/80 px-4 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-tr from-primary-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-sm">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                多模型 AI 对话工作台
              </h1>
              <p className="text-xs sm:text-sm text-gray-500">
                同时对比多个大模型的回答 · 支持多账户切换与 Token 用量统计
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Multi-Account Quick Switcher */}
            <AccountSwitcher
              accounts={settings.accounts}
              activeAccountId={settings.activeAccountId}
              usageRecords={usageRecords}
              onManageAccounts={() => openSettings('accounts')}
            />

            {/* Token Usage Dashboard Button */}
            <button
              type="button"
              onClick={() => setShowUsageModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-lg transition-colors"
              title="查看 Token 使用量与费用统计"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Token 用量</span>
              <span className="ml-0.5 px-1.5 py-0.5 text-xs font-semibold bg-white text-indigo-700 rounded-md shadow-xs">
                {formatTokenCount(totalTokens)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openSettings('general')}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Settings className="w-4 h-4" />
              <span>设置</span>
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearMessages}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>清空对话</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col max-w-7xl mx-auto w-full">
        {/* Model Selector */}
        <div className="px-4 pt-4">
          <ModelSelector
            selectedModels={selectedModels}
            onModelSelectionChange={setModels}
            maxModels={5}
            localModels={settings.localModels}
          />
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col bg-white rounded-lg border border-gray-200 mx-4 mb-4 overflow-hidden">
          <ChatContainer messages={messages} />

          {/* Input Area */}
          <ChatInput
            onSendMessage={sendMessage}
            isLoading={isLoading}
            disabled={selectedModels.length === 0}
            placeholder={
              selectedModels.length === 0
                ? '请先在上方至少选择一个 AI 模型后再开始对话...'
                : '输入你想同时向多个 AI 模型提问的内容...'
            }
          />
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <SettingsPage
          initialTab={settingsInitialTab}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Token Usage Modal */}
      {showUsageModal && (
        <TokenUsageModal
          records={usageRecords}
          accounts={settings.accounts}
          onClose={() => setShowUsageModal(false)}
        />
      )}

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 px-4 py-3">
        <div className="max-w-7xl mx-auto text-center text-sm text-gray-500">
          <p>
            支持 OpenRouter / OpenAI 兼容接口与本地模型 · 基于 React 与 TypeScript 构建
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
