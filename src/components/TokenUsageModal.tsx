import React, { useState, useMemo } from 'react';
import {
  X,
  BarChart3,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  Activity,
  Download,
  Trash2,
  Users,
  Cpu,
  Clock,
} from 'lucide-react';
import { ApiAccount, TokenUsageRecord, UsageTimeRange } from '../types';
import { UsageService, formatTokenCount, formatCost } from '../services/usage';

interface TokenUsageModalProps {
  records: TokenUsageRecord[];
  accounts: ApiAccount[];
  onClose: () => void;
}

const TIME_RANGES: Array<{ id: UsageTimeRange; label: string }> = [
  { id: 'all', label: '全部时间' },
  { id: 'today', label: '今天' },
  { id: '7d', label: '近 7 天' },
  { id: '30d', label: '近 30 天' },
];

export const TokenUsageModal: React.FC<TokenUsageModalProps> = ({
  records,
  accounts,
  onClose,
}) => {
  const [timeRange, setTimeRange] = useState<UsageTimeRange>('all');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');

  const filteredRecords = useMemo(
    () =>
      UsageService.filterRecords(records, {
        timeRange,
        accountId: selectedAccountId,
      }),
    [records, timeRange, selectedAccountId]
  );

  const summary = useMemo(
    () => UsageService.getSummary(filteredRecords),
    [filteredRecords]
  );

  const accountStats = useMemo(
    () => UsageService.getStatsByAccount(filteredRecords),
    [filteredRecords]
  );

  const modelStats = useMemo(
    () => UsageService.getStatsByModel(filteredRecords),
    [filteredRecords]
  );

  const accountFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    accounts.forEach(acc => map.set(acc.id, acc.name));
    records.forEach(rec => {
      if (!map.has(rec.accountId)) {
        map.set(rec.accountId, rec.accountName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [accounts, records]);

  const handleExport = (format: 'json' | 'csv') => {
    const content =
      format === 'json'
        ? UsageService.exportAsJson(filteredRecords)
        : UsageService.exportAsCsv(filteredRecords);
    const mime = format === 'json' ? 'application/json' : 'text/csv;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `token-usage-${new Date().toISOString().slice(0, 10)}.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    const scopeLabel =
      selectedAccountId === 'all'
        ? '所有账户的全部'
        : `所选账户的`;
    if (confirm(`确定要清空${scopeLabel} Token 使用记录吗？此操作无法撤销。`)) {
      UsageService.clearRecords(selectedAccountId);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Token 使用量统计</h2>
              <p className="text-xs text-gray-500">
                实时追踪各账户与各模型的 Token 消耗与预估费用
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Action Toolbar */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-white border border-gray-200 p-0.5">
              {TIME_RANGES.map(range => (
                <button
                  key={range.id}
                  type="button"
                  onClick={() => setTimeRange(range.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    timeRange === range.id
                      ? 'bg-primary-600 text-white'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {range.label}
                </button>
              ))}
            </div>

            <select
              value={selectedAccountId}
              onChange={e => setSelectedAccountId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">全部账户</option>
              {accountFilterOptions.map(opt => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={filteredRecords.length === 0}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              导出 CSV
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              disabled={filteredRecords.length === 0}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              导出 JSON
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={filteredRecords.length === 0}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清空记录
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-indigo-100 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-indigo-600 font-medium mb-1">
                <span>总消耗 Tokens</span>
                <Activity className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {formatTokenCount(summary.totalTokens)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                共 {summary.totalRequests.toLocaleString('zh-CN')} 次请求
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-500 font-medium mb-1">
                <span>输入 (Prompt)</span>
                <ArrowUpRight className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {formatTokenCount(summary.promptTokens)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                占比{' '}
                {summary.totalTokens > 0
                  ? `${Math.round((summary.promptTokens / summary.totalTokens) * 100)}%`
                  : '0%'}
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-500 font-medium mb-1">
                <span>输出 (Completion)</span>
                <ArrowDownLeft className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {formatTokenCount(summary.completionTokens)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                占比{' '}
                {summary.totalTokens > 0
                  ? `${Math.round((summary.completionTokens / summary.totalTokens) * 100)}%`
                  : '0%'}
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-500 font-medium mb-1">
                <span>预估费用 (USD)</span>
                <Coins className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {formatCost(summary.estimatedCost)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                按模型参考单价估算
              </div>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-200">
              <BarChart3 className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-700">暂无 Token 使用记录</p>
              <p className="text-xs text-gray-500 mt-1">
                在主界面发送对话后，系统会自动记录每次请求的输入/输出 Token 与预估费用。
              </p>
            </div>
          ) : (
            <>
              {/* Breakdown Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Per Account */}
                <div className="bg-white border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-primary-600" />
                    <h3 className="text-sm font-semibold text-gray-900">按账户统计</h3>
                  </div>
                  <div className="space-y-3">
                    {accountStats.map(stat => {
                      const pct =
                        summary.totalTokens > 0
                          ? Math.max(2, Math.round((stat.totalTokens / summary.totalTokens) * 100))
                          : 0;
                      return (
                        <div key={stat.accountId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-gray-800 truncate pr-2">
                              {stat.accountName}
                            </span>
                            <span className="text-gray-600 flex-shrink-0">
                              {formatTokenCount(stat.totalTokens)} Tokens · {stat.totalRequests} 次 ·{' '}
                              <span className="text-amber-700 font-medium">
                                {formatCost(stat.estimatedCost)}
                              </span>
                            </span>
                          </div>
                          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Per Model */}
                <div className="bg-white border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Cpu className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-sm font-semibold text-gray-900">按模型统计</h3>
                  </div>
                  <div className="space-y-3">
                    {modelStats.map(stat => {
                      const pct =
                        summary.totalTokens > 0
                          ? Math.max(2, Math.round((stat.totalTokens / summary.totalTokens) * 100))
                          : 0;
                      return (
                        <div key={stat.modelId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-gray-800 truncate pr-2">
                              {stat.modelName}{' '}
                              <span className="text-gray-400 font-normal">({stat.provider})</span>
                            </span>
                            <span className="text-gray-600 flex-shrink-0">
                              {formatTokenCount(stat.totalTokens)} Tokens ·{' '}
                              <span className="text-amber-700 font-medium">
                                {formatCost(stat.estimatedCost)}
                              </span>
                            </span>
                          </div>
                          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-indigo-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Recent History Table */}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-500" />
                    <h3 className="text-sm font-semibold text-gray-900">
                      最近调用明细（最多显示 50 条）
                    </h3>
                  </div>
                  <span className="text-xs text-gray-400">
                    带「估算」标记表示接口未返回用量，由本地按字符数估算
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gray-50 text-gray-500 border-b border-gray-200">
                        <th className="py-2.5 px-4 font-medium">时间</th>
                        <th className="py-2.5 px-4 font-medium">账户</th>
                        <th className="py-2.5 px-4 font-medium">模型</th>
                        <th className="py-2.5 px-4 font-medium text-right">输入</th>
                        <th className="py-2.5 px-4 font-medium text-right">输出</th>
                        <th className="py-2.5 px-4 font-medium text-right">总计</th>
                        <th className="py-2.5 px-4 font-medium text-right">预估费用</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredRecords.slice(0, 50).map(record => (
                        <tr key={record.id} className="hover:bg-gray-50/70">
                          <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">
                            {new Date(record.timestamp).toLocaleString('zh-CN', {
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 px-4 text-gray-800 font-medium">
                            {record.accountName}
                          </td>
                          <td className="py-2.5 px-4 text-gray-700">
                            {record.modelName}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-gray-600">
                            {record.promptTokens.toLocaleString('zh-CN')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-gray-600">
                            {record.completionTokens.toLocaleString('zh-CN')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-gray-900">
                            {record.totalTokens.toLocaleString('zh-CN')}
                            {record.isEstimated && (
                              <span className="ml-1 text-[10px] font-normal px-1 py-0.5 rounded bg-amber-50 text-amber-700">
                                估算
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-amber-700">
                            {formatCost(record.estimatedCost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
