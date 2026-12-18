import { o } from '../jsx/jsx.js'
import { prerender } from '../jsx/html.js'
import { ResolvedPageRoute, Routes } from '../routes.js'
import { config, LayoutType } from '../../config.js'
import Style from '../components/style.js'
import { isPreferZh, Locale, LocaleVariants } from '../components/locale.js'
import { Context } from '../context.js'
import { getAuthUser } from '../auth/user.js'
import { Redirect, Link } from '../components/router.js'
import { PickLanguage } from '../components/ui-language.js'

let style = Style(/* css */ `
#landing {
  --background: #240040;
  --color: #fff;
}

#landing .landing-inner {
  --gold: #ffc300;
  --ink: #2b004f;
  --deep: #240040;
  --footer-bg: #1b0033;
  --card-bg: rgba(255, 255, 255, 0.055);
  --card-border: rgba(255, 255, 255, 0.12);
  --soft: rgba(255, 255, 255, 0.86);
  --muted: rgba(255, 255, 255, 0.78);
  min-height: 100%;
  display: flex;
  flex-direction: column;
  color: #fff;
  background: var(--deep);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
  line-height: 1.5;
}

#landing .landing-inner *,
#landing .landing-inner *::before,
#landing .landing-inner *::after {
  box-sizing: border-box;
}

#landing a {
  color: inherit;
  text-decoration: none;
}

#landing h1,
#landing h2,
#landing h3,
#landing p {
  margin: 0;
  color: #fff;
}

#landing a:focus-visible,
#landing button:focus-visible {
  outline: 0.125rem solid var(--gold);
  outline-offset: 0.1875rem;
}

#landing .landing-container {
  width: 100%;
  max-width: 75rem;
  margin-inline: auto;
  padding-inline: 1.25rem;
}

/* Hero band */
#landing .landing-hero-band {
  background: linear-gradient(135deg, #4a0080 0%, #6706ce 52%, #8d55fc 100%);
  overflow: hidden;
}

#landing .landing-header {
  border-bottom: 0.0625rem solid rgba(255, 255, 255, 0.12);
}

#landing .landing-header-inner {
  height: 4rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

#landing .landing-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.5625rem;
  min-width: 0;
  flex-shrink: 1;
}

#landing .landing-logo {
  width: 2.5625rem;
  height: 2.1875rem;
  object-fit: contain;
  flex-shrink: 0;
}

#landing .landing-brand-divider {
  width: 0.0625rem;
  height: 1.25rem;
  background: rgba(255, 255, 255, 0.28);
  flex-shrink: 0;
}

#landing .landing-product-name {
  font-size: 0.78125rem;
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#landing .landing-nav {
  display: none;
  align-items: center;
  gap: 1.75rem;
}

#landing .landing-nav a {
  font-size: 0.90625rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.88);
}

#landing .landing-nav a:hover {
  color: #fff;
}

#landing .landing-actions {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  flex-shrink: 0;
}

#landing .landing-login {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;
}

#landing .landing-btn-gold {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  background: var(--gold);
  color: var(--ink);
  border-radius: 100rem;
  font-weight: 700;
  text-decoration: none;
  box-shadow: 0 0.5rem 1.375rem -0.375rem rgba(255, 195, 0, 0.42);
  transition: transform 0.2s, box-shadow 0.2s;
  white-space: nowrap;
}

#landing .landing-btn-gold:hover {
  transform: translateY(-0.0625rem);
  box-shadow: 0 0.75rem 1.75rem -0.375rem rgba(255, 195, 0, 0.5);
}

#landing .landing-btn-gold .landing-icon {
  width: 1rem;
  height: 1rem;
}

#landing .landing-btn-small {
  min-height: 2.375rem;
  padding: 0 0.75rem;
  font-size: 0.8125rem;
}

#landing .landing-btn-small .landing-icon {
  display: none;
}

#landing .landing-icon {
  display: inline-block;
  flex-shrink: 0;
}

/* Hero copy */
#landing .landing-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.125rem;
  padding-top: 1.75rem;
  padding-bottom: 0;
  text-align: center;
}

#landing .landing-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.4375rem;
  padding: 0.3125rem 0.75rem;
  border-radius: 100rem;
  background: rgba(255, 255, 255, 0.10);
  border: 0.0625rem solid rgba(255, 255, 255, 0.22);
  font-size: 0.65625rem;
  font-weight: 600;
  letter-spacing: 0.056rem;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.92);
}

#landing .landing-eyebrow-dot {
  width: 0.3125rem;
  height: 0.3125rem;
  border-radius: 50%;
  background: var(--gold);
  flex-shrink: 0;
}

#landing .landing-hero-copy {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

#landing .landing-hero h1 {
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.14;
  letter-spacing: -0.02em;
  max-width: 21.25rem;
  text-wrap: balance;
}

#landing .lang-zh .landing-hero h1 {
  line-height: 1.25;
  letter-spacing: 0;
}

#landing .landing-hero-sub {
  font-size: 0.96875rem;
  line-height: 1.55;
  color: var(--soft);
  max-width: 21.375rem;
  text-wrap: pretty;
}

#landing .landing-cta {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  width: 100%;
  max-width: 22rem;
}

#landing .landing-btn-primary {
  width: 100%;
  min-height: 3.25rem;
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
}

#landing .landing-btn-primary .landing-icon {
  width: 1.0625rem;
  height: 1.0625rem;
}

#landing .landing-btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.75rem 1.5rem;
  border-radius: 100rem;
  background: rgba(255, 255, 255, 0.10);
  border: 0.0625rem solid rgba(255, 255, 255, 0.40);
  color: #fff;
  font-size: 0.96875rem;
  font-weight: 600;
  transition: background 0.2s, transform 0.2s;
}

#landing .landing-btn-secondary:hover {
  background: rgba(255, 255, 255, 0.16);
  transform: translateY(-0.0625rem);
}

#landing .landing-btn-secondary .landing-icon {
  width: 1.0625rem;
  height: 1.0625rem;
}

/* Preview placeholder */
#landing .landing-preview-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
  padding: 1.625rem 1.25rem 1.25rem;
}

#landing .landing-preview-frame {
  width: 100%;
  max-width: 16rem;
  padding: 0.5rem;
  border-radius: 2.5rem;
  background: #12001f;
  border: 0.0625rem solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 1.5rem 3rem -0.5rem rgba(0, 0, 0, 0.5);
}

#landing .landing-preview-chrome {
  display: none;
}

#landing .landing-preview-screen {
  display: flex;
  flex-direction: column;
  justify-content: center;
  aspect-ratio: 252 / 500;
  padding: 1.25rem;
  border-radius: 1.875rem;
  background: #fff;
  overflow: hidden;
}

#landing .landing-preview-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  text-align: center;
  color: #4b3b66;
}

#landing .landing-preview-placeholder .landing-icon {
  width: 2rem;
  height: 2rem;
  color: #6706ce;
}

#landing .landing-preview-title {
  font-size: 0.90625rem;
  font-weight: 600;
  color: #2b1b45;
}

#landing .landing-preview-note {
  font-size: 0.78125rem;
  line-height: 1.5;
  color: #6b5a85;
}

#landing .landing-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  width: 100%;
  margin-top: 0.5rem;
}

#landing .landing-skeleton span {
  display: block;
  height: 0.5rem;
  border-radius: 100rem;
  background: #ece7f6;
}

#landing .landing-skeleton span:nth-child(1) {
  width: 72%;
  margin-inline: auto;
}

#landing .landing-skeleton span:nth-child(2) {
  width: 88%;
  margin-inline: auto;
}

#landing .landing-skeleton span:nth-child(3) {
  width: 56%;
  margin-inline: auto;
}

/* Features */
#landing .landing-features {
  background: var(--deep);
  padding: 2.75rem 0 0;
}

#landing .landing-section-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
  margin-bottom: 1.5rem;
  text-align: center;
}

#landing .landing-section-eyebrow {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--gold);
}

#landing .landing-section-head h2 {
  font-size: 1.625rem;
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -0.02em;
  max-width: 21.25rem;
  text-wrap: balance;
}

#landing .lang-zh .landing-section-head h2,
#landing .lang-zh .landing-cta-band h2 {
  line-height: 1.3;
  letter-spacing: 0;
}

#landing .landing-section-sub {
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--muted);
  max-width: 21.25rem;
  text-wrap: pretty;
}

#landing .landing-feature-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.875rem;
}

#landing .landing-feature-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
  border-radius: 1rem;
  background: var(--card-bg);
  border: 0.0625rem solid var(--card-border);
}

#landing .landing-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

#landing .landing-icon-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.625rem;
  height: 2.625rem;
  border-radius: 0.6875rem;
  background: rgba(255, 195, 0, 0.14);
  border: 0.0625rem solid rgba(255, 195, 0, 0.28);
  color: var(--gold);
  flex-shrink: 0;
}

#landing .landing-icon-tile .landing-icon {
  width: 1.375rem;
  height: 1.375rem;
}

#landing .landing-badge {
  padding: 0.25rem 0.5625rem;
  border-radius: 100rem;
  background: rgba(255, 195, 0, 0.12);
  border: 0.0625rem solid rgba(255, 195, 0, 0.30);
  color: var(--gold);
  font-size: 0.59375rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
}

#landing .landing-card-copy {
  display: flex;
  flex-direction: column;
  gap: 0.4375rem;
}

#landing .landing-card-copy h3 {
  font-size: 1.09375rem;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.0125em;
}

#landing .landing-card-copy p {
  font-size: 0.90625rem;
  line-height: 1.6;
  color: var(--muted);
}

/* Capability strip */
#landing .landing-capabilities {
  background: var(--deep);
  padding: 1.5rem 0 0;
}

#landing .landing-capability-strip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 1.125rem 1rem;
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.045);
  border: 0.0625rem solid rgba(255, 255, 255, 0.10);
}

#landing .landing-capability-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.84375rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.92);
  text-align: center;
}

#landing .landing-capability-label .landing-icon {
  width: 0.9375rem;
  height: 0.9375rem;
  color: var(--gold);
}

#landing .landing-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
}

#landing .landing-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3125rem;
  padding: 0.375rem 0.625rem;
  border-radius: 100rem;
  background: rgba(255, 255, 255, 0.06);
  border: 0.0625rem solid rgba(255, 255, 255, 0.14);
  font-size: 0.75rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.88);
  white-space: nowrap;
}

#landing .landing-chip .landing-icon {
  width: 0.8125rem;
  height: 0.8125rem;
  color: var(--gold);
}

/* Final CTA band */
#landing .landing-cta-section {
  background: var(--deep);
  padding: 2.75rem 0;
}

#landing .landing-cta-band {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
  padding: 2.125rem 1.5rem;
  border-radius: 1.25rem;
  background: linear-gradient(135deg, #4a0080 0%, #6706ce 52%, #8d55fc 100%);
  border: 0.0625rem solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 1.25rem 2.75rem -0.875rem rgba(0, 0, 0, 0.38);
  text-align: center;
}

#landing .landing-cta-band h2 {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.025em;
  max-width: 20rem;
  text-wrap: balance;
}

#landing .landing-cta-band p {
  font-size: 0.90625rem;
  line-height: 1.6;
  color: var(--soft);
  max-width: 20rem;
  text-wrap: pretty;
}

#landing .landing-cta-band .landing-btn-primary {
  width: auto;
}

/* Footer */
#landing .landing-footer {
  background: var(--footer-bg);
  border-top: 0.0625rem solid rgba(255, 255, 255, 0.10);
  padding: 1.875rem 0 1.375rem;
  margin-top: 0;
}

#landing .landing-footer-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
  text-align: center;
}

#landing .landing-footer-top {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.125rem;
  width: 100%;
}

#landing .landing-footer-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
}

#landing .landing-footer-lockup {
  display: inline-flex;
  align-items: center;
  gap: 0.5625rem;
}

#landing .landing-footer-lockup .landing-logo {
  width: 2.5rem;
  height: 2.125rem;
}

#landing .landing-footer-lockup .landing-brand-divider {
  height: 1rem;
  background: rgba(255, 255, 255, 0.24);
}

#landing .landing-footer-product {
  font-size: 0.8125rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.78);
}

#landing .landing-footer-desc {
  font-size: 0.78125rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.60);
  max-width: 18.125rem;
  text-wrap: pretty;
}

#landing .landing-language > div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.72);
}

#landing .landing-language a {
  display: inline-flex;
}

#landing .landing-language button {
  background: rgba(255, 255, 255, 0.12);
  border: 0.0625rem solid rgba(255, 255, 255, 0.20);
  border-radius: 100rem;
  color: #fff;
  padding: 0.25rem 0.75rem;
  font-size: 0.8125rem;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s;
}

#landing .landing-language button:hover {
  background: rgba(255, 255, 255, 0.24);
}

#landing .landing-footer-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding-top: 1rem;
  border-top: 0.0625rem solid rgba(255, 255, 255, 0.08);
  font-size: 0.78125rem;
  color: rgba(255, 255, 255, 0.72);
}

#landing .landing-copyright {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.46);
}

@media (prefers-reduced-motion: reduce) {
  #landing .landing-btn-gold,
  #landing .landing-btn-secondary,
  #landing .landing-language button {
    transition: none;
  }
}

/* Tablet / desktop */
@media (min-width: 48rem) {
  #landing .landing-container {
    padding-inline: 2rem;
  }

  #landing .landing-header-inner {
    gap: 2rem;
  }

  #landing .landing-logo {
    width: 2.875rem;
    height: 2.4375rem;
  }

  #landing .landing-product-name {
    font-size: 0.875rem;
  }

  #landing .landing-nav {
    display: flex;
  }

  #landing .landing-actions {
    gap: 0.75rem;
  }

  #landing .landing-login {
    font-size: 0.90625rem;
    padding: 0 0.875rem;
  }

  #landing .landing-btn-small {
    min-height: 2.375rem;
    padding: 0 1.125rem;
    font-size: 0.875rem;
  }

  #landing .landing-btn-small .landing-icon {
    display: inline-block;
    width: 0.9375rem;
    height: 0.9375rem;
  }

  #landing .landing-hero {
    gap: 1.875rem;
    padding-top: 3.5rem;
  }

  #landing .landing-eyebrow {
    gap: 0.5rem;
    padding: 0.375rem 0.875rem;
    font-size: 0.75rem;
    letter-spacing: 0.06875rem;
  }

  #landing .landing-eyebrow-dot {
    width: 0.375rem;
    height: 0.375rem;
  }

  #landing .landing-hero-copy {
    gap: 1.25rem;
  }

  #landing .landing-hero h1 {
    font-size: 2.25rem;
    line-height: 1.12;
    max-width: 50rem;
  }

  #landing .landing-hero-sub {
    font-size: 1.0625rem;
    line-height: 1.6;
    max-width: 40rem;
  }

  #landing .landing-cta {
    flex-direction: row;
    justify-content: center;
    gap: 0.75rem;
    width: auto;
    max-width: none;
  }

  #landing .landing-btn-primary,
  #landing .landing-btn-secondary {
    width: auto;
    min-height: 0;
    padding: 0.875rem 1.625rem;
    font-size: 1rem;
  }

  #landing .landing-preview-stage {
    padding: 3.25rem 2rem 0;
  }

  #landing .landing-preview-frame {
    max-width: 64rem;
    padding: 0.5rem;
    border-radius: 1.25rem;
    background: rgba(255, 255, 255, 0.10);
    border-color: rgba(255, 255, 255, 0.24);
    box-shadow: 0 1.75rem 3.75rem -0.75rem rgba(18, 0, 36, 0.45);
  }

  #landing .landing-preview-chrome {
    display: flex;
    align-items: center;
    gap: 0.4375rem;
    height: 2.5rem;
    padding: 0 1rem;
    border-radius: 0.8125rem 0.8125rem 0 0;
    background: #f3f0fa;
  }

  #landing .landing-preview-dot {
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 50%;
    flex-shrink: 0;
  }

  #landing .landing-preview-dot:nth-child(1) {
    background: #ff6159;
  }

  #landing .landing-preview-dot:nth-child(2) {
    background: #febc2e;
  }

  #landing .landing-preview-dot:nth-child(3) {
    background: #28c840;
  }

  #landing .landing-preview-address {
    margin-inline: auto;
    padding: 0.25rem 0.875rem;
    border-radius: 100rem;
    background: rgba(36, 0, 64, 0.055);
    font-size: 0.75rem;
    font-weight: 500;
    color: #5a4a75;
    transform: translateX(-1.125rem);
  }

  #landing .landing-preview-screen {
    aspect-ratio: 16 / 8.5;
    border-radius: 0 0 0.8125rem 0.8125rem;
    padding: 2rem;
  }

  #landing .landing-preview-placeholder {
    gap: 0.875rem;
  }

  #landing .landing-preview-placeholder .landing-icon {
    width: 2.5rem;
    height: 2.5rem;
  }

  #landing .landing-preview-title {
    font-size: 1.0625rem;
  }

  #landing .landing-preview-note {
    font-size: 0.875rem;
  }

  #landing .landing-skeleton {
    max-width: 24rem;
    gap: 0.5rem;
  }

  #landing .landing-features {
    padding: 5rem 0 0;
  }

  #landing .landing-section-head {
    gap: 0.875rem;
    margin-bottom: 2.5rem;
  }

  #landing .landing-section-eyebrow {
    font-size: 0.75rem;
  }

  #landing .landing-section-head h2 {
    font-size: 2.25rem;
    line-height: 1.2;
    max-width: 50rem;
  }

  #landing .landing-section-sub {
    font-size: 1.0625rem;
    max-width: 41.25rem;
  }

  #landing .landing-feature-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
  }

  #landing .landing-feature-card {
    gap: 1.25rem;
    padding: 1.75rem;
  }

  #landing .landing-icon-tile {
    width: 2.875rem;
    height: 2.875rem;
    border-radius: 0.75rem;
  }

  #landing .landing-icon-tile .landing-icon {
    width: 1.5rem;
    height: 1.5rem;
  }

  #landing .landing-card-copy h3 {
    font-size: 1.1875rem;
  }

  #landing .landing-card-copy p {
    font-size: 0.9375rem;
  }

  #landing .landing-capabilities {
    padding-top: 2rem;
  }

  #landing .landing-capability-strip {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.125rem 1.5rem;
  }

  #landing .landing-capability-label {
    font-size: 0.90625rem;
  }

  #landing .landing-chips {
    justify-content: flex-end;
    gap: 0.625rem;
  }

  #landing .landing-chip {
    font-size: 0.8125rem;
    padding: 0.4375rem 0.75rem;
  }

  #landing .landing-cta-section {
    padding: 4.5rem 0;
  }

  #landing .landing-cta-band {
    gap: 1.625rem;
    padding: 3rem 3rem;
    border-radius: 1.5rem;
  }

  #landing .landing-cta-band h2 {
    font-size: 1.875rem;
    max-width: 44rem;
  }

  #landing .landing-cta-band p {
    font-size: 1rem;
    max-width: 35rem;
  }

  #landing .landing-footer {
    padding: 2.75rem 0 1.75rem;
  }

  #landing .landing-footer-inner {
    gap: 1.5rem;
  }

  #landing .landing-footer-top {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 2rem;
    text-align: left;
  }

  #landing .landing-footer-brand {
    align-items: flex-start;
  }

  #landing .landing-footer-desc {
    max-width: 22rem;
  }

  #landing .landing-language > div {
    justify-content: flex-end;
  }

  #landing .landing-footer-bottom {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    font-size: 0.84375rem;
  }
}

@media (min-width: 64rem) {
  #landing .landing-header-inner {
    height: 4.5rem;
  }

  #landing .landing-hero {
    padding-top: 4.5rem;
  }

  #landing .landing-hero h1 {
    font-size: 3.25rem;
    letter-spacing: -0.027em;
  }

  #landing .lang-zh .landing-hero h1 {
    letter-spacing: 0;
  }

  #landing .landing-hero-sub {
    font-size: 1.125rem;
  }

  #landing .landing-feature-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  #landing .landing-cta-section {
    padding: 5.5rem 0;
  }

  #landing .landing-cta-band {
    padding: 3.5rem 4rem;
  }

  #landing .landing-cta-band h2 {
    font-size: 2rem;
  }
}
`)

