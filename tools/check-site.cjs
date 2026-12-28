const assert = require('node:assert/strict')
const { readFileSync, statSync } = require('node:fs')

for (const path of [
  'index.html', 'archives/index.html', '404.html',
  'css/index.css', 'js/main.js', 'js/utils.js',
  'portfolio/index.html', 'portfolio/style.css', 'portfolio/script.js',
  'atom.xml', 'search.xml', 'sitemap.xml', 'robots.txt'
]) {
  const file = statSync('public/' + path)
  assert(file.isFile() && file.size > 0, `Invalid output: ${path}`)
}

const stats = JSON.parse(readFileSync('public/portfolio/blog-stats.json', 'utf8'))
assert(Number.isInteger(stats.total) && stats.total > 0, 'Missing portfolio post count')
const search = readFileSync('public/search.xml', 'utf8')
const urls = Array.from(search.matchAll(/<url>(.*?)<\/url>/g), match => match[1])
assert.equal(new Set(urls).size, stats.total, 'Search and portfolio post counts differ')
for (const url of urls) {
  const path = decodeURI(new URL(url, 'https://localhost').pathname)
  const file = 'public' + (path.endsWith('/') ? path + 'index.html' : path)
  assert(statSync(file).size > 0, `Empty search target: ${url}`)
}
assert.doesNotMatch(search, /<title>[^<]*内容规划<\/title>/)
console.log(`Site checks passed. Portfolio reports ${stats.total} posts.`)
