# MeshSend i18n

MeshSend 各端共用的翻译词库、多语言资源生成器和校验工具。

Shared translations and resource tooling for MeshSend clients and relay servers.

## 参与翻译

使用 Node.js 22，无需安装 npm 依赖。在 [messages.json](messages.json) 中按文案 ID 查找条目，修改对应语言，保留占位符和目标映射。在翻译仓根目录运行：

```sh
node scripts/check.mjs
node --test
```

这两条命令可以独立运行。提交 PR 时，GitHub Actions 会执行相同的检查。翻译规则、参数示例和术语表见 [贡献指南](CONTRIBUTING.md)。

| 文件 | 用途 |
| --- | --- |
| [messages.json](messages.json) | 简体中文、英文、繁体中文及各端资源键映射 |
| [privacy-icons.json](privacy-icons.json) | 隐私说明的条目顺序和图标 |
| [text-category-icons.json](text-category-icons.json) | 文本分类图标 |
| [send-device-icon.json](send-device-icon.json) | 发送设备图标的矢量路径 |

## 在中继仓中使用

以下示例沿用生成器当前的目录结构。首次接入时，在中继仓根目录执行以下命令，确保 `localization/` 路径可用。

```sh
git submodule add https://github.com/MeshSend/meshsend-i18n.git localization
node localization/scripts/generate.mjs --root . --target go,web
node localization/scripts/check.mjs --root . --target go,web
```

`--root` 指向使用翻译的项目根目录，按当前工作目录解析。脚本始终从自己所在的翻译仓读取词库。生成命令会更新目标文件，校验命令只读，发现资源缺失或过期时返回非零退出码。CI 应在自动生成或构建前运行校验。

| 目标 | 相对于中继仓根目录的输出路径 |
| --- | --- |
| `go` | `server/relay-go/internal/i18n/catalog.json` |
| `web` | `apps/web-admin/src/i18n/locales/` |

## 固定和升级版本

克隆中继仓时使用 `git clone --recurse-submodules`。切换分支后和 CI 检出后运行：

```sh
git submodule update --init --recursive
```

升级翻译时，在中继仓根目录检出选定的翻译提交，再生成和校验资源。

```sh
git -C localization fetch origin
git -C localization checkout --detach <commit-sha>
node localization/scripts/generate.mjs --root . --target go,web
node localization/scripts/check.mjs --root . --target go,web
git add localization server/relay-go/internal/i18n/catalog.json apps/web-admin/src/i18n/locales
git diff --cached --stat
```

确认项目构建通过后，将子模块引用和生成文件放进同一个 PR。其他仓库继续使用各自记录的提交。
