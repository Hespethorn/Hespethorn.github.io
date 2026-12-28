'use strict'

// Keep the original CC grant visible only on previously licensed posts.
const legacy = new Set(require('../legacy-posts.json'))
hexo.extend.helper.register('previously_cc', post => legacy.has(String(post.abbrlink)))
hexo.extend.helper.register('use_hnc_license', post =>
  post.layout === 'post' && !post.copyright_info && !post.copyright_author &&
  !post.copyright_url && post.license !== false
)