type IconName =
  | 'arrow-right'
  | 'images'
  | 'smartphone'
  | 'zap'
  | 'layers'
  | 'bot'
  | 'globe'
  | 'monitor'
  | 'sparkles'

function Icon(attrs: { name: IconName }, _context: Context) {
  return (
    <svg
      class="landing-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {attrs.name === 'arrow-right' && <path d="M5 12h14M13 6l6 6-6 6" />}
      {attrs.name === 'images' && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </>
      )}
      {attrs.name === 'smartphone' && (
        <>
          <rect x="5" y="2" width="14" height="20" rx="2" />
          <path d="M12 18h.01" />
        </>
      )}
      {attrs.name === 'zap' && <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />}
      {attrs.name === 'layers' && (
        <>
          <path d="m12 2 9 5-9 5-9-5 9-5z" />
          <path d="m3 12 9 5 9-5" />
          <path d="m3 17 9 5 9-5" />
        </>
      )}
      {attrs.name === 'bot' && (
        <>
          <rect x="3" y="8" width="18" height="12" rx="2" />
          <path d="M12 8V4M8 4h8" />
          <path d="M9 13h.01M15 13h.01" />
          <path d="M9 17h6" />
        </>
      )}
      {attrs.name === 'globe' && (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </>
      )}
      {attrs.name === 'monitor' && (
        <>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </>
      )}
      {attrs.name === 'sparkles' && (
        <>
          <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
          <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
        </>
      )}
    </svg>
  )
}

