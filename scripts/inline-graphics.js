'use strict';

/**
 * 构建期内联图形适配。
 *
 * hexo-renderer-marked 只把 div、figure、table 等识别为块级 HTML 标签，svg 不在其中，
 * 裸写的 `<svg>` 会被当作段落内的行内 HTML：
 *   1. 渲染器开启的 breaks 会把 SVG 内部的每个换行转成 <br>；
 *   2. SVG 内部的空行会让段落在此处截断，后续内容被包进 <p>。
 * <br> 与 <p> 都属于 SVG 命名空间的跳出标签，浏览器遇到即终止 SVG，导致图形残缺或空白。
 *
 * 因此在 markdown 渲染前把 svg/canvas/math/picture 块压成单行、包进块级 div，
 * 使其作为完整 HTML 块原样输出。作者可以照常书写带空行的裸内联 SVG。
 *
 * 代码围栏与行内代码中的标签不处理，避免破坏示例文本。
 */

const TAGS = ['svg', 'canvas', 'math', 'picture'];
const OPEN_RE = /<(svg|canvas|math|picture)\b/i;
const BLOCK_RE = /<(svg|canvas|math|picture)\b[\s\S]*?<\/\1>/gi;
const FENCE_RE = /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[^\n]*$/gm;
const INLINE_CODE_RE = /`[^`\n]*`/g;

function collectRanges(text, re, ranges) {
  let match;
  re.lastIndex = 0;
  while ((match = re.exec(text)) !== null) {
    if (match[0].length === 0) break;
    ranges.push([match.index, match.index + match[0].length]);
  }
}

function compact(block) {
  // 压成单行：换行变空格，连续空白收敛；SVG 文本节点默认折叠空白，语义不变
  return block.replace(/[ \t]*\r?\n[ \t]*/g, ' ').replace(/[ \t]{2,}/g, ' ');
}

function wrapGraphics(markdown) {
  const skip = [];
  collectRanges(markdown, FENCE_RE, skip);
  collectRanges(markdown, INLINE_CODE_RE, skip);
  const isSkipped = (index) => skip.some(([s, e]) => index >= s && index < e);

  let out = '';
  let cursor = 0;
  let match;
  BLOCK_RE.lastIndex = 0;

  while ((match = BLOCK_RE.exec(markdown)) !== null) {
    if (isSkipped(match.index)) continue;
    out += markdown.slice(cursor, match.index);
    out += '\n\n<div>' + compact(match[0]) + '</div>\n\n';
    cursor = match.index + match[0].length;
  }

  if (cursor === 0) return markdown;
  return out + markdown.slice(cursor);
}

hexo.extend.filter.register('before_post_render', function (data) {
  if (typeof data.content !== 'string') return data;
  if (!OPEN_RE.test(data.content)) return data;
  data.content = wrapGraphics(data.content);
  return data;
});
