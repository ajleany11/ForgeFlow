"""
WSGI config for ForgeFlow project.

It exposes the WSGI callable as a module-level variable named ``application``.

For more information on this file, see
https://docs.djangoproject.com/en/6.0/howto/deployment/wsgi/
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ForgeFlow.settings')

application = get_wsgi_application()

if os.environ.get('FORGEFLOW_SERVE_FRONTEND') == '1':
    from django.conf import settings
    from whitenoise import WhiteNoise

    frontend_dist = settings.BASE_DIR / 'ForgeFlowFrontEnd' / 'dist'
    if not frontend_dist.is_dir():
        raise RuntimeError(
            f'Frontend build not found at {frontend_dist}. Run scripts/demo/prepare-demo.ps1 first.'
        )
    frontend_index = (frontend_dist / 'index.html').read_bytes()
    static_application = WhiteNoise(application, root=frontend_dist, index_file=True)

    def application(environ, start_response):
        """Serve client-side routes from the Vite entry point in demo mode."""
        path = environ.get('PATH_INFO', '/')
        is_client_route = (
            environ.get('REQUEST_METHOD') in {'GET', 'HEAD'}
            and not path.startswith(('/api/', '/admin/', '/static/'))
            and '.' not in path.rsplit('/', 1)[-1]
        )
        if is_client_route and path != '/':
            start_response('200 OK', [
                ('Content-Type', 'text/html; charset=utf-8'),
                ('Content-Length', str(len(frontend_index))),
                ('Cache-Control', 'no-cache'),
            ])
            return [] if environ.get('REQUEST_METHOD') == 'HEAD' else [frontend_index]
        return static_application(environ, start_response)
