import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const catalogRoot = path.resolve(here, '..');
export const catalogPath = path.join(catalogRoot, 'messages.json');
export const privacyIconsPath = path.join(catalogRoot, 'privacy-icons.json');
export const textCategoryIconsPath = path.join(catalogRoot, 'text-category-icons.json');
export const activeTargets = ['ios', 'android', 'dotnet', 'web', 'go', 'macos'];
export const targetNames = [...activeTargets, 'iosInfo', 'iosWidgetInfo', 'macosInfo'];
export const mobileTargets = ['ios', 'android', 'iosInfo', 'iosWidgetInfo'];
export const zhTwRequiredTargets = [...mobileTargets, 'dotnet', 'macos', 'macosInfo'];
// Locale aliases: zh-TW (Taiwan/HK/MO) resolves to the zh-Hant satellite resources.
export const baseLocales = ['zh-CN', 'en'];
export const mobileLocales = ['zh-CN', 'en', 'zh-TW'];
export const localeAliases = {
  'zh-CN': 'zh-Hans',
  en: 'en',
  'zh-TW': 'zh-Hant',
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
};
export const iosLocaleIds = { 'zh-CN': 'zh-Hans', en: 'en', 'zh-TW': 'zh-Hant' };
export const androidLocaleDirs = { 'zh-CN': 'values', en: 'values-en', 'zh-TW': 'values-zh-rTW' };
export const privacyThemes = ['account', 'no_servers', 'trusted_peer', 'open_relay', 'e2ee', 'relay_metadata', 'no_tracking', 'local_storage'];

export function loadPrivacyIcons() {
  return JSON.parse(fs.readFileSync(privacyIconsPath, 'utf8'));
}

export function loadTextCategoryIcons() {
  return JSON.parse(fs.readFileSync(textCategoryIconsPath, 'utf8'));
}

export function categoryPascal(id) {
  return id.replace(/(^|_)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
}

export function privacySwiftProperty(theme) {
  return theme.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

export function validatePrivacyIcons(catalog) {
  const errors = [];
  let icons;
  try {
    icons = loadPrivacyIcons();
  } catch (err) {
    return [`privacy-icons.json: ${err.message}`];
  }
  if (!Array.isArray(icons)) return ['privacy-icons.json must be an array'];
  const themes = icons.map((item) => item?.theme);
  if (themes.length !== privacyThemes.length || themes.some((theme, i) => theme !== privacyThemes[i])) {
    errors.push(`privacy-icons.json themes must be exactly: ${privacyThemes.join(', ')}`);
  }
  const iosSymbols = new Set();
  const androidIcons = new Set();
  for (const item of icons) {
    if (!item || typeof item !== 'object') {
      errors.push('privacy-icons.json entries must be objects');
      continue;
    }
    if (typeof item.theme !== 'string' || !privacyThemes.includes(item.theme)) {
      errors.push(`privacy-icons.json invalid theme: ${JSON.stringify(item.theme)}`);
    }
    if (typeof item.iosSymbol !== 'string' || !item.iosSymbol.trim()) {
      errors.push(`privacy-icons.json ${item.theme}: missing iosSymbol`);
    } else if (iosSymbols.has(item.iosSymbol)) {
      errors.push(`privacy-icons.json duplicate iosSymbol: ${item.iosSymbol}`);
    } else {
      iosSymbols.add(item.iosSymbol);
    }
    if (typeof item.androidIcon !== 'string' || !/^[A-Z][A-Za-z0-9]*$/.test(item.androidIcon)) {
      errors.push(`privacy-icons.json ${item.theme}: invalid androidIcon`);
    } else if (androidIcons.has(item.androidIcon)) {
      errors.push(`privacy-icons.json duplicate androidIcon: ${item.androidIcon}`);
    } else {
      androidIcons.add(item.androidIcon);
    }
    if (catalog && privacyThemes.includes(item.theme)) {
      for (const suffix of ['title', 'detail']) {
        const id = `privacy.item.${item.theme}.${suffix}`;
        if (!catalog.messages?.[id]) errors.push(`privacy-icons.json ${item.theme}: missing catalog message ${id}`);
      }
    }
  }
  return errors;
}

export function loadCatalog() {
  return JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
}

function need(condition, message) {
  if (!condition) throw new Error(message);
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Convert canonical named placeholders ({name}) into target syntax. */
export function formatForTarget(text, target, args) {
  if (!args || args.length === 0) return text;
  const byName = new Map(args.map((a, i) => [a.name, { ...a, index: i }]));
  for (const m of text.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)) {
    need(byName.has(m[1]), `unknown placeholder {${m[1]}}`);
  }
  if (target === 'ios' || target === 'android') return formatPrintfTarget(text, target, byName);
  if (target === 'dotnet') {
    return text.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, name) => `{${byName.get(name).index}}`);
  }
  if (target === 'web') return text;
  throw new Error(`Placeholders are not supported for target ${target}`);
}

