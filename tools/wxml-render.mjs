// 真实的 WXML → HTML 渲染器：解析工程里真正在用的 .wxml 模板，
// 用给定的页面 data 求值 {{}} 表达式、展开 wx:if / wx:else / wx:for，再套用同一份 .wxss，
// 并把 rpx 按 750 设计稿宽度换算成 px。
// 作用：让「真模板 + 真样式 + 真状态归约结果」按小程序语义渲染成可截图页面。

const TAG_MAP = {
  view: 'div',
  text: 'span',
  'scroll-view': 'div',
  button: 'button',
  image: 'img',
  block: null,
};

const VOID_TAGS = new Set(['image']);

function escapeText(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeText(value).replace(/"/g, '&quot;');
}

/** 词法切分：元素开标签 / 元素闭标签 / 文本。 */
function tokenize(source) {
  const tokens = [];
  const re = /<\/?([a-zA-Z][\w-]*)((?:\s[^>]*?)?)(\/?)>/g;
  let lastIndex = 0;
  let match;
  while ((match = re.exec(source)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: source.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('</')) {
      tokens.push({ type: 'close', tag: match[1] });
    } else {
      tokens.push({ type: 'open', tag: match[1], attrs: parseAttrs(match[2] ?? ''), selfClosing: match[3] === '/' });
    }
    lastIndex = re.lastIndex;
  }
  if (lastIndex < source.length) {
    tokens.push({ type: 'text', value: source.slice(lastIndex) });
  }
  return tokens;
}

function parseAttrs(raw) {
  const attrs = {};
  const re = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
  let m;
  while ((m = re.exec(raw)) !== null) {
    if (!m[1]) continue;
    attrs[m[1]] = m[2] ?? m[3] ?? '';
  }
  return attrs;
}

function buildTree(tokens) {
  const root = { type: 'root', children: [] };
  const stack = [root];
  for (const token of tokens) {
    const parent = stack[stack.length - 1];
    if (token.type === 'text') {
      if (token.value.trim() !== '' || token.value.includes('{{')) {
        parent.children.push({ type: 'text', value: token.value });
      }
      continue;
    }
    if (token.type === 'open') {
      const node = { type: 'element', tag: token.tag, attrs: token.attrs, children: [] };
      parent.children.push(node);
      if (!token.selfClosing && !VOID_TAGS.has(token.tag)) stack.push(node);
      continue;
    }
    for (let i = stack.length - 1; i > 0; i -= 1) {
      if (stack[i].tag === token.tag) {
        stack.length = i;
        break;
      }
    }
  }
  return root;
}

function evalExpression(expression, scope) {
  const keys = Object.keys(scope);
  const values = keys.map((key) => scope[key]);
  const fn = new Function(...keys, `"use strict"; return (${expression});`);
  return fn(...values);
}

function interpolate(raw, scope) {
  const whole = /^\{\{([\s\S]+)\}\}$/.exec(raw.trim());
  if (whole) return evalExpression(whole[1], scope);
  return raw.replace(/\{\{([\s\S]+?)\}\}/g, (_all, expr) => {
    const value = evalExpression(expr, scope);
    return value === null || value === undefined ? '' : String(value);
  });
}

function isTrue(raw, scope) {
  if (typeof raw !== 'string') return Boolean(raw);
  const trimmed = raw.trim();
  if (trimmed === '') return false;
  if (trimmed.startsWith('{{') && trimmed.endsWith('}}')) {
    return Boolean(evalExpression(trimmed.slice(2, -2), scope));
  }
  return trimmed !== 'false';
}

function strip(node, keys) {
  const attrs = { ...node.attrs };
  for (const key of keys) delete attrs[key];
  return { ...node, attrs };
}

function applyConditionals(children, scope) {
  const out = [];
  let matched = false;
  for (const node of children) {
    if (node.type !== 'element') {
      out.push(node);
      continue;
    }
    const a = node.attrs;
    if (Object.prototype.hasOwnProperty.call(a, 'wx:if')) {
      matched = isTrue(a['wx:if'], scope);
      if (matched) out.push(strip(node, ['wx:if']));
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(a, 'wx:elif')) {
      if (!matched && isTrue(a['wx:elif'], scope)) {
        matched = true;
        out.push(strip(node, ['wx:elif']));
      }
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(a, 'wx:else')) {
      if (!matched) out.push(strip(node, ['wx:else']));
      matched = false;
      continue;
    }
    matched = false;
    out.push(node);
  }
  return out;
}

function applyLoops(node, scope) {
  const loopExpr = node.attrs['wx:for'];
  if (!loopExpr) return null;
  const list = interpolate(loopExpr, scope) ?? [];
  const itemName = node.attrs['wx:for-item'] ?? 'item';
  const indexName = node.attrs['wx:for-index'] ?? 'index';
  const clone = strip(node, ['wx:for', 'wx:for-item', 'wx:for-index', 'wx:key']);
  return Array.from(list).map((item, index) => ({
    ...clone,
    __scope: { ...scope, [itemName]: item, [indexName]: index },
  }));
}

function renderNodes(nodes, scope) {
  let html = '';
  for (const node of applyConditionals(nodes, scope)) {
    if (node.type === 'text') {
      html += escapeText(interpolate(node.value, scope));
      continue;
    }
    const scoped = node.__scope ?? scope;
    const looped = applyLoops(node, scoped);
    if (looped) {
      for (const item of looped) html += renderElement(item, item.__scope);
      continue;
    }
    html += renderElement(node, scoped);
  }
  return html;
}

function renderElement(node, scope) {
  const inner = renderNodes(node.children, scope);
  const htmlTag = TAG_MAP[node.tag];
  if (htmlTag === null) return inner;
  if (htmlTag === undefined) throw new Error('未支持的 WXML 标签: ' + node.tag);

  const attrs = node.attrs;
  const classes = [`mp-${node.tag}`];
  if (attrs.class) classes.push(String(interpolate(attrs.class, scope)).trim());
  const parts = [`class="${escapeAttr(classes.join(' ').trim())}"`];

  if (attrs.disabled !== undefined && isTrue(attrs.disabled, scope)) {
    if (!classes.includes('is-disabled')) classes.push('is-disabled');
    parts[0] = `class="${escapeAttr(classes.join(' ').trim())}"`;
    parts.push('disabled');
  }
  if (attrs.loading !== undefined && isTrue(attrs.loading, scope)) {
    classes.push('is-loading');
    parts[0] = `class="${escapeAttr(classes.join(' ').trim())}"`;
  }
  if (attrs['scroll-y'] !== undefined) classes.push('is-scroll-y');
  if (attrs.id) parts.push(`id="${escapeAttr(interpolate(attrs.id, scope))}"`);
  if (node.tag === 'button') parts.push('type="button"');
  parts[0] = `class="${escapeAttr(classes.join(' ').trim())}"`;
  return `<${htmlTag} ${parts.join(' ')}>${inner}</${htmlTag}>`;
}

function rpxToPx(css, screenWidth) {
  const scale = screenWidth / 750;
  return css
    .replace(/(-?\d*\.?\d+)rpx/g, (_all, num) => `${(Number(num) * scale).toFixed(3)}px`)
    .replace(/(^|[}\n])\s*page\s*\{/g, '$1 body {');
}

/** 渲染整页，返回可直接交给浏览器渲染的 HTML 文档。 */
export function renderPage({ wxml, wxss, data, title, screenWidth = 390 }) {
  const tree = buildTree(tokenize(wxml));
  const body = renderNodes(tree.children, data);
  return [
    '<!doctype html>',
    '<html lang="zh-CN"><head><meta charset="utf-8">',
    `<title>${escapeAttr(title ?? 'page')}</title>`,
    '<style>',
    'html, body { margin: 0; padding: 0; }',
    'body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif; }',
    '.mp-button { display: block; margin: 0; padding: 0; font-family: inherit; text-align: center; box-sizing: border-box; }',
    '.mp-text { display: inline; }',
    '.is-scroll-y { overflow-y: auto; }',
    rpxToPx(wxss, screenWidth),
    '</style></head><body>',
    body,
    '</body></html>',
  ].join('\n');
}
