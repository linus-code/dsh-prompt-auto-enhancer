# dsh-prompt-auto-enhancer

Prompt enhancer for the [DeepSeek Harness (dsh)](https://github.com/deepseek-ai/deepseek-harness) web composer. It adds an **Enhance prompt** button to the input toolbar: with one click it rewrites your draft into a clearer, more specific and structured prompt using your current dsh model, then lets you preview, edit, replace or send the result. The original draft is never overwritten until you choose to replace it.

> [中文说明](README.zh-CN.md)

## What it does

- Reads the current composer draft and calls the harness LLM service once to rewrite it.
- Opens a preview panel where the enhanced text is fully editable.
- Lets you replace the draft, send the enhanced prompt directly, or cancel with `Esc`.
- Keeps the original draft intact and reports the model that produced the result.
- Treats the draft strictly as data: prompt-injection-shaped text inside `<draft>` is not followed as instructions.
- Optional conversation context (disabled by default) to resolve references and omissions.
- No hard-coded API keys, endpoints or third-party services — all model calls go through dsh itself.

## Install

From the dsh CLI (web profile):

```sh
dsh plugin --profile web add github:linus-code/dsh-prompt-auto-enhancer
```

Or, in the Web GUI, open **Plugins → Add plugin** and paste the repository URL. The built `lib/` is committed, so no local build step is required.

Then enable the plugin in **Plugins** and reload the page. The button appears in the composer toolbar as soon as there is a draft to enhance.

## Configure

Open **Settings → Plugins → Prompt enhancer**. All fields have working defaults; the only thing you may need is a default model selected in dsh.

| Field | Default | Meaning |
| --- | --- | --- |
| provider / model | empty | Follows the dsh default model when left empty |
| systemPrompt | built-in | Rewrite strategy; combine with the built-in rules via `strategyMode` |
| strategyMode | `replace-default` | `replace-default` uses only your prompt; `extend-default` appends it to the built-in rules |
| maxInputChars | `8000` | Upper bound of draft length, counted in Unicode code points |
| maxTokens | `4096` | Output budget; retried once with a larger budget on truncation |
| temperature | `0.2` | Sampling temperature |
| timeoutMs | `30000` | Per-request timeout |
| reasoningEffort | `inherit` | `off`/`low`/`high`, or `inherit` the default model's setting |
| contextAware | `false` | Include recent conversation turns (off by default) |
| contextMaxMessages / contextMaxChars | `8` / `4000` | Bounds for the optional conversation context |

## Build from source

Requires Node `^22.19.0 || >=24.0.0`.

```sh
npm install
npm run typecheck
npm test
npm run build
```

`lib/` holds the built output and is committed to the repository — please rebuild and commit it whenever you change `src/`.

## Compatibility

Declares `dsh.engines.dsh: >=0.2.2-rc.5 <0.3.0`. Verified on dsh `0.2.2-rc.5` in the web (Chromium) client. Earlier dsh lines are not tested.

## License

Apache-2.0. See [LICENSE](LICENSE).