function formatPrintfTarget(text, target, byName) {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)) {
    const arg = byName.get(m[1]);
    out += text.slice(last, m.index).replace(/%/g, '%%');
    out += target === 'ios'
      ? (arg.type === 'int' ? `%${arg.index + 1}$lld` : `%${arg.index + 1}$@`)
      : (arg.type === 'int' ? `%${arg.index + 1}$d` : `%${arg.index + 1}$s`);
    last = m.index + m[0].length;
  }
  return out + text.slice(last).replace(/%/g, '%%');
}

export function localized(msg, locale, target) {
  const value = msg[locale];
  need(value !== undefined, `missing locale ${locale} for message`);
  if (typeof value === 'string') return formatForTarget(value, target, msg.args);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [quantity, form] of Object.entries(value)) {
      out[quantity] = formatForTarget(form, target, msg.args);
    }
    return out;
  }
  throw new Error(`unsupported locale value for ${locale}`);
}

/** Index all target descriptors: platform -> key -> { messageId, message, desc }[] */
export function buildTargetIndex(catalog) {
  const index = Object.fromEntries(targetNames.map((t) => [t, new Map()]));
  for (const [id, msg] of Object.entries(catalog.messages)) {
    for (const [target, descriptors] of Object.entries(msg.targets || {})) {
      need(index[target], `unknown target ${target} on ${id}`);
      for (const desc of descriptors) {
        need(desc.key, `missing key on ${id} / ${target}`);
        const arr = index[target].get(desc.key) || [];
        arr.push({ id, message: msg, desc });
        index[target].set(desc.key, arr);
      }
    }
  }
  return index;
}

// ---------- iOS ----------

export function xcodeStringify(value, indent = 0) {
  const pad = '  '.repeat(indent);
  const padIn = '  '.repeat(indent + 1);
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return '[\n' + pad + ']';
    return '[\n' + value.map((v) => padIn + xcodeStringify(v, indent + 1)).join(',\n') + '\n' + pad + ']';
  }
  const entries = Object.entries(value);
  if (entries.length === 0) return '{\n\n' + pad + '}';
  return '{\n' + entries.map(([k, v]) => `${padIn}${JSON.stringify(k)} : ${xcodeStringify(v, indent + 1)}`).join(',\n') + '\n' + pad + '}';
}

function buildIosLocalization(msg, desc, locale) {
  const value = localized(msg, locale, 'ios');
  if (typeof value === 'string') {
    const unit = { state: 'translated', value };
    const obj = { stringUnit: unit };
    if (locale === 'en' && desc.substitutions) obj.substitutions = desc.substitutions;
    return obj;
  }
  const plural = {};
  for (const quantity of ['zero', 'one', 'two', 'few', 'many', 'other']) {
    if (value[quantity] !== undefined) {
      plural[quantity] = { stringUnit: { state: 'translated', value: value[quantity] } };
    }
  }
  const obj = { variations: { plural } };
  if (locale === 'en' && desc.substitutions) obj.substitutions = desc.substitutions;
  return obj;
}

function patchXcodeCatalog(filePath, catalog, platform) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  data.strings ||= {};
  for (const msg of Object.values(catalog.messages)) {
    for (const desc of msg.targets?.[platform] || []) {
      const entry = data.strings[desc.key] || {};
      const loc = entry.localizations || {};
      for (const locale of mobileLocales) {
        loc[iosLocaleIds[locale]] = buildIosLocalization(msg, desc, locale);
      }
      entry.localizations = loc;
      data.strings[desc.key] = entry;
    }
  }
  return xcodeStringify(data) + '\n';
}

