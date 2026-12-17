'use strict'

/**
 * 构建时统计博客内容，输出 /portfolio/blog-stats.json。
 *
 * source/portfolio 是静态页面，篇数与最新文章不再写死：
 * 页面运行时读取该 JSON 渲染「技术写作」中的总数、四条主线篇数及每栏最新文章，
 * 新增或删除文章后无需手工改数字或改链接。
 *
 * 筛选口径与主题里的栏目页保持一致：
 *   CS Learning = CS-Fundamentals + CS-Principles
 *   Algorithms = Algorithms
 *   Systems = Systems
 *   Research Notes = Research-Notes
 * 每个栏目只保留按发布日期倒序的最新若干篇。
 */

const LINE_CATEGORIES = {
  cs: ['CS-Fundamentals', 'CS-Principles'],
  algorithms: ['Algorithms'],
  systems: ['Systems'],
  research: ['Research-Notes']
}

// 每个栏目展示的最新文章条数
const LATEST_COUNT = 3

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

function formatDate(date) {
  const d = new Date(date)
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate())
}

function today() {
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
}

hexo.extend.generator.register('portfolio_blog_stats', function (locals) {
  const posts = locals.posts.toArray().sort(function (a, b) {
    return b.date.valueOf() - a.date.valueOf()
  })

  const lines = {}
  Object.keys(LINE_CATEGORIES).forEach(function (key) {
    const names = LINE_CATEGORIES[key]
    const matched = posts.filter(function (post) {
      return categoryNames(post).some(function (name) { return names.includes(name) })
    })
    lines[key] = {
      count: matched.length,
      latest: matched.slice(0, LATEST_COUNT).map(function (post) {
        return {
          title: post.title,
          url: '/' + String(post.path || '').replace(/^\/+/, ''),
          date: formatDate(post.date)
        }
      })
    }
  })

  return {
    path: 'portfolio/blog-stats.json',
    data: JSON.stringify({ generatedAt: today(), total: posts.length, lines: lines }, null, 2)
  }
})
