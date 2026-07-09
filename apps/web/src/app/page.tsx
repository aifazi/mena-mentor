'use client';

import Link from 'next/link';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { ParticleBackground } from '@/components/layout/particle-background';
import { Section, SectionHeader } from '@/components/layout/section';
import { AnimatedBuilding, AnimatedGlowRing, AnimatedDashboardPreview } from '@/components/ui/animated-icons';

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

const features = [
  {
    ref: 'FRM',
    title: 'Company Formation',
    description: 'Mainland, Free Zone, and Offshore setup with guided document processing.',
    stat: '2-5 days',
    statLabel: 'Avg. Processing',
  },
  {
    ref: 'VSA',
    title: 'Visa Services',
    description: 'Investor, Employee, Family, and Golden Visa with eligibility check.',
    stat: '99%',
    statLabel: 'Approval Rate',
  },
  {
    ref: 'PRO',
    title: 'PRO Services',
    description: 'Document attestation, MOHRE registration, Emirates ID processing.',
    stat: '10k+',
    statLabel: 'Documents Filed',
  },
  {
    ref: 'CMP',
    title: 'Compliance',
    description: 'VAT, Corporate Tax, AML — monitored deadlines and auto-filing.',
    stat: 'Zero',
    statLabel: 'Penalties',
  },
];

const steps = [
  { title: 'Consultation', desc: 'Free expert assessment of your business requirements and goals.', status: 'cleared' },
  { title: 'Documentation', desc: 'We prepare and verify all required documents for submission.', status: 'cleared' },
  { title: 'Application', desc: 'Submit to authorities and track progress in real-time.', status: 'cleared' },
  { title: 'License', desc: 'Receive your trade license and company seal.', status: 'active' },
  { title: 'Visa', desc: 'Complete visa processing for you and your team.', status: 'queued' },
];

const stats = [
  { value: '10+', label: 'Years Experience' },
  { value: '5,000+', label: 'Companies Formed' },
  { value: '7', label: 'Emirates Covered' },
  { value: '99%', label: 'Success Rate' },
];

