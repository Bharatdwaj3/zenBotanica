import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Instagram, Twitter } from 'lucide-react';
import Flourish from '../components/Flourish';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer-bark mt-auto overflow-hidden [--color-foreground:var(--color-footer-text)] [--color-primary:var(--color-footer-accent)] [--color-background:var(--color-footer)]">
      <Flourish name="garland" className="pointer-events-none absolute left-1/2 top-4 w-40 -translate-x-1/2 text-indochine" opacity={0.9} />
      <div className="container mx-auto px-6 pt-28 pb-12 md:pt-32 md:pb-16">
        <div className="footer-plate grid grid-cols-1 md:grid-cols-5 gap-10 p-6 md:p-10">

          <div className="md:col-span-1">
            <Link to="/" className="inline-block">
              <h3 className="text-3xl tracking-wide text-foreground hover:text-primary transition-colors font-wordmark">
                Frithgarth
              </h3>
            </Link>
            <p className="mt-4 text-foreground/85 text-sm max-w-xs">
              Your digital and walk-in grove.<br />
              Tend, read, and extend — all in one place.
            </p>
          </div>

          <div>
            <h4 className="footer-heading">
              Laerlund
            </h4>
            <ul className="space-y-3 text-foreground/85 text-sm">
              <li><Link to="/explore" className="hover:text-primary transition-colors">Explore Plants</Link></li>
              <li><Link to="/profile" className="hover:text-primary transition-colors">My Tendings</Link></li>
              <li><Link to="/shop" className="hover:text-primary transition-colors">Garden Shop</Link></li>
              <li><Link to="/my-plants" className="hover:text-primary transition-colors">My Plants</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">
              Account
            </h4>
            <ul className="space-y-3 text-foreground/85 text-sm">
              <li><Link to="/login" className="hover:text-primary transition-colors">Log In</Link></li>
              <li><Link to="/signup" className="hover:text-primary transition-colors">Sign Up</Link></li>
              <li><Link to="/profile" className="hover:text-primary transition-colors">My Profile</Link></li>
              <li><Link to="/wishlist" className="hover:text-primary transition-colors">Wishlist</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">
              Support
            </h4>
            <ul className="space-y-3 text-foreground/85 text-sm">
              <li><Link to="/coming-soon" className="hover:text-primary transition-colors">Help Center</Link></li>
              <li><Link to="/coming-soon" className="hover:text-primary transition-colors">Contact Us</Link></li>
              <li><Link to="/coming-soon" className="hover:text-primary transition-colors">Community</Link></li>
              <li className="pt-2">
                <Link to="/coming-soon" className="hover:text-primary transition-colors">Terms of Service</Link>
              </li>
              <li>
                <Link to="/coming-soon" className="hover:text-primary transition-colors">Privacy Policy</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">
              Contact
            </h4>
            <ul className="space-y-3 text-foreground/85 text-sm">
              <li>support@bonsai.app</li>
              <li>+1 555 010 0123</li>
              <li>0800-BOTANY</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-peach/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="text-sm text-foreground/85">
            <p>Frithgarth HQ, 42 Willow Garden Drive, Springfield</p>
            <p className="mt-1">© {currentYear} Frithgarth. All rights reserved.</p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/coming-soon"
              aria-label="Twitter"
              className="w-9 h-9 flex items-center justify-center rounded-full bg-foreground/10 text-foreground/70 hover:bg-primary hover:text-background transition-colors"
            >
              <Twitter size={16} strokeWidth={2} />
            </Link>
            <Link
              to="/coming-soon"
              aria-label="Instagram"
              className="w-9 h-9 flex items-center justify-center rounded-full bg-foreground/10 text-foreground/70 hover:bg-primary hover:text-background transition-colors"
            >
              <Instagram size={16} strokeWidth={2} />
            </Link>
            <Link
              to="/coming-soon"
              aria-label="GitHub"
              className="w-9 h-9 flex items-center justify-center rounded-full bg-foreground/10 text-foreground/70 hover:bg-primary hover:text-background transition-colors"
            >
              <Github size={16} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>

    </footer>
  );
};

export default Footer;
