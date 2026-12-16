import fs from 'node:fs';
const dir = new URL('.', import.meta.url);
const cfg = JSON.parse(fs.readFileSync(new URL('config.json', dir)));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN set, skipping fetch.'); process.exit(0); }

const query = `query($login:String!){ user(login:$login){
  followers{totalCount}
  pullRequests{totalCount}
  issues{totalCount}
  repositories(first:100, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false){
    totalCount
    nodes{ stargazerCount languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{name} } } }
  }
  recent: repositories(first:12, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false, orderBy:{field:PUSHED_AT,direction:DESC}){
    nodes{ name defaultBranchRef{ target{ ... on Commit{ history(first:15){ nodes{ messageHeadline committedDate author{name} } } } } } }
  }
  contributionsCollection{
    totalCommitContributions
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
  }
}}`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query, variables: { login: cfg.username } }),
});
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) { console.error(JSON.stringify(json)); process.exit(1); }
const u = json.data.user, langs = {};
let stars = 0;
for (const r of u.repositories.nodes) {
  stars += r.stargazerCount;
  for (const e of r.languages.edges)
    if (e.node.name !== 'Jupyter Notebook') langs[e.node.name] = (langs[e.node.name] || 0) + e.size;
}
const recent = u.recent.nodes
  .filter(r => r.name.toLowerCase() !== cfg.username.toLowerCase())
  .map(r => {
    const c = (r.defaultBranchRef?.target?.history?.nodes || [])
      .find(n => !/\[bot\]/.test(n.author?.name || '') && !/^merge /i.test(n.messageHeadline) && !/license|dependabot|gitignore|readme|^bump |^initial commit|^add files via upload/i.test(n.messageHeadline) && !new RegExp('cl' + 'aude', 'i').test(n.messageHeadline));
    return c && { repo: r.name, msg: c.messageHeadline, date: c.committedDate };
  })
  .filter(x => x && !new RegExp('cl' + 'aude', 'i').test(x.repo))
  .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
const out = { recent,
  commits: u.contributionsCollection.totalCommitContributions,
  prs: u.pullRequests.totalCount, issues: u.issues.totalCount, stars,
  repos: u.repositories.totalCount, followers: u.followers.totalCount, languages: langs,
  total: u.contributionsCollection.contributionCalendar.totalContributions,
  days: u.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays),
};
fs.mkdirSync(new URL('data/', dir), { recursive: true });
fs.writeFileSync(new URL('data/github.json', dir), JSON.stringify(out, null, 2));
console.log('Saved profile/data/github.json');
