'use client';

import Link from 'next/link';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { ParticleBackground } from '@/components/layout/particle-background';
import { Section, SectionHeader } from '@/components/layout/section';
import { AnimatedGlowRing } from '@/components/ui/animated-icons';

function AnimatedSection({ children, className }: { children: React.ReactNode; className?: string }) {
  const { ref, isInView } = useInView();
  return (
    <div ref={ref} className={cn('animate-on-scroll', isInView && 'is-visible', className)}>
      {children}
    </div>
  );
}

const services = [
  {
    slug: 'company-formation',
    icon: '01',
    title: 'Company Formation',
    tagline: 'Mainland · Free Zone · Offshore',
    description: 'Complete company setup across all MENA region jurisdictions with expert guidance on licensing, shareholding, and corporate structure.',
    features: ['Trade license application', 'Memorandum of Association drafting', 'Office registration', 'Shareholder documentation'],
    gradient: 'from-primary to-primary/70',
    price: 'From AED 9,500',
  },
  {
    slug: 'visa-services',
    icon: '02',
    title: 'Visa Services',
    tagline: 'Investor · Employee · Family · Golden',
    description: 'End-to-end visa processing for entrepreneurs, employees, and families including medical, biometrics, and Emirates ID.',
    features: ['Investor visa', 'Employment visa', 'Family sponsorship', 'Golden Visa eligibility'],
    gradient: 'from-primary to-primary/70',
    price: 'From AED 3,500',
  },
  {
    slug: 'pro-services',
    icon: '03',
    title: 'PRO Services',
    tagline: 'Document Attestation · MOHRE · Govt. Clearances',
    description: 'Professional representation for all government interactions — document attestation, typing, and submission.',
    features: ['Document attestation', 'MOHRE registration', 'Ministry clearances', 'License renewals'],
    gradient: 'from-primary to-primary/70',
    price: 'From AED 1,500',
  },
  {
    slug: 'compliance',
    icon: '04',
    title: 'Compliance & Tax',
    tagline: 'VAT · Corporate Tax · AML · ESR',
    description: 'Stay compliant with regulations — automated deadline tracking, filing, and reporting for all regulatory requirements.',
    features: ['VAT registration & filing', 'Corporate Tax registration', 'AML compliance', 'Economic Substance reporting'],
    gradient: 'from-primary to-primary/70',
    price: 'From AED 2,000 / yr',
  },
  {
    slug: 'accounting',
    icon: '05',
    title: 'Accounting & Bookkeeping',
    tagline: 'Financial Records · Payroll · Audit Support',
    description: 'Professional accounting services from experienced finance professionals.',
    features: ['Monthly bookkeeping', 'Payroll processing', 'Financial statements', 'Audit preparation'],
    gradient: 'from-primary to-primary/70',
    price: 'From AED 1,500 / mo',
  },
  {
    slug: 'banking',
    icon: '06',
    title: 'Bank Account Opening',
    tagline: 'Local & International Banks',
    description: 'Hassle-free corporate bank account opening across regional and international banks.',
    features: ['Bank recommendations', 'Document preparation', 'Relationship management', 'Multiple bank options'],
    gradient: 'from-primary to-primary/70',
    price: 'From AED 2,500',
  },
];

export default function ServicesPage() {
  return (
    <>
      <ParticleBackground />

      {/* ── Hero ──────────────────────────── */}
      <section className="relative min-h-[50dvh] flex items-center overflow-hidden pt-24">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border border-primary/20 bg-primary/5 text-2xs sm:text-xs text-primary font-medium mb-6 sm:mb-8 animate-fade-in-up">
            <span className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-primary animate-pulse" />
            Our Services
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 sm:mb-6 animate-fade-in-up">
            Everything You Need to
            <br />
            <span className="gradient-text">Launch & Grow</span>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed animate-fade-in-up px-2 sm:px-0">
            From company formation to ongoing compliance — we handle every step of your business journey in the MENA region.
          </p>
        </div>
      </section>

      {/* ── Services Grid ──────────────────── */}
      <Section>
        <div className="grid md:grid-cols-2 gap-6">
          {services.map((service) => (
            <AnimatedSection key={service.slug}>
              <Link href={`/services/${service.slug}`} className="block h-full group">
                <div className="glass-card p-8 gradient-border h-full hover:scale-[1.01] transition-all duration-300">
                  <div className="flex items-center gap-4 mb-5">
                    <div className={cn(
                      'w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center text-white text-lg font-bold shrink-0',
                      service.gradient
                    )}>
                      {service.icon}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold group-hover:text-primary transition-colors">{service.title}</h3>
                      <p className="text-xs text-muted-foreground">{service.tagline}</p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-4">{service.description}</p>
                  <ul className="space-y-1.5 mb-5">
                    {service.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="w-1 h-1 rounded-full bg-primary shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between pt-4 border-t border-border/50">
                    <span className="text-sm font-semibold text-primary">{service.price}</span>
                    <span className="text-xs text-muted-foreground group-hover:text-primary transition-colors">
                      Learn more &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── CTA ───────────────────────────── */}
      <Section dark>
        <SectionHeader
          title="Not sure which service fits?"
          subtitle="We offer a free consultation to assess your needs and recommend the right path."
        />
        <div className="flex justify-center">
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
