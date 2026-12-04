/* 文章页右栏跟随滚动。
   sticky 本身由 CSS 负责（source/self/redesign.css 的 .post-rail）。
   CSS 解决不了的是高度：侧栏比视口高时，top: 20px 会把它的顶钉住，
   底部几张卡片就永远看不到。这里按实际高度反算：
   比视口矮 -> 顶在上方 20px；比视口高 -> top 取负值，让底边停在视口下沿，
   滚动过程中整栏内容都会经过视野。

   侧栏高度不是一次成型的：目录卡片由主题脚本在 load 后填充，
   系列卡片、图片、字体也会二次撑开，所以用 ResizeObserver 跟踪。 */
(() => {
  const rail = document.querySelector('.post-rail')
  if (!rail) return

  const GAP = 20
  const MIN_WIDE = 901

  function fit () {
    if (!document.contains(rail)) return       // 已被 pjax 换掉的旧节点
    if (window.innerWidth < MIN_WIDE) {        // 窄屏侧栏在正文下方，不需要粘
      rail.style.top = ''
      return
    }
    const height = rail.offsetHeight
    const viewport = window.innerHeight
    const top = height + GAP * 2 > viewport ? viewport - height - GAP : GAP
    if (rail.dataset.railTop !== String(top)) {
      rail.dataset.railTop = String(top)
      rail.style.top = top + 'px'
    }
  }

  fit()
  window.addEventListener('resize', fit)
  window.addEventListener('load', fit)
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(fit)
    observer.observe(rail)
  } else {
    setTimeout(fit, 300)
    setTimeout(fit, 1200)
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit)
})()
