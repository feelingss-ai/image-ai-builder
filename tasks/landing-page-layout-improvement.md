# Landing page layout and brand improvements

Created: 2026-12-18

Status: research + plan only (no code change in this task; `server/app/pages/home.tsx` untouched)

## Context

The public landing page (`/` and `/landing`, `server/app/pages/home.tsx`) is a single-column centered purple-gradient page with a plain text brand line, hero headline, subcopy, CTA row, product screenshot (on the `landing-page` branch), three emoji feature cards, and a footer. User feedback: the screenshot is placeholder-quality (a new one will be supplied), placement/layout is not ideal, and the page should reference how popular product landing pages are structured.

Constraints:

- Keep the existing purple + gold brand identity (`#4a0080` → `#6706ce` → `#8d55fc` gradient, `#ffc300` gold CTA).
- Keep full localization for `en` / `zh_hk` / `zh_cn` via the existing `Locale` component and `route` prerender setup.
- Keep the project's existing Ionic + `Style(...)` inline-CSS approach (no new page framework; `ion-content` + CSS in `Style()`).
- The `landing-page` branch worktree at `/tmp/opencode/landing-page-wt` (and its dev server on port 8101) belongs to another workstream; do not edit it. Main dev server on port 8100 is the user's.
- CSS units: project preference is `rem` instead of `px` (current `home.tsx` is all `px`; the redesign should convert to `rem`).

## Current state (master `server/app/pages/home.tsx`)

- `#landing` sets `--background: linear-gradient(...)` and white text on `ion-content`.
- `.landing-inner` is a flex column, centered, `padding: 40px 20px`, `min-height: 100%`; `.landing-footer` uses `margin-top: auto`, which pushes the footer to the bottom of the viewport and produces the large empty gap when the content is shorter than the viewport (the master page has no real screenshot in the hero).
- `.landing-brand` is plain `config.site_name` text, `1.25rem`, no logo/mark, no header/nav, no links besides footer language picker.
- Hero: `h1` `32px` (26px mobile), `p` `18px` at 90% opacity, max-width `600px`; three CTAs in one flex row (`Get Started Free` gold pill, `Login` and `Browse Datasets` both translucent outline pills) — all three read at similar visual weight except color.
- Features: flex-wrap cards `max-width: 260px`, glass background, icon is a raw emoji glyph at `32px`, `h3` 18px, body 14px.
- Footer: `PickLanguage` (renders globe emoji + "Language:" + button links with `|` separators) and localized "Made with ... by Feelings AI"; `white-space: nowrap` on direct div children risks overflow on narrow screens.
- Typography uses a generic system stack; `title` is `config.site_name`, meta description is hardcoded per-language image-focused copy.
- `home.tsx` already imports `LayoutType` and `config` but `LayoutType` is unused; `ion-content` uses `fullscreen`.

## Reference survey (6 product/SaaS landing pages)

Fetched 2026-12-18 (content structure via HTTP; no screenshots taken).