function Landing(attrs: {}, context: Context) {
  let langClass = isPreferZh(context) ? ' lang-zh' : ''
  return (
    <>
      {style}
      <ion-content id="landing" fullscreen>
        <div class={'landing-inner' + langClass}>
          <section class="landing-hero-band">
            <header class="landing-header">
              <div class="landing-container landing-header-inner">
                <Link href="/" class="landing-brand">
                  <img
                    class="landing-logo"
                    src="/feelingss-logo.webp"
                    alt="Feelings AI"
                    width="41"
                    height="35"
                  />
                  <span class="landing-brand-divider" aria-hidden="true"></span>
                  <span class="landing-product-name">{config.site_name}</span>
                </Link>
                <nav class="landing-nav">
                  <a href="#features">
                    <Locale en="Features" zh_hk="功能" zh_cn="功能" />
                  </a>
                  <Link href="/gallery">
                    <Locale en="Gallery" zh_hk="畫廊" zh_cn="画廊" />
                  </Link>
                </nav>
                <div class="landing-actions">
                  <Link href="/login" class="landing-login">
                    <Locale en="Login" zh_hk="登入" zh_cn="登录" />
                  </Link>
                  <Link
                    href="/register"
                    class="landing-btn-gold landing-btn-small"
                  >
                    <Locale
                      en="Get Started"
                      zh_hk="開始使用"
                      zh_cn="开始使用"
                    />
                    <Icon name="arrow-right" />
                  </Link>
                </div>
              </div>
            </header>

            <div class="landing-container landing-hero">
              <span class="landing-eyebrow">
                <span class="landing-eyebrow-dot" aria-hidden="true"></span>
                <Locale
                  en="No-Code AI Model Builder"
                  zh_hk="無代碼 AI 模型建構器"
                  zh_cn="无代码 AI 模型构建器"
                />
              </span>
              <div class="landing-hero-copy">
                <h1>
                  <Locale
                    en="Build Custom AI Models in Your Browser"
                    zh_hk="在瀏覽器中建構自訂 AI 模型"
                    zh_cn="在浏览器中构建自定义 AI 模型"
                  />
                </h1>
                <p class="landing-hero-sub">
                  <Locale
                    en="Upload your data, annotate with touch, train, and deploy — all in one no-code platform. No ML experience required."
                    zh_hk="上傳數據、觸控標註、訓練並部署 — 一個無代碼平台完成所有步驟。無需機器學習經驗。"
                    zh_cn="上传数据、触控标注、训练并部署 — 一个无代码平台完成所有步骤。无需机器学习经验。"
                  />
                </p>
              </div>
              <div class="landing-cta">
                <Link
                  href="/register"
                  class="landing-btn-gold landing-btn-primary"
                >
                  <Locale
                    en="Get Started Free"
                    zh_hk="免費開始"
                    zh_cn="免费开始"
                  />
                  <Icon name="arrow-right" />
                </Link>
                <Link href="/gallery" class="landing-btn-secondary">
                  <Icon name="images" />
                  <Locale
                    en="Browse Datasets"
                    zh_hk="瀏覽數據集"
                    zh_cn="浏览数据集"
                  />
                </Link>
              </div>
            </div>

            <div class="landing-preview-stage">
              <div class="landing-preview-frame">
                <div class="landing-preview-chrome" aria-hidden="true">
                  <span class="landing-preview-dot"></span>
                  <span class="landing-preview-dot"></span>
                  <span class="landing-preview-dot"></span>
                  <span class="landing-preview-address">
                    image-ai-builder.feelingss.ai
                  </span>
                </div>
                <div class="landing-preview-screen">
                  <div class="landing-preview-placeholder">
                    <Icon name="images" />
                    <p class="landing-preview-title">
                      <Locale
                        en="App preview"
                        zh_hk="應用程式預覽"
                        zh_cn="应用预览"
                      />
                    </p>
                    <p class="landing-preview-note">
                      <Locale
                        en="Real screenshot coming soon"
                        zh_hk="真實截圖即將加入"
                        zh_cn="真实截图即将加入"
                      />
                    </p>
                    <div class="landing-skeleton" aria-hidden="true">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="features" class="landing-features">
            <div class="landing-container">
              <div class="landing-section-head">
                <span class="landing-section-eyebrow">
                  <Locale en="Why" zh_hk="為何選擇" zh_cn="为什么选择" />{' '}
                  {config.site_name}
                </span>
                <h2>
                  <Locale
                    en="From raw data to a working model"
                    zh_hk="從原始數據到可運作的模型"
                    zh_cn="从原始数据到可用的模型"
                  />
                </h2>
                <p class="landing-section-sub">
                  <Locale
                    en="Everything you need to annotate, train, and deploy — without writing ML code or leaving your browser."
                    zh_hk="標註、訓練和部署所需的一切 — 無需撰寫機器學習代碼，也不用離開瀏覽器。"
                    zh_cn="标注、训练和部署所需的一切 — 无需编写机器学习代码，也不用离开浏览器。"
                  />
                </p>
              </div>

              <div class="landing-feature-grid">
                <article class="landing-feature-card">
                  <div class="landing-card-top">
                    <span class="landing-icon-tile">
                      <Icon name="smartphone" />
                    </span>
                  </div>
                  <div class="landing-card-copy">
                    <h3>
                      <Locale
                        en="Touch-Friendly Annotation"
                        zh_hk="觸控友善標註"
                        zh_cn="触控友好标注"
                      />
                    </h3>
                    <p>
                      <Locale
                        en="Pan, zoom, and draw bounding boxes with your finger on a phone, tablet, or laptop."
                        zh_hk="在手機、平板或筆記本電腦上，用手指平移、縮放並繪製邊界框。"
                        zh_cn="在手机、平板或笔记本电脑上，用手指平移、缩放并绘制边界框。"
                      />
                    </p>
                  </div>
                </article>

                <article class="landing-feature-card">
                  <div class="landing-card-top">
                    <span class="landing-icon-tile">
                      <Icon name="zap" />
                    </span>
                  </div>
                  <div class="landing-card-copy">
                    <h3>
                      <Locale
                        en="Train in Seconds"
                        zh_hk="幾秒內訓練"
                        zh_cn="几秒内训练"
                      />
                    </h3>
                    <p>
                      <Locale
                        en="Upload a dataset, click train, and deploy. Models are ready in seconds — all in your browser."
                        zh_hk="上傳數據集，點擊訓練，然後部署。模型幾秒內就緒 — 全在瀏覽器中完成。"
                        zh_cn="上传数据集，点击训练，然后部署。模型几秒内就绪 — 全在浏览器中完成。"
                      />
                    </p>
                  </div>
                </article>

                <article class="landing-feature-card">
                  <div class="landing-card-top">
                    <span class="landing-icon-tile">
                      <Icon name="layers" />
                    </span>
                  </div>
                  <div class="landing-card-copy">
                    <h3>
                      <Locale
                        en="No-Code End to End"
                        zh_hk="端到端無代碼"
                        zh_cn="端到端无代码"
                      />
                    </h3>
                    <p>
                      <Locale
                        en="From data collection to deployment with no ML experience required. The whole pipeline in one place."
                        zh_hk="從數據收集到部署，無需機器學習經驗。整個流程在一個平台完成。"
                        zh_cn="从数据收集到部署，无需机器学习经验。整个流程在一个平台完成。"
                      />
                    </p>
                  </div>
                </article>

                <article class="landing-feature-card">
                  <div class="landing-card-top">
                    <span class="landing-icon-tile">
                      <Icon name="bot" />
                    </span>
                    <span class="landing-badge">
                      <Locale
                        en="Coming soon"
                        zh_hk="即將推出"
                        zh_cn="即将推出"
                      />
                    </span>
                  </div>
                  <div class="landing-card-copy">
                    <h3>
                      <Locale
                        en="API & MCP for AI Agents"
                        zh_hk="為 AI Agents 而設的 API 與 MCP"
                        zh_cn="面向 AI Agents 的 API 与 MCP"
                      />
                    </h3>
                    <p>
                      <Locale
                        en="Agents will be able to drive annotation, training, and export through an API or MCP server — planned on the roadmap."
                        zh_hk="Agents 日後可透過 API 或 MCP server 驅動標註、訓練和匯出 — 已列入 roadmap。"
                        zh_cn="Agents 日后可通过 API 或 MCP server 驱动标注、训练和导出 — 已列入 roadmap。"
                      />
                    </p>
                  </div>
                </article>
              </div>
            </div>
          </section>

          <section class="landing-capabilities">
            <div class="landing-container">
              <div class="landing-capability-strip">
                <span class="landing-capability-label">
                  <Icon name="globe" />
                  <Locale
                    en="Works where you already are"
                    zh_hk="在你現有的環境中運行"
                    zh_cn="在你现有的环境中运行"
                  />
                </span>
                <div class="landing-chips">
                  <span class="landing-chip">
                    <Icon name="monitor" />
                    <Locale
                      en="Runs in your browser"
                      zh_hk="在瀏覽器中運行"
                      zh_cn="在浏览器中运行"
                    />
                  </span>
                  <span class="landing-chip">
                    <Icon name="smartphone" />
                    <Locale
                      en="Touch-friendly"
                      zh_hk="觸控友善"
                      zh_cn="触控友好"
                    />
                  </span>
                  <span class="landing-chip">
                    <Icon name="images" />
                    <Locale
                      en="Public dataset gallery"
                      zh_hk="公開數據集畫廊"
                      zh_cn="公开数据集画廊"
                    />
                  </span>
                  <span class="landing-chip">
                    <Icon name="sparkles" />
                    <Locale
                      en="Free to start"
                      zh_hk="免費開始"
                      zh_cn="免费开始"
                    />
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section class="landing-cta-section">
            <div class="landing-container">
              <div class="landing-cta-band">
                <h2>
                  <Locale
                    en="Start building your first model today"
                    zh_hk="今天就開始建構你的第一個模型"
                    zh_cn="今天就开始构建你的第一个模型"
                  />
                </h2>
                <p>
                  <Locale
                    en="Create a free account, upload a dataset, and annotate your first image in minutes."
                    zh_hk="建立免費帳戶、上傳數據集，幾分鐘內完成第一張圖像標註。"
                    zh_cn="创建免费账户、上传数据集，几分钟内完成第一张图像标注。"
                  />
                </p>
                <Link
                  href="/register"
                  class="landing-btn-gold landing-btn-primary"
                >
                  <Locale
                    en="Get Started Free"
                    zh_hk="免費開始"
                    zh_cn="免费开始"
                  />
                  <Icon name="arrow-right" />
                </Link>
              </div>
            </div>
          </section>

          <footer class="landing-footer">
            <div class="landing-container landing-footer-inner">
              <div class="landing-footer-top">
                <div class="landing-footer-brand">
                  <div class="landing-footer-lockup">
                    <img
                      class="landing-logo"
                      src="/feelingss-logo.webp"
                      alt="Feelings AI"
                      width="40"
                      height="34"
                    />
                    <span
                      class="landing-brand-divider"
                      aria-hidden="true"
                    ></span>
                    <span class="landing-footer-product">
                      {config.site_name}
                    </span>
                  </div>
                  <p class="landing-footer-desc">
                    <Locale
                      en="No-code AI model builder in your browser. Annotate, train, and deploy — no ML experience required."
                      zh_hk="在瀏覽器中的無代碼 AI 模型建構平台。標註、訓練和部署 — 無需機器學習經驗。"
                      zh_cn="浏览器中的无代码 AI 模型构建平台。标注、训练和部署 — 无需机器学习经验。"
                    />
                  </p>
                </div>
                <div class="landing-language">
                  <PickLanguage />
                </div>
              </div>
              <div class="landing-footer-bottom">
                <span class="landing-attribution">
                  <Locale
                    en="Made with 💝 by Feelings AI"
                    zh_hk="由 Feelings AI 用💝製作"
                    zh_cn="由 Feelings AI 用💝制作"
                  />
                </span>
                <span class="landing-copyright">© 2026 Feelings AI</span>
              </div>
            </div>
          </footer>
        </div>
      </ion-content>
    </>
  )
}

