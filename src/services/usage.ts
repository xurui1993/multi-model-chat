import {
  AccountUsageStat,
  ModelUsageStat,
  TokenUsage,
  TokenUsageRecord,
  UsageSummary,
  UsageTimeRange,
} from '../types';
import { getModelById } from '../config/models';

const USAGE_STORAGE_KEY = 'multi-model-chat-token-usage';
const MAX_STORED_RECORDS = 2000;

type UsageListener = (records: TokenUsageRecord[]) => void;
const listeners = new Set<UsageListener>();

/**
 * Estimate token count for mixed CJK and Latin/ASCII text when API does not return usage.
 * Roughly: 1 CJK character ≈ 0.7 tokens (conservative ~1 token per 1.4 chars),
 * other characters ≈ 1 token per 4 chars.
 */
export const estimateTokens = (text: string): number => {
  if (!text) return 0;
  const cjkMatches = text.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkCount = Math.max(0, text.length - cjkCount);
  const estimated = Math.ceil(cjkCount * 0.75 + nonCjkCount / 4);
  return Math.max(1, estimated);
};

export const calculateEstimatedCost = (modelId: string, totalTokens: number): number => {
  if (totalTokens <= 0) return 0;
  const model = getModelById(modelId);
  if (!model || !model.costPer1kTokens) return 0;
  return (totalTokens / 1000) * model.costPer1kTokens;
};

export const formatTokenCount = (count: number): string => {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(2)}M`;
  }
  if (count >= 10_000) {
    return `${(count / 1_000).toFixed(1)}K`;
  }
  return count.toLocaleString('zh-CN');
};

export const formatCost = (cost: number): string => {
  if (cost <= 0) return '$0.00';
  if (cost < 0.0001) return '<$0.0001';
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(3)}`;
};

export class UsageService {
  private static notify(records: TokenUsageRecord[]): void {
    listeners.forEach(listener => {
      try {
        listener(records);
      } catch (error) {
        console.error('Usage listener error:', error);
      }
    });
  }