| Site | Header / nav / logo | Hero structure | Product visual | Features / sections | Trust / social proof | Footer / CTA |
| --- | --- | --- | --- | --- | --- | --- |
| Linear (`linear.app`) | Minimal top bar: wordmark left, compact nav groups, primary signup CTA repeated at top and bottom | Eyebrow announcement pill, short declarative H1, one-line subcopy, two CTAs (solid primary + quiet secondary) | App UI screenshot in large framed panel directly below hero, product is the visual centerpiece; feature sections use tab-switcher (Intake/Plan/Build/Review) | Section headings pair a bold claim with concrete subcopy; dense product proof instead of icon cards | Logo/company count strip ("Powering more than 50,000 companies") + named customer quotes with roles | Long structured footer with product/company/legal columns; final CTA band ("Built for the future. Available today.") with two buttons |
| Notion (`notion.com`) | Wordmark left, nav groups Product/How to/Enterprise/Resources/Pricing, right-side Log in + Try Notion | Centered H1, one-line subcopy, two CTAs (solid + secondary "Request a demo"), hero background imagery | Full-bleed product visual / wallpaper behind hero; feature blocks each have heading + short copy | Feature grid with heading + one-sentence copy each, grouped by outcome ("All your context, in one place.") | Large customer logo wall + customer story cards with logos and imagery | Multi-column footer (Product/Resources/Company/Notion for), language selector with full language list, copyright |
| Figma (`figma.com`) | Wordmark left, Products/Solutions/Community/Resources menus, Pricing; right Log in, Contact sales, Get started | Centered H1, short subcopy, single clear primary CTA | Multiple product screenshots in tall card columns (656x816 crops) showing real UI; no generic illustration | Feature cards with short heading + one-sentence description + text link; product screenshots beside copy | Logo strip "Trusted by teams at" directly under hero (Airbnb, Atlassian, GitHub, Microsoft, Netflix, Stripe, ...) + stat ("95% of Fortune 500") + named customer quote | Full multi-column footer with product, plans, use cases, resources, company, socials |
| Loom (`loom.com`) | Minimal header with wordmark, menu toggle, single prominent signup CTA | H1 ("One video is worth a thousand words"), one-line subcopy, stat line, single primary CTA + logo strip directly under | Hero product visual (video/player mock) with chat/notification overlays; later feature blocks alternate screenshot + copy | Feature blocks: screenshot + heading + short description + inline CTA; use-case cards with image + short copy | Logo wall right under hero (HubSpot, Atlassian, Brex, ...), customer quote cards with logo + name + role | Repeated CTA band ("Get Loom for free"), multi-column link footer |
| Raycast (`raycast.com`) | Slim top nav: wordmark left, Store/Pro/Agents/iOS/Teams/Enterprise/Blog/Pricing, right Log in + Download | Centered H1, short subcopy, one primary CTA (Download) + secondary install hint; small announcement chip below | Keyboard/graphic hero art, then real extension cards with app icons + screenshots; product visuals dominate | Feature grid built from real product visuals and short labels; extension catalog grid | Named "Built for professionals like you" avatar cards with roles; community counts (Slack/X members) | Big final CTA ("Take the short way.") with single download CTA; very dense grouped footer (Product, Core Features, Top Extensions, Company, Community) |
| Stripe (`stripe.com`) | Wordmark left, Products/Solutions/Developers/Resources/Pricing, right Sign in + Start now (2 CTAs) | Split/left-aligned hero: H1 with italic accent phrase, subcopy, primary "Get started" + secondary "Sign up with Google"; product/visual carousel alongside/under | Product UI snippets and bento-style cards embedded in feature sections (e.g. payment analysis card); hero visual slideshow | Bento/grid feature sections with headings and real UI fragments; numbered stats band | Large named customer stories with logos + metrics (135+ currencies, US$1.9tn, etc.) and customer logo strips | Dense final CTA section ("Ready to get started?" with Start now / Contact sales) then multi-column mega-footer + language/region selector |

Observed common patterns:

1. **Persistent header with wordmark left + one clear right-side action.** Every site has a compact top bar; the primary CTA appears in the header (and again in hero/footer). The logo is a mark + wordmark lockup, not a standalone centered text line.
2. **Centered hero for single-product pages, left-aligned when there is a side visual.** Centered works when the product screenshot sits directly below (Linear/Loom/Raycast/Figma); the hero itself is short: optional eyebrow/announcement, 1–2 line H1, 1–2 line subcopy, then CTAs. One primary filled CTA; secondary is outline or text link.
3. **Product screenshot is the hero's main visual payload**, placed immediately below the CTA row, large (often 1000–1200px wide desktop), inside a framed/window treatment with rounded corners and a subtle border/shadow. It is visible within or just past the first viewport. Multiple product shots (or a tab/carousel) appear further down, not stacked all in the hero.
4. **Features are structured as short claim + one sentence**, with consistent icon treatment (line/glyph icons in tinted containers or small product visuals), equal-height card grid. No raw emoji as the icon system.
5. **Trust comes from real logos, quotes, stats, or a logo wall directly under the hero** — or it is omitted. Fabricated proof is never used; for an early product, a real gallery/gallery-strip or factual capability chips is the honest equivalent.
6. **Type scale is deliberate**: one large display H1 (often `clamp()` ~2.5–3.5rem desktop, ~2rem mobile), 1–1.25rem subcopy at reduced opacity, compact nav/labels (0.875–0.9375rem), section headings ~1.5–2rem. Generous vertical rhythm (3–5rem between sections), centered container around 64–72rem.
7. **Footer is structured, not a single centered line**: brand/mark + grouped links + language control + legal/copyright; a final CTA band sits just above it on long pages. Empty auto-margin gaps do not exist because content fills the flow instead of pinning the footer to the viewport bottom.

