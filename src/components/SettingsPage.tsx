import React, { useState } from 'react';
import {
  Settings,
  Users,
  Server,
  Palette,
  Download,
  Upload,
  Trash2,
  Plus,
  Edit,
  X,
  Check,
  Eye,
  EyeOff,
  Save,
  KeyRound,
} from 'lucide-react';
import { AccountProvider, ApiAccount, AppSettings, LocalModelConfig } from '../types';
import { SettingsService, maskApiKey } from '../services/settings';
import { ACCOUNT_PROVIDER_PRESETS, getProviderLabel } from '../config/models';
import { LocalModelForm } from './LocalModelForm';
import { LocalModelTest } from './LocalModelTest';

export type SettingsTab = 'general' | 'accounts' | 'local-models' | 'appearance';

interface AccountFormState {
  name: string;
  provider: AccountProvider;
  apiKey: string;
  baseUrl: string;
  note: string;
}

const EMPTY_ACCOUNT_FORM: AccountFormState = {
  name: '',
  provider: 'openrouter',
  apiKey: '',
  baseUrl: ACCOUNT_PROVIDER_PRESETS[0].defaultBaseUrl,
  note: '',
};

export const SettingsPage: React.FC<{
  onClose: () => void;
  initialTab?: SettingsTab;
}> = ({ onClose, initialTab = 'general' }) => {
  const [settings, setSettings] = useState<AppSettings>(SettingsService.getSettings());
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [showLocalModelForm, setShowLocalModelForm] = useState(false);
  const [editingModel, setEditingModel] = useState<LocalModelConfig | null>(null);
  const [importError, setImportError] = useState<string>('');
  const [importSuccess, setImportSuccess] = useState<string>('');

  // Multi-account form state
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [accountForm, setAccountForm] = useState<AccountFormState>(EMPTY_ACCOUNT_FORM);
  const [showKeyInput, setShowKeyInput] = useState(false);

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'general', label: '通用设置', icon: Settings },
    { id: 'accounts', label: '账户管理', icon: Users },
    { id: 'local-models', label: '本地模型', icon: Server },
    { id: 'appearance', label: '外观与数据', icon: Palette },
  ];

  const handleSaveSettings = (updates: Partial<AppSettings>) => {
    const updated = SettingsService.updateSettings(updates);
    setSettings(updated);
  };

  // ---- Account CRUD Handlers ----
  const handleStartAddAccount = () => {
    setEditingAccountId(null);
    setAccountForm({
      ...EMPTY_ACCOUNT_FORM,
      name: `账户 ${settings.accounts.length + 1}`,
    });
    setShowKeyInput(false);
    setShowAccountForm(true);
  };

  const handleStartEditAccount = (account: ApiAccount) => {
    setEditingAccountId(account.id);
    setAccountForm({
      name: account.name,
      provider: account.provider,
      apiKey: account.apiKey,
      baseUrl: account.baseUrl,
      note: account.note || '',
    });
    setShowKeyInput(false);
    setShowAccountForm(true);
  };

  const handleProviderChange = (provider: AccountProvider) => {
    const preset = ACCOUNT_PROVIDER_PRESETS.find(p => p.id === provider);
    setAccountForm(prev => ({
      ...prev,
      provider,
      baseUrl: preset ? preset.defaultBaseUrl : prev.baseUrl,
    }));
  };

  const handleSubmitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.name.trim()) {
      alert('请输入账户名称');
      return;
    }

    if (editingAccountId) {
      const updated = SettingsService.updateAccount(editingAccountId, {
        name: accountForm.name,
        provider: accountForm.provider,
        apiKey: accountForm.apiKey.trim(),
        baseUrl: accountForm.baseUrl.trim(),
        note: accountForm.note.trim(),
      });
      setSettings(updated);
    } else {
      const { settings: updated } = SettingsService.addAccount(
        {
          name: accountForm.name,
          provider: accountForm.provider,
          apiKey: accountForm.apiKey.trim(),
          baseUrl: accountForm.baseUrl.trim(),
          note: accountForm.note.trim(),
        },
        true
      );
      setSettings(updated);
    }

    setShowAccountForm(false);
    setEditingAccountId(null);
  };

  const handleSwitchAccount = (accountId: string) => {
    const updated = SettingsService.setActiveAccount(accountId);
    setSettings(updated);
  };

  const handleDeleteAccount = (account: ApiAccount) => {
    if (confirm(`确定要删除账户「${account.name}」吗？`)) {
      const updated = SettingsService.removeAccount(account.id);
      setSettings(updated);
    }
  };

  // ---- Local Models Handlers ----
  const handleSaveLocalModel = (model: LocalModelConfig) => {
    if (editingModel) {
      SettingsService.updateLocalModel(model.id, model);
    } else {
      SettingsService.addLocalModel(model);
    }
    setSettings(SettingsService.getSettings());
    setShowLocalModelForm(false);
    setEditingModel(null);
  };

  const handleDeleteLocalModel = (modelId: string) => {
    if (confirm('确定要删除该本地模型吗？')) {
      SettingsService.removeLocalModel(modelId);
      setSettings(SettingsService.getSettings());
    }
  };

  const handleEditLocalModel = (model: LocalModelConfig) => {
    setEditingModel(model);
    setShowLocalModelForm(true);
  };

  // ---- Import / Export / Reset ----
  const handleExportSettings = () => {
    const dataStr = SettingsService.exportSettings();
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'multi-model-chat-settings.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSettings = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        SettingsService.importSettings(content);
        setSettings(SettingsService.getSettings());
        setImportError('');
        setImportSuccess('设置导入成功！');
      } catch {
        setImportSuccess('');
        setImportError('设置文件格式无效，请检查 JSON 文件。');
      }
    };
    reader.readAsText(file);
  };

  const handleResetSettings = () => {
    if (confirm('确定要将所有设置（包含账户与本地模型配置）恢复为默认值吗？此操作无法撤销。')) {
      SettingsService.resetSettings();
      setSettings(SettingsService.getSettings());
    }
  };

  const activePreset = ACCOUNT_PROVIDER_PRESETS.find(p => p.id === accountForm.provider);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">系统设置</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="关闭设置"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <div className="w-56 bg-gray-50 border-r border-gray-200 flex-shrink-0">
            <nav className="p-4 space-y-1.5">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-900">通用设置</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    配置模型生成的默认参数与请求超时时间
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      默认最大输出 Tokens
                    </label>
                    <input
                      type="number"
                      value={settings.maxTokens}
                      onChange={(e) => handleSaveSettings({ maxTokens: parseInt(e.target.value, 10) || 1000 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      min="1"
                      max="32768"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      默认温度系数 (Temperature)
                    </label>
                    <input
                      type="number"
                      value={settings.temperature}
                      onChange={(e) => handleSaveSettings({ temperature: parseFloat(e.target.value) || 0.7 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      min="0"
                      max="2"
                      step="0.1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      云端模型超时时间（秒）
                    </label>
                    <input
                      type="number"
                      value={Math.round((settings.remoteModelTimeout || 30000) / 1000)}
                      onChange={(e) =>
                        handleSaveSettings({ remoteModelTimeout: (parseInt(e.target.value, 10) || 30) * 1000 })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      min="5"
                      max="300"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      本地模型超时时间（秒）
                    </label>
                    <input
                      type="number"
                      value={Math.round((settings.localModelTimeout || 30000) / 1000)}
                      onChange={(e) =>
                        handleSaveSettings({ localModelTimeout: (parseInt(e.target.value, 10) || 30) * 1000 })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      min="5"
                      max="300"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="autoSave"
                    checked={settings.autoSave}
                    onChange={(e) => handleSaveSettings({ autoSave: e.target.checked })}
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                  <label htmlFor="autoSave" className="ml-2 block text-sm text-gray-900">
                    自动保存配置与偏好设置
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'accounts' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">多账户管理</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      添加多个 API 账户（如个人/工作/不同服务商），可在顶部导航栏随时一键切换
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartAddAccount}
                    className="flex items-center px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    添加账户
                  </button>
                </div>

                {showAccountForm && (
                  <form
                    onSubmit={handleSubmitAccount}
                    className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-gray-900">
                        {editingAccountId ? '编辑账户' : '新增 API 账户'}
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountForm(false);
                          setEditingAccountId(null);
                        }}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          账户名称 *
                        </label>
                        <input
                          type="text"
                          value={accountForm.name}
                          onChange={e => setAccountForm(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="例如：工作 OpenRouter、个人 DeepSeek"
                          className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          接口提供商预设
                        </label>
                        <select
                          value={accountForm.provider}
                          onChange={e => handleProviderChange(e.target.value as AccountProvider)}
                          className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          {ACCOUNT_PROVIDER_PRESETS.map(preset => (
                            <option key={preset.id} value={preset.id}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        API 密钥 (API Key)
                      </label>
                      <div className="relative">
                        <input
                          type={showKeyInput ? 'text' : 'password'}
                          value={accountForm.apiKey}
                          onChange={e => setAccountForm(prev => ({ ...prev, apiKey: e.target.value }))}
                          placeholder={activePreset?.keyPlaceholder || 'sk-...'}
                          className="w-full pl-3 pr-10 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKeyInput(prev => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          title={showKeyInput ? '隐藏密钥' : '显示密钥'}
                        >
                          {showKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {activePreset?.docsUrl && (
                        <p className="mt-1 text-xs text-gray-500">
                          还没有密钥？
                          <a
                            href={activePreset.docsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary-600 hover:underline ml-1"
                          >
                            {activePreset.docsLabel}
                          </a>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        接口地址 (Chat Completions URL)
                      </label>
                      <input
                        type="url"
                        value={accountForm.baseUrl}
                        onChange={e => setAccountForm(prev => ({ ...prev, baseUrl: e.target.value }))}
                        placeholder="https://openrouter.ai/api/v1/chat/completions"
                        className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        备注（可选）
                      </label>
                      <input
                        type="text"
                        value={accountForm.note}
                        onChange={e => setAccountForm(prev => ({ ...prev, note: e.target.value }))}
                        placeholder="例如：月度额度 $20、团队共用 Key"
                        className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountForm(false);
                          setEditingAccountId(null);
                        }}
                        className="px-3.5 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {editingAccountId ? '保存修改' : '添加并设为当前账户'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Accounts List */}
                <div className="space-y-3">
                  {settings.accounts.map(account => {
                    const isActive = account.id === settings.activeAccountId;
                    const configured = Boolean(account.apiKey?.trim());

                    return (
                      <div
                        key={account.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          isActive
                            ? 'border-primary-400 bg-primary-50/40 ring-1 ring-primary-500/20'
                            : 'border-gray-200 bg-white hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-semibold text-gray-900">
                                {account.name}
                              </h4>
                              {isActive && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-primary-600 text-white rounded-full">
                                  <Check className="w-3 h-3" />
                                  当前使用中
                                </span>
                              )}
                              <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded-full">
                                {getProviderLabel(account.provider)}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-xs rounded-full ${
                                  configured
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {configured ? '已配置密钥' : '未配置密钥'}
                              </span>
                            </div>

                            <div className="mt-2 space-y-1 text-xs text-gray-500">
                              <p className="flex items-center gap-1.5 font-mono">
                                <KeyRound className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                                <span>{maskApiKey(account.apiKey)}</span>
                              </p>
                              <p className="truncate font-mono text-gray-400">
                                {account.baseUrl}
                              </p>
                              {account.note && (
                                <p className="text-gray-600">备注：{account.note}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {!isActive && (
                              <button
                                type="button"
                                onClick={() => handleSwitchAccount(account.id)}
                                className="px-2.5 py-1.5 text-xs font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-md transition-colors"
                              >
                                切换使用
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleStartEditAccount(account)}
                              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md"
                              title="编辑账户"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAccount(account)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="删除账户"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'local-models' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">本地模型</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      配置 Ollama 或本地 OpenAI 兼容推理服务
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingModel(null);
                      setShowLocalModelForm(true);
                    }}
                    className="flex items-center px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    添加本地模型
                  </button>
                </div>

                {showLocalModelForm && (
                  <LocalModelForm
                    model={editingModel || undefined}
                    onSave={handleSaveLocalModel}
                    onCancel={() => {
                      setShowLocalModelForm(false);
                      setEditingModel(null);
                    }}
                    isEditing={!!editingModel}
                  />
                )}

                <LocalModelTest />

                <div className="space-y-4">
                  {settings.localModels.map((model) => (
                    <div key={model.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <h4 className="text-sm font-medium text-gray-900">{model.name}</h4>
                            <span className={`px-2 py-0.5 text-xs rounded-full ${model.isEnabled
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-200 text-gray-700'
                              }`}>
                              {model.isEnabled ? '已启用' : '未启用'}
                            </span>
                            <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-800 rounded-full">
                              {model.modelType === 'ollama'
                                ? 'Ollama'
                                : model.modelType === 'openai-compatible'
                                  ? 'OpenAI 兼容'
                                  : '自定义'}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mt-1">{model.description}</p>
                          <p className="text-xs text-gray-500 mt-1 font-mono truncate">{model.endpoint}</p>
                        </div>
                        <div className="flex space-x-2 ml-3">
                          <button
                            type="button"
                            onClick={() => handleEditLocalModel(model)}
                            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 rounded"
                            title="编辑"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLocalModel(model.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                            title="删除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <h3 className="text-lg font-medium text-gray-900">外观与数据管理</h3>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    界面主题
                  </label>
                  <select
                    value={settings.theme}
                    onChange={(e) => handleSaveSettings({ theme: e.target.value as AppSettings['theme'] })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="light">浅色模式</option>
                    <option value="dark">深色模式</option>
                    <option value="auto">跟随系统</option>
                  </select>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <h4 className="text-sm font-medium text-gray-900 mb-4">导入 / 导出配置</h4>

                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleExportSettings}
                        className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        导出设置 (JSON)
                      </button>

                      <label className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 cursor-pointer">
                        <Upload className="w-4 h-4 mr-2" />
                        导入设置 (JSON)
                        <input
                          type="file"
                          accept=".json"
                          onChange={handleImportSettings}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {importError && (
                      <p className="text-sm text-red-600">{importError}</p>
                    )}
                    {importSuccess && (
                      <p className="text-sm text-emerald-600">{importSuccess}</p>
                    )}

                    <button
                      type="button"
                      onClick={handleResetSettings}
                      className="flex items-center px-3 py-2 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      恢复默认设置
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
