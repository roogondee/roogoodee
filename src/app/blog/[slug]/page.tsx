import { createClient } from '@supabase/supabase-js'
import Link from 'next/link'
import Image from 'next/image'
import { notFound, permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import ShareButtons from '@/components/ui/ShareButtons'
import NavBar from '@/components/ui/NavBar'
import MediaBlock from '@/components/ui/MediaBlock'
import ArticleShortVideo from '@/components/ui/ArticleShortVideo'
import ArticleQuiz from '@/components/quiz/ArticleQuiz'
import CertPromoBanner from '@/components/ui/CertPromoBanner'
import { hospitalUrlFor } from '@/config/moved-to-hospital'
import { BlogPostCTA, BlogShareLabel, BlogAskMore, BlogRelatedTitle, BlogAssessBefore, BlogBreadcrumb, BlogServiceCTA } from '@/components/ui/BlogLabels'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export const revalidate = 60

export async function generateStaticParams() {
  const { data } = await supabase
    .from('posts')
    .select('slug')
    .eq('status', 'published')
    .neq('service', 'news')
  return (data || []).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const slug = decodeURIComponent(params.slug)
  const { data } = await supabase.from('posts').select('title,meta_desc,image_url,focus_kw,service').eq('slug', slug).single()
  if (!data) return {}
  return {
    title: data.title + ' — รู้ก่อนดี(รู้งี้)',
    description: data.meta_desc,
    keywords: data.focus_kw,
    openGraph: {
      title: data.title + ' — รู้ก่อนดี(รู้งี้)',
      description: data.meta_desc,
      images: data.image_url ? [data.image_url] : [],
      type: 'article',
    },
    alternates: { canonical: `https://roogondee.com/blog/${slug}` },
  }
}

// All eight verticals. Articles for the newer four used to render a grey
// badge showing the raw service slug and no link back to their landing page.
const SERVICE_LABELS: Record<string, string> = {
  std: 'STD & PrEP HIV', glp1: 'GLP-1 ลดน้ำหนัก', ckd: 'CKD Clinic', foreign: 'แรงงานต่างด้าว',
  mens: 'สุขภาพชายวัย 40+', women: 'สุขภาพเพศหญิง', mind: 'สุขภาพจิต & ความสัมพันธ์',
  dna: 'DNA พิสูจน์บิดา-บุตร',
}
const SERVICE_COLORS: Record<string, string> = {
  std: 'bg-rose-100 text-rose-700', glp1: 'bg-emerald-100 text-emerald-700',
  ckd: 'bg-blue-100 text-blue-700', foreign: 'bg-amber-100 text-amber-700',
  mens: 'bg-indigo-100 text-indigo-700', women: 'bg-pink-100 text-pink-700',
  mind: 'bg-violet-100 text-violet-700', dna: 'bg-sky-100 text-sky-700',
}
const SERVICE_PAGES: Record<string, string> = {
  std: '/std', glp1: '/glp1', ckd: '/ckd', foreign: '/foreign',
  mens: '/mens', women: '/women', mind: '/mind', dna: '/dna',
}
// Verticals without a calculator point at their quiz instead.
const SERVICE_TOOLS: Record<string, { href: string; label: string; icon: string }> = {
  std:     { href: '/tools#prep', label: 'ทำ PrEP Risk Quiz', icon: '🔴' },
  glp1:    { href: '/tools#bmi', label: 'คำนวณ BMI & GLP-1', icon: '💉' },
  ckd:     { href: '/tools#egfr', label: 'คำนวณ eGFR (CKD)', icon: '🫘' },
  foreign: { href: '/contact?service=foreign', label: 'ขอใบเสนอราคา B2B', icon: '📋' },
  mens:    { href: '/quiz/mens', label: 'ทำแบบประเมินสุขภาพชาย', icon: '🧔' },
  women:   { href: '/quiz/women', label: 'ทำแบบประเมินสุขภาพเพศหญิง', icon: '🌸' },
  mind:    { href: '/quiz/mind', label: 'ทำแบบประเมินสุขภาพใจ', icon: '🧠' },
  dna:     { href: '/quiz/dna', label: 'ประเมินเคส DNA ฟรี', icon: '🧬' },
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const slug = decodeURIComponent(params.slug)
  // Education posts that moved to the hospital site, doctor-reviewed (301).
  const moved = hospitalUrlFor(slug)
  if (moved) permanentRedirect(moved)
  const { data: post } = await supabase
    .from('posts')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .neq('service', 'news')
    .single()

  if (!post) notFound()

  // Fetch 3 related posts (same service, different slug)
  const { data: related } = await supabase
    .from('posts')
    .select('id,title,slug,service,image_url,published_at')
    .eq('status', 'published')
    .eq('service', post.service)
    .neq('slug', slug)
    .order('published_at', { ascending: false })
    .limit(3)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.meta_desc || post.excerpt || '',
    image: post.image_url || '',
    datePublished: post.published_at || '',
    dateModified: post.published_at || '',
    author: { '@type': 'Organization', name: 'รู้ก่อนดี(รู้งี้)', url: 'https://roogondee.com' },
    publisher: {
      '@type': 'Organization',
      name: 'รู้ก่อนดี(รู้งี้) — บริษัท เจียรักษา จำกัด',
      url: 'https://roogondee.com',
      logo: { '@type': 'ImageObject', url: 'https://roogondee.com/favicon.ico' },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `https://roogondee.com/blog/${post.slug}` },
    keywords: post.focus_kw || '',
    inLanguage: 'th',
  }

  // Daily summary clip (scripts/daily_video.py) — VideoObject lets Google show it in video results
  const videoLd = post.short_video_url
    ? {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: post.video_script?.youtube_title || post.title,
        description: post.meta_desc || post.excerpt || post.title,
        thumbnailUrl: post.image_url ? [post.image_url] : [],
        uploadDate: post.video_created_at || post.published_at || '',
        contentUrl: post.short_video_url,
        ...(post.video_script?.render?.duration
          ? { duration: `PT${Math.round(post.video_script.render.duration)}S` }
          : {}),
        inLanguage: 'th',
      }
    : null

  const tool = SERVICE_TOOLS[post.service]

  return (
    <main className="min-h-screen bg-cream">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {videoLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoLd) }} />}

      <NavBar ctaHref={`/contact?service=${post.service}`} />

      <article className="pt-24 md:pt-28 pb-16 md:pb-24 max-w-3xl mx-auto px-6">
        <BlogBreadcrumb service={post.service} />

        {/* Cover media (video takes priority over image) */}
        {(post.video_url || post.image_url) && (
          <div className="mb-6 md:mb-8">
            <MediaBlock
              imageUrl={post.image_url}
              videoUrl={post.video_url}
              alt={post.title}
              priority
              sizes="(max-width: 768px) 100vw, 768px"
            />
          </div>
        )}

        {/* Title */}
        <h1 className="font-display text-3xl md:text-4xl text-forest leading-tight mb-3 md:mb-4">{post.title}</h1>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-8 md:mb-10">
          <p className="text-muted text-sm">
            {post.published_at ? new Date(post.published_at).toLocaleDateString('th-TH', { year:'numeric', month:'long', day:'numeric' }) : ''}
            {post.focus_kw && <span className="ml-3 text-xs text-muted/60">#{post.focus_kw.split(',')[0].trim()}</span>}
          </p>
          <div className="sm:ml-auto">
            <ShareButtons url={`https://roogondee.com/blog/${post.slug}`} title={post.title} />
          </div>
        </div>

        {/* Tool inline CTA (before article) */}
        {tool && <BlogAssessBefore href={tool.href} icon={tool.icon} label={tool.label} />}

        {post.short_video_url && (
          <ArticleShortVideo src={post.short_video_url} poster={post.image_url} slug={post.slug} service={post.service} />
        )}

        {/* Article content */}
        <div className="article-body" dangerouslySetInnerHTML={{ __html: post.content || '' }} />

        {/* Inline lite quiz — auto-embedded for all articles based on service */}
        <ArticleQuiz service={post.service} slug={post.slug} articleTitle={post.title} />

        <BlogServiceCTA service={post.service} />

        {/* Main CTA */}
        <BlogPostCTA service={post.service} />

        {/* Verifiable medical certificate — site-wide promo */}
        <CertPromoBanner position="blog_post" className="mt-8" />

        {/* Share bottom */}
        <div className="mt-8 bg-white border border-mint/15 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <BlogShareLabel />
          <div className="sm:ml-auto">
            <ShareButtons url={`https://roogondee.com/blog/${post.slug}`} title={post.title} />
          </div>
        </div>

        {/* Ask a question */}
        <BlogAskMore />

        {/* Related posts */}
        {related && related.length > 0 && (
          <div className="mt-12">
            <BlogRelatedTitle />
            <div className="space-y-3">
              {related.map(r => (
                <Link key={r.id} href={`/blog/${r.slug}`} className="flex items-center gap-4 bg-white border border-mint/15 rounded-xl p-4 hover:border-mint hover:shadow-sm transition-all">
                  {r.image_url && (
                    <div className="w-16 h-12 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100 relative">
                      <Image src={r.image_url} alt={r.title} fill className="object-cover" sizes="64px" />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-forest line-clamp-2 leading-tight">{r.title}</p>
                    <p className="text-xs text-muted mt-1">{r.published_at ? new Date(r.published_at).toLocaleDateString('th-TH') : ''}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </article>
    </main>
  )
}
