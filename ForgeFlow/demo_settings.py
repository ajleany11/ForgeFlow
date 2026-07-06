"""Settings for the loopback-only ForgeFlow live demonstration."""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from .settings import *  # noqa: F403


DEBUG = False

SECRET_KEY = os.environ.get('FORGEFLOW_DEMO_SECRET_KEY', '')
if not SECRET_KEY:
    raise ImproperlyConfigured('FORGEFLOW_DEMO_SECRET_KEY is required for demo mode.')

ALLOWED_HOSTS = ['127.0.0.1', 'localhost']
CORS_ALLOWED_ORIGINS = []
CORS_ALLOW_ALL_ORIGINS = False

raw_database_path = os.environ.get('FORGEFLOW_DEMO_DB', '')
if not raw_database_path:
    raise ImproperlyConfigured('FORGEFLOW_DEMO_DB is required for demo mode.')

demo_database_path = Path(raw_database_path).expanduser().resolve()
developer_database_path = (BASE_DIR / 'db.sqlite3').resolve()  # noqa: F405
if demo_database_path == developer_database_path:
    raise ImproperlyConfigured('Demo mode refuses to use the developer db.sqlite3.')

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': demo_database_path,
    }
}

SECURE_CONTENT_TYPE_NOSNIFF = True
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
