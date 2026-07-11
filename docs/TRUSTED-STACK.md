# Trusted Stack Reference

One recommendation per category. No evaluating. Just use these.

## Infrastructure

| Need | Use | Runner-up | Why |
|------|-----|-----------|-----|
| Database | Supabase | Neon | Postgres + Auth + Storage + Realtime in one |
| Auth | Clerk | Supabase Auth | Fastest to production, best UI components |
| Hosting | Vercel | Railway | Best for Next.js, edge functions, preview deploys |
| Storage | Supabase Storage | Cloudflare R2 | Integrated with your DB, RLS policies apply |
| Edge functions | Vercel Edge | Cloudflare Workers | Zero config with Next.js |

## Analytics and Monitoring

| Need | Use | Runner-up | Why |
|------|-----|-----------|-----|
| Product analytics | PostHog | Mixpanel | All-in-one: analytics + session replay + feature flags |
| Error tracking | Sentry | LogRocket | 96% market share, rock solid, free tier generous |
| Real-time analytics | Tinybird | ClickHouse (self-hosted) | Managed ClickHouse, fast API endpoints, SQL pipes |
| Uptime monitoring | Better Stack | Checkly | Incidents + on-call + status pages in one |

## Payments and Email

| Need | Use | Runner-up | Why |
|------|-----|-----------|-----|
| Payments (SaaS) | Stripe | Lemon Squeezy | Best API, most integrations, handles everything |
| Payments (indie/solo) | Lemon Squeezy | Paddle | Merchant of Record, handles taxes globally |
| Email sending | Resend | Postmark | Modern API, React Email, 3K free/month |
| Email marketing | Beehiiv | ConvertKit | Viral growth loops, newsletter-first |
| Notifications | Novu | Knock | Multi-channel orchestration, open-source |

## AI and LLMs

| Need | Use | Runner-up | Why |
|------|-----|-----------|-----|
| LLM (coding) | Claude Sonnet | GPT-4o | Best code quality + instruction following |
| LLM (planning) | Claude Opus | o3 | Deepest reasoning for architecture decisions |
| LLM (fast/cheap) | Claude Haiku | GPT-4o-mini | Triage, classification, simple tasks |
| Image generation | GPT Image | Flux | Best text rendering, brand consistency |
| Video generation | Higgsfield | Veo 3.1 | 30+ models, Marketing Studio, virality scoring |
| Vector database | Supabase pgvector | Pinecone | Free, embedded in your DB, good under 10M vectors |
| AI gateway | Vercel AI Gateway | LiteLLM | Native Next.js integration, model routing |

## Developer Tools

| Need | Use | Runner-up | Why |
|------|-----|-----------|-----|
| Background jobs | Trigger.dev | Inngest | TypeScript-native, durable execution, cron as code |
| Feature flags | PostHog | LaunchDarkly | Bundled with analytics, no separate tool |
| CMS | Payload CMS | Sanity | TypeScript-native, Next.js 15, self-hosted option |
| ORM | Drizzle | Prisma | Faster, lighter, SQL-like, better edge support |
| Validation | Zod | Valibot | Standard for TypeScript, works everywhere |
| Testing | Vitest | Jest | Faster, ESM-native, compatible API |
| E2E testing | Playwright | Cypress | Multi-browser, better API, faster |
| Components | shadcn/ui | Radix | Copy-paste, customizable, Tailwind-native |

## MCP Servers (best per category)

| Category | MCP Server | What it gives agents |
|----------|-----------|---------------------|
| Database | Supabase MCP | Direct DB access, migrations, edge functions |
| Search | Context7 | Up-to-date library docs for any package |
| Browser | agent-browser | Click, fill, screenshot any URL via refs |
| File system | Filesystem MCP | Read/write files outside project |
| Git | GitHub MCP | PRs, issues, actions, reviews |
| Payments | Stripe MCP | Payment testing, subscription management |
| Analytics | Tinybird MCP | Query analytics, create pipes |
| Deployment | Vercel MCP | Deploy, domains, env vars |
| Email | Resend MCP | Send transactional emails |
| LinkedIn | Unipile MCP | Profiles, messages, connections, posts |
| Source code | opensrc | Read any package's actual source code |

## Cloud Agent Platforms

| Platform | Price | Best for |
|----------|-------|----------|
| E2B | Free + $0.05/min | Code execution sandboxes, testing |
| Orgo | $29/mo | Persistent agent computers, GUI automation |
| Ona | $20/mo | Enterprise background agents, VPC isolation |
| Computer Agents | $20/mo | 24/7 stateful agents with memory |

## Multi-Agent Orchestration

| Tool | Best for |
|------|----------|
| Claude Agent Teams | Complex multi-phase projects (native, experimental) |
| cmux | 3-5 agents doing git-heavy work (free) |
| amux | Enterprise-scale 20+ agents with browser dashboard |
| ay-framework /go | Structured lifecycle with human gates |

## Browser Automation (for agents)

| Need | Use | Runner-up | Why |
|------|-----|-----------|-----|
| Simple interactions | agent-browser | Playwright | Ref-based (@e30), 100ms, no CSS selectors to break |
| Repeated scraping | gstack browse + /skillify | agent-browser | Learn once (~30s), run forever (~200ms). Codified scripts. |
| Screenshots + testing | Playwright | agent-browser | Best for E2E tests, vision-verify loop |
| Debugging web apps | dev3000 | manual logs | Auto-captures server/browser/network into timeline for agents |

### Browser comparison

| Feature | gstack browse | agent-browser | Playwright |
|---------|--------------|---------------|------------|
| Speed | 100-200ms/call | ~100ms/call | 500ms+/call |
| Ref-based targeting | Yes (@e refs) | Yes (@e refs) | No (CSS selectors) |
| Scrape + skillify | Yes (learn sites permanently) | No | No |
| Headed mode | Yes (Side Panel) | Yes | Yes |
| Pair-agent (remote) | Yes (ngrok tunnel) | Yes (cloud providers) | No |
| Security | 6-layer prompt-injection defense | Basic | None |
| Multi-workspace | Yes (per-project daemon) | No | No |
| Install | Bun build (58MB) | npm install (Rust, ~10MB) | pip/npm |

## Vercel Labs Tools (for agents)

| Tool | Stars | What it does |
|------|-------|-------------|
| agent-browser | 32K | Browser automation via accessibility refs (replaces Playwright for agents) |
| open-agents | 5.3K | Full-stack hosted coding agent platform with sandbox VMs |
| just-bash | 3.4K | Sandboxed virtual bash environment for safe agent execution |
| dev3000 | 1.3K | Debugging assistant that captures logs/screenshots for AI agents |

## Publishing Targets (for content/SEO products)

| Platform | API |
|----------|-----|
| WordPress | REST API (wp-json) |
| Webflow | CMS API |
| Framer | CMS API |
| Ghost | Admin API |
| Shopify Blog | Storefront API |
| Strapi | REST/GraphQL |
| Contentful | Management API |
| Sanity | GROQ API |
| Payload CMS | REST/GraphQL |
| Medium | API |
| Dev.to | API |
| Hashnode | GraphQL |

## Decision Rule

When in doubt: pick the tool with the best free tier, best TypeScript support, and an existing MCP server. If two tools are equal, pick the one with more GitHub stars.
