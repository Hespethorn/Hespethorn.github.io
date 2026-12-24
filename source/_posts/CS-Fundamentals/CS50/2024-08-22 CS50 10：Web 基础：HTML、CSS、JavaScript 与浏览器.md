---
title: CS50 10：Web 基础：HTML、CSS、JavaScript 与浏览器
date: 2024-08-22
categories: [CS-Fundamentals, CS50]
tags: [HTML, CSS, JavaScript, HTTP]
series: [CS50]
katex: true
abbrlink: cs500110
---

## 一、层次分离

本篇讨论 Web 基础。浏览器呈现的页面，往往同时包含内容、视觉样式和交互行为。如果把三类责任混在一起，修改布局可能影响业务逻辑，新增一个按钮也可能破坏原有页面。

HTML 是结构化文档，描述标题、表单、链接与内容的语义。CSS 描述表现，例如盒模型、布局和响应式规则。JavaScript 则能监听事件、更新状态、修改 DOM 或发起网络请求。

| 技术 | 责任 | 常见错误 |
| --- | --- | --- |
| HTML | 结构和语义 | 用 `div` 代替所有原生控件 |
| CSS | 呈现与布局 | 固定像素依赖单一屏幕 |
| JS | 状态和事件 | 直接从 UI 文本推导业务状态 |

**Web 基础的价值在于先划清内容、样式与行为三层责任，再把请求、文档结构和事件组织成稳定接口。**

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 240" width="100%" font-family="system-ui, sans-serif">
  <rect width="680" height="240" rx="12" fill="#f7f9fc"/>
  <text x="340" y="27" text-anchor="middle" font-size="17" font-weight="bold" fill="#1f2933">从 URL 到页面渲染</text>
  <rect x="30" y="52" width="110" height="40" rx="6" fill="#dbeafe"/>
  <text x="85" y="77" text-anchor="middle" font-size="13" fill="#1f2933">URL</text>
  <line x1="140" y1="72" x2="175" y2="72" stroke="#64748b" stroke-width="2"/>
  <polygon points="182,72 172,67 172,77" fill="#64748b"/>
  <rect x="182" y="52" width="130" height="40" rx="6" fill="#dbeafe"/>
  <text x="247" y="77" text-anchor="middle" font-size="13" fill="#1f2933">HTTP 请求/响应</text>
  <line x1="312" y1="72" x2="347" y2="72" stroke="#64748b" stroke-width="2"/>
  <polygon points="354,72 344,67 344,77" fill="#64748b"/>
  <rect x="354" y="52" width="150" height="40" rx="6" fill="#fef3c7"/>
  <text x="429" y="77" text-anchor="middle" font-size="13" fill="#1f2933">HTML / CSS / JS</text>
  <line x1="504" y1="72" x2="539" y2="72" stroke="#64748b" stroke-width="2"/>
  <polygon points="546,72 536,67 536,77" fill="#64748b"/>
  <rect x="546" y="52" width="104" height="40" rx="6" fill="#d1fae5"/>
  <text x="598" y="77" text-anchor="middle" font-size="13" fill="#1f2933">DOM + CSSOM</text>
  <path d="M598 92 L598 126" stroke="#64748b" stroke-width="2" fill="none"/>
  <polygon points="598,133 593,123 603,123" fill="#64748b"/>
  <rect x="528" y="133" width="140" height="40" rx="6" fill="#d1fae5"/>
  <text x="598" y="158" text-anchor="middle" font-size="13" fill="#1f2933">布局 → 绘制</text>
  <rect x="30" y="133" width="440" height="40" rx="6" fill="#fee2e2"/>
  <text x="250" y="158" text-anchor="middle" font-size="13" fill="#1f2933">JS 事件与状态更新（只改状态，再由 DOM 渲染）</text>
  <path d="M470 153 L525 153" stroke="#64748b" stroke-width="2" fill="none"/>
  <polygon points="532,153 522,148 522,158" fill="#64748b"/>
  <text x="340" y="208" text-anchor="middle" font-size="12" fill="#64748b">URI 标识资源，HTTP 方法与状态码表达请求/响应语义</text>
  <text x="340" y="226" text-anchor="middle" font-size="12" fill="#64748b">HTTPS 保护传输链路，不替代应用身份验证与输入校验</text>
</svg>

URI 标识资源，HTTP 方法和状态码表达请求与响应语义。`GET` 通常用于读取，`POST` 常用于提交处理；不能仅靠方法名称保障服务端实现遵循安全或幂等约定。浏览器开发者工具可检查网络请求、DOM 和样式，但本次示例仅在 Node.js 验证纯 JavaScript 的业务函数，没有执行浏览器视觉渲染。

## 二、状态与事件

创建一个简单学习时间计数页面。状态是分钟数 $v$，按钮发出 `add` 或 `reset` 事件，DOM 只是渲染结果。重复渲染不能积累状态，数值上限为 120 分钟：