let route: LocaleVariants<ResolvedPageRoute> = {
  en: {
    title: config.site_name,
    description:
      'Build custom AI models in your browser — touch-friendly annotation, training, and deployment in one no-code platform',
    node: prerender(<Landing />, { language: 'en' }),
  },
  zh_hk: {
    title: config.site_name,
    description:
      '在瀏覽器中建構自訂 AI 模型 — 觸控標註、訓練和部署，一個無代碼平台完成',
    node: prerender(<Landing />, { language: 'zh_hk' }),
  },
  zh_cn: {
    title: config.site_name,
    description:
      '在浏览器中构建自定义 AI 模型 — 触控标注、训练和部署，一个无代码平台完成',
    node: prerender(<Landing />, { language: 'zh_cn' }),
  },
}

let routes = {
  '/': {
    menuText: <Locale en="Home" zh_hk="主頁" zh_cn="主页" />,
    resolve(context) {
      let user = getAuthUser(context)
      if (user) {
        let localized = Locale(route, context)
        return {
          ...localized,
          node: <Redirect href="/app/project" />,
          status: 302,
        }
      }
      return Locale(route, context)
    },
  },
  '/landing': {
    menuText: <Locale en="Home" zh_hk="主頁" zh_cn="主页" />,
    resolve(context) {
      return Locale(route, context)
    },
  },
} satisfies Routes

export default { routes }
