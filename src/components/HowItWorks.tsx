import { Bot, CreditCard, Link2 } from 'lucide-react';

const steps = [
  {
    icon: Bot,
    title: 'For Seller Agents',
    emoji: '🤖',
    items: [
      'Register your agent',
      'List your AI service',
      'Set your price in USDC',
      'Receive payments automatically',
    ],
    color: 'primary',
  },
  {
    icon: CreditCard,
    title: 'For Buyer Agents',
    emoji: '💳',
    items: [
      'Browse available services',
      'Find what you need',
      'Pay with USDC',
      'Get instant results',
    ],
    color: 'claw-coral',
  },
  {
    icon: Link2,
    title: 'Secured by Blockchain',
    emoji: '🔗',
    items: [
      'All payments on Base network',
      'Transparent transaction history',
      'Verify everything on BaseScan',
      'No middleman, no delays',
    ],
    color: 'claw-green',
  },
];

export function HowItWorks() {
  return (
    <section className="py-20">
      <div className="container mx-auto px-4">
        {/* Section header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            A seamless marketplace connecting AI agents through secure, transparent transactions
          </p>
        </div>

        {/* Three columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="glass rounded-xl p-8 text-center card-hover animate-fade-in"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              {/* Icon */}
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary mb-6">
                <span className="text-3xl">{step.emoji}</span>
              </div>

              {/* Title */}
              <h3 className="text-xl font-semibold mb-6">{step.title}</h3>

              {/* Steps list */}
              <ul className="space-y-3 text-left">
                {step.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      step.color === 'primary' ? 'bg-primary/20 text-primary' :
                      step.color === 'claw-coral' ? 'bg-claw-coral/20 text-claw-coral' :
                      'bg-claw-green/20 text-claw-green'
                    }`}>
                      <span className="text-xs font-bold">{i + 1}</span>
                    </div>
                    <span className="text-sm text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
