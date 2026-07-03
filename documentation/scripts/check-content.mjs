import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, extname, join, resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const contentRoots = ['user-guide', 'developer-guide'].map((directory) => join(root, directory));
const requiredFrontMatter = ['title', 'description', 'audience', 'last_reviewed'];
const failures = [];

const walk = (directory) => readdirSync(directory).flatMap((entry) => {
  const path = join(directory, entry);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

for (const path of contentRoots.flatMap(walk).filter((candidate) => extname(candidate) === '.md')) {
  const content = readFileSync(path, 'utf8');
  const frontMatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontMatter) {
    failures.push(`${path}: missing front matter`);
    continue;
  }

  for (const field of requiredFrontMatter) {
    if (!new RegExp(`^${field}:\\s*.+$`, 'm').test(frontMatter[1])) {
      failures.push(`${path}: missing ${field}`);
    }
  }

  const links = content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g);
  for (const [, targetWithAnchor] of links) {
    const target = targetWithAnchor.split('#')[0];
    if (!target || target.startsWith('/') || /^[a-z]+:/i.test(target)) continue;
    const resolvedTarget = resolve(dirname(path), target);
    if (!existsSync(resolvedTarget)) {
      failures.push(`${path}: broken relative link ${target}`);
    }
  }
}

const schemaPath = join(root, 'static', 'openapi', 'forgeflow.yaml');
if (!existsSync(schemaPath) || !readFileSync(schemaPath, 'utf8').startsWith('openapi:')) {
  failures.push(`${schemaPath}: missing or invalid generated OpenAPI document`);
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Documentation front matter, relative links, and OpenAPI artifact are valid.');
}
