import { getJson } from '../util.js';

/** GitHub : derniers commits et état de la dernière mise en ligne (GitHub Actions). */
export default {
  id: 'github',
  every: 10 * 60 * 1000,
  enabled: (cfg) => !!cfg.github?.repo,

  async run({ cfg, secrets }) {
    const repo = cfg.github.repo.replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '');
    const opts = {
      headers: {
        accept: 'application/vnd.github+json',
        ...(secrets.githubToken ? { authorization: `Bearer ${secrets.githubToken}` } : {}),
      },
    };
    const api = `https://api.github.com/repos/${repo}`;
    const [info, commits, runs] = await Promise.all([
      getJson(api, opts),
      getJson(`${api}/commits?per_page=5`, opts),
      getJson(`${api}/actions/runs?per_page=1`, opts).catch(() => ({ workflow_runs: [] })),
    ]);
    const run = runs.workflow_runs?.[0];
    return {
      repo,
      url: info.html_url,
      stars: info.stargazers_count,
      issues: info.open_issues_count,
      commits: commits.map((c) => ({
        sha: c.sha.slice(0, 7),
        message: c.commit.message.split('\n')[0],
        author: c.commit.author?.name || c.author?.login || '',
        date: c.commit.author?.date,
        url: c.html_url,
      })),
      deploy: run ? { name: run.name, status: run.status, conclusion: run.conclusion, date: run.updated_at, url: run.html_url } : null,
    };
  },
};
