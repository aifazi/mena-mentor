'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';
import { Section } from '@/components/layout/section';
import { AnimatedGlowRing } from '@/components/ui/animated-icons';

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

const postsMap: Record<
  string,
  {
    title: string;
    date: string;
    category: string;
    readTime: string;
    author: string;
    content: string[];
  }
> = {
  'company-formation-2024': {
    title: 'Complete Guide to UAE Company Formation in 2024',
    date: 'Mar 15, 2024',
    category: 'Company Formation',
    readTime: '8 min read',
    author: 'MENA MENTOR Team',
    content: [
      "The United Arab Emirates has established itself as one of the world's most attractive destinations for entrepreneurs and investors. With its strategic location, business-friendly policies, and world-class infrastructure, starting a company in the UAE offers unparalleled opportunities.",
      'There are three main jurisdictions for company formation in the UAE: Mainland, Free Zone, and Offshore. Each has its own advantages, requirements, and considerations.',
      'Mainland companies operate anywhere in the UAE market and are regulated by the Department of Economic Development (DED) of the respective emirate. Recent reforms now allow 100% foreign ownership for most business activities, making mainland setup more attractive than ever.',
      'Free zones offer 100% foreign ownership, tax exemptions, and simplified setup processes, but restrict trading within the local UAE market unless through a local distributor. There are over 40 free zones in the UAE, each specializing in different industries.',
      'Offshore companies are ideal for international holding structures, asset protection, and tax planning. They cannot operate within the UAE market but offer confidentiality and zero taxation.',
      'The company formation process typically takes between 3-14 business days depending on the jurisdiction and business activity. Key steps include selecting the jurisdiction, reserving a trade name, preparing legal documents, obtaining initial approval, and submitting the license application.',
      'Working with a professional business setup consultant can significantly streamline this process. From jurisdiction selection to document preparation and government submissions, expert guidance ensures a smooth and efficient setup experience.',
    ],
  },
  'golden-visa-requirements': {
    title: 'UAE Golden Visa: Eligibility and Application Guide',
    date: 'Feb 28, 2024',
    category: 'Visa',
    readTime: '6 min read',
    author: 'MENA MENTOR Team',
    content: [
      'The UAE Golden Visa is a long-term residency visa valid for 10 years, renewable automatically. It allows foreign nationals to live, work, and study in the UAE without the need for a local sponsor.',
      'Eligibility categories include investors, entrepreneurs, talented professionals (in science, arts, sports, and technology), and exceptional students. Each category has specific criteria that applicants must meet.',
      'For investors, the minimum requirement is a property investment of AED 2 million or a deposit in an approved investment fund. The investment must be maintained for the visa duration.',
      'Entrepreneurs must own or partner in a startup valued at AED 500,000 or more, or have approval from an accredited business incubator in the UAE.',
      'The application process involves submitting required documents, undergoing medical and security checks, and obtaining approval from the relevant authority. Processing time varies from 2-4 weeks for eligible applicants.',
      'Benefits of the Golden Visa include 10-year residency, 100% business ownership, the ability to sponsor family members, and no requirement for a local sponsor.',
    ],
  },
  'corporate-tax-guide': {
    title: 'UAE Corporate Tax: What Businesses Need to Know',
    date: 'Feb 10, 2024',
    category: 'Tax',
    readTime: '10 min read',
    author: 'MENA MENTOR Team',
    content: [
      "The UAE introduced a federal Corporate Tax (CT) regime effective for financial years starting on or after June 1, 2023. This marks a significant shift in the UAE's tax landscape and affects most businesses operating in the country.",
      'The standard CT rate is 9% on taxable profits exceeding AED 375,000. Profits up to AED 375,000 are taxed at 0%, providing a significant exemption for small businesses and startups.',
      'All taxable persons must register for CT with the Federal Tax Authority (FTA). Registration deadlines vary based on the date of incorporation and the financial year end.',
      'Businesses are required to maintain proper financial records, prepare financial statements in accordance with acceptable accounting standards, and file annual CT returns within 9 months of the financial year end.',
      "Transfer pricing rules apply to transactions with related parties and connected persons. Businesses must maintain transfer pricing documentation to demonstrate arm's length pricing.",
      'Free zone businesses that meet specific conditions may continue to benefit from 0% CT on qualifying income. However, they must maintain adequate substance and comply with regulatory requirements.',
      'Penalties for non-compliance include late registration fees, late filing penalties, and potential penalties for incorrect returns. It is essential to stay on top of CT compliance obligations to avoid these penalties.',
    ],
  },
  'freezone-vs-mainland': {
    title: 'Free Zone vs Mainland: Choosing the Right Jurisdiction',
    date: 'Jan 22, 2024',
    category: 'Company Formation',
    readTime: '7 min read',
    author: 'MENA MENTOR Team',
    content: [
      'One of the most important decisions when starting a business in the UAE is choosing between a free zone and mainland company setup. Each option offers distinct advantages depending on your business model and goals.',
      'Free zone companies are ideal for businesses that primarily operate internationally or within their specific free zone. They offer 100% foreign ownership, simplified setup procedures, and tax benefits. However, they face restrictions on trading directly in the local UAE market.',
      'Mainland companies can trade anywhere in the UAE and with government entities. Recent reforms allowing 100% foreign ownership for most activities have made mainland setup more appealing for many entrepreneurs.',
      'Cost is another key factor. Free zone packages typically start from AED 9,500 and include flexible workspace options. Mainland setup costs are generally higher, starting from AED 20,000, but offer unrestricted market access.',
      'The choice ultimately depends on your business activities, target market, and long-term plans. For businesses targeting the local UAE market, mainland is usually the better choice. For international trading or professional services, free zones offer excellent value.',
      'Many businesses opt for a combination structure — a mainland company for local operations and a free zone company for international activities. This approach maximizes flexibility while optimizing costs.',
    ],
  },
  'aml-compliance': {
    title: 'AML Compliance for UAE Businesses: A Complete Checklist',
    date: 'Jan 5, 2024',
    category: 'Compliance',
    readTime: '5 min read',
    author: 'MENA MENTOR Team',
    content: [
      'The UAE has implemented a robust Anti-Money Laundering (AML) framework aligned with Financial Action Task Force (FATF) standards. All Relevant Non-Financial Businesses and Professions (DNFBPs) must comply with AML regulations.',
      'First, determine if your business is a "Designated Non-Financial Business or Profession" (DNFBP) under UAE law. This includes real estate agents, dealers in precious metals/stones, auditors, accountants, and corporate service providers.',
      'DNFBPs must register with the relevant supervisory authority (such as MOE for corporate service providers) and implement an AML compliance program that includes risk assessment, customer due diligence (CDD), and ongoing monitoring.',
      "Customer Due Diligence (CDD) is at the core of AML compliance. Businesses must identify and verify their customers' identities, understand the nature of their business, and monitor transactions for suspicious activity.",
      'Suspicious Transaction Reports (STRs) must be filed with the Financial Intelligence Unit (FIU) when there are reasonable grounds to suspect money laundering or terrorist financing.',
      'Record-keeping requirements mandate that CDD records be maintained for at least 5 years after the business relationship ends, and transaction records for at least 5 years after execution.',
      'Non-compliance with AML regulations can result in significant penalties, including fines, license suspension, and criminal liability. Regular training and compliance audits are essential to stay compliant.',
    ],
  },
  'visa-process-timeline': {
    title: 'UAE Investor Visa: Process Timeline and Documents',
    date: 'Dec 18, 2023',
    category: 'Visa',
    readTime: '6 min read',
    author: 'MENA MENTOR Team',
    content: [
      'The UAE Investor Visa allows foreign investors to reside in the UAE based on their business ownership. The visa is typically valid for 2-3 years and is renewable.',
      'To qualify for an Investor Visa, you must be a shareholder in a UAE company. The minimum share capital requirement varies by jurisdiction but typically starts from AED 50,000 for free zone establishments.',
      'The application process begins with obtaining an entry permit, followed by medical screening and biometrics submission at authorized typing centers. Once approved, the visa is stamped in your passport.',
      'After visa stamping, applicants must apply for an Emirates ID. The entire process typically takes 2-4 weeks from start to finish, depending on the completeness of documentation.',
      'Required documents include valid passport copy, passport-sized photographs, company trade license and memorandum of association, tenancy contract (EJARI), and medical fitness certificate.',
      'Investor Visa holders can sponsor their spouse, children, and parents for residency. The visa also allows multiple entries and exits from the UAE throughout its validity period.',
    ],
  },
};

