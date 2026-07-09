'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';
import { Section, SectionHeader } from '@/components/layout/section';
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

const servicesMap: Record<
  string,
  {
    title: string;
    tagline: string;
    gradient: string;
    overview: string;
    process: { num: string; label: string }[];
    packages: { name: string; price: string; features: string[]; popular?: boolean }[];
    faqs: { q: string; a: string }[];
  }
> = {
  'company-formation': {
    title: 'Company Formation',
    tagline: 'Mainland · Free Zone · Offshore',
    gradient: 'from-primary to-primary/70',
    overview:
      'We guide you through every step of incorporating your business in the UAE — selecting the right jurisdiction, preparing documentation, and securing your trade license. Our team handles all government submissions so you can focus on your business plan.',
    process: [
      { num: '01', label: 'Consultation & Jurisdiction Selection' },
      { num: '02', label: 'Legal Name Reservation' },
      { num: '03', label: 'Document Preparation & Notarization' },
      { num: '04', label: 'License Application Submission' },
      { num: '05', label: 'Trade License & Company Seal Issuance' },
    ],
    packages: [
      {
        name: 'Freelancer License',
        price: 'AED 9,500',
        features: ['Freelance permit', 'Initial approval', '3 visa quotas', 'e-Channel access'],
      },
      {
        name: 'Free Zone Setup',
        price: 'AED 14,900',
        features: ['Free zone license', 'Office/flexi-desk', '5 visa quotas', 'PRO assistance'],
        popular: true,
      },
      {
        name: 'Mainland Setup',
        price: 'AED 24,900',
        features: [
          'Mainland license',
          'Office registration',
          'Unlimited visa quota',
          'Full PRO service',
        ],
      },
    ],
    faqs: [
      {
        q: 'How long does company formation take?',
        a: 'Free zone companies can be formed in 3-5 business days. Mainland setup typically takes 7-14 days depending on activity type and documentation.',
      },
      {
        q: 'What documents do I need?',
        a: 'Passport copy, visa copy (if inside UAE), passport photos, and a brief business plan. Additional documents may be required for regulated activities.',
      },
      {
        q: 'Can a foreigner own 100% of a mainland company?',
        a: 'Yes. Recent UAE law changes allow 100% foreign ownership for most business activities in mainland companies.',
      },
    ],
  },
  'visa-services': {
    title: 'Visa Services',
    tagline: 'Investor · Employee · Family · Golden',
    gradient: 'from-primary to-primary/70',
    overview:
      'Complete visa processing for individuals and companies. From investor visas to family sponsorship, we manage the entire process including medical appointments, biometrics, Emirates ID, and visa stamping.',
    process: [
      { num: '01', label: 'Eligibility Assessment' },
      { num: '02', label: 'Document Collection & Verification' },
      { num: '03', label: 'Medical & Biometrics Appointment' },
      { num: '04', label: 'Emirates ID Application' },
      { num: '05', label: 'Visa Stamping & Delivery' },
    ],
    packages: [
      {
        name: 'Investor Visa',
        price: 'AED 3,500',
        features: ['2-year renewable', 'Medical & biometrics', 'Emirates ID', 'Visa stamping'],
      },
      {
        name: 'Golden Visa',
        price: 'AED 12,500',
        features: [
          '10-year renewable',
          'Priority processing',
          'Medical & biometrics',
          'Family included',
        ],
        popular: true,
      },
      {
        name: 'Family Sponsorship',
        price: 'AED 4,500',
        features: ['Spouse visa', 'Children visa', 'Medical & biometrics', 'Home delivery'],
      },
    ],
    faqs: [
      {
        q: 'How long does visa processing take?',
        a: 'Most visas are processed within 5-10 business days. Golden Visa may take longer due to additional approvals.',
      },
      {
        q: 'Can I sponsor my parents?',
        a: 'Yes, subject to certain income requirements and property criteria set by the UAE government.',
      },
    ],
  },
  'pro-services': {
    title: 'PRO Services',
    tagline: 'Document Attestation · MOHRE · Govt. Clearances',
    gradient: 'from-primary to-primary/70',
    overview:
      'Professional representation for all government-related interactions. Our PRO team handles document typing, attestation, MOHRE registrations, ministry clearances, and license renewals — saving you hours of queuing.',
    process: [
      { num: '01', label: 'Document Collection & Review' },
      { num: '02', label: 'Notarization & Translation' },
      { num: '03', label: 'MOFA Attestation' },
      { num: '04', label: 'MOHRE / Authority Submission' },
      { num: '05', label: 'Document Collection & Delivery' },
    ],
    packages: [
      {
        name: 'Document Attestation',
        price: 'AED 1,500',
        features: [
          'Degree attestation',
          'MOFA certification',
          'Notarization',
          'Translation if needed',
        ],
      },
      {
        name: 'MOHRE Registration',
        price: 'AED 2,500',
        features: ['Employment contracts', 'Immigration card', 'Work permit', 'Digital signature'],
        popular: true,
      },
      {
        name: 'License Renewal',
        price: 'AED 2,000',
        features: [
          'Trade license renewal',
          'EJARI renewal',
          'All government fees',
          'Doorstep delivery',
        ],
      },
    ],
    faqs: [
      {
        q: 'What is document attestation?',
        a: 'The process of authenticating documents for use in the UAE. It involves certification from the issuing country, MOFA, and relevant UAE authorities.',
      },
      {
        q: 'Can you handle urgent requests?',
        a: 'Yes, we offer express processing for most PRO services with additional fees.',
      },
    ],
  },
  compliance: {
    title: 'Compliance & Tax',
    tagline: 'VAT · Corporate Tax · AML · ESR',
    gradient: 'from-primary to-primary/70',
    overview:
      'Stay compliant with UAE and international regulations. We monitor deadlines, prepare filings, and ensure your business meets all regulatory requirements — VAT, Corporate Tax, AML, and Economic Substance Reporting.',
    process: [
      { num: '01', label: 'Compliance Assessment' },
      { num: '02', label: 'Registration with Authorities' },
      { num: '03', label: 'Ongoing Monitoring & Alerts' },
      { num: '04', label: 'Quarterly / Annual Filing' },
      { num: '05', label: 'Audit Support & Representation' },
    ],
    packages: [
      {
        name: 'VAT Registration & Filing',
        price: 'AED 2,000',
        features: ['FTA registration', 'Quarterly returns', 'Deadline reminders', 'Audit support'],
      },
      {
        name: 'Corporate Tax Compliance',
        price: 'AED 3,500',
        features: ['CT registration', 'Annual filing', 'Transfer pricing', 'Expert consultation'],
        popular: true,
      },
      {
        name: 'Full Compliance Bundle',
        price: 'AED 7,500',
        features: [
          'VAT + CT + AML + ESR',
          'Unlimited consultations',
          'Quarterly reviews',
          'Penalty protection',
        ],
      },
    ],
    faqs: [
      {
        q: 'Who needs to register for VAT?',
        a: 'Businesses with taxable supplies exceeding AED 375,000 annually must register. Voluntary registration is possible at AED 187,500.',
      },
      {
        q: 'When does Corporate Tax apply?',
        a: 'Corporate Tax at 9% applies to taxable profits exceeding AED 375,000, effective for financial years starting on or after June 1, 2023.',
      },
    ],
  },
  accounting: {
    title: 'Accounting & Bookkeeping',
    tagline: 'Financial Records · Payroll · Audit Support',
    gradient: 'from-primary to-primary/70',
    overview:
      'Professional accounting services tailored for UAE businesses. From monthly bookkeeping to annual financial statements, our qualified accountants keep your financial records accurate and compliant.',
    process: [
      { num: '01', label: 'Chart of Accounts Setup' },
      { num: '02', label: 'Monthly Transaction Recording' },
      { num: '03', label: 'Bank Reconciliation' },
      { num: '04', label: 'Management Reporting' },
      { num: '05', label: 'Annual Financial Statements' },
    ],
    packages: [
      {
        name: 'Starter',
        price: 'AED 1,500/mo',
        features: [
          'Monthly bookkeeping',
          'Up to 50 transactions',
          'Bank reconciliation',
          'Dashboard access',
        ],
      },
      {
        name: 'Growth',
        price: 'AED 3,000/mo',
        features: [
          'All Starter features',
          'Up to 200 transactions',
          'Payroll processing',
          'VAT return preparation',
        ],
        popular: true,
      },
      {
        name: 'Enterprise',
        price: 'AED 5,000/mo',
        features: [
          'All Growth features',
          'Unlimited transactions',
          'Audit preparation',
          'Dedicated accountant',
        ],
      },
    ],
    faqs: [
      {
        q: 'Do I need accounting software?',
        a: 'We provide cloud-based accounting platform access as part of our service — no additional software purchase needed.',
      },
      {
        q: 'Can you handle VAT filing?',
        a: 'Yes. Our accounting packages include VAT return preparation. VAT registration and filing are available as add-on services.',
      },
    ],
  },
  banking: {
    title: 'Bank Account Opening',
    tagline: 'Local & International Banks',
    gradient: 'from-primary to-primary/70',
    overview:
      'Hassle-free corporate bank account opening services. We assess your business profile, recommend suitable banks, prepare documentation, and manage follow-ups for a smooth onboarding experience.',
    process: [
      { num: '01', label: 'Bank Selection & Profiling' },
      { num: '02', label: 'Document Preparation' },
      { num: '03', label: 'Application Submission' },
      { num: '04', label: 'Bank Follow-up & Coordination' },
      { num: '05', label: 'Account Activation & Online Banking' },
    ],
    packages: [
      {
        name: 'Standard Setup',
        price: 'AED 2,500',
        features: [
          '2 bank options',
          'Document preparation',
          'Application filing',
          'Status follow-up',
        ],
      },
      {
        name: 'Priority Setup',
        price: 'AED 5,000',
        features: [
          '4 bank options',
          'Expedited processing',
          'Relationship manager introduction',
          'Account activation',
        ],
        popular: true,
      },
    ],
    faqs: [
      {
        q: 'Which banks do you work with?',
        a: 'We work with all major UAE banks including Emirates NBD, ADCB, Mashreq, RAKBANK, and several international banks operating in the UAE.',
      },
      {
        q: 'How long does account opening take?',
        a: 'Standard accounts open in 1-2 weeks. Priority accounts can be opened in 3-5 business days.',
      },
    ],
  },
};

