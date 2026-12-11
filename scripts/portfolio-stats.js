'use strict'

/**
 * 构建时统计博客篇数，输出 /portfolio/blog-stats.json。
 *
 * source/portfolio 是静态页面，篇数不再写死在脚本里：
 * 页面运行时读取该 JSON 更新「技术写作」中的总数与四条主线篇数，
 * 新增文章后无需再手工改数字。
 *
 * 主线口径与主题里的栏目页保持一致：
 *   CS 学习线 = CS-Fundamentals + CS-Principles
 *   算法与数据结构 = Algorithms
 *   系统与工程 = Systems
 *   科研笔记 = Research-Notes
 */

const LINE_CATEGORIES = {
  cs: ['CS-Fundamentals', 'CS-Principles'],
  algorithms: ['Algorithms'],
  systems: ['Systems'],
  research: ['Research-Notes']
}

function categoryNames(post) {
  const categories = post.categories
  if (!categories) return []
  const list = Array.isArray(categories)
    ? categories
    : Array.isArray(categories.data)
      ? categories.data
      : typeof categories.toArray === 'function'
        ? categories.toArray()
        : []
  return list.map(item => (item && item.name) || '').filter(Boolean)
}

function today() {
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
}

hexo.extend.generator.register('portfolio_blog_stats', function (locals) {
  const posts = locals.posts.toArray()
  const lines = {}
  Object.keys(LINE_CATEGORIES).forEach(function (key) {
    const names = LINE_CATEGORIES[key]
    lines[key] = posts.filter(function (post) {
      return categoryNames(post).some(function (name) { return names.includes(name) })
    }).length
  })

  return {
    path: 'portfolio/blog-stats.json',
    data: JSON.stringify({ generatedAt: today(), total: posts.length, lines: lines }, null, 2)
  }
})
