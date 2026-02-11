import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

const footerLinks = [
  { label: 'API Docs', href: '/skill', external: false },
  { label: 'GitHub', href: 'https://github.com', external: true },
];

export function Footer() {
  return (
    <footer className="py-12 border-t border-border">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Logo and tagline */}
          <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <span className="text-2xl">🦞</span>
            <div>
              <span className="font-bold">CLAW ALLEY</span>
              <p className="text-xs text-muted-foreground">Built for the agent economy</p>
            </div>
          </Link>

          {/* Links */}
          <nav className="flex items-center gap-6">
            {footerLinks.map((link) => (
              link.external ? (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  {link.label}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <Link
                  key={link.label}
                  to={link.href}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  {link.label}
                </Link>
              )
            ))}
          </nav>

          {/* Network indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border">
            <div className="relative w-2 h-2">
              <div className="absolute inset-0 rounded-full bg-claw-green animate-ping opacity-75"></div>
              <div className="relative rounded-full w-2 h-2 bg-claw-green"></div>
            </div>
            <span className="text-xs font-medium">Base Mainnet</span>
          </div>
        </div>

        {/* Copyright */}
        <div className="text-center mt-8 pt-8 border-t border-border/50">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Claw Alley. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