export default function BlogPostPage() {
  const params = useParams();
  const slug = params.slug as string;
  const post = postsMap[slug];
  const { t } = useI18n();
  const tb = t.blog;

  if (!post) {
    return (
      <Section>
        <div className="max-w-lg mx-auto text-center py-20">
          <h1 className="text-2xl font-bold mb-2">{tb.notFound}</h1>
          <p className="text-muted-foreground mb-6">{tb.notFoundDesc}</p>
          <Link
            href="/blog"
            className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all"
          >
            {tb.backToBlog}
          </Link>
        </div>
      </Section>
    );
  }

  return (
    <>
      {/* ── Hero ──────────────────────────── */}
      <section className="relative pt-32 pb-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />
        <div className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            &larr; {tb.backToBlog}
          </Link>
          <div className="flex items-center gap-4 mb-4 text-xs">
            <span className="text-primary font-medium">{post.category}</span>
            <span className="text-muted-foreground">{post.date}</span>
            <span className="text-muted-foreground">{post.readTime}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4">
            {post.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tb.by} {post.author}
          </p>
        </div>
      </section>

      {/* ── Image Placeholder ────────────── */}
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 mb-12">
        <div className="w-full aspect-video rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center border border-border/50">
          <svg
            className="w-16 h-16 text-primary/20"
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
      </div>

      {/* ── Content ────────────────────────── */}
      <Section>
        <div className="max-w-3xl mx-auto">
          <AnimatedSection>
            <div className="space-y-6">
              {post.content.map((paragraph, i) => (
                <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>
          </AnimatedSection>

          {/* Share */}
          <AnimatedSection>
            <div className="mt-12 pt-8 border-t border-border/50">
              <p className="text-xs text-muted-foreground mb-3">{tb.share}</p>
              <div className="flex gap-2">
                {['Twitter', 'LinkedIn', 'Facebook'].map((s) => (
                  <span
                    key={s}
                    className="text-xs border border-border px-3 py-1.5 rounded-full text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </Section>

      {/* ── CTA ────────────────────────────── */}
      <Section dark>
        <div className="text-center">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-4">
            Ready to start your UAE business?
          </h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">
            Get a free consultation and personalized setup plan from our experts.
          </p>
          <Link
            href="/wizard"
            className="relative bg-primary text-primary-foreground px-8 py-3.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
          >
            Start Free Assessment
          </Link>
        </div>
      </Section>
    </>
  );
}
