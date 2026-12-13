type GitHubFile = {
  sha: string;
  content?: string;
  encoding?: string;
};

type GitHubConfig = {
  owner: string;
  repo: string;
  branch: string;
  token: string;
};

export class GitHubApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'GitHubApiError';
  }
}

function getConfig(): GitHubConfig {
  const { GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, GITHUB_TOKEN } = process.env;
  if (!GITHUB_OWNER || !GITHUB_REPO || !GITHUB_BRANCH || !GITHUB_TOKEN) {
    throw new Error(
      'GitHub storage is not configured. Set GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH and GITHUB_TOKEN.',
    );
  }
  return { owner: GITHUB_OWNER, repo: GITHUB_REPO, branch: GITHUB_BRANCH, token: GITHUB_TOKEN };
}

function contentsUrl(config: GitHubConfig, filePath: string): string {
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
  return `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`;
}

async function githubFetch(
  config: GitHubConfig,
  url: string,
  init?: RequestInit,
): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${config.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...init?.headers,
    },
  });
}

async function getFile(config: GitHubConfig, filePath: string): Promise<GitHubFile | null> {
  const url = `${contentsUrl(config, filePath)}?ref=${encodeURIComponent(config.branch)}`;
  const response = await githubFetch(config, url);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new GitHubApiError('Could not read the configured GitHub repository.', response.status);
  }
  return (await response.json()) as GitHubFile;
}

export async function readRepositoryContent(filePath: string): Promise<unknown> {
  const config = getConfig();
  const file = await getFile(config, filePath);
  if (!file?.content || file.encoding !== 'base64') {
    throw new Error(`The GitHub file "${filePath}" is missing or unreadable.`);
  }
  return JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')) as unknown;
}

export async function commitRepositoryFile(
  filePath: string,
  bytes: Buffer,
  message: string,
): Promise<string> {
  const config = getConfig();
  const existing = await getFile(config, filePath);
  const response = await githubFetch(config, contentsUrl(config, filePath), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      content: bytes.toString('base64'),
      branch: config.branch,
      ...(existing ? { sha: existing.sha } : {}),
    }),
  });

  if (!response.ok) {
    throw new GitHubApiError('GitHub rejected the content update.', response.status);
  }

  const result = (await response.json()) as { commit?: { sha?: string } };
  return result.commit?.sha ?? '';
}