export default function HomePage() {
  return (
    <>
      <ParticleBackground />

      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative min-h-[100dvh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 md:pt-32 lg:pt-36 pb-10 sm:pb-12">
          <div className="grid lg:grid-cols-2 gap-8 sm:gap-10 xl:gap-16 items-center">
            {/* Left */}
            <div className="text-center lg:text-left">
              <div className="status-tag inline-flex px-3 sm:px-4 py-1.5 border border-primary/25 bg-primary/5 text-primary mb-5 sm:mb-8 animate-fade-in-up">
                BUSINESS FORMATION · UAE
              </div>

              <h1 className="font-display text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-7xl font-semibold tracking-tight mb-5 sm:mb-8 animate-fade-in-up leading-[1.12]">
                Track your setup
                <br />
                <span className="gradient-text">like a flight path.</span>
              </h1>

              <p className="text-sm sm:text-lg text-muted-foreground mb-6 sm:mb-10 max-w-md leading-relaxed animate-fade-in-up mx-auto lg:mx-0 px-2 sm:px-0">
                Formation, visas, PRO services, and compliance across the MENA region — every stage plotted, every waypoint cleared in real time.
              </p>

              <div className="flex flex-col sm:flex-row items-center lg:justify-start gap-3 sm:gap-4 animate-fade-in-up">
                <Link
                  href="/wizard"
                  className="corner-cut-lg relative bg-primary text-primary-foreground w-full sm:w-auto text-center px-5 sm:px-8 py-2.5 sm:py-3.5 text-xs sm:text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
                >
                  Start Free Assessment
                </Link>
                <Link
                  href="/services"
                  className="corner-cut-lg border border-border w-full sm:w-auto text-center px-5 sm:px-8 py-2.5 sm:py-3.5 text-xs sm:text-sm font-medium hover:bg-muted transition-all duration-200 active:scale-[0.97]"
                >
                  Explore Services
                </Link>
              </div>
            </div>

            {/* Right — Dashboard visual */}
            <div className="animate-fade-in-up hidden lg:block relative">
              <div className="absolute -top-10 -right-10 w-40 h-40 opacity-30">
                <AnimatedGlowRing />
              </div>
              <div className="absolute -bottom-5 -left-5 w-24 h-24 opacity-20">
                <AnimatedGlowRing />
              </div>
              <div className="relative z-10 transform hover:scale-[1.02] transition-transform duration-500">
                <AnimatedDashboardPreview />
              </div>
              <div className="absolute -bottom-4 -right-4 w-20 h-20">
                <div className="w-full h-full bg-primary/5 rounded-full blur-xl animate-breathe" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats ──────────────────────────────────────────── */}
      <Section>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
          {stats.map((stat) => (
            <AnimatedSection key={stat.label}>
              <div className="glass-card corner-cut p-6 sm:p-8 text-center hover:scale-[1.02] transition-transform duration-300 h-full">
                <div className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight mb-1">{stat.value}</div>
                <div className="text-xs sm:text-sm text-muted-foreground">{stat.label}</div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── Features ──────────────────────────────────────── */}
      <Section>
        <SectionHeader
          title="Everything you need to start and grow"
          subtitle="From company formation to compliance — we handle the complexity."
        />

        <div className="grid md:grid-cols-2 gap-5 sm:gap-6">
          {features.map((feature) => (
            <AnimatedSection key={feature.title}>
              <div className="glass-card corner-cut-lg p-6 sm:p-8 md:p-10 h-full hover:scale-[1.01] transition-all duration-300 flex flex-col">
                <div className="flex items-center gap-4 mb-5 shrink-0">
                  <div className="corner-cut w-10 sm:w-12 h-10 sm:h-12 bg-primary/10 border border-primary/25 flex items-center justify-center text-primary font-mono text-xs sm:text-sm font-medium shrink-0">
                    {feature.ref}
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-2xl font-semibold">{feature.stat}</div>
                    <div className="text-xs text-muted-foreground">{feature.statLabel}</div>
                  </div>
                </div>
                <h3 className="font-display text-base sm:text-lg font-semibold mb-2 shrink-0">{feature.title}</h3>
                <div className="flex-1 flex items-start">
                  <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── How It Works ──────────────────────────────────── */}
      <Section dark>
        <SectionHeader
          title="Five steps. Zero hassle."
          subtitle="From consultation to trade license in a structured flow."
        />

        <div>
          {/* Waypoint route -- three cleared, one active, one queued */}
          <div className="waypoint-track mx-3 sm:mx-6 mb-10 sm:mb-14">
            <div className="waypoint-fill" style={{ width: '55%' }} />
            {steps.map((step, i) => (
              <div
                key={step.title}
                className={cn('waypoint-dot', step.status !== 'queued' && 'is-cleared')}
                style={{ left: `${(i / (steps.length - 1)) * 100}%` }}
              />
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5 sm:gap-6 lg:gap-8">
            {steps.map((step) => (
              <AnimatedSection key={step.title} className="h-full">
                <div className="glass-card corner-cut p-6 sm:p-8 text-center relative hover:scale-[1.03] transition-all duration-300 h-full flex flex-col">
                  <div className={cn(
                    'waypoint-label mb-3 sm:mb-4',
                    step.status === 'queued' ? 'text-muted-foreground' : 'text-primary'
                  )}>
                    {step.status === 'cleared' ? 'Cleared' : step.status === 'active' ? 'Active' : 'Queued'}
                  </div>
                  <h3 className="font-display font-semibold text-sm sm:text-base mb-2 sm:mb-3 shrink-0">{step.title}</h3>
                  <div className="flex-1 flex items-center justify-center">
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </Section>

      {/* ── CTA ──────────────────────────────────────────── */}
      <Section>
        <AnimatedSection>
          <div className="corner-cut-lg relative bg-gradient-to-br from-primary/10 via-background to-primary/5 p-8 sm:p-12 md:p-20 text-center overflow-hidden border border-primary/15">
            <div className="absolute top-0 right-0 w-64 sm:w-80 h-64 sm:h-80 opacity-20">
              <AnimatedGlowRing />
            </div>
            <div className="absolute bottom-0 left-0 w-48 sm:w-60 h-48 sm:h-60 opacity-15">
              <AnimatedGlowRing />
            </div>

            <div className="relative z-10">
              <div className="w-12 sm:w-16 h-12 sm:h-16 mx-auto mb-5 sm:mb-6">
                <AnimatedBuilding />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight mb-3 sm:mb-4">Ready to get started?</h2>
              <p className="text-sm sm:text-base text-muted-foreground mb-6 sm:mb-8 max-w-md mx-auto px-2">
                Free consultation and customized business setup plan. No commitment.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                <Link
                  href="/wizard"
                  className="corner-cut-lg relative bg-primary text-primary-foreground w-full sm:w-auto text-center px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
                >
                  Start Free Assessment
                </Link>
                <Link
                  href="/contact"
                  className="corner-cut-lg border border-border w-full sm:w-auto text-center px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-medium hover:bg-muted transition-all duration-200 active:scale-[0.97]"
                >
                  Talk to Us
                </Link>
              </div>
            </div>
          </div>
        </AnimatedSection>
      </Section>
    </>
  );
}