## Recommendations for Image AI Builder

Priority key: **must** (do first, high impact), **should** (next), **could** (nice to have / needs assets).

### 1. Header / brand lockup (must)

- Add a real top header inside `#landing` (a flex row, max-width ~72rem, padding ~1rem 1.5rem): left = logo mark + wordmark lockup, middle/left nav anchors (`#features`, `/gallery`, `/about` if relevant), right = compact language switcher + `Log in` text button + `Get Started Free` gold pill (same destination as hero primary CTA).
- Replace `.landing-brand` plain text with a lockup: an inline SVG mark placeholder (rounded square, gold `#ffc300` bounding-box / crosshair motif fits "annotation + AI") at `2rem` square + wordmark `1.125rem` semi-bold, letter-spacing `-0.01em`. Keep the wordmark rendered from `config.site_name` (not hardcoded) so a future rename is one config edit.
- Header can be non-sticky on mobile, or sticky with translucent purple `backdrop-filter: blur(12px)` and `border-bottom: 1px solid rgba(255,255,255,0.12)`; keep it light (height ~4rem).
- Move `PickLanguage` out of the footer-only spot: compact selector in header (e.g. `EN · 繁 · 简` pills or a small select) and keep the full picker in footer for mobile. Replace the globe emoji in `PickLanguage` with a text/icon treatment when used on the landing page, or add a compact variant component (do not break other pages using `PickLanguage`).

### 2. Hero hierarchy and CTA contrast (must)

- Add an eyebrow chip above the H1: small pill, uppercase/tracked label, e.g. en "Low-code computer vision" / zh-HK "低代碼電腦視覺" / zh-CN "低代码计算机视觉" (keep wording neutral enough for the evolving multi-modal brand — see naming section). Padding `0.375rem 0.75rem`, radius `100rem`, background `rgba(255,255,255,0.12)`, border `1px solid rgba(255,255,255,0.2)`, font-size `0.8125rem`, letter-spacing `0.06em`.
- H1: `clamp(2rem, 5vw, 3.25rem)`, line-height `1.1` for Latin / `1.25` for CJK, font-weight `700` (or `800` if font supports), letter-spacing `-0.02em` for Latin, `max-width: 46rem` and `text-wrap: balance`. Keep existing headline copy initially, or tighten to shorter claim; ensure it wraps to at most 2 lines at 3 locales.
- Subcopy: `1.125rem` desktop / `1rem` mobile, line-height `1.6`, color `rgba(255,255,255,0.85)`, `max-width: 38rem`, margin-top `1.25rem`. Consider splitting the "No ML experience required" clause into a small inline reassurance line or keep as is — one paragraph only.
- CTA row: **one** gold primary (`Get Started Free`, existing `#ffc300` with dark text, padding `0.875rem 1.75rem`, radius `100rem`, font-size `1rem`, font-weight `600`), **one** secondary outline/frosted (`Browse Datasets` → `/gallery`, background `rgba(255,255,255,0.12)`, border `1px solid rgba(255,255,255,0.4)`), and remove `Login` from the hero (it lives in the header as a quiet link). Do not give three equal-weight buttons to two sign-in paths + gallery.
- Add `:focus-visible` outlines (2px gold or white outline with offset) on all links/buttons; add hover lift without scale jumps (or keep subtle `translateY(-1px)` + shadow).

### 3. Product screenshot treatment / placement (must, asset-dependent)

