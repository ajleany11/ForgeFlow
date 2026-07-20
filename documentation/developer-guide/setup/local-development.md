---
title: Local development
description: Install dependencies and run the Django backend, React frontend, and documentation site.
audience: developers
last_reviewed: 2026-07-15
last_update:
  date: 2026-07-15
---

# Local development

## Prerequisites

- Python 3.13 or another version compatible with Django 6.
- Node.js 20 or newer.
- npm 10 or newer.
- Git.

## Backend setup on Windows

From the repository root:

```powershell
py -m venv venv
venv\Scripts\python.exe -m pip install -r requirements.txt
$env:FORGEFLOW_SECRET_KEY = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
$env:FORGEFLOW_DEBUG = '1'
venv\Scripts\python.exe manage.py migrate
venv\Scripts\python.exe manage.py runserver
```

The API runs at `http://127.0.0.1:8000`. SQLite is the default local database.

## Backend setup on macOS or Linux

```bash
python3 -m venv venv
venv/bin/python -m pip install -r requirements.txt
export FORGEFLOW_SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
export FORGEFLOW_DEBUG=1
venv/bin/python manage.py migrate
venv/bin/python manage.py runserver
```

## Frontend setup

In a second terminal:

```powershell
cd ForgeFlowFrontEnd
npm.cmd install
npm.cmd run dev
```

The frontend runs at `http://127.0.0.1:5173`. Django CORS settings allow the localhost and loopback Vite origins.

## Documentation setup

```powershell
cd documentation
npm.cmd install
npm.cmd run start
```

Local search is generated during a production build. Test it with:

```powershell
npm.cmd run build
npm.cmd run serve
```

## Local configuration

`FORGEFLOW_SECRET_KEY` is required for every Django process and must never be committed. `FORGEFLOW_DEBUG` defaults to disabled; set it to `1` only for local development. SQLite remains the default local database. Use environment-specific configuration before deployment and never commit production credentials or generated local database files.
