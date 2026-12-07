import { AppSettings, ApiAccount, LocalModelConfig } from '../types';
import { DEFAULT_LOCAL_MODELS } from '../config/models';

const SETTINGS_STORAGE_KEY = 'multi-model-chat-settings';
const DEFAULT_OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

type SettingsListener = (settings: AppSettings) => void;
const listeners = new Set<SettingsListener>();

export const createDefaultAccount = (apiKey: string = ''): ApiAccount => ({
  id: 'default-openrouter',
  name: '默认 OpenRouter 账户',
  provider: 'openrouter',
  apiKey,
  baseUrl: DEFAULT_OPENROUTER_URL,
  note: '默认云端模型账户',
  createdAt: new Date().toISOString(),
});

export const DEFAULT_SETTINGS: AppSettings = {
  openRouterApiKey: '',
  accounts: [createDefaultAccount('')],
  activeAccountId: 'default-openrouter',
  localModels: DEFAULT_LOCAL_MODELS,
  defaultModels: ['openai/gpt-4o-mini', 'google/gemini-2.5-flash', 'mistralai/codestral-2508'],
  maxTokens: 1000,
  temperature: 0.7,
  theme: 'light',
  autoSave: true,
  localModelTimeout: 30000,
  remoteModelTimeout: 30000,
};

export const maskApiKey = (apiKey: string): string => {
  const trimmed = apiKey.trim();
  if (!trimmed) return '未配置密钥';
  if (trimmed.length <= 10) return `${trimmed.slice(0, 3)}***`;
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
};

export class SettingsService {
  private static notify(settings: AppSettings): void {
    listeners.forEach(listener => {
      try {
        listener(settings);
      } catch (error) {
        console.error('Settings listener error:', error);
      }
    });
  }

  static subscribe(listener: SettingsListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  private static getStoredSettings(): Partial<AppSettings> {
    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('加载设置失败:', error);
      return {};
    }
  }