- Place the screenshot directly below the hero CTA row, centered, within the gradient hero ("above the fold" on desktop: hero text compact enough that the top of the frame is visible at ~1440x900 and the frame is the dominant element at ~900–1000px wide; on mobile it appears immediately after the CTAs, full-width with side padding).
- Frame it like a real app window: container max-width `64rem`, padding `0.5rem` (optional top browser/app chrome bar ~`2rem` tall with three dots or app title), radius `1rem`, border `1px solid rgba(255,255,255,0.18)`, shadow `0 24px 60px rgba(0,0,0,0.35)`, background `rgba(255,255,255,0.08)`. Image itself `display: block; width: 100%; height: auto; border-radius: 0.75rem;` — avoid tilted/perspective mockups and avoid stretching (keep native aspect, no forced height).
- Use a real screenshot of the annotation canvas with actual labels/boxes (and ideally a second training/stats view). No placeholder art. Add localized `alt` text via `Locale` or a localized `alt` attribute.
- Overlap technique (should): let the framed screenshot sit across the boundary of the purple hero and the next (slightly lighter/darker purple or deep-violet) section, or fade the gradient bottom into the section to avoid a hard cut. This also removes the "everything is one gradient column" feel. Keep it simple with a section change rather than complex transforms.
- Optional second visual below features or next to a feature block (could): e.g. a small crop of the training stats or gallery card row; one strong hero shot is enough for launch.

### 4. Feature card layout and icon treatment (must / should)

- Replace raw emoji icons with consistent inline SVG line icons (or `ion-icon` names already used in the app, e.g. `phone-portrait-outline`, `flash-outline`, `git-network-outline`) at `1.5rem` inside a `2.75rem` rounded-square tile (`border-radius: 0.75rem`, background `rgba(255,195,0,0.16)`, color `#ffc300`). This alone removes most of the "placeholder" feel.
- Switch `display: flex; flex-wrap: wrap` cards with fixed `max-width: 260px` to CSS grid: `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.5rem; max-width: 64rem; width: 100%`, collapsing to 1 column below `48rem`. Gives equal heights and a predictable rhythm.
- Card surface: either keep frosted glass on purple (`background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.16); border-radius: 1rem; padding: 1.75rem; backdrop-filter: blur(4px)`) or move features to a light/deep-violet section for contrast. Prefer a distinct section background (e.g. deep violet `#2e0057` or translucent darker panel) so the page reads as sections rather than one flat gradient.
- Copy: tighten each card to title + one short sentence (currently two sentences, ~25 words). Keep localization keys in all 3 languages. `h3` `1.125rem` weight `600`, body `0.9375rem` line-height `1.6` at ~85% opacity.

### 5. Section order and spacing / rhythm (should)

Proposed order:

1. Header (logo lockup, nav links, compact language, Log in + Get started).
2. Hero (eyebrow, H1, subcopy, CTA row).
3. Framed product screenshot (inside/below hero, dominant visual).
4. Features section (3-card grid, icon tiles).
5. Optional trust / discoverability strip: real public dataset thumbnails from `/gallery` or factual capability chips (e.g. "Runs in browser", "Touch-friendly", "Free to start" — only true items), linking to `/gallery`. Use real gallery data if cheap; do not invent counts/logos/quotes.
6. Compact final CTA band (should) repeating primary CTA, for users who scrolled: heading + single gold button.
7. Footer (compact structured row).

Proposed values (rem unless noted; 1rem = 16px):

| Element | Value |
| --- | --- |
| Page container | `max-width: 72rem`, horizontal padding `1.5rem` desktop / `1rem` mobile |
| Header | height `4rem`, horizontal padding `1.5rem`, nav gap `1.5rem`, font-size `0.9375rem` |
| Hero top padding | `3rem` desktop / `2rem` mobile |
| Hero bottom padding (before screenshot) | `2.5rem` |
| Eyebrow | font-size `0.8125rem`, padding `0.375rem 0.75rem`, margin-bottom `1.25rem` |
| H1 | `clamp(2rem, 5vw, 3.25rem)`, line-height `1.1` (CJK `1.25`), max-width `46rem`, margin-bottom `1.25rem` |
| Subcopy | `1.125rem` desktop / `1rem` mobile, line-height `1.6`, max-width `38rem` |
| CTA row | margin-top `2rem`, gap `0.75rem`; button padding `0.875rem 1.75rem`, radius `100rem` |
| Screenshot frame | max-width `64rem`, margin-top `2.5rem`, padding `0.5rem`, radius `1rem` |
| Section vertical padding | `4rem` top/bottom desktop / `2.5rem` mobile |
| Feature grid | 3 columns ≥ `48rem`, gap `1.5rem`; card padding `1.75rem`, radius `1rem` |
| Icon tile | `2.75rem` square, radius `0.75rem`, icon `1.5rem` |
| Footer | border-top `1px solid rgba(255,255,255,0.15)`, padding `1.5rem 1.5rem 2rem`, flex row wrap with gap `1rem`, font-size `0.875rem` |

