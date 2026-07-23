"""Run the final release smoke test against a ForgeFlow-generated ZIP export."""

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import urlopen
import zipfile


def run(command, cwd, env):
    print(f"Running: {' '.join(command)}")
    subprocess.run(command, cwd=cwd, env=env, check=True)


def verify_server(command, cwd, env, url):
    print(f"Starting: {' '.join(command)}")
    process = subprocess.Popen(command, cwd=cwd, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
    try:
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            try:
                with urlopen(url, timeout=2) as response:
                    if 200 <= response.status < 500:
                        return
            except HTTPError as error:
                if error.code < 500:
                    return
            except OSError:
                time.sleep(0.5)
        raise RuntimeError(f'Server did not respond at {url} within 30 seconds.')
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, help='Path to a ZIP downloaded from ForgeFlow export')
    parser.add_argument('--keep', action='store_true', help='Keep the extracted project folder after a successful run')
    args = parser.parse_args()

    with zipfile.ZipFile(args.archive) as archive:
        root = Path(tempfile.mkdtemp(prefix='forgeflow-export-'))
        try:
            archive.extractall(root)
            backend = root / 'backend'
            frontend = root / 'frontend'
            if not (backend / 'manage.py').is_file() or not (frontend / 'package.json').is_file():
                raise RuntimeError('Archive is missing the generated backend or frontend entrypoint.')

            env = {**os.environ, 'DJANGO_SECRET_KEY': os.getenv('DJANGO_SECRET_KEY', 'forgeflow-export-smoke-key')}
            run([sys.executable, '-m', 'pip', 'install', '-r', 'requirements.txt'], backend, env)
            run([sys.executable, 'manage.py', 'makemigrations', '--check', '--dry-run'], backend, env)
            run([sys.executable, 'manage.py', 'migrate', '--noinput'], backend, env)
            run([sys.executable, 'manage.py', 'check'], backend, env)
            run(['npm.cmd' if os.name == 'nt' else 'npm', 'install'], frontend, env)
            run(['npm.cmd' if os.name == 'nt' else 'npm', 'run', 'build'], frontend, env)
            verify_server([sys.executable, 'manage.py', 'runserver', '127.0.0.1:8010', '--noreload'], backend, env, 'http://127.0.0.1:8010/')
            verify_server(
                ['npm.cmd' if os.name == 'nt' else 'npm', 'run', 'dev', '--', '--host', '127.0.0.1', '--port', '5174'],
                frontend,
                env,
                'http://127.0.0.1:5174/',
            )
            print(f'Export smoke test passed: {root}')
            if args.keep:
                return
        except Exception:
            print(f'Export smoke test failed. Extracted files retained at: {root}', file=sys.stderr)
            raise
        shutil.rmtree(root)


if __name__ == '__main__':
    main()
