import Flourish from './Flourish';

const STEPS = [
  {
    number: '01',
    title: 'Scan & Tend',
    description: 'Pick up plants in person at the nursery or instantly unlock digital care guides.',
  },
  {
    number: '02',
    title: 'Care Guides & Extensions',
    description: 'Seamless in-browser care guides, with a one-click extension before your due date.',
  },
  {
    number: '03',
    title: 'Auto Reminders',
    description: 'Get notified before the due date, so late penalties never sneak up on you.',
  },
];

export const ValueProp = () => (
  <section className="py-24 text-center container mx-auto px-6">
    <h2 className="font-display text-5xl tracking-wide mb-4 text-peach">How It Works</h2>
    <h3 className="font-accent italic text-buckthorn text-2xl font-semibold mb-6">
      &ldquo;One grove card, every format.&rdquo;
    </h3>
    <p className="max-w-2xl mx-auto text-lg text-peach/80 mb-16">
      Tend physical specimens from the grove, or read digital care guides straight in your browser.
      We&apos;ll even remind you before something&apos;s due.
    </p>

    <Flourish name="garland" flipX className="pointer-events-none mx-auto mb-10 w-[min(70%,18rem)] text-buckthorn" opacity={0.9} />

    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto text-left">
      {STEPS.map((step) => (
        <div
          key={step.number}
          className="hiw-card p-8 rounded-[1.75rem] border border-accent/55 space-y-3 transition-all duration-300 hover:-translate-y-2 hover:shadow-lg"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-indochine bg-peach text-xs font-black tabular-nums text-primary">{step.number}</span>
          <h4 className="font-display text-xl tracking-wide text-foreground">{step.title}</h4>
          <p className="text-sm text-foreground/70 leading-relaxed">{step.description}</p>
        </div>
      ))}
    </div>
  </section>
);