Footer gap fix (must): remove `margin-top: auto` from `.landing-footer` and `min-height: 100%` reliance; let content flow with explicit section padding, and use `margin-top: 0` (or `2.5rem`) so the footer sits right after content. Verify on both tall desktop viewport (1440x900) and mobile (390x844), with the real screenshot in place.

### 6. Typography (should)

- Replace the generic `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` with a deliberate stack. Cheapest good option: self-host one variable sans (e.g. Inter or Manrope woff2 in `public/fonts/`, `@font-face` in `Style()` or global CSS) with system fallback; add CJK fallbacks `"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif` so zh-HK/zh-CN use proper regional glyphs. Do not depend on an external CDN (offline/privacy), unless user prefers Google Fonts.
- Keep weights limited (600/700), tighten Latin display letter-spacing (`-0.02em`), and use `text-wrap: balance` on H1/headings, `text-wrap: pretty` on body if supported.
- Convert the whole stylesheet from `px` to `rem` to match the project preference.

### 7. Footer and localization (should)

- Restructure footer into a compact row: left = logo mark + `config.site_name` + "Made with ... by Feelings AI" (localized; consider replacing the emoji heart with a plain text/icon or keeping it only if brand wants it), middle = links (`Gallery`, `Privacy` if exists, `About` if exists), right = language selector. On mobile stack vertically, centered, and allow wrapping (drop `white-space: nowrap` on the wrapper div).
- All new copy must be added through `Locale` with all three variants (`en`, `zh_hk`, `zh_cn`); check `zh-HK` uses Hong Kong wording per `memory/global/communication.md` (e.g. 登入 not 登录 in zh-HK — note the existing zh_cn uses 登录 and zh_hk uses 登入 correctly; keep that distinction in new copy). Verify hero/button labels do not wrap awkwardly in Chinese at 375px width.
- Update route `title` / `description` meta for all 3 languages to match the new hero positioning; keep `title` as `config.site_name` for now and make `description` modality-neutral per the confirmed naming decision below.

## Naming / evolving brand (decision recorded 2026-12-18)

User follow-up: the product is currently titled "Image AI Builder", but will eventually become a multi-modal AI builder including audio and radar signal. "Image AI Builder" is image-specific and the landing copy/branding should not lock long-term positioning to images only. The app is already publicly deployed at `https://image-ai-builder.feelingss.ai/` (image-specific subdomain under umbrella domain `feelingss.ai`), so a later product rename also carries URL/SEO/link costs. **Do not rename anything or edit code in this task — the rename is confirmed for later, not now.**

Decision confirmed by user: they will rename the product later and will also change the domain name at that time. Plan: keep "Image AI Builder" and the current `image-ai-builder.feelingss.ai` subdomain for now; prepare the new landing branding so the future rename is easy (neutral umbrella/brand lockup, name centralized in `config.site_name`, avoid image-only wording where a neutral descriptor fits); plan the future rename + domain migration as a separate checklist (redirects from the old subdomain, meta/title/manifest, docs/links).

Where the current name / image-only wording lives:

