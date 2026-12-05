import { writeFile, mkdir } from 'node:fs/promises';
const user = 'kiruluchamika';
const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) };
async function get(path) {
  const response = await fetch('https://api.github.com' + path, { headers });
  if (!response.ok) throw new Error('GitHub API: ' + response.status + ' ' + path);
  return response.json();
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const profile = await get('/users/' + user);
const repos = [];
for (let page = 1; ; page++) {
  const batch = await get('/users/' + user + '/repos?type=owner&per_page=100&page=' + page);
  repos.push(...batch.filter(r => !r.private && r.visibility === 'public'));
  if (batch.length < 100) break;
}
const own = repos.filter(r => !r.fork);
const totals = new Map();
for (const repo of own) {
  const languages = await get('/repos/' + user + '/' + encodeURIComponent(repo.name) + '/languages');
  for (const [language, bytes] of Object.entries(languages)) totals.set(language, (totals.get(language) || 0) + bytes);
}
const totalBytes = [...totals.values()].reduce((a,b) => a+b, 0);
const top = [...totals].sort((a,b) => b[1]-a[1]).slice(0,5);
const colors = ['#22d3ee','#8b5cf6','#38bdf8','#a78bfa','#2dd4bf'];
const metrics = [['Public repositories', repos.length], ['Followers', profile.followers], ['Public stars', repos.reduce((s,r) => s+r.stargazers_count, 0)], ['Public forks', repos.reduce((s,r) => s+r.forks_count, 0)]];
const cards = metrics.map(([label,value],i) => {
  const x = 24 + i * 218;
  return '<rect x="'+x+'" y="72" width="202" height="104" rx="10" fill="#0b1220" stroke="#334155"/><text x="'+(x+15)+'" y="101" fill="#cbd5e1" font-size="15">'+esc(label)+'</text><text x="'+(x+15)+'" y="147" font-size="34" font-weight="bold" fill="#67e8f9">'+esc(value)+'</text>';
}).join('');
const languages = top.map(([name,bytes],i) => {
  const y=242+i*35, share=totalBytes?bytes/totalBytes:0;
  return '<text x="28" y="'+y+'" fill="#e2e8f0" font-size="15">'+esc(name)+'</text><rect x="205" y="'+(y-12)+'" width="565" height="13" rx="6" fill="#263449"/><rect x="205" y="'+(y-12)+'" width="'+(565*share).toFixed(2)+'" height="13" rx="6" fill="'+colors[i]+'"/><text x="872" y="'+y+'" text-anchor="end" fill="#cbd5e1" font-size="14">'+(share*100).toFixed(1)+'%</text>';
}).join('');
const date = new Date().toISOString().slice(0,10);
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 470" role="img" aria-labelledby="t d"><title id="t">Public GitHub analytics</title><desc id="d">Public repositories, followers, stars, forks and top code languages.</desc><rect width="900" height="470" rx="14" fill="#111827"/><g font-family="Arial,Helvetica,sans-serif"><text x="24" y="42" fill="#67e8f9" font-size="23" font-weight="bold">PUBLIC GITHUB ANALYTICS</text>'+cards+'<text x="28" y="210" fill="#a5b4fc" font-size="18" font-weight="bold">Top languages · non-fork public repositories</text>'+languages+'<text x="28" y="435" fill="#94a3b8" font-size="13">Code bytes, not skill level · public data only · updated '+date+' UTC</text></g></svg>\n';
await mkdir('assets', { recursive:true });
await writeFile('assets/public-analytics.svg', svg);