  static subscribe(listener: UsageListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  static getAllRecords(): TokenUsageRecord[] {
    try {
      const raw = localStorage.getItem(USAGE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error('读取 Token 使用记录失败:', error);
      return [];
    }
  }

  private static saveRecords(records: TokenUsageRecord[]): void {
    try {
      const trimmed = records.slice(0, MAX_STORED_RECORDS);
      localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(trimmed));
      this.notify(trimmed);
    } catch (error) {
      console.error('保存 Token 使用记录失败:', error);
    }
  }

  static recordUsage(params: {
    accountId: string;
    accountName: string;
    modelId: string;
    modelName: string;
    provider: string;
    usage: TokenUsage;
  }): TokenUsageRecord {
    const promptTokens = Math.max(0, Math.round(params.usage.prompt_tokens || 0));
    const completionTokens = Math.max(0, Math.round(params.usage.completion_tokens || 0));
    const totalTokens = Math.max(
      promptTokens + completionTokens,
      Math.round(params.usage.total_tokens || 0)
    );
    const estimatedCost = calculateEstimatedCost(params.modelId, totalTokens);

    const record: TokenUsageRecord = {
      id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      accountId: params.accountId,
      accountName: params.accountName,
      modelId: params.modelId,
      modelName: params.modelName,
      provider: params.provider,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCost,
      isEstimated: Boolean(params.usage.estimated),
    };

    const existing = this.getAllRecords();
    this.saveRecords([record, ...existing]);
    return record;
  }

  static filterRecords(
    records: TokenUsageRecord[],
    options: { timeRange?: UsageTimeRange; accountId?: string } = {}
  ): TokenUsageRecord[] {
    const { timeRange = 'all', accountId } = options;
    const now = new Date();

    let cutoffTime: number | null = null;
    if (timeRange === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      cutoffTime = startOfDay.getTime();
    } else if (timeRange === '7d') {
      cutoffTime = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    } else if (timeRange === '30d') {
      cutoffTime = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    }

    return records.filter(record => {
      if (accountId && accountId !== 'all' && record.accountId !== accountId) {
        return false;
      }
      if (cutoffTime !== null) {
        const recordTime = new Date(record.timestamp).getTime();
        if (Number.isNaN(recordTime) || recordTime < cutoffTime) {
          return false;
        }
      }
      return true;
    });
  }

  static getSummary(records: TokenUsageRecord[]): UsageSummary {
    return records.reduce<UsageSummary>(
      (acc, record) => ({
        totalRequests: acc.totalRequests + 1,
        promptTokens: acc.promptTokens + record.promptTokens,
        completionTokens: acc.completionTokens + record.completionTokens,
        totalTokens: acc.totalTokens + record.totalTokens,
        estimatedCost: acc.estimatedCost + record.estimatedCost,
      }),
      {
        totalRequests: 0,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        estimatedCost: 0,
      }
    );
  }

  static getStatsByAccount(records: TokenUsageRecord[]): AccountUsageStat[] {
    const map = new Map<string, AccountUsageStat>();
    for (const record of records) {
      const existing = map.get(record.accountId);
      if (existing) {
        existing.totalRequests += 1;
        existing.promptTokens += record.promptTokens;
        existing.completionTokens += record.completionTokens;
        existing.totalTokens += record.totalTokens;
        existing.estimatedCost += record.estimatedCost;
      } else {
        map.set(record.accountId, {
          accountId: record.accountId,
          accountName: record.accountName,
          totalRequests: 1,
          promptTokens: record.promptTokens,
          completionTokens: record.completionTokens,
          totalTokens: record.totalTokens,
          estimatedCost: record.estimatedCost,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalTokens - a.totalTokens);
  }

  static getStatsByModel(records: TokenUsageRecord[]): ModelUsageStat[] {
    const map = new Map<string, ModelUsageStat>();
    for (const record of records) {
      const existing = map.get(record.modelId);
      if (existing) {
        existing.totalRequests += 1;
        existing.promptTokens += record.promptTokens;
        existing.completionTokens += record.completionTokens;
        existing.totalTokens += record.totalTokens;
        existing.estimatedCost += record.estimatedCost;
      } else {
        map.set(record.modelId, {
          modelId: record.modelId,
          modelName: record.modelName,
          provider: record.provider,
          totalRequests: 1,
          promptTokens: record.promptTokens,
          completionTokens: record.completionTokens,
          totalTokens: record.totalTokens,
          estimatedCost: record.estimatedCost,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalTokens - a.totalTokens);
  }

  static clearRecords(accountId?: string): void {
    if (!accountId || accountId === 'all') {
      this.saveRecords([]);
      return;
    }
    const remaining = this.getAllRecords().filter(record => record.accountId !== accountId);
    this.saveRecords(remaining);
  }

  static exportAsJson(records: TokenUsageRecord[]): string {
    return JSON.stringify(records, null, 2);
  }

  static exportAsCsv(records: TokenUsageRecord[]): string {
    const headers = [
      '时间',
      '账户名称',
      '账户ID',
      '模型名称',
      '模型ID',
      '提供商',
      '输入Tokens',
      '输出Tokens',
      '总Tokens',
      '预估费用(USD)',
      '是否估算',
    ];

    const escapeCsv = (val: string | number | boolean) => {
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = records.map(r =>
      [
        r.timestamp,
        r.accountName,
        r.accountId,
        r.modelName,
        r.modelId,
        r.provider,
        r.promptTokens,
        r.completionTokens,
        r.totalTokens,
        r.estimatedCost.toFixed(6),
        r.isEstimated ? '是' : '否',
      ]
        .map(escapeCsv)
        .join(',')
    );

    return '\uFEFF' + [headers.join(','), ...rows].join('\n');
  }
}