  private static normalizeSettings(stored: Partial<AppSettings>): AppSettings {
    let accounts: ApiAccount[] = Array.isArray(stored.accounts) && stored.accounts.length > 0
      ? stored.accounts.map(acc => ({
          ...acc,
          baseUrl: acc.baseUrl || DEFAULT_OPENROUTER_URL,
          provider: acc.provider || 'openrouter',
          createdAt: acc.createdAt || new Date().toISOString(),
        }))
      : [createDefaultAccount(stored.openRouterApiKey || '')];

    let activeAccountId = stored.activeAccountId || accounts[0].id;
    if (!accounts.some(acc => acc.id === activeAccountId)) {
      activeAccountId = accounts[0].id;
    }

    // Keep openRouterApiKey in sync with active account for backward compatibility
    const activeAccount = accounts.find(acc => acc.id === activeAccountId) || accounts[0];

    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      accounts,
      activeAccountId,
      openRouterApiKey: activeAccount.apiKey,
      localModels: Array.isArray(stored.localModels) ? stored.localModels : DEFAULT_LOCAL_MODELS,
    };
  }

  private static saveSettings(settings: AppSettings): void {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      this.notify(settings);
    } catch (error) {
      console.error('保存设置失败:', error);
    }
  }

  static getSettings(): AppSettings {
    const stored = this.getStoredSettings();
    return this.normalizeSettings(stored);
  }

  static updateSettings(updates: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    let next: AppSettings = { ...current, ...updates };

    // If caller updated openRouterApiKey directly, sync it to active account
    if (typeof updates.openRouterApiKey === 'string' && !updates.accounts) {
      next = {
        ...next,
        accounts: next.accounts.map(acc =>
          acc.id === next.activeAccountId ? { ...acc, apiKey: updates.openRouterApiKey! } : acc
        ),
      };
    }

    const normalized = this.normalizeSettings(next);
    this.saveSettings(normalized);
    return normalized;
  }

  // ---- Multi-Account Management ----

  static getAccounts(): ApiAccount[] {
    return this.getSettings().accounts;
  }

  static getActiveAccount(): ApiAccount {
    const settings = this.getSettings();
    return (
      settings.accounts.find(acc => acc.id === settings.activeAccountId) ||
      settings.accounts[0] ||
      createDefaultAccount('')
    );
  }

  static setActiveAccount(accountId: string): AppSettings {
    const settings = this.getSettings();
    const target = settings.accounts.find(acc => acc.id === accountId);
    if (!target) {
      return settings;
    }
    return this.updateSettings({
      activeAccountId: target.id,
      openRouterApiKey: target.apiKey,
    });
  }

  static addAccount(
    accountInput: Omit<ApiAccount, 'id' | 'createdAt'>,
    activate: boolean = true
  ): { settings: AppSettings; account: ApiAccount } {
    const settings = this.getSettings();
    const newAccount: ApiAccount = {
      ...accountInput,
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      baseUrl: accountInput.baseUrl.trim() || DEFAULT_OPENROUTER_URL,
      name: accountInput.name.trim() || '未命名账户',
      createdAt: new Date().toISOString(),
    };
    const accounts = [...settings.accounts, newAccount];
    const updated = this.updateSettings({
      accounts,
      activeAccountId: activate ? newAccount.id : settings.activeAccountId,
      openRouterApiKey: activate ? newAccount.apiKey : settings.openRouterApiKey,
    });
    return { settings: updated, account: newAccount };
  }

  static updateAccount(
    accountId: string,
    updates: Partial<Omit<ApiAccount, 'id' | 'createdAt'>>
  ): AppSettings {
    const settings = this.getSettings();
    const accounts = settings.accounts.map(acc =>
      acc.id === accountId
        ? {
            ...acc,
            ...updates,
            name: updates.name !== undefined ? updates.name.trim() || acc.name : acc.name,
            baseUrl: updates.baseUrl !== undefined ? updates.baseUrl.trim() || DEFAULT_OPENROUTER_URL : acc.baseUrl,
          }
        : acc
    );
    const activeAcc = accounts.find(acc => acc.id === settings.activeAccountId) || accounts[0];
    return this.updateSettings({
      accounts,
      openRouterApiKey: activeAcc?.apiKey ?? '',
    });
  }

  static removeAccount(accountId: string): AppSettings {
    const settings = this.getSettings();
    const remaining = settings.accounts.filter(acc => acc.id !== accountId);
    if (remaining.length === 0) {
      const fallback = createDefaultAccount('');
      return this.updateSettings({
        accounts: [fallback],
        activeAccountId: fallback.id,
        openRouterApiKey: '',
      });
    }
    const nextActiveId =
      settings.activeAccountId === accountId ? remaining[0].id : settings.activeAccountId;
    const nextActive = remaining.find(acc => acc.id === nextActiveId) || remaining[0];
    return this.updateSettings({
      accounts: remaining,
      activeAccountId: nextActive.id,
      openRouterApiKey: nextActive.apiKey,
    });
  }

  static touchAccountLastUsed(accountId: string): void {
    const settings = this.getSettings();
    if (!settings.accounts.some(acc => acc.id === accountId)) return;
    const accounts = settings.accounts.map(acc =>
      acc.id === accountId ? { ...acc, lastUsedAt: new Date().toISOString() } : acc
    );
    this.saveSettings({ ...settings, accounts });
  }

  // ---- Local Model Management ----

  static updateLocalModel(modelId: string, updates: Partial<LocalModelConfig>): AppSettings {
    const settings = this.getSettings();
    const updatedLocalModels = settings.localModels.map(model =>
      model.id === modelId ? { ...model, ...updates } : model
    );
    return this.updateSettings({ localModels: updatedLocalModels });
  }

  static addLocalModel(model: LocalModelConfig): AppSettings {
    const settings = this.getSettings();
    const updatedLocalModels = [...settings.localModels, model];
    return this.updateSettings({ localModels: updatedLocalModels });
  }

  static removeLocalModel(modelId: string): AppSettings {
    const settings = this.getSettings();
    const updatedLocalModels = settings.localModels.filter(model => model.id !== modelId);
    return this.updateSettings({ localModels: updatedLocalModels });
  }

  static resetSettings(): AppSettings {
    const freshDefaults: AppSettings = {
      ...DEFAULT_SETTINGS,
      accounts: [createDefaultAccount('')],
      activeAccountId: 'default-openrouter',
      localModels: DEFAULT_LOCAL_MODELS,
    };
    this.saveSettings(freshDefaults);
    return freshDefaults;
  }

  static exportSettings(): string {
    const settings = this.getSettings();
    return JSON.stringify(settings, null, 2);
  }

  static importSettings(jsonString: string): AppSettings {
    try {
      const imported = JSON.parse(jsonString);
      const validated = this.normalizeSettings(imported);
      this.saveSettings(validated);
      return validated;
    } catch (error) {
      console.error('导入设置失败:', error);
      throw new Error('设置文件格式无效');
    }
  }
}
