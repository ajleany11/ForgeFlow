"""Project-level scaffold generation for runnable ForgeFlow exports."""

import json
import pprint
import re
from typing import Any, Dict, List


def _file(root: str, category: str, path: str, content: str, app_label: str = '_project') -> Dict[str, str]:
    return {'root': root, 'app_label': app_label, 'category': category, 'path': path, 'content': content}


def _package_name(slug: str) -> str:
    value = re.sub(r'[^A-Za-z0-9_]', '_', slug).strip('_') or 'generated_app'
    if value[0].isdigit():
        value = f'app_{value}'
    return f'{value}_backend'


def _component_name(value: str) -> str:
    words = re.findall(r'[A-Za-z0-9]+', value)
    result = ''.join(word[:1].upper() + word[1:] for word in words) or 'GeneratedPage'
    return f'Page{result}' if result[0].isdigit() else result


def _json(value: Any) -> str:
    return json.dumps(value, indent=2, sort_keys=True)


def generate_scaffold_files(ir: Dict[str, Any]) -> List[Dict[str, str]]:
    project = ir['project']
    package = _package_name(project['slug'])
    models = sorted(ir.get('models', []), key=lambda item: (item['app_label'], item['name']))
    apps = sorted({model['app_label'] for model in models})
    files = _backend_files(ir, package, apps)
    files.extend(_frontend_files(ir, models))
    files.extend(_documentation_files(ir, package))
    return files


def _backend_files(ir: Dict[str, Any], package: str, apps: List[str]) -> List[Dict[str, str]]:
    installed_apps = '\n'.join(f"    '{app}'," for app in apps)
    url_includes = '\n'.join(f"    path('api/', include('{app}.urls'))," for app in apps)
    files = [
        _file('backend', 'backend_scaffold', 'manage.py', _manage_py(package)),
        _file('backend', 'configuration', 'requirements.txt', '\n'.join([
            'Django==6.0.6', 'djangorestframework==3.17.1',
            'djangorestframework-simplejwt==5.5.1', 'psycopg[binary]>=3.2,<4', '',
        ])),
        _file('backend', 'configuration', '.env.example', '\n'.join([
            'DJANGO_SECRET_KEY=replace-with-a-secure-secret-key', 'DJANGO_DEBUG=true',
            'DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost',
            'POSTGRES_DB=', 'POSTGRES_USER=', 'POSTGRES_PASSWORD=',
            'POSTGRES_HOST=127.0.0.1', 'POSTGRES_PORT=5432', '',
        ])),
        _file('backend', 'backend_scaffold', f'{package}/__init__.py', ''),
        _file('backend', 'backend_scaffold', f'{package}/settings.py', _settings_py(package, installed_apps)),
        _file('backend', 'backend_scaffold', f'{package}/urls.py', _root_urls(url_includes)),
        _file('backend', 'backend_scaffold', f'{package}/wsgi.py', _gateway_py(package, 'wsgi')),
        _file('backend', 'backend_scaffold', f'{package}/asgi.py', _gateway_py(package, 'asgi')),
        _file('backend', 'workflow', 'generated_workflows/__init__.py', ''),
        _file('backend', 'workflow', 'generated_workflows/services.py', _workflow_services(ir.get('workflows', []))),
    ]
    for app in apps:
        files.extend([
            _file('backend', 'backend_scaffold', f'{app}/__init__.py', '', app),
            _file('backend', 'backend_scaffold', f'{app}/apps.py', _apps_py(app), app),
            _file('backend', 'backend_scaffold', f'{app}/migrations/__init__.py', '', app),
        ])
    return files


def _manage_py(package: str) -> str:
    return f'''#!/usr/bin/env python\nimport os\nimport sys\n\nif __name__ == '__main__':\n    os.environ.setdefault('DJANGO_SETTINGS_MODULE', '{package}.settings')\n    from django.core.management import execute_from_command_line\n    execute_from_command_line(sys.argv)\n'''


