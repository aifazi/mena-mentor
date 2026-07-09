'use client';

import Link from 'next/link';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';
import { ParticleBackground } from '@/components/layout/particle-background';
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

export default function ServicesPage() {
  const { t } = useI18n();
  const ts = t.services;
  const services = ts.items;

  return (
    <>
      <ParticleBackground />

      {/* ── Hero ──────────────────────────── */}
      <section className="relative min-h-[50dvh] flex items-center overflow-hidden pt-24">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border border-primary/20 bg-primary/5 text-2xs sm:text-xs text-primary font-medium mb-6 sm:mb-8 animate-fade-in-up">
            <span className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-primary animate-pulse" />
            {ts.hero.badge}
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 sm:mb-6 animate-fade-in-up">
            {ts.hero.title1}
            <br />
            <span className="gradient-text">{ts.hero.title2}</span>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed animate-fade-in-up px-2 sm:px-0">
            {ts.hero.desc}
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
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white text-lg font-bold shrink-0">
                      {service.icon}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold group-hover:text-primary transition-colors">
                        {service.title}
                      </h3>
                      <p className="text-xs text-muted-foreground">{service.tagline}</p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                    {service.description}
                  </p>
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
                      {ts.learnMore} &rarr;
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
        <SectionHeader title={ts.listCta.title} subtitle={ts.listCta.subtitle} />
        <div className="flex justify-center">
          <Link
            href="/wizard"
            className="relative bg-primary text-primary-foreground px-8 py-3.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
          >
            {ts.listCta.button}
          </Link>
        </div>
      </Section>
    </>
  );
}
