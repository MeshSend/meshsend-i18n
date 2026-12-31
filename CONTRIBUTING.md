# Translation guide

## Entry schema

Each entry in `messages` has:

```json
{
  "android.common_item_count": {
    "zh-CN": "{count} 项",
    "en": "{count} items",
    "zh-TW": "{count} 項",
    "targets": {
      "android": [
        {
          "key": "common_item_count",
          "kind": "string"
        }
      ],
      "dotnet": [
        {
          "key": "Send_QueuePanelCount"
        }
      ],
      "ios": [
        {
          "key": "share.item_count"
        }
      ],
      "macos": [
        {
          "key": "share.item_count"
        }
      ]
    },
    "args": [
      {
        "name": "count",
        "type": "int"
      }
    ]
  }
}
```

- Targets omitted from an entry do not receive that string.
- Include `zh-TW` for iOS, macOS, Android, .NET and their associated Info targets. Mobile plural entries may use either a string or an `{"other": "..."}` object; the generator emits `values-zh-rTW/strings.xml` and `zh-Hant` entries inside String Catalogs.
- `args` is optional and reserved for shared parameterized entries. When present, locale text uses named placeholders (`{count}`, `{target}`, ...); `generate.mjs` converts them to platform syntax (`%1$lld`/`%1$@` for iOS, `%1$d`/`%1$s` for Android, `{0}` for .NET, `{name}` for Web). Entries without `args` keep their original platform-native placeholders/text verbatim.
- Plural entries store either strings (Chinese often uses only `other` in Android plurals) or `{ "one": "...", "other": "..." }` for English.
- Target-specific wording that must not be shared (system terms, platform-only features, singular/batch differences) has its own message rather than being merged by Chinese text.

## Rules

1. **Chinese source policy**: normal copy follows iOS Chinese when the same object is described; platform-specific terms/features stay separate. Privacy notice text on iOS/Android is copied verbatim from the iOS baseline (see below).
2. **Privacy**: iOS and Android privacy strings must remain identical in `zh-CN`, `en`, and `zh-TW` (checked by `scripts/check.mjs`). Privacy notice version stays `1` until a later dedicated privacy review. Do not change privacy claims in this catalog without product approval. Privacy row icons and order are defined only in `privacy-icons.json`; both views must consume the generated `PrivacyNoticeIcons` files instead of hardcoding local lists.
3. **Traditional Chinese (mobile)**: `zh-TW` must be authored directly in natural Traditional Chinese using Taiwan UI habits and professional terminology; do not mechanically convert Simplified Chinese. Keep standard Taiwan terms (e.g. 主通行碼 (PSK), 中繼, 伺服器, 裝置, 連線, 區域網路, 本機網路, 行動網路, 檔案, 資料夾, 相簿/照片, 逾時, QR Code, 點選) and avoid Mainland usage (设置/网络/文件/默认/端口/地址/日志/保存/账号/登录/二维码 etc.). Preserve placeholders and UI length; only the native language label `简体中文` intentionally stays Simplified. iOS uses locale code `zh-Hant`; Android uses `values-zh-rTW`.
4. **Adding or changing copy**: edit `messages.json` (or add an entry with a new stable id and targets), then run `node scripts/check.mjs` and regenerate the affected targets in their consumer repositories. Never hand-edit generated resource values without mirroring them in the catalog; the check will report drift.
5. **No auto-merging by identical Chinese alone**: the same Chinese text can mean different things (`关闭` = Close/Off; `拒绝` = Decline/Rejected; `局域网` = LAN/Local Network; `临时指定` = action vs badge). Add separate message ids for different meanings.
6. **English**: US spelling and concise UI wording; screen/format-specific exceptions (Photos/gallery, Keychain/Keystore, LAN/Local Network, singular/plural record(s)) are separate messages only when semantically required. English is reviewer-owned and does not need product wording review.
7. **Placeholders**: preserve every placeholder and its order/meaning. Use `args` when one shared message must be rendered by multiple platform placeholder syntaxes. `%%`/literal `%` handling for printf platforms must remain intact.
8. **Paused targets**: do not add `desktop-tauri` or `server-cf` entries or generate/modify their resources in this phase.
9. **Generated artefacts**: `Localizable.xcstrings` comments, extractionState, variants, non-managed records and stale auto-extracted entries are preserved by the generator; Android comments/order are preserved from the current XML; .NET `Strings.resx` / `Strings.en.resx` / `Strings.Designer.cs` are kept in sync; privacy icon constants are generated for iOS and Android; Android generates `values/strings.xml`, `values-en/strings.xml`, and `values-zh-rTW/strings.xml`.

## Terminology glossary (concise)

- 主口令 (PSK) / passphrase (PSK); never “master passphrase” or “master key”.
- 中继 / relay; 中继节点 / relay node; 仅中继 / Relay only; 临时指定 (action) / Pin temporarily; 临时指定 (badge) / Pinned; 取消指定 / Unpin.
- 仅直连 / Direct only; 自动 / Auto; 恢复自动 / Back to Auto; 局域网直连 / LAN direct; 局域网 / LAN; 系统权限名 / Local Network.
- 快速保存策略 / Quick save policy; 关闭 / Off; 仅收藏 / Favorites only; 自动存储 / Auto-save.
- 运行日志 / Diagnostic logs; 清空日志 / Clear logs.
- 配对码 / pairing code; 授权过期 / Authorization expired; 设备授权 / device authorization.
- 清除主口令 / Clear passphrase; 生成主口令 / Generate random 128-bit strong passphrase.
- 拒绝 (request action) / Decline; 已拒绝/被拒绝 (state/error) / Rejected or Declined according to context.
- 相册保存: iOS Save to Photos / Photos; Android Save to gallery / gallery (platform-specific terms, not a translation inconsistency).
- zh-TW mobile: 主通行碼 (PSK); 中繼/中繼節點; 僅中繼; 暫時指定/已指定/取消指定; 區域網路; 本機網路權限; 行動網路; 快速儲存策略; 僅限最愛; 自動儲存; 診斷日誌; 最愛/移除最愛; 相簿 (Android) / 「照片」 (iOS); QR Code.