def _settings_py(package: str, installed_apps: str) -> str:
    return f'''import os\nfrom pathlib import Path\n\nBASE_DIR = Path(__file__).resolve().parent.parent\nSECRET_KEY = os.getenv('DJANGO_SECRET_KEY', 'unsafe-development-key-change-me')\nDEBUG = os.getenv('DJANGO_DEBUG', 'true').lower() == 'true'\nALLOWED_HOSTS = [host.strip() for host in os.getenv('DJANGO_ALLOWED_HOSTS', '127.0.0.1,localhost').split(',') if host.strip()]\n\nINSTALLED_APPS = [\n    'django.contrib.admin', 'django.contrib.auth', 'django.contrib.contenttypes',\n    'django.contrib.sessions', 'django.contrib.messages', 'django.contrib.staticfiles',\n    'rest_framework',\n{installed_apps}\n]\nMIDDLEWARE = [\n    'django.middleware.security.SecurityMiddleware', 'django.contrib.sessions.middleware.SessionMiddleware',\n    'django.middleware.common.CommonMiddleware', 'django.middleware.csrf.CsrfViewMiddleware',\n    'django.contrib.auth.middleware.AuthenticationMiddleware', 'django.contrib.messages.middleware.MessageMiddleware',\n]\nROOT_URLCONF = '{package}.urls'\nTEMPLATES = [{{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'DIRS': [], 'APP_DIRS': True, 'OPTIONS': {{'context_processors': ['django.template.context_processors.request', 'django.contrib.auth.context_processors.auth', 'django.contrib.messages.context_processors.messages']}}}}]\nWSGI_APPLICATION = '{package}.wsgi.application'\n\nif os.getenv('POSTGRES_DB'):\n    DATABASES = {{'default': {{'ENGINE': 'django.db.backends.postgresql', 'NAME': os.environ['POSTGRES_DB'], 'USER': os.getenv('POSTGRES_USER', ''), 'PASSWORD': os.getenv('POSTGRES_PASSWORD', ''), 'HOST': os.getenv('POSTGRES_HOST', '127.0.0.1'), 'PORT': os.getenv('POSTGRES_PORT', '5432')}}}}\nelse:\n    DATABASES = {{'default': {{'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}}}}\n\nAUTH_PASSWORD_VALIDATORS = []\nLANGUAGE_CODE = 'en-us'\nTIME_ZONE = 'UTC'\nUSE_I18N = True\nUSE_TZ = True\nSTATIC_URL = 'static/'\nDEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'\nREST_FRAMEWORK = {{'DEFAULT_AUTHENTICATION_CLASSES': ['rest_framework_simplejwt.authentication.JWTAuthentication'], 'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated']}}\n'''


def _root_urls(url_includes: str) -> str:
    return f'''from django.contrib import admin\nfrom django.urls import include, path\nfrom rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView\n\nurlpatterns = [\n    path('admin/', admin.site.urls),\n    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),\n    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),\n{url_includes}\n]\n'''


def _gateway_py(package: str, kind: str) -> str:
    application = 'get_wsgi_application' if kind == 'wsgi' else 'get_asgi_application'
    module = 'django.core.wsgi' if kind == 'wsgi' else 'django.core.asgi'
    return f"import os\nfrom {module} import {application}\nos.environ.setdefault('DJANGO_SETTINGS_MODULE', '{package}.settings')\napplication = {application}()\n"


def _apps_py(app: str) -> str:
    class_name = _component_name(app) + 'Config'
    return f"from django.apps import AppConfig\n\nclass {class_name}(AppConfig):\n    default_auto_field = 'django.db.models.BigAutoField'\n    name = '{app}'\n"


def _workflow_services(workflows: List[Dict[str, Any]]) -> str:
    payload = pprint.pformat(workflows, sort_dicts=True, width=100)
    return f'''"""Generated workflow metadata and safe extension hooks.\n\nThis is documentation-oriented scaffolding, not a workflow runtime.\n"""\n\nWORKFLOWS = {payload}\n\ndef get_workflow(name: str):\n    return next((workflow for workflow in WORKFLOWS if workflow['name'] == name), None)\n\ndef execute_workflow(name: str, context: dict):\n    raise NotImplementedError(f'Implement workflow {{name!r}} using get_workflow() metadata')\n'''


