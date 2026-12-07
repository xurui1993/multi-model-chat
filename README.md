# 多模型 AI 对话工作台（Multi-Model Chat 中文增强版）

基于开源项目 [seehiong/multi-model-chat](https://github.com/seehiong/multi-model-chat) 二次开发，完成全界面简体中文汉化，并新增 **多账户快速切换** 与 **Token 使用量实时统计看板**。

## 界面预览

![Multi-Model Chat Screenshot](multi-model-chat-compare.png)

## 核心特性

- **全面简体中文汉化**：从模型说明、对话界面、输入框提示到系统设置与错误提示全部完成自然流畅的中文适配。
- **多账户管理与一键切换**：
  - 支持在「设置 → 账户管理」中添加、编辑、删除多个 API 账户（支持 OpenRouter、OpenAI、DeepSeek 及自定义 OpenAI 兼容接口）。
  - 顶部导航栏内置账户快速切换下拉菜单，实时显示密钥配置状态与各账户累计 Token 消耗，支持一键切换。
  - 自动兼容迁移旧版单 API Key 配置，数据保存在浏览器本地 `localStorage`。
- **Token 使用量查看与费用估算**：
  - 每条模型回复底部实时展示本次请求的输入（Prompt）、输出（Completion）、总计 Tokens 与预估费用（若接口未返回用量，则自动按中英文字符精确估算并标记「估算」）。
  - 顶部导航栏提供「Token 用量」统计入口，支持按时间范围（全部 / 今天 / 近 7 天 / 近 30 天）与按账户筛选。
  - 提供按账户分布、按模型分布可视化占比条、最近 50 条调用明细表，支持导出 CSV / JSON 与清空记录。
- **多模型并行对比**：一次提问可同时向最多 5 个云端或本地模型（如 Ollama）发送请求并排对比回复。
- **纯前端离线可用**：支持 `npm run build:single` 打包为单个离线 HTML 文件，双击即可在浏览器运行。

## 技术栈

- **前端框架**：React 18 + TypeScript + Vite
- **样式方案**：Tailwind CSS + Lucide React 图标
- **Markdown 渲染**：`react-markdown` + `react-syntax-highlighter`

## 快速开始

### 环境要求

- Node.js v18+
- npm / pnpm / yarn

### 安装与运行

```bash
git clone https://github.com/xurui1993/multi-model-chat.git
cd multi-model-chat
npm install
npm run dev
```

### 构建生产版本

```bash
# 标准静态构建（输出至 dist/）
npm run build

# 单文件离线 HTML 构建（输出至 dist/index.html，可直接双击打开）
npm run build:single
```

## 使用指南

1. 点击右上角账户下拉菜单 → **添加或管理账户**（或点击 **设置 → 账户管理**）。
2. 选择提供商预设（OpenRouter / OpenAI / DeepSeek / 自定义兼容接口），填写 API Key 并保存。
3. 可添加多个账户（如个人/工作/不同中转站），在顶部导航栏随时一键切换。
4. 在主界面勾选 1~5 个需要对比的模型，输入问题即可同时获取回答并查看每条回复的 Token 消耗。
5. 点击顶部 **Token 用量** 按钮，查看各账户、各模型的详细消耗统计与预估费用，并可导出 CSV / JSON 报表。

## 致谢与开源协议

本项目基于 [seehiong/multi-model-chat](https://github.com/seehiong/multi-model-chat) 进行汉化与功能扩展，沿用原项目 [MIT License](LICENSE)。