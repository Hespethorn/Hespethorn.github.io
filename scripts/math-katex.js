'use strict';

/**
 * 构建期 KaTeX 渲染。
 *
 * hexo-renderer-marked 会把 `$$...$$` 里的下划线当强调语法处理
 * （例如 `B2U_w(X)=\sum_{i=0}^{w-1}x_i2^i` 中的成对下划线），
 * 并把 `=` 转成 HTML 实体、把换行转成 <br>，导致公式源码被破坏且无法在客户端还原。
 *
 * 因此在 markdown 渲染前把公式抽成占位符，渲染后再用 KaTeX 生成真实 DOM。
 *
 * 只对 front-matter 声明 `math: true` 的文章生效。正文里的 `$` 在 shell 脚本、
 * 模板占位符等场景很常见，全站无条件拦截会造成误伤。
 */

const katex = require('katex');

const TOKEN_RE = /@@KMT(\d+)@@/g;
const MATH_RE = /\$\$([\s\S]+?)\$\$|\$(?!\$)([^\n$]+?)\$(?!\$)/g;
const FENCE_RE = /^(?:```|~~~)[\s\S]*?^(?:```|~~~)[ \t]*$/gm;
const INLINE_CODE_RE = /`[^`\n]*`/g;

function collectRanges(text, re) {
  const ranges = [];
  let match;
  re.lastIndex = 0;
  while ((match = re.exec(text)) !== null) {
    ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// 优先级必须小于 Hexo 内置 backtickCodeBlock 的 10，否则代码块已被替换成
// <hexoPostRenderCodeBlock> 高亮 HTML，FENCE_RE 找不到围栏，块内的 $ 会被当成公式抽走。
hexo.extend.filter.register('before_post_render', function (data) {
  // `katex: true` 同时被主题用于注入 KaTeX 样式，这里复用同一个开关
  if (data.math !== true && data.katex !== true) return data;

  const src = data.content;
  if (typeof src !== 'string' || src.indexOf('$') === -1) return data;

  // 代码块与行内代码里的 $ 不参与公式抽取
  const skip = collectRanges(src, FENCE_RE).concat(collectRanges(src, INLINE_CODE_RE));
  const isSkipped = (index) => skip.some(([start, end]) => index >= start && index < end);

  const slots = [];
  const out = src.replace(MATH_RE, (match, block, inline, offset) => {
    if (isSkipped(offset)) return match;
    const display = block !== undefined;
    const tex = (display ? block : inline).trim();
    if (!tex) return match;
    slots.push({ display, tex });
    return `@@KMT${slots.length - 1}@@`;
  });

  if (!slots.length) return data;

  data.content = out;
  data._katexSlots = slots;
  return data;
}, 9);

hexo.extend.filter.register('after_post_render', function (data) {
  const slots = data._katexSlots;
  if (!slots || !slots.length) return data;

  const label = data.source || data.title || '(unknown)';

  data.content = data.content.replace(TOKEN_RE, (match, index) => {
    const slot = slots[Number(index)];
    if (!slot) return match;
    try {
      const html = katex.renderToString(slot.tex, {
        displayMode: slot.display,
        throwOnError: true,
        strict: false,
        trust: false,
        output: 'html',
      });
      // 主题样式把 .katex 设为 display:none，靠客户端脚本补 katex-show；
      // 这里直接补上，避免脚本加载失败时公式整段不可见。
      return html.replace(/class="katex"/g, 'class="katex katex-show"');
    } catch (err) {
      hexo.log.warn(`[katex] ${label}: ${err.message} :: ${slot.tex.slice(0, 80)}`);
      return `<code class="katex-error">${escapeHtml(slot.tex)}</code>`;
    }
  });

  delete data._katexSlots;
  return data;
});
