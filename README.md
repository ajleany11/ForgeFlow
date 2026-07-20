# ForgeFlow

ForgeFlow is a project-centered low-code application design platform. It combines architecture, data modeling, UI, API, workflow, planning, generation, repository, and deployment-readiness tools in a Django and React application.

## Documentation

- [User Guide](documentation/user-guide/intro.md)
- [Developer Guide](documentation/developer-guide/intro.md)
- [Local development](documentation/developer-guide/setup/local-development.md)
- [Generated API schema](documentation/static/openapi/forgeflow.yaml)
- [Documentation authoring guide](documentation/README.md)

The documentation site is a separate Docusaurus application under `documentation/`. The root `docs/` directory is a Django app and must not be used for site content.

## Quick start on Windows

```powershell
py -m venv venv
venv\Scripts\python.exe -m pip install -r requirements.txt
$env:FORGEFLOW_SECRET_KEY = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
$env:FORGEFLOW_DEBUG = '1'
venv\Scripts\python.exe manage.py migrate
venv\Scripts\python.exe manage.py runserver
```

In a second terminal:

```powershell

cd ForgeFlowFrontEnd
npm.cmd install
npm.cmd run dev
```

The backend runs at `http://127.0.0.1:8000` and the frontend at `http://127.0.0.1:5173`.

`FORGEFLOW_SECRET_KEY` is required for every Django process. Keep it outside version control. `FORGEFLOW_DEBUG` defaults to disabled; set it to `1` only for local development.

## Documentation site

```powershell
cd documentation
npm.cmd install
npm.cmd run start
```

See the [Developer Guide](documentation/developer-guide/intro.md) for architecture, tests, schema generation, contribution rules, and release checks.

# ForgeFlow Startup Guide

This repository contains a Django backend and a Vite + React frontend.
# 1. Backend (Django)

### Prerequisites
- Python 3.11+ (or compatible Python 3.x)
- Git Bash / PowerShell / Command Prompt on Windows

### Setup
1. Open a terminal in the repository root (`c:\Users\PIngraham\ForgeFlow`).
2. Create a virtual environment (if one does not already exist):

```bash
python -m venv venv
```

3. Activate the virtual environment:

- PowerShell:

```powershell
venv\Scripts\Activate.ps1
```

- Command Prompt:

```cmd
venv\Scripts\activate
```

4. Install the Python dependencies:

```powershell
pip install django djangorestframework
```

If you later add a `requirements.txt`, replace the install command with:

```bash
pip install -r requirements.txt
```

### Run database migrations

```bash
python manage.py migrate
```

### Start the Django development server

```bash
python manage.py runserver
```

The backend will be available at `http://127.0.0.1:8000/`.

## 2. Frontend (React + Vite)

The frontend code lives in `ForgeFlowFrontEnd/`.

### Setup
1. Open a new terminal and navigate to the frontend folder:

```bash
cd ForgeFlowFrontEnd
```

2. Install dependencies:

```bash
npm install
```

### Start the frontend development server

```bash
npm run dev
```

The frontend dev server will typically run at `http://127.0.0.1:5173/`.

## 3. Common workflow

1. Start the backend:

```bash
cd c:\Users\PIngraham\ForgeFlow
venv\Scripts\Activate.ps1
python manage.py runserver
```

2. Start the frontend in a second terminal:

```bash
cd c:\Users\PIngraham\ForgeFlow\ForgeFlowFrontEnd
npm install
npm run dev
```

## 4. Notes
- The Django project uses SQLite at `db.sqlite3` by default.
- `DEBUG = True` in `ForgeFlow/ForgeFlow/settings.py`, so this is configured for development.
- If you need to create Django apps or add APIs, use `python manage.py startapp <appname>`.
