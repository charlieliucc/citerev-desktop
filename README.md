# CiteRev Desktop

Windows 与 macOS 使用同一套 Electron 壳，功能来自独立仓库 [citerev-web](https://github.com/charlieliucc/citerev-web)。`src/` 负责本地资源加载、菜单、JSON 规则保存和报告 PDF 导出。检查、文档解析、审阅、查验与报告页面均来自共同源。

## 仓库与历史版本

- 产品官网：[`citerev`](https://charlieliucc.github.io/citerev/)
- 后续桌面版本：本仓库 [Releases](https://github.com/charlieliucc/citerev-desktop/releases)
- 拆分前的提交、标签及安装包继续保留在 [`citerev`](https://github.com/charlieliucc/citerev)，历史下载见 [原 Releases](https://github.com/charlieliucc/citerev/releases)。

本仓库仅提交源码、必要资源、测试和构建配置，`out/`、`dist/`、`node_modules/` 及安装包不纳入 Git。

## 开发与同步

```bash
npm ci
npm start
```

默认共同源位于相邻的 `../citerev-web`。开发启动时自动同步；没有该目录时使用本仓库的资源快照。也可指定来源：

```bash
npm run sync:web -- --source /path/to/citerev-web
npm run verify:web
```

`web/` 是生成的、纳入版本控制的资源快照，修改应先在 `citerev-web` 完成，再同步。`web-source.json` 记录共同源提交、未提交文件及各资源的 SHA-256；打包前核对快照完整性。共同源无需联网运行，PDF.js、DOCX 渲染器和引用解析依赖都随应用打包。

## 功能与数据

- 导入 `.docx`、带文本层的 `.pdf`，或粘贴全文；功能切换沿用当前文档。
- 全文/格式检查复用 Web 当前引擎，支持原文批注定位、搜索和独立的「跳转到参考文献」按钮。
- DOCX 保留可渲染的版式，渲染分页和原文件推测页码分别显示；与 Microsoft Word 的分页可能不同。PDF 保留物理页码、可识别格式和来源区域；扫描件不执行 OCR。
- 真伪检查需主动点击开始，查询 Crossref / OpenAlex 并比较公开元数据。暂停在当前条目的请求完成后生效，继续后处理后续条目。
- 一键分析可取消「包括公开来源核验」，只生成本地报告；PDF 导出使用系统保存对话框。
- 审查修改保存在窗口内存中，只有点击「保存审查结果」才写入本机。下次导入内容相同的 Word / PDF，可恢复上次手动保存的判断、备注、纠正记录、结果和检查选项。原文件不回写、不额外保存为项目副本。

## 本地审查结果与批量检查

- 顶部与原生「文件」菜单提供「保存审查结果」（`Cmd/Ctrl+S`）。检查、标记问题、填写备注、切换页面、导入论文和退出都不会自动保存。保存直接记录当前结果，不触发额外检查。
- 记录位于 Electron 用户数据目录的 `review-results/`，按原文件 SHA-256 识别；改名或移动同一文件仍可恢复，同名文件内容不同则独立处理。再次导入时只恢复上次明确保存的记录，未保存修改不会代替该记录。
- 原有 `.citerev` 本地数据保留不动。导入对应论文时可只读恢复旧记录，点击保存后转换为精简的审查结果，不迁移原文件副本。不再提供项目列表或项目导入/导出界面。
- 跟踪当前导入文件的内容变化，仅提示重新导入，不自动检查或保存。恢复的规则只作用于当前窗口，不覆盖已安装的同 ID 规则文件。
- 「批量检查」支持在导入框多选 Word / PDF，也支持一次拖入多篇。独立引擎逐篇处理，不替换当前审阅文档。批量结果同样需要点击单篇「保存结果」或「保存全部结果」才会写入本机；暂停在当前文件结束后生效，停止取消当前任务，继续跳过已完成文件。
- 每个原文件最多 64 MB，每批最多 200 个文件。当前列表仅在本次运行中保留；原有报告导出沿用各功能页面的入口，公开来源核验仍需用户主动开始。

公开仓库提供快照同步测试。文档样本、审阅记录和相关回归测试仅保留在本地。以下窗口验证命令需要本地测试套件。`CITEREV_REVIEW_SMOKE_TEST=1 npm run test:desktop` 验证只在点击时保存、跨窗口恢复、同名改稿隔离、导入框多选和多文件拖放。

## 自定义 JSON 规则

独立「设置」页提供规则选择、导入、启用、导出与删除，并有模板和编写指南。导入会校验、保存并启用规则；同 ID 更新需确认。规则选择立即影响全文检查、格式检查及后续报告；规则变更会使已有报告失效。导入两种声明式规则，不执行 JavaScript。

APA 参数覆盖示例：

```json
{
  "schemaVersion": 1,
  "id": "journal-apa",
  "name": "期刊 APA 变体",
  "baseStyle": "apa7",
  "config": { "etAlThreshold": 4, "headingKeywords": ["参考文献", "References"] }
}
```

独立作者—年份规则示例：

```json
{
  "schemaVersion": 1,
  "id": "doi-required",
  "name": "要求 DOI 的作者年份规则",
  "ruleType": "independent",
  "config": { "referenceOrder": "appearance" },
  "rules": {
    "reference": [{
      "id": "doi",
      "pattern": "https://doi\\.org/10\\.",
      "condition": "mustMatch",
      "severity": "warn",
      "label": "DOI",
      "message": "请核对 DOI 是否缺失。"
    }]
  }
}
```

独立规则支持 `reference`、`inTextStructural`、`inTextStyle` 三组正则检查，以及 `author-year`、`year-author`、`appearance` 排序。条件为 `mustMatch` / `mustNotMatch`，正则标志仅支持不重复的 `i m s u`，严重程度为 `bad` / `warn`。完整可用字段见 [`web/rule-profile.js`](web/rule-profile.js)。任意 CSL、数字编号和脚注体系未实现。

每份规则最多 256 KB、120 个检查项，每个正则最多 2000 字符。独立正则在 Worker 内执行，超过 2 秒会终止并显示错误。损坏规则无法激活，保留内置 APA 7 回退。

## 检查与构建

```bash
npm test                    # 运行当前检出的测试，公开版包含快照同步测试
npm run test:desktop        # 仅限本地测试套件，隔离用户数据目录
npm run make:win            # Windows x64
npm run make:mac:arm64      # macOS arm64
npm run make:mac:x64        # macOS x64
```

应用和安装包图标来自共同源 `web/logo.png`，原生资源为 `assets/icon.icns`、含 7 个尺寸的 `assets/icon.ico` 及窗口/Dock 使用的 PNG。在 macOS 更新 logo 后运行 `npm run icons` 重新生成，并将原生图标纳入版本控制。

构建产物位于 `out/make/`；Windows 输出 ZIP 和 Squirrel 安装程序，macOS 输出 ZIP 和 DMG。设置 `CITEREV_WINDOWS_ZIP_ONLY=1` 可跳过 Squirrel，只生成 Windows ZIP。`.github/workflows/desktop-build.yml` 在推送及拉取请求时检查源码，手动触发时构建并保存产物。推送与 package.json 版本匹配的 vX.Y.Z 标签会构建并校验三份文件，再使用 releases/X.Y.Z.md 创建 GitHub Release。普通分支推送不会发布安装包。macOS 上为 x64 打包不等于已在 Intel Mac 上验证运行。

位于 iCloud / 文件提供器同步目录时，可设置 `CITEREV_DESKTOP_OUT_DIR=/private/tmp/citerev-desktop-build` 在非同步位置构建，避免 Finder 扩展属性破坏签名校验。

Electron 运行时使用独立的持久缓存：macOS 为 `~/Library/Caches/citerev-desktop/electron`，Windows 为 `%LOCALAPPDATA%/citerev-desktop/electron`，Linux 为 `$XDG_CACHE_HOME/citerev-desktop/electron`（默认 `~/.cache`）。可通过 `CITEREV_ELECTRON_CACHE_DIR` 指定其他目录。缓存文件按 Electron 版本、系统和架构命名，每次使用前按已安装 `electron/checksums.json` 的官方 SHA-256 校验。

首次构建会从系统 Electron 缓存中查找并迁移匹配的 ZIP，包括不同下载地址生成的子目录；没有可用 ZIP 时才下载并保存。后续构建直接使用校验通过的缓存，不需要联网下载运行时或校验清单。升级 Electron 运行时或增加未缓存的平台时仍需首次下载；仅更新 CiteRev 应用版本不会触发下载。保留该缓存目录即可，`npm ci`、清理 `out/` 或改变下载镜像都不会删除它。

默认 macOS 构建使用 ad hoc 签名以验证包完整性，不配置发行证书和公证。macOS 正式签名可设置 `APPLE_SIGN_IDENTITY`，公证使用 `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID`。Windows 签名使用 `WINDOWS_CERTIFICATE_FILE`、`WINDOWS_CERTIFICATE_PASSWORD`。不要将这些值写入仓库。

## 许可

项目代码采用 [MIT](LICENSE) 许可证。第三方组件保留原许可证，详见应用的关于页面与 `web/vendor/`。
