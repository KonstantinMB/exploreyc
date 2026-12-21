/**
 * Current Product Hunt launch. The site switches itself on and off from these dates,
 * so nobody has to deploy at 00:01 PT. Point it at the next launch when there is one.
 */
export const PH_LAUNCH = {
  postId: '1374210',
  url: 'https://www.producthunt.com/posts/exploreyc-mcp?utm_source=exploreyc&utm_medium=site',
  startsAt: '2026-12-22T08:01:00Z', // 00:01 PT launch
  liveUntil: '2026-12-23T08:00:00Z', // end of the PT launch day
  embedUntil: '2026-12-29T08:00:00Z', // keep the live-votes embed up for a week
}

export type ProductHuntLaunchState = 'upcoming' | 'live' | 'recent' | 'over'

export function productHuntLaunchState(now: Date = new Date()): ProductHuntLaunchState {
  const t = now.getTime()
  if (t < Date.parse(PH_LAUNCH.startsAt)) return 'upcoming'
  if (t < Date.parse(PH_LAUNCH.liveUntil)) return 'live'
  if (t < Date.parse(PH_LAUNCH.embedUntil)) return 'recent'
  return 'over'
}

export function productHuntEmbedSrc(theme: 'light' | 'dark' = 'light'): string {
  return `https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=${PH_LAUNCH.postId}&theme=${theme}`
}
