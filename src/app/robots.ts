import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/dmglp/staff', '/verify/', '/lab/r/', '/hr', '/r/'] },
    sitemap: 'https://roogondee.com/sitemap.xml',
  }
}