def _frontend_files(ir: Dict[str, Any], models: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    pages = ir.get('pages', [])
    files = [
        _file('frontend', 'frontend_scaffold', 'package.json', _frontend_package(ir['project']['slug'])),
        _file('frontend', 'frontend_scaffold', 'tsconfig.json', _json({'compilerOptions': {'target': 'ES2022', 'useDefineForClassFields': True, 'lib': ['ES2022', 'DOM', 'DOM.Iterable'], 'allowJs': False, 'skipLibCheck': True, 'esModuleInterop': True, 'allowSyntheticDefaultImports': True, 'strict': True, 'forceConsistentCasingInFileNames': True, 'module': 'ESNext', 'moduleResolution': 'Bundler', 'resolveJsonModule': True, 'isolatedModules': True, 'noEmit': True, 'jsx': 'react-jsx'}, 'include': ['src']})),
        _file('frontend', 'frontend_scaffold', 'tsconfig.node.json', _json({'compilerOptions': {'composite': True, 'skipLibCheck': True, 'module': 'ESNext', 'moduleResolution': 'Bundler', 'allowImportingTsExtensions': True, 'noEmit': True}, 'include': ['vite.config.ts']})),
        _file('frontend', 'frontend_scaffold', 'vite.config.ts', "import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://127.0.0.1:8000' } } });\n"),
        _file('frontend', 'frontend_scaffold', 'index.html', '<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Generated by ForgeFlow</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n'),
        _file('frontend', 'configuration', '.env.example', 'VITE_API_BASE_URL=/api\n'),
        _file('frontend', 'frontend_scaffold', 'src/main.tsx', "import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport { BrowserRouter } from 'react-router-dom';\nimport { App } from './App';\nimport './styles.css';\ncreateRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);\n"),
        _file('frontend', 'frontend_scaffold', 'src/vite-env.d.ts', '/// <reference types="vite/client" />\n'),
        _file('frontend', 'frontend_scaffold', 'src/api/client.ts', _api_client()),
        _file('frontend', 'frontend_component', 'src/components/EndpointDataPanel.tsx', _endpoint_data_panel()),
        _file('frontend', 'frontend_scaffold', 'src/auth.ts', _auth_ts()),
        _file('frontend', 'frontend_page', 'src/pages/LoginPage.tsx', _login_page()),
        _file('frontend', 'frontend_scaffold', 'src/App.tsx', _app_tsx(ir['project']['name'], models, pages)),
        _file('frontend', 'frontend_scaffold', 'src/styles.css', _styles_css()),
        _file('frontend', 'documentation', 'README.md', 'Run `npm install` then `npm run dev`. The development server proxies `/api` to Django on port 8000.\n'),
    ]
    model_by_id = {model['id']: model for model in models}
    endpoint_by_id = {endpoint['id']: endpoint for endpoint in ir.get('endpoints', [])}
    for model in models:
        files.append(_file('frontend', 'frontend_page', f"src/pages/{model['name']}FormPage.tsx", _model_form_page(model), model['app_label']))
    for page in pages:
        files.append(_file('frontend', 'frontend_page', f"src/pages/{_component_name(page['name'])}.tsx", _custom_page(page, model_by_id, endpoint_by_id)))
    return files


def _frontend_package(slug: str) -> str:
    return _json({'name': f'{slug}-frontend', 'private': True, 'version': '1.0.0', 'type': 'module', 'scripts': {'dev': 'vite', 'build': 'tsc -b && vite build', 'preview': 'vite preview'}, 'dependencies': {'axios': '1.17.0', 'react': '19.2.6', 'react-dom': '19.2.6', 'react-router-dom': '7.18.1'}, 'devDependencies': {'@vitejs/plugin-react': '6.0.1', '@types/react': '19.2.14', '@types/react-dom': '19.2.3', 'typescript': '6.0.2', 'vite': '8.1.3'}}) + '\n'


def _api_client() -> str:
    return '''import axios from 'axios';\nimport { clearTokens, getAccessToken, getRefreshToken, setTokens } from '../auth';\nconst apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/';\nconst api = axios.create({ baseURL: apiBaseUrl });\napi.interceptors.request.use((config) => { const token = getAccessToken(); if (token) config.headers.Authorization = `Bearer ${token}`; return config; });\napi.interceptors.response.use((response) => response, async (error) => { const request = error.config; const refresh = getRefreshToken(); if (error.response?.status !== 401 || request?._retried || !refresh) throw error; request._retried = true; try { const response = await axios.post(`${apiBaseUrl.replace(/\\/$/, '')}/token/refresh/`, { refresh }); setTokens(response.data.access, refresh); request.headers.Authorization = `Bearer ${response.data.access}`; return api(request); } catch { clearTokens(); window.location.assign('/login'); throw error; } });\nexport default api;\n'''


def _auth_ts() -> str:
    return "const ACCESS='forgeflow_access'; const REFRESH='forgeflow_refresh';\nexport const getAccessToken=()=>localStorage.getItem(ACCESS);\nexport const getRefreshToken=()=>localStorage.getItem(REFRESH);\nexport const setTokens=(access:string,refresh:string)=>{localStorage.setItem(ACCESS,access);localStorage.setItem(REFRESH,refresh);};\nexport const clearTokens=()=>{localStorage.removeItem(ACCESS);localStorage.removeItem(REFRESH);};\n"


def _endpoint_data_panel() -> str:
    return '''import { useEffect, useState } from 'react';\nimport api from '../api/client';\ntype Props={path:string;method:string;label:string};\nexport function EndpointDataPanel({path,method,label}:Props){const [payload,setPayload]=useState('{}');const [result,setResult]=useState<unknown>(null);const [error,setError]=useState('');async function run(){setError('');try{const response=await api.request({url:path.replace(/^\\/api\\//,'').replace(/^\\//,''),method,data:method==='GET'?undefined:JSON.parse(payload)});setResult(response.data);}catch{setError('Request failed. Check the payload and endpoint configuration.');}}useEffect(()=>{if(method==='GET')void run();},[method,path]);return <section><h3>{label}</h3>{method!=='GET'?<textarea aria-label={`${label} JSON payload`} value={payload} onChange={event=>setPayload(event.target.value)}/>:null}<button type="button" onClick={run}>{method==='GET'?'Refresh':'Submit'}</button>{error?<p role="alert">{error}</p>:null}{result!==null?<pre>{JSON.stringify(result,null,2)}</pre>:null}</section>}\n'''


def _login_page() -> str:
    return '''import { useState, type FormEvent } from 'react';\nimport axios from 'axios';\nimport { useNavigate } from 'react-router-dom';\nimport { setTokens } from '../auth';\nexport function LoginPage(){const [username,setUsername]=useState('');const [password,setPassword]=useState('');const [error,setError]=useState('');const navigate=useNavigate();async function submit(event:FormEvent){event.preventDefault();setError('');try{const base=(import.meta.env.VITE_API_BASE_URL||'/api/').replace(/\\/$/,'');const response=await axios.post(`${base}/token/`,{username,password});setTokens(response.data.access,response.data.refresh);navigate('/');}catch{setError('Invalid username or password.');}}return <main className="login"><form onSubmit={submit}><h1>Sign in</h1><label>Username<input value={username} onChange={event=>setUsername(event.target.value)} required/></label><label>Password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} required/></label>{error?<p role="alert">{error}</p>:null}<button type="submit">Sign in</button></form></main>}\n'''


def _app_tsx(project_name: str, models: List[Dict[str, Any]], pages: List[Dict[str, Any]]) -> str:
    imports = []
    routes = []
    links = []
    for model in models:
        name = model['name']
        plural = re.sub(r'(?<!s)$', 's', name)
        imports += [f"import {name}Table from './components/{name}Table';", f"import {{{name}FormPage}} from './pages/{name}FormPage';"]
        route = f"/{model['app_label']}/{name.lower()}s"
        routes += [f'<Route path="{route}" element={{<{name}Table/>}}/>', f'<Route path="{route}/new" element={{<{name}FormPage/>}}/>', f'<Route path="{route}/:id/edit" element={{<{name}FormPage/>}}/>']
        links.append(f'<NavLink to="{route}">{plural}</NavLink>')
    for page in pages:
        component = _component_name(page['name'])
        imports.append(f"import {{{component}}} from './pages/{component}';")
        routes.append(f'<Route path="/{page["slug"]}" element={{<{component}/>}}/>')
        links.append(f'<NavLink to="/{page["slug"]}">{page["name"]}</NavLink>')
    title = project_name
    return (
        "import type { ReactNode } from 'react';\n"
        "import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';\n"
        "import { clearTokens, getAccessToken } from './auth';\n"
        "import { LoginPage } from './pages/LoginPage';\n"
        + '\n'.join(imports)
        + f'''\nfunction Protected({{children}}:{{children:ReactNode}}){{return getAccessToken()?children:<Navigate to="/login" replace/>;}}
function Shell(){{const navigate=useNavigate();return <div className="shell"><aside><h1>{title}</h1><nav>{''.join(links)}</nav><button onClick={{()=>{{clearTokens();navigate('/login')}}}}>Sign out</button></aside><main><Routes><Route path="/" element={{<h2>Welcome</h2>}}/>{''.join(routes)}<Route path="*" element={{<h2>Page not found</h2>}}/></Routes></main></div>}}
export function App(){{return <Routes><Route path="/login" element={{<LoginPage/>}}/><Route path="/*" element={{<Protected><Shell/></Protected>}}/></Routes>}}
'''
    )


def _model_form_page(model: Dict[str, Any]) -> str:
    name = model['name']; module = name.lower()
    fields = model.get('fields', [])
    relationships = model.get('relationships', [])
    initial_values = [
        f"{field['name']}: {('false' if field['field_type']=='bool' else '0' if field['field_type'] in ('int','float') else "''")}"
        for field in fields
    ]
    initial_values.extend(
        f"{relationship.get('field_name') or 'related'}: {('[]' if relationship['relationship_type'] == 'mtm' else '0')}"
        for relationship in relationships
    )
    initial = ', '.join(initial_values)
    controls = []
    for field in fields:
        fname = field['name']; label = fname.replace('_', ' ').title()
        if field['field_type'] == 'bool':
            controls.append(f'<label><input type="checkbox" checked={{Boolean(form.{fname})}} onChange={{e=>setForm({{...form,{fname}:e.target.checked}})}}/>{label}</label>')
        else:
            input_type = 'number' if field['field_type'] in ('int', 'float') else 'date' if field['field_type'] == 'date' else 'email' if field['field_type'] == 'email' else 'text'
            next_value = f'Number(e.target.value)' if field['field_type'] in ('int', 'float') else 'e.target.value'
            controls.append(f'<label>{label}<input type="{input_type}" value={{String(form.{fname}??\'\')}} onChange={{e=>setForm({{...form,{fname}:{next_value}}})}} {"required" if field.get("required") else ""}/></label>')
    for relationship in relationships:
        field_name = relationship.get('field_name') or 'related'
        label = field_name.replace('_', ' ').title()
        if relationship['relationship_type'] == 'mtm':
            controls.append(f'<label>{label} IDs<input value={{Array.isArray(form.{field_name})?form.{field_name}.join(\',\'):\'\'}} onChange={{e=>setForm({{...form,{field_name}:e.target.value.split(\',\').map(Number).filter(Boolean)}})}}/></label>')
        else:
            controls.append(f'<label>{label} ID<input type="number" value={{Number(form.{field_name}??0)}} onChange={{e=>setForm({{...form,{field_name}:Number(e.target.value)}})}} {"required" if relationship.get("required") else ""}/></label>')
    return f'''import {{ useEffect, useState, type FormEvent }} from 'react';\nimport {{ useNavigate, useParams }} from 'react-router-dom';\nimport {{ create{name}, get{name}, update{name}, type {name} }} from '../services/{module}.api';\nexport function {name}FormPage(){{const {{id}}=useParams();const navigate=useNavigate();const [form,setForm]=useState<Partial<{name}>>({{{initial}}});const [error,setError]=useState('');useEffect(()=>{{if(id)get{name}(Number(id)).then(setForm).catch(()=>setError('Unable to load record.'));}},[id]);async function submit(event:FormEvent){{event.preventDefault();setError('');try{{if(id)await update{name}(Number(id),form);else await create{name}(form);navigate(-1);}}catch{{setError('Unable to save record.');}}}}return <section><h2>{{id?'Edit':'Create'}} {name}</h2><form onSubmit={{submit}}>{''.join(controls)}{{error?<p role="alert">{{error}}</p>:null}}<button type="submit">Save</button></form></section>}}\n'''


def _custom_page(
    page: Dict[str, Any],
    model_by_id: Dict[int, Dict[str, Any]],
    endpoint_by_id: Dict[int, Dict[str, Any]],
) -> str:
    imports = []
    rendered = []
    def render(component: Dict[str, Any]) -> str:
        component_type = component.get('component_type')
        label = component.get('label') or component.get('component_id') or component_type
        binding = next((item for item in component.get('bindings', []) if item.get('binding_type') == 'context'), None)
        model = None
        endpoint = None
        if binding and str(binding.get('source', '')).startswith('model:'):
            model = model_by_id.get(int(binding['source'].split(':', 1)[1]))
        if binding and str(binding.get('source', '')).startswith('endpoint:'):
            endpoint = endpoint_by_id.get(int(binding['source'].split(':', 1)[1]))
        children = ''.join(render(child) for child in component.get('children', []))
        if component_type == 'table' and model:
            imports.append(f"import {model['name']}Table from '../components/{model['name']}Table';")
            return f"<{model['name']}Table/>"
        if component_type == 'form' and model:
            imports.append(f"import {{{model['name']}FormPage}} from './{model['name']}FormPage';")
            return f"<{model['name']}FormPage/>"
        if component_type in {'table', 'form'} and endpoint:
            imports.append("import { EndpointDataPanel } from '../components/EndpointDataPanel';")
            return f'<EndpointDataPanel path={json.dumps(endpoint["path"])} method={json.dumps(endpoint["method"])} label={json.dumps(label)}/>'
        if component_type == 'text': return f'<p>{label}</p>'
        if component_type == 'image': return f'<img src="{component.get("config", {}).get("src", "")}" alt="{component.get("config", {}).get("alt", label)}"/>'
        if component_type == 'input': return f'<label>{label}<input name={json.dumps(component.get("component_id", "input"))}/></label>'
        if component_type == 'select': return f'<label>{label}<select name={json.dumps(component.get("component_id", "select"))}><option value="">Select an option</option></select></label>'
        if component_type == 'checkbox': return f'<label><input type="checkbox"/> {label}</label>'
        if component_type == 'radio': return f'<label><input type="radio" name={json.dumps(component.get("component_id", "choice"))}/> {label}</label>'
        if component_type == 'button': return f'<button type="button">{label}</button>'
        if component_type == 'chart': return f'<div className="placeholder">Chart: {label}</div>'
        if component_type == 'modal':
            return f'<div role="dialog" aria-label={json.dumps(label)}><h3>{label}</h3>{children or "<p>Configure this modal in ForgeFlow.</p>"}</div>'
        tag = 'section' if component_type in {'container', 'card', 'tabs', 'row', 'column'} else 'div'
        return f'<{tag}><h3>{label}</h3>{children or "<p>Configure this component in ForgeFlow.</p>"}</{tag}>'
    for root in page.get('components', []): rendered.append(render(root))
    component_name = _component_name(page['name'])
    return '\n'.join(sorted(set(imports))) + f"\nexport function {component_name}(){{return <section><h2>{page['name']}</h2><p>{page.get('description','')}</p>{''.join(rendered) or '<p>This page has no components yet.</p>'}</section>}}\n"


def _styles_css() -> str:
    return ''':root{font-family:Inter,system-ui,sans-serif;color:#172033;background:#f5f7fb}*{box-sizing:border-box}body{margin:0}button,input,select{font:inherit}.shell{min-height:100vh;display:grid;grid-template-columns:240px 1fr}.shell aside{background:#111d2d;color:white;padding:24px;display:flex;flex-direction:column;gap:24px}.shell nav{display:grid;gap:8px}.shell a{color:#dbeafe;text-decoration:none;padding:8px;border-radius:6px}.shell a.active{background:#29415f}.shell main{padding:32px}form{display:grid;gap:16px;max-width:640px}label{display:grid;gap:6px}input,select,button{padding:10px;border:1px solid #cbd5e1;border-radius:6px}button{cursor:pointer}.login{min-height:100vh;display:grid;place-items:center}.login form{width:min(360px,90vw);background:white;padding:28px;border-radius:12px}table{width:100%;border-collapse:collapse;background:white}th,td{padding:10px;border:1px solid #dbe2ea;text-align:left}.placeholder{padding:24px;border:1px dashed #94a3b8;background:#fff7ed}@media(max-width:720px){.shell{grid-template-columns:1fr}.shell aside{position:static}}\n'''


def _documentation_files(ir: Dict[str, Any], package: str) -> List[Dict[str, str]]:
    project = ir['project']
    model_lines = ['# Data model', ''] + [f"## {m['app_label']}.{m['name']}\n\n{m.get('description') or 'No description.'}" for m in ir.get('models', [])]
    api_lines = ['# API', ''] + [f"- `{e['method']} {e['path']}` - {e.get('description') or e['name']}" for e in ir.get('endpoints', [])]
    page_lines = ['# UI pages', ''] + [f"- `/{p['slug']}` - {p['name']} ({p['status']})" for p in ir.get('pages', [])]
    workflow_lines = ['# Workflows', '']
    for workflow in ir.get('workflows', []):
        workflow_lines.extend([
            f"## {workflow['name']}",
            '',
            f"Status: {workflow['status']}",
            '',
            '### Steps',
            '',
        ])
        nodes = workflow.get('nodes', [])
        if nodes:
            workflow_lines.extend(
                f"- {node.get('label') or node.get('node_id')}: {node.get('node_type', 'step')}"
                for node in nodes
            )
        else:
            workflow_lines.append('- No workflow steps defined.')
        workflow_lines.extend(['', f"Nodes: {len(nodes)}; edges: {len(workflow.get('edges', []))}.", ''])
    architecture_lines = ['# Architecture', ''] + [f"## {c['name']}\n\nNodes: {len(c.get('nodes', []))}; edges: {len(c.get('edges', []))}." for c in ir.get('architecture', [])]
    manifest = {'generator_version': 1, 'project': project, 'settings': ir.get('settings', {}), 'counts': {key: len(ir.get(key, [])) for key in ('models', 'routes', 'endpoints', 'pages', 'workflows', 'architecture')}}
    settings = ir.get('settings', {})
    readme = f'''# {project['name']}\n\nGenerated by ForgeFlow.\n\n## Target stack\n\n- Django: {settings.get('django_version', 'Django 6.0.6')}\n- Frontend: {settings.get('frontend_framework', 'React TypeScript')}\n- API: {settings.get('api_style', 'Django REST Framework')}\n- Database: {settings.get('database_target', 'SQLite/PostgreSQL-compatible')}\n\n## Backend\n\n```powershell\ncd backend\npython -m venv .venv\n.venv\\Scripts\\python.exe -m pip install -r requirements.txt\n.venv\\Scripts\\python.exe manage.py makemigrations\n.venv\\Scripts\\python.exe manage.py migrate\n.venv\\Scripts\\python.exe manage.py createsuperuser\n.venv\\Scripts\\python.exe manage.py runserver\n```\n\nDjango package: `{package}`. SQLite is the default; set POSTGRES_* variables for PostgreSQL.\n\n## Frontend\n\n```powershell\ncd frontend\nnpm install\nnpm run dev\n```\n\nOpen http://127.0.0.1:5173 and sign in with the Django user.\n'''
    return [
        _file('docs', 'documentation', 'README.md', readme),
        _file('docs', 'documentation', 'data-model.md', '\n'.join(model_lines) + '\n'),
        _file('docs', 'documentation', 'api.md', '\n'.join(api_lines) + '\n'),
        _file('docs', 'documentation', 'ui-pages.md', '\n'.join(page_lines) + '\n'),
        _file('docs', 'documentation', 'workflows.md', '\n'.join(workflow_lines) + '\n'),
        _file('docs', 'documentation', 'architecture.md', '\n'.join(architecture_lines) + '\n'),
        _file('docs', 'documentation', 'generation-manifest.json', _json(manifest) + '\n'),
    ]
