# dsh-prompt-auto-enhancer

[DeepSeek Harness（dsh）](https://github.com/deepseek-ai/deepseek-harness) 网页版输入框的提示词增强插件。它在输入工具栏加入一个「增强提示词」按钮：点击后用当前 dsh 模型把草稿改写成更清晰、具体、结构化的提示词，你可以在预览面板里编辑、替换、直接发送或取消。原草稿在你确认替换前始终保留。

> [English](README.md)

## 功能

- 读取输入框草稿，调用 harness 的 LLM 服务做一次改写。
- 打开预览面板，增强后的文本可自由编辑。
- 支持替换原草稿、直接发送增强结果、按 `Esc` 取消。
- 保留原草稿，并显示生成结果所用的模型。
- 草稿严格当作数据处理：`<draft>` 内形似指令的文字不会被当作命令执行。
- 可选的会话上下文（默认关闭），用于消解指代与省略。
- 不硬编码任何密钥、地址或第三方服务——所有模型调用都经过 dsh 本身。

## 安装

在 dsh CLI（web profile）中：

```sh
dsh plugin --profile web add github:linus-code/dsh-prompt-auto-enhancer
```

也可以在网页 **插件 → 添加插件** 中粘贴仓库地址。构建产物 `lib/` 已提交，无需本地构建。

安装后在 **插件** 里启用，刷新页面即可；草稿非空时按钮会出现在输入工具栏。

## 配置

在 **设置 → 插件 → 提示词增强** 中调整。所有字段都有可用默认值，通常只需在 dsh 中选好默认模型。

| 字段 | 默认值 | 含义 |
| --- | --- | --- |
| provider / model | 空 | 留空时跟随 dsh 默认模型 |
| systemPrompt | 内置 | 改写策略；用 `strategyMode` 决定与内置规则的组合方式 |
| strategyMode | `replace-default` | `replace-default` 只用你的提示词；`extend-default` 追加到内置规则之后 |
| maxInputChars | `8000` | 草稿长度上限，按 Unicode 码点计数 |
| maxTokens | `4096` | 输出预算；被截断时自动用更大预算重试一次 |
| temperature | `0.2` | 采样温度 |
| timeoutMs | `30000` | 单次请求超时 |
| reasoningEffort | `inherit` | `off`/`low`/`high`，或 `inherit` 跟随默认模型 |
| contextAware | `false` | 是否带入最近会话上下文（默认关闭） |
| contextMaxMessages / contextMaxChars | `8` / `4000` | 可选会话上下文的条数与字数上限 |

## 从源码构建

需要 Node `^22.19.0 || >=24.0.0`。

```sh
npm install
npm run typecheck
npm test
npm run build
```

`lib/` 是构建产物并已提交到仓库——改动 `src/` 后请重新构建并提交。

## 兼容性

声明 `dsh.engines.dsh: >=0.2.2-rc.5 <0.3.0`。已在 dsh `0.2.2-rc.5` 的 web（Chromium）客户端实测；更早版本未测试。

## 许可

Apache-2.0，见 [LICENSE](LICENSE)。