- `server/config.ts:26-27` — `site_name: 'Image AI Builder'`, `short_site_name: 'Image AI Builder'` (used for page titles via `title()`, login/register welcome copy, verification emails, and currently the landing brand line). This is already the single configurable source; keep it that way and never hardcode the brand name in `home.tsx` markup.
- `server/config.ts:28` — `site_description: 'Demo website of ts-liveview'` (stale template text; not currently used by landing meta, but should be updated if/ when surfaced).
- `server/app/pages/home.tsx:185` — `.landing-brand` renders `config.site_name`.
- `server/app/pages/home.tsx:189-198` — H1 and subcopy are image/annotation/ML-training specific ("Build Custom AI Models in Your Browser", "Upload your data, annotate with touch, train, and deploy...", "No ML experience required."); feature cards at lines 226-272 ("Touch-Friendly Annotation", "Train in Minutes", "Low-Code End to End") mention touch/annotation/training/ML — image/annotation-specific but mostly applicable to future audio/radar annotation too, except the "Pan, zoom, and rotate... Draw bounding boxes with your finger" line.
- `server/app/pages/home.tsx:294-309` — `route` `title` (currently `config.site_name`) and `description` meta for all 3 languages are image-focused ("Build custom AI models in your browser — touch-friendly annotation, training, and deployment...").
- `server/app/pages/home.tsx:281-284` — footer "Made with ... by Feelings AI" (uses company brand, not product name).
- `server/app/pages/gallery.tsx:358` — gallery meta description: "Browse and search public datasets shared by the Image AI Builder community" (image-specific product name in copy).
- `server/app/pages/app-more.tsx:48`, `server/app/pages/login.tsx:52-54,324-326,422-424`, `server/app/pages/register.tsx:74-76,713-715`, `server/app/pages/verification-code.tsx:172,230,328-335,363,392-394,406,413,420` — all derive visible brand from `config.site_name` / `config.short_site_name` (no hardcoded name; a config rename propagates).
- `template/ionic.html` / `template/web.html` — `<title>{title}</title>` and `<meta name="description" content="{description}" />` come from route metadata; there is currently no `manifest.json` / `apple-mobile-web-app-title` file in the repo (if a PWA manifest is added later, derive `name` / `short_name` from `config.site_name`).
- `favicon.ico` — existing icon; new logo asset should eventually replace/supplement it.

Confirmed plan for the new landing:

