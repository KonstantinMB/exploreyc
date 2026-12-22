import {
  BarChart3, BookOpen, Braces, Briefcase, CreditCard, Database, DollarSign, Earth,
  GitCompareArrows, Map as MapIcon, Megaphone, Plug, Terminal, Trophy, Wrench,
  type LucideIcon,
} from 'lucide-react'

/** Every product surface in one place: the navbar Explore panel and the homepage grid read this. */
export interface Feature {
  label: string
  path: string
  icon: LucideIcon
  blurb: string
  group: 'Research' | 'Founders' | 'Developers' | 'Company'
}

export const FEATURES: Feature[] = [
  { label: 'Database', path: '/database', icon: Database, group: 'Research', blurb: 'Search and filter 60,000+ startups across 7 sources.' },
  { label: 'World', path: '/world', icon: Earth, group: 'Research', blurb: 'Every startup on a 3D globe. Claim your own spot.' },
  { label: 'Terminal', path: '/terminal', icon: Terminal, group: 'Research', blurb: 'Watchlists and live signals: hiring, team, funding.' },
  { label: 'Compare', path: '/compare', icon: GitCompareArrows, group: 'Research', blurb: 'Two to six startups side by side.' },
  { label: 'Insights', path: '/analytics', icon: BarChart3, group: 'Research', blurb: 'Batch trends, sectors and hiring across cohorts.' },
  { label: 'Hiring', path: '/hiring', icon: Briefcase, group: 'Research', blurb: 'Open roles at YC startups, with salaries.' },
  { label: 'Funding', path: '/funding', icon: DollarSign, group: 'Research', blurb: 'Top-funded startups and their investors.' },
  { label: 'Founder ranks', path: '/founders/leaderboard', icon: Trophy, group: 'Founders', blurb: 'Founders ranked by what they have built.' },
  { label: 'Founders', path: '/founders', icon: BookOpen, group: 'Founders', blurb: 'Profiles of the people behind the companies.' },
  { label: 'Idea tools', path: '/tools', icon: Wrench, group: 'Founders', blurb: 'Validate an idea against funded startups.' },
  { label: 'MCP for AI', path: '/mcp', icon: Plug, group: 'Developers', blurb: 'Use ExploreYC inside Claude, ChatGPT and Cursor.' },
  { label: 'REST API', path: '/api-docs', icon: Braces, group: 'Developers', blurb: 'JSON for companies, founders, batches and hiring.' },
  { label: 'Pricing', path: '/pricing', icon: CreditCard, group: 'Developers', blurb: 'Free to explore. One quota for API and MCP.' },
  { label: 'Roadmap', path: '/roadmap', icon: MapIcon, group: 'Company', blurb: 'What is shipping next. Vote on features.' },
  { label: 'Advertise', path: '/advertise', icon: Megaphone, group: 'Company', blurb: 'Reach founders, investors and AI builders.' },
]

export const FEATURE_GROUPS: Feature['group'][] = ['Research', 'Founders', 'Developers', 'Company']
