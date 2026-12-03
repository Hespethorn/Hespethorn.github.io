'use strict'

// 27 篇单篇原则已并入《计算机原则五讲》，旧地址保留跳转，避免外部链接失效。
// 映射表直接内联，避免 scripts/ 下的 .json 被 Hexo 当成脚本加载。
const map = {
  'princ-locality': 'princ-chapter-01',
  'princ-amdahl': 'princ-chapter-01',
  'princ-pareto': 'princ-chapter-01',
  'princ-big-o': 'princ-chapter-01',
  'princ-idempotency': 'princ-chapter-02',
  'princ-cap': 'princ-chapter-02',
  'princ-wal': 'princ-chapter-02',
  'princ-eventual-consistency': 'princ-chapter-02',
  'princ-acid-base': 'princ-chapter-02',
  'princ-end-to-end': 'princ-chapter-03',
  'princ-backpressure': 'princ-chapter-03',
  'princ-postel': 'princ-chapter-03',
  'princ-cache-coherence': 'princ-chapter-03',
  'princ-sliding-window': 'princ-chapter-03',
  'princ-least-astonishment': 'princ-chapter-04',
  'princ-least-privilege': 'princ-chapter-04',
  'princ-fail-fast': 'princ-chapter-04',
  'princ-dbc': 'princ-chapter-04',
  'princ-conway': 'princ-chapter-05',
  'princ-murphy': 'princ-chapter-05',
  'princ-parkinson': 'princ-chapter-05',
  'princ-brooks': 'princ-chapter-05',
  'princ-metcalfe': 'princ-chapter-05',
  'princ-space-time': 'princ-chapter-06',
  'princ-jit': 'princ-chapter-06',
  'princ-pigeonhole': 'princ-chapter-06',
  'princ-refcount-vs-gc': 'princ-chapter-06'
}

hexo.extend.generator.register('princ_redirects', function () {
  return Object.keys(map).map(function (from) {
    const to = '/posts/' + map[from] + '/'
    return {
      path: 'posts/' + from + '/index.html',
      data: function () {
        return [
          '<!DOCTYPE html>',
          '<html lang="zh-CN">',
          '<head>',
          '<meta charset="utf-8">',
          '<title>页面已迁移</title>',
          '<link rel="canonical" href="' + to + '">',
          '<meta name="robots" content="noindex">',
          '<meta http-equiv="refresh" content="0; url=' + to + '">',
          '<script>location.replace(' + JSON.stringify(to) + ')</script>',
          '</head>',
          '<body>',
          '<p>这篇原则已并入《计算机原则五讲》，正在跳转；若未自动跳转，请点击 <a href="' + to + '">这里</a>。</p>',
          '</body>',
          '</html>'
        ].join('')
      }
    }
  })
})