function xmlEscape(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function patchPlistValue(plist, key, value) {
  const re = new RegExp(`(<key>${escapeRegExp(key)}</key>\\s*<string>)([\\s\\S]*?)(</string>)`);
  return plist.replace(re, (_, a, old, b) => `${a}${xmlEscape(value)}${b}`);
}

function plistValue(plist, key) {
  const re = new RegExp(`<key>${escapeRegExp(key)}</key>\\s*<string>([\\s\\S]*?)</string>`);
  const m = plist.match(re);
  return m ? m[1] : null;
}

function buildIosOutputs(catalog, index, repoRoot) {
  const outputs = new Map();
  const localizable = path.join(repoRoot, 'apps/ios/MeshSend/Localizable.xcstrings');
  outputs.set(localizable, patchXcodeCatalog(localizable, catalog, 'ios'));
  const infoCatalog = path.join(repoRoot, 'apps/ios/MeshSend/InfoPlist.xcstrings');
  outputs.set(infoCatalog, patchXcodeCatalog(infoCatalog, catalog, 'iosInfo'));
  const widgetInfoCatalog = path.join(repoRoot, 'apps/ios/MeshSendWidgets/InfoPlist.xcstrings');
  outputs.set(widgetInfoCatalog, patchXcodeCatalog(widgetInfoCatalog, catalog, 'iosWidgetInfo'));

  // Keep Info.plist source-language fallbacks in sync with the catalog.
  let infoPlistPath = path.join(repoRoot, 'apps/ios/MeshSend/Info.plist');
  let plist = fs.readFileSync(infoPlistPath, 'utf8');
  for (const key of ['NSCameraUsageDescription', 'NSLocalNetworkUsageDescription', 'NSPhotoLibraryAddUsageDescription']) {
    const list = index.iosInfo.get(key);
    if (!list) continue;
    const current = plistValue(plist, key);
    if (current !== null && !current.includes('$(')) {
      plist = patchPlistValue(plist, key, list[0].message['zh-CN']);
    }
  }
  outputs.set(infoPlistPath, plist);

  let widgetPlistPath = path.join(repoRoot, 'apps/ios/MeshSendWidgets/Info.plist');
  let widgetPlist = fs.readFileSync(widgetPlistPath, 'utf8');
  const widgetDisplay = index.iosWidgetInfo.get('CFBundleDisplayName');
  if (widgetDisplay) widgetPlist = patchPlistValue(widgetPlist, 'CFBundleDisplayName', widgetDisplay[0].message['zh-CN']);
  outputs.set(widgetPlistPath, widgetPlist);
  return outputs;
}

// ---------- macOS ----------

function buildMacOutputs(catalog, index, repoRoot) {
  const outputs = new Map();
  const localizableMain = path.join(repoRoot, 'apps/macos/MeshSendMac/Localization/Localizable.xcstrings');
  const localizable = patchXcodeCatalog(localizableMain, catalog, 'macos');
  outputs.set(localizableMain, localizable);
  outputs.set(path.join(repoRoot, 'apps/macos/MeshSendMacShare/Localizable.xcstrings'), localizable);
  const infoMain = path.join(repoRoot, 'apps/macos/MeshSendMac/Localization/InfoPlist.xcstrings');
  const info = patchXcodeCatalog(infoMain, catalog, 'macosInfo');
  outputs.set(infoMain, info);
  outputs.set(path.join(repoRoot, 'apps/macos/MeshSendMacShare/InfoPlist.xcstrings'), info);
  return outputs;
}

// ---------- Android ----------

function androidXmlEscape(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function parseAndroidLayout(xml) {
  const lines = xml.split(/\r?\n/);
  const tokens = [];
  let pendingBlanks = 0;
  let i = 0;
  const pushToken = (tok) => {
    if (pendingBlanks > 0 && tokens.length > 0) tokens.push({ blank: pendingBlanks });
    pendingBlanks = 0;
    tokens.push(tok);
  };
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (trimmed === '') {
      pendingBlanks++;
      i++;
      continue;
    }
    if (trimmed.startsWith('<!--')) {
      let comment = lines[i];
      while (!comment.includes('-->') && i + 1 < lines.length) comment += '\n' + lines[++i];
      pushToken({ comment });
      i++;
      continue;
    }
    let m = trimmed.match(/^<string\s+name="([^"]+)"/);
    if (m) {
      let block = lines[i];
      while (!block.includes('</string>') && i + 1 < lines.length) block += '\n' + lines[++i];
      pushToken({ key: m[1] });
      i++;
      continue;
    }
    m = trimmed.match(/^<(plurals|string-array)\s+name="([^"]+)"/);
    if (m) {
      const close = `</${m[1]}>`;
      let block = lines[i];
      while (!block.includes(close) && i + 1 < lines.length) block += '\n' + lines[++i];
      pushToken({ key: m[2] });
      i++;
      continue;
    }
    i++;
  }
  return tokens;
}

function buildAndroidFile(layoutXml, catalog, index, locale) {
  const layout = parseAndroidLayout(layoutXml);
  const seen = new Set();
  const lines = ['<?xml version="1.0" encoding="utf-8"?>', '<resources>'];
  const renderEntry = (key) => {
    const refs = index.android.get(key) || [];
    if (refs.length === 0) return null;
    const kind = refs[0].desc.kind;
    if (kind === 'string') {
      const msg = refs[0].message;
      const value = localized(msg, locale, 'android');
      need(typeof value === 'string', `android string ${key} has plural value`);
      return [`    <string name="${key}">${androidXmlEscape(value)}</string>`];
    }
    if (kind === 'plurals') {
      const msg = refs[0].message;
      const value = localized(msg, locale, 'android');
      const out = [`    <plurals name="${key}">`];
      const forms = typeof value === 'string' ? { other: value } : value;
      const singular = refs[0].desc.oneEn;
      if (locale === 'en' && singular) forms.one = formatForTarget(singular, 'android', msg.args);
      for (const q of ['zero', 'one', 'two', 'few', 'many', 'other']) {
        if (forms[q] !== undefined) out.push(`        <item quantity="${q}">${androidXmlEscape(forms[q])}</item>`);
      }
      out.push('    </plurals>');
      return out;
    }
    if (kind === 'array') {
      const items = refs
        .map((r) => ({ ...r, index: r.desc.index }))
        .sort((a, b) => a.index - b.index);
      out: {
        const out = [`    <string-array name="${key}">`];
        for (const item of items) {
          const value = localized(item.message, locale, 'android');
          need(typeof value === 'string', `android array ${key}[${item.index}] has plural value`);
          out.push(`        <item>${androidXmlEscape(value)}</item>`);
        }
        out.push('    </string-array>');
        return out;
      }
    }
    throw new Error(`unknown Android target kind ${kind}`);
  };

  for (const token of layout) {
    if (token.blank) {
      for (let i = 0; i < token.blank; i++) lines.push('');
      continue;
    }
    if (token.comment) {
      // Preserve comments; normalise indentation only when the source had none.
      const rawLines = token.comment.split('\n');
      for (const l of rawLines) lines.push(l.startsWith(' ') ? l : '    ' + l);
      continue;
    }
    if (seen.has(token.key)) continue;
    const entry = renderEntry(token.key);
    if (entry) {
      lines.push(...entry);
      seen.add(token.key);
    }
  }
  // Append catalog keys absent from the existing layout (e.g. new messages added later).
  for (const [key, refs] of index.android) {
    if (seen.has(key)) continue;
    const entry = renderEntry(key);
    if (entry) {
      if (entry[0]?.startsWith('    <string ')) lines.push('');
      lines.push(...entry);
      seen.add(key);
    }
  }
  lines.push('</resources>');
  return lines.join('\n') + '\n';
}

