"""
git_integration/services.py — live sync against the GitHub REST API.

Uses urllib (stdlib) rather than requests, since requests isn't a project
dependency and this is a single simple GET call — not worth adding one for.

Only github.com repository URLs support live sync today; other providers
are stored (so the UI can still show "connected to <url>") but sync_github
raises GitSyncError for them, which the view surfaces as a clean error
rather than pretending to have synced.
"""

import json
import re
import urllib.error
import urllib.request

GITHUB_URL_PATTERN = re.compile(r'^https?://github\.com/([^/]+)/([^/]+?)(?:\.git)?/?$')


class GitSyncError(Exception):
    """Raised when a live sync against the provider's API fails or isn't supported."""


def _parse_github_owner_repo(repository_url: str):
    match = GITHUB_URL_PATTERN.match(repository_url.strip())
    if not match:
        return None
    return match.group(1), match.group(2)


def _github_get(url: str, headers: dict):
    request = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            raise GitSyncError('Repository not found on GitHub. Check the URL and access token.')
        if exc.code == 403:
            raise GitSyncError('GitHub API rate limit exceeded or access denied. Try adding an access token.')
        raise GitSyncError(f'GitHub API error: {exc.code} {exc.reason}')
    except urllib.error.URLError as exc:
        raise GitSyncError(f'Could not reach GitHub: {exc.reason}')
    except (ValueError, TypeError) as exc:
        raise GitSyncError(f'Unexpected response from GitHub: {exc}')


def sync_github_repository(integration) -> dict:
    """
    Fetch live repo metadata and the latest commit on `integration.default_branch`
    from the GitHub REST API. Returns the dict to store in `sync_data`.

    Raises GitSyncError if the URL isn't a github.com repo, the repo can't be
    found/accessed, or the request fails.
    """
    if integration.provider != 'github':
        raise GitSyncError('Live sync is currently only supported for GitHub repositories.')

    parsed = _parse_github_owner_repo(integration.repository_url)
    if not parsed:
        raise GitSyncError('Could not parse an owner/repo pair from this GitHub URL.')
    owner, repo = parsed

    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'ForgeFlow'}
    if integration.access_token:
        headers['Authorization'] = f'Bearer {integration.access_token}'

    repo_data = _github_get(f'https://api.github.com/repos/{owner}/{repo}', headers)

    branch = integration.default_branch or repo_data.get('default_branch') or 'main'
    commits = _github_get(
        f'https://api.github.com/repos/{owner}/{repo}/commits?sha={branch}&per_page=1', headers,
    )
    latest_commit = commits[0] if commits else None

    return {
        'full_name': repo_data.get('full_name'),
        'html_url': repo_data.get('html_url'),
        'description': repo_data.get('description'),
        'default_branch': repo_data.get('default_branch'),
        'stargazers_count': repo_data.get('stargazers_count'),
        'open_issues_count': repo_data.get('open_issues_count'),
        'pushed_at': repo_data.get('pushed_at'),
        'last_commit': {
            'sha': latest_commit['sha'],
            'message': latest_commit['commit']['message'],
            'author': (latest_commit['commit']['author'] or {}).get('name'),
            'date': (latest_commit['commit']['author'] or {}).get('date'),
            'url': latest_commit['html_url'],
        } if latest_commit else None,
    }
