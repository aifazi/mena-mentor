'use client';

import Link from 'next/link';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';
import { ParticleBackground } from '@/components/layout/particle-background';
import { Section } from '@/components/layout/section';

function AnimatedSection({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { ref, isInView } = useInView();
  return (
    <div ref={ref} className={cn('animate-on-scroll', isInView && 'is-visible', className)}>
      {children}
    </div>
  );
}

const posts = [
  {
    slug: 'company-formation-2024',
    title: 'Complete Guide to UAE Company Formation in 2024',
    excerpt:
      'Everything you need to know about starting a business in the UAE — mainland, free zone, or offshore.',
    date: 'Mar 15, 2024',
    category: 'Company Formation',
    readTime: '8 min read',
  },
  {
    slug: 'golden-visa-requirements',
    title: 'UAE Golden Visa: Eligibility and Application Guide',
    excerpt:
      'Learn about the 10-year renewable visa, eligibility criteria, and the application process for investors.',
    date: 'Feb 28, 2024',
    category: 'Visa',
    readTime: '6 min read',
  },
  {
    slug: 'corporate-tax-guide',
    title: 'UAE Corporate Tax: What Businesses Need to Know',
    excerpt:
      'A practical overview of the 9% corporate tax regime, registration requirements, and compliance deadlines.',
    date: 'Feb 10, 2024',
    category: 'Tax',
    readTime: '10 min read',
  },
  {
    slug: 'freezone-vs-mainland',
    title: 'Free Zone vs Mainland: Choosing the Right Jurisdiction',
    excerpt:
      'Compare the pros and cons of free zone and mainland company setup to find the best fit for your business.',
    date: 'Jan 22, 2024',
    category: 'Company Formation',
    readTime: '7 min read',
  },
  {
    slug: 'aml-compliance',
    title: 'AML Compliance for UAE Businesses: A Complete Checklist',
    excerpt:
      'Stay compliant with UAE anti-money laundering regulations — registration, reporting, and record-keeping.',
    date: 'Jan 5, 2024',
    category: 'Compliance',
    readTime: '5 min read',
  },
  {
    slug: 'visa-process-timeline',
    title: 'UAE Investor Visa: Process Timeline and Documents',
    excerpt:
      'Step-by-step breakdown of the investor visa process from application to stamping and Emirates ID.',
    date: 'Dec 18, 2023',
    category: 'Visa',
    readTime: '6 min read',
  },
];

export default function BlogPage() {
  const { t } = useI18n();
  const tb = t.blog;
  return (
    <>
      <ParticleBackground />

      {/* ── Hero ──────────────────────────── */}
      <section className="relative min-h-[50dvh] flex items-center overflow-hidden pt-24">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border border-primary/20 bg-primary/5 text-2xs sm:text-xs text-primary font-medium mb-6 sm:mb-8 animate-fade-in-up">
            <span className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-primary animate-pulse" />
            {tb.hero.badge}
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 sm:mb-6 animate-fade-in-up">
            {tb.hero.title1} <span className="gradient-text">{tb.hero.title2}</span>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed animate-fade-in-up px-2 sm:px-0">
            {tb.hero.desc}
          </p>
        </div>
      </section>

      {/* ── Posts Grid ────────────────────── */}
      <Section>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <AnimatedSection key={post.slug}>
              <Link href={`/blog/${post.slug}`} className="block h-full group">
                <div className="glass-card p-6 h-full flex flex-col hover:scale-[1.02] transition-all duration-300">
                  {/* Image placeholder */}
                  <div className="w-full aspect-video rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 mb-5 flex items-center justify-center">
                    <svg
                      className="w-8 h-8 text-primary/30"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M6 7.5h3v3H6v-3z"
                      />
                    </svg>
                  </div>

                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-xs text-primary font-medium">{post.category}</span>
                    <span className="text-xs text-muted-foreground">{post.date}</span>
                    <span className="text-xs text-muted-foreground">{post.readTime}</span>
                  </div>

                  <h3 className="font-semibold mb-2 group-hover:text-primary transition-colors">
                    {post.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed flex-1">
                    {post.excerpt}
                  </p>

                  <div className="mt-4 pt-4 border-t border-border/50">
                    <span className="text-xs text-muted-foreground group-hover:text-primary transition-colors">
                      {tb.readMore} &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            </AnimatedSection>
          ))}
        </div>
      </Section>
    </>
  );
}