$$
v'=\begin{cases}
0 & \text{action}=\text{reset}\\
\min(120,\,v+15) & \text{action}=\text{add}
\end{cases}
$$

核心函数与浏览器 DOM 分离，在 Node 中进行真实断言；HTML 和 CSS 用于示范加载与语义组织。用 `textContent` 而非 `innerHTML` 写入显示值，避免把外部字符串解释成 HTML。

## 三、实测核验

以下是独立构造的最小教育示例。需要 Node.js 验证 JS 核心逻辑；本例未执行浏览器渲染或部署。

**index.html**

```html
<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Learning Counter</title><link rel="stylesheet" href="style.css"></head>
<body>
<main class="card">
  <h1>学习分钟数</h1>
  <p><output id="value" aria-live="polite">0</output> 分钟</p>
  <button id="add" type="button">增加 15 分钟</button>
  <button id="reset" type="button">重置</button>
</main>
<script src="counter.js"></script><script src="ui.js"></script>
</body></html>
```

**style.css**

```css
* { box-sizing:border-box; }
body { font: 1rem system-ui,sans-serif; margin: 1rem; }
.card { max-width: 32rem; margin: auto; padding: 1.25rem;
        border: 1px solid #aaa; border-radius: .5rem; }
button { padding: .6rem; margin: .25rem; }
button:focus-visible { outline: 3px solid #1753a2; }
```

**counter.js**

```javascript
function step(value, action) {
  if (!Number.isInteger(value) || value < 0 || value > 120)
    throw new RangeError("bad state");
  if (action === "reset") return 0;
  if (action === "add") return Math.min(120, value + 15);
  throw new Error("bad action");
}
if (typeof module !== "undefined") module.exports = step;
```

**ui.js**

```javascript
let minutes = 0;
const target = document.getElementById("value");
function onAction(action) {
  minutes = step(minutes, action);
  target.textContent = String(minutes);
}
document.getElementById("add").addEventListener("click", () => onAction("add"));
document.getElementById("reset").addEventListener("click", () => onAction("reset"));
```

**test.js**

```javascript
const assert = require("node:assert/strict");
const step = require("./counter.js");
let n = 0;
for (let i=0; i<10; i++) n=step(n,"add");
assert.equal(n,120);
console.log("capped:",n);
n=step(n,"reset");
assert.equal(n,0);
assert.throws(()=>step(-1,"add"),RangeError);
assert.throws(()=>step(0,"unknown"),Error);
console.log("reset:",n,"invalid events rejected");
```

**执行命令**

```bash
node --check ui.js
node test.js
```

**实际输出**（2026-12-24 Linux 开发环境，非跨平台承诺）

```text
$ node --check ui.js


$ node test.js
capped: 120
reset: 0 invalid events rejected
```

逐项核验：

| 验证项目 | 实际结果 | 依据 |
| --- | --- | --- |
| 连续 10 次 `add` | `capped: 120` | $\min(120,v+15)$ 封顶 |
| `reset` | `0` | 显式归零 |
| 非法状态与事件 | 抛出 `RangeError` / `Error` | 入口守卫，断言通过 |

## 四、读懂结果

状态达到上限后继续增加仍然得到 120；重置返回 0，非法状态和事件都触发明确异常。Node 执行的是与浏览器 UI 共用的纯函数模块，检查了 `ui.js` 的语法，未对按钮、键盘焦点、屏幕布局或浏览器兼容性进行运行验收。可将四个页面文件放在同一目录后本地打开 `index.html` 手工观察。

**把业务状态与 DOM 渲染分离，才能让核心逻辑脱离浏览器在 Node 中真实断言。**

## 五、工程边界

| 易错判断 | 更准确的说法 |
| --- | --- |
| 用 `innerHTML` 插入用户可控文本 | 可能被解释为标记或脚本，应使用 `textContent` |
| 样式固定宽度即可 | 窄屏会溢出，应配合响应式规则 |
| 把 DOM 显示值当业务源状态 | 重绘时难以保持一致，应保存独立状态变量 |
| 查询元素过早 | 事件注册须在 DOM 元素创建之后 |
| Node 测试通过等于浏览器功能正常 | 未覆盖视觉渲染与浏览器兼容性 |

## 六、自测与小结

1. 在 CSS 中限制按钮宽度并测试手机宽度，检查文字不截断。
2. 新增减 15 分钟事件，边界最小为 0，添加 Node 断言。
3. 引入本地存储前，先说明页面刷新后应该保留什么状态。
4. 用开发者工具查看资源加载顺序和错误；不要把本地打开文件与经过 HTTP 服务器加载当作完全相同的环境。

浏览器是客户端，能够维护交互状态并向服务端交换数据。

---

**相关阅读**：
- [CS50 09：人工智能：搜索、学习与生成模型的边界](/posts/cs500109/)
- [CS50 11：Flask：请求、模板与服务端验证](/posts/cs500111/)
- [CSAPP 01：位、字节与整数表示](/posts/csapp-01/)
