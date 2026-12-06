// RPG-style stats derived from public GitHub data
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const L = (n, max) => clamp(Math.round((Math.log10((n || 0) + 1) / Math.log10(max)) * 100), 0, 100);

export function powerStats(r) {
  const days = Math.max(0, (Date.now() - new Date(r.pushed_at)) / 864e5);
  const ageY = (Date.now() - new Date(r.created_at)) / 31557600000;
  const ratio = (r.open_issues_count || 0) / Math.max(1, r.stargazers_count);
  return {
    POWER: L(r.stargazers_count, 300000),
    REACH: L(r.forks_count, 60000),
    SPEED: Math.round(100 * Math.exp(-days / 90)),
    DEFENSE: clamp(Math.round(40 + (r.license ? 20 : 0) + (r.description ? 10 : 0) + ((r.topics || []).length ? 10 : 0) + (r.archived ? -30 : 10) - Math.min(30, ratio * 200)), 0, 100),
    STAMINA: clamp(Math.round(ageY * 12 + (r.size > 1000 ? 10 : 0)), 0, 100),
  };
}
export const totalPower = s => Object.values(s).reduce((a, b) => a + b, 0);

export function devAttrs({ u, repos, events, activeDays, langs }) {
  const own = repos.filter(r => !r.fork);
  const stars = own.reduce((a, r) => a + r.stargazers_count, 0);
  const collab = events.filter(e => /PullRequest|Issue|Comment|Review/.test(e.type)).length;
  return {
    POWER: L(stars, 200000), REACH: L(u.followers, 100000), CRAFT: L(u.public_repos, 200),
    VERSATILITY: clamp(langs * 14, 0, 100), STAMINA: clamp(Math.round((activeDays / 60) * 100), 0, 100), TEAMWORK: clamp(collab * 4, 0, 100),
  };
}
const CLASSES = { POWER: 'Star Smith', REACH: 'Influencer', CRAFT: 'Builder', VERSATILITY: 'Polyglot', STAMINA: 'Grinder', TEAMWORK: 'Collaborator' };
export function devClass(a) {
  const top = Object.entries(a).sort((x, y) => y[1] - x[1])[0];
  return CLASSES[top[0]];
}
export function devRarity(a) {
  const avg = Object.values(a).reduce((x, y) => x + y, 0) / Object.keys(a).length;
  return { score: Math.round(avg), id: avg >= 70 ? 'legendary' : avg >= 55 ? 'epic' : avg >= 40 ? 'rare' : avg >= 25 ? 'uncommon' : 'common' };
}
