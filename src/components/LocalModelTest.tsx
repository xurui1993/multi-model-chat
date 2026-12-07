import React, { useState } from 'react';
import { SettingsService } from '../services/settings';
import { ApiService } from '../services/api';

export const LocalModelTest: React.FC = () => {
  const [testMessage, setTestMessage] = useState('你好，请简要介绍一下你自己。');
  const [results, setResults] = useState<string[]>([]);
  const [isTesting, setIsTesting] = useState(false);

  const testLocalModels = async () => {
    setIsTesting(true);
    setResults([]);

    const settings = SettingsService.getSettings();
    const enabledModels = settings.localModels.filter(model => model.isEnabled);

    if (enabledModels.length === 0) {
      setResults(['未检测到已启用的本地模型，请先在下方启用至少一个本地模型。']);
      setIsTesting(false);
      return;
    }

    try {
      const responses = await ApiService.queryLocalModels(testMessage, enabledModels);

      const resultMessages = responses.map(response => {
        if (response.error) {
          return `${response.model}：失败 - ${response.error}`;
        } else {
          return `${response.model}：${response.content.substring(0, 100)}...`;
        }
      });

      setResults(resultMessages);
    } catch (error) {
      setResults([`测试失败：${error instanceof Error ? error.message : '未知错误'}`]);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
      <h3 className="text-base font-medium text-gray-900 mb-3">本地模型连通性测试</h3>

      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            测试消息
          </label>
          <input
            type="text"
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
            placeholder="输入一条测试消息"
          />
        </div>

        <button
          type="button"
          onClick={testLocalModels}
          disabled={isTesting}
          className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
        >
          {isTesting ? '测试中...' : '测试已启用的本地模型'}
        </button>

        {results.length > 0 && (
          <div className="mt-3">
            <h4 className="text-sm font-medium text-gray-900 mb-2">测试结果：</h4>
            <div className="space-y-2">
              {results.map((result, index) => (
                <div key={index} className="text-sm p-2.5 bg-gray-50 border border-gray-100 rounded">
                  {result}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