function buildAndroidOutputs(catalog, index, repoRoot) {
  const outputs = new Map();
  const resRoot = path.join(repoRoot, 'apps/android/app/src/main/res');
  const zhPath = path.join(resRoot, 'values/strings.xml');
  const layoutXml = fs.readFileSync(zhPath, 'utf8');
  for (const locale of mobileLocales) {
    const targetPath = path.join(resRoot, androidLocaleDirs[locale], 'strings.xml');
    outputs.set(targetPath, buildAndroidFile(layoutXml, catalog, index, locale));
  }
  return outputs;
}

// ---------- .NET ----------

function dotnetResx(entries) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r\n|\r|\n/g, '&#10;');
  const head = `<?xml version="1.0" encoding="utf-8"?>
<root>
  <resheader name="resmimetype">
    <value>text/microsoft-resx</value>
  </resheader>
  <resheader name="version">
    <value>2.0</value>
  </resheader>
  <resheader name="reader">
    <value>System.Resources.ResXResourceReader, System.Windows.Forms, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089</value>
  </resheader>
  <resheader name="writer">
    <value>System.Resources.ResXResourceWriter, System.Windows.Forms, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089</value>
  </resheader>`;
  const body = entries.map(([key, value]) => `  <data name="${key}" xml:space="preserve">
    <value>${esc(value)}</value>
  </data>`).join('\n');
  return `${head}\n${body}\n</root>\n`;
}

function dotnetDesigner(keys) {
  return `#nullable enable
// <auto-generated> Generated from Strings.resx by localization/scripts/generate.mjs. </auto-generated>
using System.Globalization;
using System.Resources;

namespace MeshSend.Desktop.Resources;

/// <summary>Strongly typed resource accessors backed by Resources/Strings.resx, Strings.en.resx and Strings.zh-Hant.resx.</summary>
public static class Strings
{
    public const string ResourceBaseName = "MeshSend.Desktop.Resources.Strings";

    private static readonly ResourceManager Manager = new(ResourceBaseName, typeof(Strings).Assembly);

    public static ResourceManager ResourceManager => Manager;

    public static CultureInfo? Culture { get; set; }

    public static string GetString(string key) => Manager.GetString(key, Culture ?? CultureInfo.CurrentUICulture) ?? key;

    public static string Format(string key, params object?[] args) => string.Format(Culture ?? CultureInfo.CurrentCulture, GetString(key), args);

${keys.map((key) => `    public static string ${key} => GetString("${key}");`).join('\n')}
}
`;
}

function buildDotnetOutputs(catalog, index, repoRoot) {
  const outputs = new Map();
  const resxPath = path.join(repoRoot, 'apps/desktop/dotnet/src/MeshSend.Desktop/Resources/Strings.resx');
  const designerPath = path.join(repoRoot, 'apps/desktop/dotnet/src/MeshSend.Desktop/Resources/Strings.Designer.cs');
  const existing = fs.readFileSync(resxPath, 'utf8');
  const keys = new Set(index.dotnet.keys());
  const order = [...existing.matchAll(/<data\s+name="([^"]+)"/g)].map((m) => m[1]).filter((k) => keys.has(k));
  // Keep a stable key order: existing order first, then sorted newly added keys.
  const orderedKeys = [...order, ...[...keys].filter((k) => !order.includes(k)).sort()];
  const zhEntries = orderedKeys.map((k) => [k, localized(index.dotnet.get(k)[0].message, 'zh-CN', 'dotnet')]);
  const enEntries = orderedKeys.map((k) => [k, localized(index.dotnet.get(k)[0].message, 'en', 'dotnet')]);
  const zhTwEntries = orderedKeys.map((k) => [k, localized(index.dotnet.get(k)[0].message, 'zh-TW', 'dotnet')]);
  for (const [k, v] of [...zhEntries, ...enEntries, ...zhTwEntries]) {
    need(typeof v === 'string', `dotnet value for ${k} must be a string`);
  }
  outputs.set(resxPath, dotnetResx(zhEntries));
  outputs.set(path.join(repoRoot, 'apps/desktop/dotnet/src/MeshSend.Desktop/Resources/Strings.en.resx'), dotnetResx(enEntries));
  outputs.set(path.join(repoRoot, 'apps/desktop/dotnet/src/MeshSend.Desktop/Resources/Strings.zh-Hant.resx'), dotnetResx(zhTwEntries));
  outputs.set(designerPath, dotnetDesigner(orderedKeys));
  return outputs;
}

