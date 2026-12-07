import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, UserCircle2, Plus, KeyRound, AlertCircle } from 'lucide-react';
import { ApiAccount, TokenUsageRecord } from '../types';
import { SettingsService, maskApiKey } from '../services/settings';
import { UsageService, formatTokenCount } from '../services/usage';
import { getProviderLabel } from '../config/models';

interface AccountSwitcherProps {
  accounts: ApiAccount[];
  activeAccountId: string;
  usageRecords: TokenUsageRecord[];
  onManageAccounts: () => void;
}

export const AccountSwitcher: React.FC<AccountSwitcherProps> = ({
  accounts,
  activeAccountId,
  usageRecords,
  onManageAccounts,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeAccount =
    accounts.find(acc => acc.id === activeAccountId) || accounts[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const accountUsageMap = React.useMemo(() => {
    const stats = UsageService.getStatsByAccount(usageRecords);
    const map = new Map<string, number>();
    stats.forEach(s => map.set(s.accountId, s.totalTokens));
    return map;
  }, [usageRecords]);

  const handleSelectAccount = (accountId: string) => {
    SettingsService.setActiveAccount(accountId);
    setIsOpen(false);
  };

  const hasKey = Boolean(activeAccount?.apiKey?.trim());

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors max-w-[220px]"
        title={`当前账户：${activeAccount?.name || '未设置'}`}
      >
        <span
          className={`w-2 h-2 rounded-full flex-shrink-0 ${
            hasKey ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
        />
        <UserCircle2 className="w-4 h-4 text-gray-500 flex-shrink-0" />
        <span className="font-medium text-gray-800 truncate">
          {activeAccount?.name || '默认账户'}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-gray-400 flex-shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
          <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              切换 API 账户 ({accounts.length})
            </span>
            <span className="text-xs text-gray-400">点击即刻切换</span>
          </div>

          <div className="max-h-72 overflow-y-auto py-1">
            {accounts.map(account => {
              const isActive = account.id === activeAccount?.id;
              const configured = Boolean(account.apiKey?.trim());
              const usedTokens = accountUsageMap.get(account.id) || 0;

              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => handleSelectAccount(account.id)}
                  className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors ${
                    isActive
                      ? 'bg-primary-50/80'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="mt-0.5 flex-shrink-0">
                    {isActive ? (
                      <div className="w-4 h-4 rounded-full bg-primary-600 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-gray-300 bg-white" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-gray-900 truncate">
                        {account.name}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 flex-shrink-0">
                        {getProviderLabel(account.provider)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-1 text-xs">
                      <span
                        className={`flex items-center gap-1 ${
                          configured ? 'text-gray-500' : 'text-amber-600'
                        }`}
                      >
                        {configured ? (
                          <KeyRound className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <AlertCircle className="w-3 h-3 text-amber-500" />
                        )}
                        <span className="font-mono text-[11px]">
                          {maskApiKey(account.apiKey)}
                        </span>
                      </span>

                      <span className="text-[11px] text-gray-400">
                        已用 {formatTokenCount(usedTokens)}
                      </span>
                    </div>

                    {account.note && (
                      <p className="text-[11px] text-gray-400 truncate mt-0.5">
                        {account.note}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-gray-100 pt-1.5 px-2">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onManageAccounts();
              }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-primary-700 hover:bg-primary-50 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              添加或管理账户
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
