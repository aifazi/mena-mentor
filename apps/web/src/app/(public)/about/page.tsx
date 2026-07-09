'use client';

import Link from 'next/link';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { ParticleBackground } from '@/components/layout/particle-background';
import { Section, SectionHeader } from '@/components/layout/section';
import { AnimatedGlowRing, AnimatedCheckmark } from '@/components/ui/animated-icons';

function AnimatedSection({ children, className }: { children: React.ReactNode; className?: string }) {
  const { ref, isInView } = useInView();
  return (
    <div ref={ref} className={cn('animate-on-scroll', isInView && 'is-visible', className)}>
      {children}
    </div>
  );
}

const values = [
  {
    title: 'Integrity',
    desc: 'Transparent processes with clear communication at every stage of your business setup journey.',
    gradient: 'from-primary to-primary/70',
  },
  {
    title: 'Speed',
    desc: 'Optimized workflows and deep government relations ensure the fastest possible processing times.',
    gradient: 'from-primary to-primary/70',
  },
  {
    title: 'Expertise',
    desc: 'Decades of combined experience across mainland, free zone, and offshore business formation.',
    gradient: 'from-primary to-primary/70',
  },
  {
    title: 'Support',
    desc: 'Dedicated account managers provide end-to-end guidance from consultation to post-licensing.',
    gradient: 'from-primary to-primary/70',
  },
];

const team = [
  { name: 'Ahmed Al Mansouri', role: 'Managing Director', initials: 'AM' },
  { name: 'Sarah Khalid', role: 'Head of Operations', initials: 'SK' },
  { name: 'Omar Hassan', role: 'Senior Legal Consultant', initials: 'OH' },
  { name: 'Layla Rashid', role: 'Client Success Lead', initials: 'LR' },
];

const stats = [
  { value: '10+', label: 'Years Experience' },
  { value: '5,000+', label: 'Companies Formed' },
  { value: '7', label: 'Emirates Covered' },
  { value: '99%', label: 'Client Satisfaction' },
];

export default function AboutPage() {
  return (
    <>
      <ParticleBackground />

      {/* ── Hero ─────────────────────────── */}
      <section className="relative min-h-[60dvh] flex items-center overflow-hidden pt-24">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border border-primary/20 bg-primary/5 text-2xs sm:text-xs text-primary font-medium mb-6 sm:mb-8 animate-fade-in-up">
            <span className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-primary animate-pulse" />
            About Us
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 sm:mb-6 animate-fade-in-up">
            Empowering Business in
            <br />
            <span className="gradient-text">the UAE</span>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed animate-fade-in-up px-2 sm:px-0">
            We simplify business formation across all seven emirates — combining local expertise with 
            modern technology to deliver a seamless company setup experience.
          </p>
        </div>
      </section>

      {/* ── Story ──────────────────────────── */}
      <Section>
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <AnimatedSection>
            <div className="relative">
              <div className="absolute -top-6 -left-6 w-32 h-32 opacity-20">
                <AnimatedGlowRing />
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-primary/10 via-background to-primary/5 border border-primary/10 p-8 relative z-10">
                <h2 className="text-2xl font-bold tracking-tight mb-4">
                  Built for the <span className="text-primary">next generation</span> of entrepreneurs
                </h2>
                <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
                  <p>
                    Founded in Dubai, MENA MENTOR was created to bridge the gap between 
                    complex government procedures and ambitious entrepreneurs. What started 
                    as a small consultancy has grown into a full-service business setup platform.
                  </p>
                  <p>
                    Our team has processed thousands of applications across mainland, free zone, 
                    and offshore jurisdictions — giving us the insight to navigate every nuance 
                    of MENA region business formation.
                  </p>
                  <p>
                    Today we combine that expertise with a digital platform that gives you 
                    real-time visibility into your applications, document status, and compliance 
                    calendar — so you can focus on running your business.
                  </p>
                </div>
              </div>
            </div>
          </AnimatedSection>
          <AnimatedSection>
            <div className="space-y-6">
              {values.map((v) => (
                <div key={v.title} className="flex gap-4 items-start">
                  <div className={cn(
                    'w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center shrink-0',
                    v.gradient
                  )}>
                    <AnimatedCheckmark className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">{v.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{v.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </Section>

      {/* ── Stats ──────────────────────────── */}
      <Section dark>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map((s) => (
            <AnimatedSection key={s.label}>
              <div className="glass-card p-6 text-center hover:scale-[1.02] transition-transform duration-300">
                <div className="text-3xl md:text-4xl font-bold tracking-tight mb-1">{s.value}</div>
                <div className="text-sm text-muted-foreground">{s.label}</div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── Team ──────────────────────────── */}
      <Section>
        <SectionHeader
          title="Meet the team"
          subtitle="Experienced professionals dedicated to your success."
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {team.map((m) => (
            <AnimatedSection key={m.name}>
              <div className="glass-card p-6 text-center hover:scale-[1.02] transition-all duration-300">
                <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center mx-auto mb-4 text-lg font-bold text-primary-foreground">
                  {m.initials}
                </div>
                <h3 className="font-semibold mb-1">{m.name}</h3>
                <p className="text-xs text-muted-foreground">{m.role}</p>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </Section>

      {/* ── CTA ──────────────────────────── */}
      <Section>
        <AnimatedSection>
          <div className="relative bg-gradient-to-br from-primary/10 via-background to-primary/5 rounded-3xl p-10 md:p-16 text-center overflow-hidden border border-primary/10">
            <div className="absolute top-0 right-0 w-80 h-80 opacity-20">
              <AnimatedGlowRing />
            </div>
            <div className="absolute bottom-0 left-0 w-60 h-60 opacity-15">
              <AnimatedGlowRing />
            </div>
            <div className="relative z-10">
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">Start your journey today</h2>
              <p className="text-muted-foreground mb-8 max-w-md mx-auto">
                Free consultation and a customized business setup plan. No commitment required.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/wizard"
                  className="relative bg-primary text-primary-foreground px-8 py-3.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
                >
                  Start Free Assessment
                </Link>
                <Link
                  href="/contact"
                  className="border border-border px-8 py-3.5 rounded-full text-sm font-medium hover:bg-muted transition-all duration-200 active:scale-[0.97]"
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