// ---------- Web Admin ----------

function webObject(entries) {
  // entries: [path, value]
  const root = {};
  for (const [p, value] of entries) {
    const parts = p.split('.');
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      node[parts[i]] ||= {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = value;
  }
  return root;
}

function quoteTs(value) {
  return "'" + String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n') + "'";
}

function tsObject(obj, indent = 0, quoteKeys = false) {
  const pad = '  '.repeat(indent);
  const padIn = '  '.repeat(indent + 1);
  const lines = Object.entries(obj).map(([k, v]) => {
    const key = quoteKeys && !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? quoteTs(k) : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return `${padIn}${key}: ${tsObject(v, indent + 1, quoteKeys)},`;
    }
    return `${padIn}${key}: ${quoteTs(v)},`;
  });
  return `{\n${lines.join('\n')}\n${pad}}`;
}

function webPathOrder(content) {
  const order = [];
  const stack = [];
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^\},?;?$/.test(trimmed)) {
      stack.pop();
      continue;
    }
    const open = trimmed.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*\{$/);
    if (open) {
      stack.push(open[1]);
      continue;
    }
    const leaf = trimmed.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*'/);
    if (leaf) order.push([...stack, leaf[1]].join('.'));
  }
  return order;
}

function buildWebOutputs(catalog, index, repoRoot) {
  const outputs = new Map();
  const zhPath = path.join(repoRoot, 'apps/web-admin/src/i18n/locales/zh-CN.ts');
  const enPath = path.join(repoRoot, 'apps/web-admin/src/i18n/locales/en.ts');
  const existing = fs.existsSync(zhPath) ? fs.readFileSync(zhPath, 'utf8') : '';
  const existingOrder = webPathOrder(existing);
  const catalogKeys = new Set(index.web.keys());
  const orderedKeys = [...existingOrder.filter((k) => catalogKeys.has(k)), ...[...catalogKeys].filter((k) => !existingOrder.includes(k)).sort()];
  const zhEntries = orderedKeys.map((k) => [k, localized(index.web.get(k)[0].message, 'zh-CN', 'web')]);
  const enEntries = orderedKeys.map((k) => [k, localized(index.web.get(k)[0].message, 'en', 'web')]);
  for (const [, v] of [...zhEntries, ...enEntries]) need(typeof v === 'string', 'web values must be strings');
  const zhObj = webObject(zhEntries);
  const enObj = webObject(enEntries);
  const zh = `export const zhCN = ${tsObject(zhObj)} as const;\n\ntype DeepStrings<T> = { [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };\nexport type LocaleMessages = DeepStrings<typeof zhCN>;\n`;
  const en = `import type { LocaleMessages } from './zh-CN';\n\nexport const en: LocaleMessages = ${tsObject(enObj)};\n`;
  outputs.set(zhPath, zh);
  outputs.set(enPath, en);
  return outputs;
}

// ---------- Go ----------