export default function ServiceDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const service = servicesMap[slug];
  const { t } = useI18n();
  const td = t.services.detail;

  if (!service) {
    return (
      <Section>
        <div className="max-w-lg mx-auto text-center py-20">
          <h1 className="text-2xl font-bold mb-2">{td.notFound}</h1>
          <p className="text-muted-foreground mb-6">{td.notFoundDesc}</p>
          <Link
            href="/services"
            className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all"
          >
            {td.viewAll}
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
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            href="/services"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            &larr; {td.allServices}
          </Link>
          <div className="max-w-3xl">
            <div
              className={cn(
                'w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-lg font-bold mb-6',
                service.gradient
              )}
            >
              {slug === 'company-formation'
                ? '01'
                : slug === 'visa-services'
                  ? '02'
                  : slug === 'pro-services'
                    ? '03'
                    : slug === 'compliance'
                      ? '04'
                      : slug === 'accounting'
                        ? '05'
                        : '06'}
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">{service.title}</h1>
            <p className="text-sm text-primary font-medium mb-4">{service.tagline}</p>
            <p className="text-lg text-muted-foreground leading-relaxed">{service.overview}</p>
          </div>
        </div>
      </section>

      {/* ── Process ────────────────────────── */}
      <Section>
        <SectionHeader title={td.howItWorksTitle} subtitle={td.howItWorksSubtitle} />
        <div className="max-w-3xl mx-auto space-y-4">
          {service.process.map((step) => (
            <AnimatedSection key={step.num}>
              <div className="flex items-center gap-4 glass-card p-5 hover:scale-[1.01] transition-all duration-300">
                <div
                  className={cn(
                    'w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-sm font-bold shrink-0',
                    service.gradient
                  )}
                >
                  {step.num}
                </div>
                <span className="text-sm font-medium">{step.label}</span>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── Packages ────────────────────────── */}
      <Section dark>
        <SectionHeader title={td.packagesTitle} subtitle={td.packagesSubtitle} />
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {service.packages.map((pkg) => (
            <AnimatedSection key={pkg.name}>
              <div
                className={cn(
                  'glass-card p-8 h-full flex flex-col relative',
                  pkg.popular && 'ring-2 ring-primary'
                )}
              >
                {pkg.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-medium px-4 py-1 rounded-full">
                    {td.mostPopular}
                  </div>
                )}
                <div className="mb-4">
                  <h3 className="text-lg font-semibold mb-1">{pkg.name}</h3>
                  <div className="text-2xl font-bold text-primary">{pkg.price}</div>
                </div>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {pkg.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <svg
                        className="w-3.5 h-3.5 text-primary shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.5 12.75l6 6 9-13.5"
                        />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/wizard"
                  className={cn(
                    'text-center text-sm font-medium py-2.5 rounded-full transition-all duration-200 active:scale-[0.97]',
                    pkg.popular
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'border border-border hover:bg-muted'
                  )}
                >
                  {td.getStarted}
                </Link>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── FAQ ────────────────────────────── */}
      <Section>
        <SectionHeader title={td.faqTitle} />
        <div className="max-w-3xl mx-auto space-y-4">
          {service.faqs.map((faq) => (
            <AnimatedSection key={faq.q}>
              <details className="group glass-card p-6 [&[open]]:border-primary/20 transition-all">
                <summary className="list-none flex items-center justify-between cursor-pointer">
                  <span className="font-medium text-sm">{faq.q}</span>
                  <svg
                    className="w-4 h-4 text-muted-foreground shrink-0 group-open:rotate-180 transition-transform"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                    />
                  </svg>
                </summary>
                <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </details>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── CTA ────────────────────────────── */}
      <Section>
        <AnimatedSection>
          <div className="relative bg-gradient-to-br from-primary/10 via-background to-primary/5 rounded-3xl p-10 md:p-16 text-center overflow-hidden border border-primary/10">
            <div className="absolute top-0 right-0 w-80 h-80 opacity-20">
              <AnimatedGlowRing />
            </div>
            <div className="relative z-10">
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">{td.ctaTitle}</h2>
              <p className="text-muted-foreground mb-8 max-w-md mx-auto">{td.ctaDesc}</p>
              <Link
                href="/wizard"
                className="relative bg-primary text-primary-foreground px-8 py-3.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
              >
                {td.ctaButton}
              </Link>
            </div>
          </div>
        </AnimatedSection>
      </Section>
    </>
  );
}