1. **Keep "Image AI Builder" as the current product name and `image-ai-builder.feelingss.ai` subdomain for now.** It accurately describes what ships today and avoids a premature rebrand plus redirect work. The actual rename and domain change happen later (separate migration task).
2. **Use "Feelings AI" as the umbrella brand in the new landing header lockup**, with "Image AI Builder" as the product descriptor (e.g. Feelings AI mark/wordmark + "Image AI Builder" subtitle, or Feelings AI in the header and Image AI Builder in hero/footer). This leaves a neutral, multi-modal-ready brand surface while today's product remains accurately described.
3. **Keep the product name centralized**: `config.site_name` (and `short_site_name`) already feed page titles, login/register/email copy, and the landing brand line; keep rendering them from config and never hardcode "Image AI Builder" in new markup. If the landing header needs a separate umbrella label, add a small config field (e.g. `config.brand_name` / `config.umbrella_name`, or config-localized values) rather than literals. Do not rename `config.site_name` now.
4. **Landing copy now**: lead with the platform in a modality-neutral way where a neutral descriptor fits ("low-code AI model builder in your browser", "annotate, train, and deploy"), keep the concrete hero example/feature copy image-specific for today's product, and do not claim audio/radar as shipped features. A modest roadmap chip ("Image today — audio and radar next" / localized) may be added only if the user asks; otherwise keep the landing focused on the current image product.
5. **Meta/SEO now**: keep route `title` as `config.site_name` (the image-specific subdomain and title still match today's product); make the meta description neutral enough to age well (e.g. "Low-code AI model builder in your browser — annotation, training, and deployment") in all 3 languages, without hardcoding a domain or the image-only product name in prose.
6. **Design implication**: keep every brand string read from `config.site_name` / a new config field (e.g. `config.umbrella_name`, `config.landing_tagline` or localized config), never hardcode the brand in the new header/footer markup; keep the new header mark abstract/neutral or use a Feelings AI mark asset if supplied, so the logo does not itself say "image".

Why this shape: renaming now would mean editing config + all derived copy and would still require a second rename once audio/radar ship; umbrella branding in the header lets the landing be rebrand-ready without touching URLs, `<title>`, SEO, or the existing deployment.

What would need to change later when audio/radar ship (separate migration checklist, not part of this task):

1. **Naming decision + config**: update `config.site_name` / `short_site_name` (and any umbrella field), which propagates to page titles, login/register welcome copy, verification emails, and footer/landing brand. Update hardcoded copy flagged above: `home.tsx` hero/features/meta (`lines 189-198, 226-272, 294-309`), `gallery.tsx:358` meta description, and `config.ts:28` stale `site_description`.
2. **Domain / routing**: decide whether to keep `image-ai-builder.feelingss.ai` as an image-specific product and add a new umbrella landing at `feelingss.ai` (or a new subdomain like `app.feelingss.ai` / `builder.feelingss.ai`), or move/rename the existing subdomain. If the host changes, add 301 redirects from old paths/subdomain to new ones, keep legacy links working, update DNS/TLS and any absolute canonical/OG URLs, and verify sitemap/robots + search-console/re-indexing. Avoid breaking bookmarked `/app/...` paths.
3. **Templates / metadata / PWA**: `template/ionic.html` and `template/web.html` get title/description from route metadata (no change beyond route copy); there is currently no web manifest — if one is added, generate `name` / `short_name` / icons from config. Update favicon/logo assets, `robots.txt` (if sitemap/canonical references are added), and Open Graph/Twitter tags if/when added.
4. **Localized copy + docs**: update all three locales (`en`, `zh_hk`, `zh_cn`) for hero, features, CTA, meta, and any "Image AI Builder" mentions in docs/README/gallery; ensure zh-HK vs zh-CN wording stays region-correct.
5. **Product surface consistency**: login/register/verification email/`app-more.tsx` brand, any email sender names (`verification-code.tsx:172,230`), and marketing links pointing to the old subdomain.
6. **Cutover QA**: check old URLs redirect, bookmarks still resolve, auth cookie scope works across old/new subdomain (or keep sessions on the same host), canonical tags point to the new host, and search indexing picks up the new domain.

This keeps today's deployment and URL stable while letting the new landing design be brand-ready for the multi-modal expansion.

## Assets required from the user

- **Real product screenshot(s)** (must): high-resolution (at least 2x, ~2400px wide) screenshot of the annotation canvas with real labels/bounding boxes; ideally a second shot of training stats/progress or model preview for a lower section. Must not be the current placeholder/demo image.
- **Logo / wordmark** (should): SVG (or high-res transparent PNG) for the header lockup on purple background — either a new product mark for the chosen brand, or Feelings AI logo/wordmark if using an umbrella brand. Also a light-on-dark version; a separate favicon later.
- **Typography decision** (should): approval to self-host a variable font (e.g. Inter/Manrope) and add local woff2 files, or preference to stay on system stack.
- **Umbrella brand mark** (should): Feelings AI logo/wordmark asset for the header lockup (since the landing header uses the umbrella brand; product rename + domain change are deferred per the confirmed decision above). Roadmap wording ("audio and radar coming") is optional and only if the user wants it telegraphed now.
- **Honest social proof** (could, optional): real user/institution logos, real dataset count or gallery items, or quotes — only if they exist and are approved; otherwise omit the trust band or use real `/gallery` thumbnails.

## Implementation notes for the next task

- Implement in `server/app/pages/home.tsx` using the existing `Style(...)` CSS block, `ion-content`, `Locale`, `Link`, `config.site_name`, and `PickLanguage` (or a compact variant). No new dependencies required; SVG icons can be inline JSX.
- Keep `routes` `/` (auth redirect to `/app/project`) and `/landing` behavior unchanged; update meta `description` for all 3 locales.
- Coordinate with the `landing-page` branch workstream (port 8101 worktree) before editing `home.tsx` on master — that branch also modifies the landing page; avoid duplicate/conflicting work on the screenshot/CTA changes.
- Verify at 1440x900, 1024x768, 390x844 in en, zh-HK, zh-CN; check footer has no large gap and screenshot is visible without excessive scroll; run `md-linebreaks` on this file if edited.

## Acceptance checklist

- Header shows logo lockup + nav + language + Login/Get started; hero has one primary gold CTA, one secondary CTA, optional eyebrow.
- Real screenshot framed and prominent directly under hero; no placeholder image; localized alt text.
- Features are 3 equal cards in a grid with consistent icon tiles (no emoji icons), shortened copy, localized in all 3 languages.
- Footer sits directly after content (no auto-margin gap), includes brand, links, language picker, attribution; wraps cleanly on mobile.
- All styles use `rem`/`clamp`; font stack includes CJK fallbacks.
- Brand name rendered from `config.site_name` (no hardcoded "Image AI Builder" in new markup); header uses the neutral Feelings AI umbrella lockup while keeping "Image AI Builder" as today's product name; future rename + domain migration tracked as a separate checklist.
- Meta title/description updated for en / zh-HK / zh-CN; existing `/` and `/landing` routing preserved.