function buildGoOutputs(catalog, index, repoRoot) {
  const outputs = new Map();
  const zh = {};
  const en = {};
  for (const [key, refs] of [...index.go.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const msg = refs[0].message;
    const z = localized(msg, 'zh-CN', 'go');
    const e = localized(msg, 'en', 'go');
    need(typeof z === 'string' && typeof e === 'string', `go value for ${key} must be a string`);
    zh[key] = z;
    en[key] = e;
  }
  const obj = { 'zh-CN': zh, en };
  outputs.set(path.join(repoRoot, 'server/relay-go/internal/i18n/catalog.json'), JSON.stringify(obj, null, 2) + '\n');
  return outputs;
}

// ---------- Privacy icons (shared order + semantic mapping) ----------

function buildPrivacyIconOutputs(targetList, repoRoot) {
  const outputs = new Map();
  const icons = loadPrivacyIcons();
  if (targetList.includes('ios')) {
    const names = icons.map((x) => privacySwiftProperty(x.theme));
    const swift = `// Generated from localization/privacy-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
enum PrivacyNoticeIcons {
${icons.map((x, i) => `    static let ${names[i]} = ${JSON.stringify(x.iosSymbol)}`).join('\n')}

    static let ordered: [String] = [${names.join(', ')}]
}
`;
    outputs.set(path.join(repoRoot, 'apps/ios/MeshSend/Views/PrivacyNoticeIcons.generated.swift'), swift);
  }
  if (targetList.includes('macos')) {
    const names = icons.map((x) => privacySwiftProperty(x.theme));
    const swift = `// Generated from localization/privacy-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
enum PrivacyNoticeIcons {
${icons.map((x, i) => `    static let ${names[i]} = ${JSON.stringify(x.iosSymbol)}`).join('\n')}

    static let ordered: [String] = [${names.join(', ')}]
}
`;
    outputs.set(path.join(repoRoot, 'apps/macos/MeshSendMac/Localization/PrivacyNoticeIcons.generated.swift'), swift);
  }
  if (targetList.includes('android')) {
    const kotlin = `package io.meshsend.android.feature.settings

import androidx.compose.ui.graphics.vector.ImageVector
import io.meshsend.android.feature.common.MeshIcons

// Generated from localization/privacy-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
internal object PrivacyNoticeIcons {
    val ordered: List<ImageVector> = listOf(
${icons.map((x) => `        MeshIcons.${x.androidIcon},`).join('\n')}
    )
}
`;
    outputs.set(path.join(repoRoot, 'apps/android/app/src/main/kotlin/io/meshsend/android/feature/settings/PrivacyNoticeIcons.kt'), kotlin);
  }
  return outputs;
}

function buildTextCategoryIconOutputs(targetList, repoRoot) {
  const outputs = new Map();
  const icons = loadTextCategoryIcons();
  if (targetList.includes('ios')) {
    const cases = icons.map((x) => `        case .${privacySwiftProperty(x.category)}: return ${JSON.stringify(x.iosSymbol)}`).join('\n');
    const swift = `import MeshCore

// Generated from localization/text-category-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
enum TextCategoryIcons {
    static let plain = "text.alignleft"

    static func symbol(for category: TextCategory?) -> String {
        guard let category else { return plain }
        switch category {
${cases}
        }
    }
}
`;
    outputs.set(path.join(repoRoot, 'apps/ios/MeshSend/Views/TextCategoryIcons.generated.swift'), swift);
  }
  if (targetList.includes('macos')) {
    const cases = icons.map((x) => `        case .${privacySwiftProperty(x.category)}: return ${JSON.stringify(x.iosSymbol)}`).join('\n');
    const swift = `import MeshCore

// Generated from localization/text-category-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
enum TextCategoryIcons {
    static let plain = "text.alignleft"

    static func symbol(for category: TextCategory?) -> String {
        guard let category else { return plain }
        switch category {
${cases}
        }
    }
}
`;
    outputs.set(path.join(repoRoot, 'apps/macos/MeshSendMac/Localization/TextCategoryIcons.generated.swift'), swift);
  }
  if (targetList.includes('android')) {
    const cases = icons.map((x) => `        TextCategory.${categoryPascal(x.category)} -> MeshIcons.${x.androidIcon}`).join('\n');
    const kotlin = `package io.meshsend.android.feature.common

import androidx.compose.ui.graphics.vector.ImageVector
import io.meshsend.android.domain.security.TextCategory

// Generated from localization/text-category-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
internal object TextCategoryIcons {
    fun iconFor(category: TextCategory?): ImageVector = when (category) {
${cases}
        null -> MeshIcons.TextLines
    }
}
`;
    outputs.set(path.join(repoRoot, 'apps/android/app/src/main/kotlin/io/meshsend/android/feature/common/TextCategoryIcons.kt'), kotlin);
  }
  if (targetList.includes('dotnet')) {
    const cases = icons.map((x) => `        TextCategory.${categoryPascal(x.category)} => ${JSON.stringify(x.dotnetIcon)},`).join('\n');
    const cs = `// Generated from localization/text-category-icons.json by localization/scripts/generate.mjs. Do not edit by hand.
#nullable enable

using MeshSend.Core.Security;

namespace MeshSend.Desktop.Localization;

public static class TextCategoryIcons
{
    public const string PlainIconKey = "IconType";

    public static string KeyFor(TextCategory? category) => category switch
    {
${cases}
        _ => PlainIconKey,
    };
}
`;
    outputs.set(path.join(repoRoot, 'apps/desktop/dotnet/src/MeshSend.Desktop/Localization/TextCategoryIcons.generated.cs'), cs);
  }
  return outputs;
}

// Native vector paths exported from MeshCore's SendDeviceIcon at its 900-unit viewport.
// Both layers use the foreground tint. The badge path includes the transparent cross.
function buildSendDeviceIcon(outputs, targets, repoRoot) {
  const { viewport, panes, overlap, badge, opacity } = loadSendDeviceIcon();
  if (targets.includes('android')) {
    outputs.set(path.join(repoRoot, 'apps/android/app/src/main/kotlin/io/meshsend/android/feature/common/CompatibilityMark.kt'), `// Generated by localization/scripts/generate.mjs from localization/send-device-icon.json.
package io.meshsend.android.feature.common

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp

internal fun compatibilityMark(): ImageVector {
    val fill = SolidColor(Color.Black)
    return ImageVector.Builder("CompatibilityMark", 17.dp, 17.dp, ${viewport}f, ${viewport}f)
        .addPath(PathParser().parsePathString("${panes}").toNodes(), fill = fill, fillAlpha = ${opacity}f)
        .addPath(PathParser().parsePathString("${overlap} ${badge}").toNodes(), fill = fill, pathFillType = PathFillType.EvenOdd)
        .build()
}
`);
  }
  if (targets.includes('dotnet')) {
    outputs.set(path.join(repoRoot, 'apps/desktop/dotnet/src/MeshSend.Desktop/Themes/CompatibilityMark.axaml'), `<!-- Generated from localization/send-device-icon.json. -->
<ResourceDictionary xmlns="https://github.com/avaloniaui"
                    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">
  <StreamGeometry x:Key="IconCompatibilityPanes">${panes}</StreamGeometry>
  <StreamGeometry x:Key="IconCompatibilityDetail">F0 ${overlap} ${badge}</StreamGeometry>
</ResourceDictionary>
`);
  }
}

export function buildAllOutputs(catalog, targetList, repoRoot) {
  const index = buildTargetIndex(catalog);
  const outputs = new Map();
  for (const target of targetList) {
    let part;
    if (target === 'ios') part = buildIosOutputs(catalog, index, repoRoot);
    else if (target === 'macos') part = buildMacOutputs(catalog, index, repoRoot);
    else if (target === 'android') part = buildAndroidOutputs(catalog, index, repoRoot);
    else if (target === 'dotnet') part = buildDotnetOutputs(catalog, index, repoRoot);
    else if (target === 'web') part = buildWebOutputs(catalog, index, repoRoot);
    else if (target === 'go') part = buildGoOutputs(catalog, index, repoRoot);
    else throw new Error(`unknown target ${target}`);
    for (const [p, content] of part) outputs.set(p, content);
  }
  for (const [p, content] of buildPrivacyIconOutputs(targetList, repoRoot)) outputs.set(p, content);
  for (const [p, content] of buildTextCategoryIconOutputs(targetList, repoRoot)) outputs.set(p, content);
  buildSendDeviceIcon(outputs, targetList, repoRoot);
  return outputs;
}

export function normalizeTargets(args) {
  const list = [];
  for (const raw of args) {
    for (const piece of raw.split(',')) {
      const t = piece.trim();
      if (!t) continue;
      const canonical = { 'web-admin': 'web', webAdmin: 'web' }[t] || t;
      need(activeTargets.includes(canonical), `unknown target: ${t}`);
      if (!list.includes(canonical)) list.push(canonical);
    }
  }
  return list.length ? list : activeTargets;
}

export function validateCatalog(catalog) {
  const errors = [];
  const warnings = [];
  const ids = Object.keys(catalog.messages || {});
  if (catalog.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (catalog.sourceLocale !== 'zh-CN') errors.push('sourceLocale must be zh-CN');
  if (!Array.isArray(catalog.locales) || !mobileLocales.every((locale) => catalog.locales.includes(locale))) {
    errors.push(`locales must contain ${mobileLocales.join(', ')}`);
  }
  const seenTargets = new Map();
  for (const id of ids) {
    const msg = catalog.messages[id];
    const targets = msg.targets || {};
    const requiresZhTw = Object.keys(targets).some((target) => zhTwRequiredTargets.includes(target));
    const requiredLocales = requiresZhTw ? mobileLocales : baseLocales;
    for (const locale of requiredLocales) {
      const val = msg[locale];
      if (val === undefined || val === null) {
        errors.push(`${id}: missing locale ${locale}${requiresZhTw && locale === 'zh-TW' ? ' (required for mobile/dotnet targets)' : ''}`);
        continue;
      }
      if (typeof val === 'string') {
        if (!val.trim()) errors.push(`${id}: empty ${locale}`);
      } else if (typeof val === 'object') {
        if (locale === 'en' && (!val.one || !val.other)) errors.push(`${id}: plural ${locale} must contain one and other`);
        if (locale === 'zh-TW' && !val.other) errors.push(`${id}: plural zh-TW must contain other`);
        if (Object.keys(val).length === 0) errors.push(`${id}: plural ${locale} is empty`);
        for (const [q, form] of Object.entries(val)) {
          if (typeof form !== 'string' || !form.trim()) errors.push(`${id}: empty plural ${locale}.${q}`);
        }
      } else errors.push(`${id}: invalid locale value ${locale}`);
    }
    if (Object.keys(targets).length === 0) errors.push(`${id}: no targets`);
    for (const [target, descriptors] of Object.entries(targets)) {
      if (!targetNames.includes(target)) {
        errors.push(`${id}: paused/unknown target ${target} must not be in catalog`);
        continue;
      }
      for (const desc of descriptors) {
        if (!desc.key) errors.push(`${id}: target ${target} missing key`);
        const ident = `${target}:${desc.key}${desc.index !== undefined ? `[${desc.index}]` : ''}`;
        if (seenTargets.has(ident)) errors.push(`duplicate target ${ident} (${seenTargets.get(ident)} and ${id})`);
        else seenTargets.set(ident, id);
        if (target === 'android' && !['string', 'plurals', 'array'].includes(desc.kind)) {
          errors.push(`${id}: android target ${desc.key} missing/invalid kind`);
        }
      }
    }
    if (msg.args) {
      const names = new Set();
      for (const arg of msg.args) {
        if (!arg.name || !['string', 'int'].includes(arg.type)) errors.push(`${id}: invalid arg ${JSON.stringify(arg)}`);
        if (names.has(arg.name)) errors.push(`${id}: duplicate arg ${arg.name}`);
        names.add(arg.name);
      }
    }
  }
  // Entries without args retain platform-native placeholders.
  for (const id of ids) {
    const msg = catalog.messages[id];
    if (!msg.args || msg.args.length === 0) continue;
    for (const locale of mobileLocales) {
      const val = msg[locale];
      if (val === undefined) continue;
      const forms = typeof val === 'string' ? [val] : Object.values(val || {});
      const used = new Set();
      for (const form of forms) {
        if (typeof form !== 'string') continue;
        for (const m of form.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)) {
          used.add(m[1]);
          if (!msg.args.some((a) => a.name === m[1])) errors.push(`${id}: unknown placeholder {${m[1]}} in ${locale}`);
        }
      }
      for (const arg of msg.args) {
        if (!used.has(arg.name)) errors.push(id + ': missing placeholder {' + arg.name + '} in ' + locale);
      }
    }
  }
  errors.push(...validateSharedAssets());
  errors.push(...validatePrivacyIcons(catalog));
  validatePrivacyCopy(catalog, errors);
  if (warnings.length) for (const w of warnings) console.warn('WARN', w);
  return { errors, warnings, messageCount: ids.length, targetCount: seenTargets.size };
}

function validatePrivacyCopy(catalog, errors) {
  // Keep shared privacy copy identical on both mobile platforms.
  const findTarget = (target, key, index) => Object.entries(catalog.messages).find(([, msg]) =>
    (msg.targets?.[target] || []).some((d) => d.key === key && (index === undefined || d.index === index)));
  const themes = privacyThemes;
  const privacyPairs = [
    ['privacy.title', 'privacy_notice_title', undefined],
    ['privacy.subtitle', 'privacy_notice_subtitle', undefined],
    ['privacy.action.expand', 'privacy_notice_expand', undefined],
    ['privacy.action.acknowledge', 'privacy_notice_done', undefined],
  ];
  for (let i = 0; i < themes.length; i++) {
    privacyPairs.push([`privacy.item.${themes[i]}.title`, 'privacy_notice_titles', i]);
    privacyPairs.push([`privacy.item.${themes[i]}.detail`, 'privacy_notice_details', i]);
  }
  for (const [iosKey, androidKey, index] of privacyPairs) {
    const a = findTarget('ios', iosKey);
    const b = findTarget('android', androidKey, index);
    if (!a || !b) {
      errors.push(`privacy mapping missing: ${iosKey} -> ${androidKey}${index === undefined ? '' : `[${index}]`}`);
      continue;
    }
    for (const locale of ['zh-CN', 'en', 'zh-TW']) {
      if (JSON.stringify(a[1][locale]) !== JSON.stringify(b[1][locale])) {
        errors.push(`privacy mismatch (${locale}): iOS ${iosKey} != Android ${androidKey}${index === undefined ? '' : `[${index}]`}`);
      }
    }
  }
}

function loadSendDeviceIcon() {
  return JSON.parse(fs.readFileSync(path.join(catalogRoot, 'send-device-icon.json'), 'utf8'));
}

function validateSharedAssets() {
  const errors = [];
  const categories = new Set();
  for (const icon of loadTextCategoryIcons()) {
    for (const field of ['category', 'iosSymbol', 'androidIcon', 'dotnetIcon']) {
      if (typeof icon[field] !== 'string' || !icon[field].trim()) {
        errors.push('text-category-icons.json: missing ' + field + ' for ' + icon.category);
      }
    }
    if (categories.has(icon.category)) errors.push('duplicate category: ' + icon.category);
    categories.add(icon.category);
  }
  if (!categories.size) errors.push('text-category-icons.json must not be empty');
  const icon = loadSendDeviceIcon();
  if (!Number.isFinite(icon.viewport) || icon.viewport <= 0 ||
      !Number.isFinite(icon.opacity) || icon.opacity < 0 || icon.opacity > 1) {
    errors.push('send-device-icon.json: invalid viewport or opacity');
  }
  for (const key of ['panes', 'overlap', 'badge']) {
    if (typeof icon[key] !== 'string' || !icon[key].trim()) {
      errors.push('send-device-icon.json: missing path ' + key);
    }
  }
  return errors;
}
