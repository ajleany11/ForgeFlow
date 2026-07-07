from django.core.management.base import BaseCommand
from docs.models import DocSection, DocArticle

SECTIONS = [
    {
        'title': 'Getting Started',
        'slug': 'getting-started',
        'icon': 'rocket',
        'description': 'Set up your workspace and create your first ForgeFlow project.',
        'order': 1,
        'articles': [
            {
                'slug': 'what-is-forgeflow',
                'title': 'What is ForgeFlow?',
                'order': 1,
                'content': """# What is ForgeFlow?

ForgeFlow is a visual Django + React application prototyper. It lets you design, plan, and generate the full structure of a web application — models, architecture, UI pages, API endpoints, workflows, tasks, and team collaboration — all in one place.

## Core ideas

**Design before you build.** ForgeFlow gives every part of your application a dedicated workspace so you can think through the structure before writing a single line of production code.

**Everything connects.** Models you define in Models & Routing appear in the Architecture canvas. Pages you create in UI Builder can be bound to those models. The code generator uses all of this to produce real Django + React scaffolding.

**Team-friendly.** Projects have roles (Owner, Developer, Reviewer), invite flows, activity feeds, discussions, and milestones — so the whole team stays aligned.

## What ForgeFlow is not

ForgeFlow is a prototyping and planning tool, not a full IDE. It generates scaffold code (models, serializers, views, API clients, TypeScript types) that you then take into your real development environment and build on top of.
""",
            },
            {
                'slug': 'creating-your-first-project',
                'title': 'Creating your first project',
                'order': 2,
                'content': """# Creating your first project

When you log in for the first time, ForgeFlow prompts you to create a project. You can also create additional projects at any time using the **+ New** button in the dashboard header.

## Project fields

| Field | Description |
|---|---|
| Name | The display name shown throughout the workspace |
| Slug | A URL-safe identifier — auto-generated from the name |
| Description | Optional context visible to team members |

## Switching projects

Use the project selector in the top navigation to switch between projects. Your workspace (models, tasks, UI pages, etc.) is scoped to the active project.

## Quick Actions

After creating a project, the dashboard shows a **Your next steps** panel with up to four guided actions. Each card links directly to the relevant workspace section. The panel disappears once you have completed all seven onboarding steps.

## Seven onboarding steps

1. Design your data models
2. Map your architecture
3. Build your UI pages
4. Create your first task
5. Set a project milestone
6. Map out your timeline
7. Invite your team
""",
            },
            {
                'slug': 'navigating-the-workspace',
                'title': 'Navigating the workspace',
                'order': 3,
                'content': """# Navigating the workspace

The ForgeFlow workspace is a single-page application. Navigation is handled by the sidebar on the left.

## Sidebar sections

**Design**
- Models & Routing — define Django models, fields, and URL routes
- Architecture — visual canvas for system components and relationships
- UI Builder — create and arrange pages and UI components

**Planning**
- Tasks — Kanban board for tracking work
- Milestones — key delivery checkpoints
- Timeline — Gantt-style project phases
- Sprints — time-boxed work periods

**Collaboration**
- Team — invite members and manage roles
- Activity — full audit log of project events
- Discussions — threaded conversations tied to project artifacts

**Tooling**
- API Designer — design REST endpoints and response schemas
- Workflows — design multi-step automated processes
- Git Integration — link a repository and track commits
- Generator — produce Django + React scaffold code

**Help**
- Documentation — you are here
""",
            },
        ],
    },
    {
        'title': 'Models & Routing',
        'slug': 'models-routing',
        'icon': 'database',
        'description': 'Define Django models, fields, relationships, and URL routing for your project.',
        'order': 2,
        'articles': [
            {
                'slug': 'defining-models',
                'title': 'Defining models',
                'order': 1,
                'content': """# Defining models

Models are the data layer of your Django application. Each model maps to a database table.

## Creating a model

1. Open **Models & Routing** from the sidebar.
2. Click **+ Add Model** in the model list panel.
3. Enter a **name** (e.g. `Product`) and an **app label** (e.g. `catalog`).
4. Add an optional description, then click **Create Model**.

The model appears in the list. Click it to open the field drawer on the right.

## App label

The app label determines which Django app the model belongs to in the generated code. Use short, lowercase names that match your planned Django app structure (e.g. `accounts`, `catalog`, `orders`).

## Model name conventions

Use **PascalCase** singular nouns — `Product`, `OrderItem`, `UserProfile`. The code generator uses this name directly in the generated `models.py`.

## Editing and deleting

Click the pencil icon on a model card to rename it or update its description. Click the trash icon to delete it. Deleting a model also removes all its fields.
""",
            },
            {
                'slug': 'adding-fields',
                'title': 'Adding fields',
                'order': 2,
                'content': """# Adding fields

Fields define the columns on a model's database table.

## Opening the field drawer

Click any model card to open its field drawer on the right side of the screen.

## Field types

| Type | Django equivalent | Use for |
|---|---|---|
| char | CharField | Short text (names, titles, codes) |
| text | TextField | Long-form text, descriptions |
| int | IntegerField | Whole numbers |
| float | FloatField | Decimal numbers |
| bool | BooleanField | True/False flags |
| date | DateField | Calendar dates |
| datetime | DateTimeField | Dates with time |
| email | EmailField | Email addresses |
| url | URLField | Web URLs |
| uuid | UUIDField | Universally unique identifiers |
| fk | ForeignKey | Many-to-one relationship |
| m2m | ManyToManyField | Many-to-many relationship |

## Field options

- **Required** — if unchecked, the field is `blank=True, null=True` in Django
- **Default** — a default value written into the field definition
- **Max length** — available for `char` fields

## Relationship fields

For `fk` and `m2m` fields, select the **related model** from the dropdown. The related model must already exist in the same project. The code generator will produce the correct `ForeignKey(to='app.Model', ...)` syntax.
""",
            },
            {
                'slug': 'url-routing',
                'title': 'URL routing',
                'order': 3,
                'content': """# URL routing

The routing panel lets you plan the URL structure for your application without writing code.

## Adding a route

1. Switch to the **Routing** tab in the Models & Routing panel.
2. Click **+ Add Route**.
3. Enter a path pattern (e.g. `/products/<int:pk>/`), choose an HTTP method, and link it to a model or view name.

## Route fields

| Field | Description |
|---|---|
| Path | URL pattern using Django path converters (`<int:pk>`, `<slug:slug>`) |
| Method | GET, POST, PUT, PATCH, DELETE |
| View name | Descriptive name used in the generated `urls.py` |
| Model | Optional — link this route to a model for context |

## Code generation

Planned routes are included in the generator output as a `urls.py` file with stub views. You build the actual view logic in your development environment.
""",
            },
        ],
    },
    {
        'title': 'Architecture',
        'slug': 'architecture',
        'icon': 'layout',
        'description': 'Visually map how your system components connect on the architecture canvas.',
        'order': 3,
        'articles': [
            {
                'slug': 'using-the-canvas',
                'title': 'Using the canvas',
                'order': 1,
                'content': """# Using the canvas

The Architecture canvas is a free-form whiteboard for sketching how the pieces of your system fit together.

## Canvas controls

| Action | How |
|---|---|
| Pan | Click and drag on empty canvas space |
| Zoom | Scroll wheel, or use the + / - controls bottom-right |
| Select a node | Click it |
| Move a node | Click and drag it |
| Connect two nodes | Hover a node until the connection handle appears, then drag to another node |
| Delete selected | Select a node or edge, then press Backspace or Delete |

## Saving

Changes to the canvas are saved automatically. The architecture step on the dashboard Quick Actions panel marks itself complete as soon as at least one node exists on the canvas.

## ERD vs Architecture canvas

ForgeFlow has two canvas types:

- **ERD (Entity Relationship Diagram)** — auto-populated from your Models & Routing definitions. Shows models as tables with their fields and relationships.
- **Architecture** — a blank canvas you build manually to show services, databases, queues, clients, and how they connect.

Both are accessible from the Architecture section in the sidebar.
""",
            },
            {
                'slug': 'architecture-components',
                'title': 'Adding components',
                'order': 2,
                'content': """# Adding components

The architecture canvas supports several node types representing common system components.

## Node types

| Type | Represents |
|---|---|
| Service | A Django app, microservice, or backend process |
| Database | A database (PostgreSQL, SQLite, Redis, etc.) |
| Client | A frontend application or external consumer |
| Queue | A message broker (Celery, RabbitMQ, etc.) |
| External API | A third-party API your system calls |
| Cache | A caching layer (Redis, Memcached) |

## Adding a node

Use the toolbar at the top of the canvas to select a node type, then click on the canvas to place it. You can rename nodes by double-clicking their label.

## Connecting nodes

Hover over a placed node to reveal its connection handles (small dots on the edges). Drag from a handle to another node to create a directed edge. Edges represent data flow or dependency relationships between components.

## Labels on edges

Click an edge to select it, then double-click it to add a label describing what flows between the components (e.g. "REST", "SQL", "Event").
""",
            },
        ],
    },
    {
        'title': 'UI Builder',
        'slug': 'ui-builder',
        'icon': 'monitor',
        'description': 'Create pages and arrange UI components for each screen in your application.',
        'order': 4,
        'articles': [
            {
                'slug': 'creating-pages',
                'title': 'Creating pages',
                'order': 1,
                'content': """# Creating pages

Pages represent screens in your React application. Each page gets a name, a URL slug, and a status.

## Creating a page

1. Open **UI Builder** from the sidebar.
2. Click **+ New Page** in the page list panel on the left.
3. Enter a **name** (e.g. `Customer Dashboard`) — the slug is auto-generated.
4. Add an optional description and set a status, then click **Create Page**.

## Page status

| Status | Meaning |
|---|---|
| Draft | Work in progress — not included in the generated output by default |
| Published | Ready — included in code generation |
| Archived | No longer active — excluded from generation |

## Slug

The slug becomes the React route path for the page (e.g. `customer-dashboard` → `/customer-dashboard`). You can edit it manually if you need a specific URL structure.

## Selecting a page

Click a page in the left panel to open its component canvas in the centre. Components placed on this canvas are scoped to that page.
""",
            },
            {
                'slug': 'adding-ui-components',
                'title': 'Adding components',
                'order': 2,
                'content': """# Adding components

Each page is built from components — reusable UI building blocks that map to React components in the generated code.

## Component panel

The right panel lists available component types. Click a component type to add it to the active page.

## Component types

| Component | Description |
|---|---|
| Table | Tabular data display, typically bound to a model list endpoint |
| Form | Input form for creating or editing a record |
| Card | A summary card for a single record |
| Chart | A data visualisation (bar, line, pie) |
| Button | An action trigger |
| Text | Static or dynamic text block |
| Navigation | Nav bar or sidebar component |
| List | A scrollable list of items |

## Component properties

Select a placed component to edit its properties in the right panel:
- **Label** — display name for the component
- **Bound model** — links this component to a ForgeFlow model for data context
- **Notes** — freeform notes captured in the generated code as comments

## Ordering components

Drag components in the left panel to reorder them. The order is reflected in the generated page scaffold.
""",
            },
        ],
    },
    {
        'title': 'Tasks & Planning',
        'slug': 'tasks-planning',
        'icon': 'check-square',
        'description': 'Track work with tasks, sprints, milestones, and a visual timeline.',
        'order': 5,
        'articles': [
            {
                'slug': 'tasks-and-kanban',
                'title': 'Tasks and the Kanban board',
                'order': 1,
                'content': """# Tasks and the Kanban board

Tasks are the unit of work in ForgeFlow. They live on a Kanban board with four columns.

## Kanban columns

| Column | Meaning |
|---|---|
| To Do | Not started |
| In Progress | Actively being worked on |
| In Review | Complete, awaiting review |
| Done | Accepted and closed |

## Creating a task

1. Open **Tasks** from the sidebar.
2. Click **+ New Task**.
3. Enter a title, set a priority (High, Medium, Low), and optionally assign an owner.
4. Click **Create Task** — the task lands in the **To Do** column.

## Moving tasks

Drag a task card between columns to update its status, or use the move action on the card menu.

## Priority

| Priority | Use when |
|---|---|
| High | Blocking other work or has a near deadline |
| Medium | Normal day-to-day work |
| Low | Nice to have, no deadline pressure |

## Task overview on the dashboard

The dashboard shows a donut chart breaking down tasks by column, and a Kanban snapshot showing the most recent cards. The Build Status indicator turns red if high-priority tasks are blocked (in To Do or In Progress with no recent movement).
""",
            },
            {
                'slug': 'milestones',
                'title': 'Milestones',
                'order': 2,
                'content': """# Milestones

Milestones mark key delivery checkpoints — dates by which something meaningful should be complete.

## Creating a milestone

1. Open **Milestones** from the sidebar.
2. Click **Add Milestone**.
3. Enter a title and a target date.
4. Click **Create Milestone**.

## Completion

Check the checkbox on a milestone card to mark it complete. Completed milestones count towards the **Milestones** stat on the dashboard.

## Timeline view

Switch to the **Timeline** tab in Milestones to see all milestones plotted chronologically. Upcoming milestones are shown in the dashboard's **Upcoming Milestones** card.

## Percent complete

Each milestone has a **percent** field (0–100) that represents how much of the associated work is done. This is shown as a progress bar on the dashboard.
""",
            },
            {
                'slug': 'sprints',
                'title': 'Sprints',
                'order': 3,
                'content': """# Sprints

Sprints are time-boxed work periods — typically one to four weeks — used to group tasks and plan releases.

## Creating a sprint

1. Open **Tasks** and switch to the **Sprints** tab (or open the Sprints section in the sidebar).
2. Click **New Sprint**.
3. Enter a name, start date, and end date.
4. Click **Create Sprint**.

## Sprint rules

- The end date must be on or after the start date.
- Sprints are per-project and visible to all team members.

## Active sprint

The most recent sprint is shown in the dashboard **sprint progress** indicator. Progress is calculated from the tasks completed within the sprint's date range.
""",
            },
            {
                'slug': 'timeline',
                'title': 'Project timeline',
                'order': 4,
                'content': """# Project timeline

The Timeline gives a visual Gantt-style view of how work is spread across the project duration.

## Adding a phase

1. Open **Timeline** from the sidebar.
2. Click **Add Phase**.
3. Enter a label, set the start position (0–100% of total project time), width, and a colour.
4. Click **Add Phase** — the bar appears on the Gantt chart.

## Start and width

Both values are expressed as **percentages of the total project timeline** rather than fixed dates. This makes the timeline flexible regardless of project duration:
- A phase starting at `25` and with width `50` occupies the middle half of the timeline.

## Editing a phase

Click the pencil icon on a phase row to edit its label, position, or colour.

## Dashboard overview

The dashboard **Project Timeline** card shows the current phase bars overlaid on a fixed date grid for quick reference.
""",
            },
        ],
    },
    {
        'title': 'Team',
        'slug': 'team',
        'icon': 'users',
        'description': 'Invite team members and manage their roles on your project.',
        'order': 6,
        'articles': [
            {
                'slug': 'inviting-members',
                'title': 'Inviting team members',
                'order': 1,
                'content': """# Inviting team members

Team members must have an existing ForgeFlow account. You invite them by username or email address.

## Sending an invitation

1. Open **Team** from the sidebar.
2. Click **Invite Member**.
3. Enter the member's username or email and choose a role.
4. Click **Send Invite**.

The invited user receives an invitation they must accept before joining the project. Until accepted, they appear as pending in the team list.

## Invitation rules

- You must be an **Owner** or **Developer** to invite members.
- You cannot invite someone already on the project.
- Invitations are per-project.
""",
            },
            {
                'slug': 'roles-and-permissions',
                'title': 'Roles and permissions',
                'order': 2,
                'content': """# Roles and permissions

Every project member has one of three roles.

## Role comparison

| Action | Owner | Developer | Reviewer |
|---|---|---|---|
| View all content | Yes | Yes | Yes |
| Create / edit tasks, models, pages | Yes | Yes | No |
| Invite team members | Yes | Yes | No |
| Change member roles | Yes | No | No |
| Remove members | Yes | No | No |
| Delete the project | Yes | No | No |

## Reviewers

Reviewers have read-only access. They can view all project content, leave comments on discussions, and track progress — but cannot modify any project data. This is the right role for stakeholders or clients who need visibility without editing access.

## Changing a role

Owners can change any member's role from the **Manage Roles** dialog in the Team section. Every project must have at least one Owner — you cannot demote or remove the last owner.

## Leaving a project

Members can remove themselves from a project unless they are the last Owner.
""",
            },
        ],
    },
    {
        'title': 'Code Generation',
        'slug': 'code-generation',
        'icon': 'code',
        'description': 'Generate Django + React scaffold code from your ForgeFlow project definition.',
        'order': 7,
        'articles': [
            {
                'slug': 'generating-code',
                'title': 'Generating code',
                'order': 1,
                'content': """# Generating code

The Generator produces real Django + React scaffold files from your project definition. It reads your models, fields, relationships, routes, and UI pages and outputs working code you can drop into a development project.

## Running the generator

1. Open **Generator** from the sidebar.
2. Review the pre-generation summary (model count, field count, any warnings).
3. Click **Generate**.
4. Download the ZIP file when generation is complete.

## What gets generated

| File | Description |
|---|---|
| `models.py` | Django model classes for every defined model |
| `serializers.py` | DRF ModelSerializer for each model |
| `views.py` | DRF ViewSet stubs for each model |
| `urls.py` | URL routing from your routing definitions |
| `admin.py` | Django admin registration for all models |
| `types.ts` | TypeScript types matching each model |
| `api.ts` | Axios API client functions for each endpoint |
| `*.tsx` | React page components for each published UI page |

## Build status

The dashboard **Build Status** card reflects the health of your generator input:

| Status | Cause |
|---|---|
| Running | Models exist but code hasn't been generated yet |
| Failed | Models with no fields, stale generated code, or blocked high-priority tasks |
| Passed | Code generated, all workflows valid, reasonable task completion rate |

## Re-generating

You can generate as many times as you like. Each generation overwrites the previous output. If you have edited the generated files in your IDE, back them up before re-running.
""",
            },
            {
                'slug': 'build-status',
                'title': 'Build status explained',
                'order': 2,
                'content': """# Build status explained

The Build Status card on the dashboard gives a quick health check of your project's generator readiness.

## Status values

**Passed** — All of the following are true:
- Code has been generated at least once
- Generated code is not stale (no model changes since last generation)
- All active workflows have valid start and end nodes
- Task completion rate is at least 40%, or there are no tasks

**Failed** — One or more of the following:
- One or more models have no fields defined
- Generated code exists but models have changed since it was produced
- One or more active workflows are missing a start or end node
- High-priority tasks are blocked with low overall completion

**Running** — The project is in progress but the above conditions for Passed are not met. This is the normal state for active development.

## Fixing Failed status

- **Models missing fields** — open Models & Routing and add at least one field to each model.
- **Stale code** — run the Generator again to bring the output up to date.
- **Invalid workflow** — open Workflows and ensure every active workflow has a Start and End node.
- **High-priority tasks blocked** — move high-priority tasks forward or close them.
""",
            },
        ],
    },
    {
        'title': 'API Designer',
        'slug': 'api-designer',
        'icon': 'git-branch',
        'description': 'Plan REST endpoints and define request and response schemas.',
        'order': 8,
        'articles': [
            {
                'slug': 'designing-endpoints',
                'title': 'Designing endpoints',
                'order': 1,
                'content': """# Designing endpoints

The API Designer lets you plan REST endpoints before writing view code. Each endpoint has a method, path, summary, and optional request/response schemas.

## Creating an endpoint

1. Open **API Designer** from the sidebar.
2. Click **+ New Endpoint**.
3. Enter the HTTP method, path (e.g. `/api/products/{id}/`), and a short summary.
4. Click **Create**.

## Endpoint fields

| Field | Description |
|---|---|
| Method | GET, POST, PUT, PATCH, DELETE |
| Path | The URL pattern for this endpoint |
| Summary | One-line description of what the endpoint does |
| Request schema | JSON shape of the request body (for POST, PUT, PATCH) |
| Response schema | JSON shape of the success response |
| Status code | Expected HTTP status code on success (200, 201, 204, etc.) |
| Tags | Group endpoints by feature area |

## Schemas

Schemas are written as JSON examples. The generator uses them to produce TypeScript types for the request and response shapes. Keep them realistic — they become the contract between your Django views and your React API client.

## Linking to models

You can link an endpoint to a ForgeFlow model. This is used by the generator to produce the correct serializer import in the generated view stub.
""",
            },
        ],
    },
    {
        'title': 'Workflows',
        'slug': 'workflows',
        'icon': 'share-2',
        'description': 'Design multi-step automated processes using a visual node editor.',
        'order': 9,
        'articles': [
            {
                'slug': 'creating-workflows',
                'title': 'Creating workflows',
                'order': 1,
                'content': """# Creating workflows

Workflows let you design multi-step automated processes — background tasks, approval flows, data pipelines — using a visual node editor.

## Creating a workflow

1. Open **Workflows** from the sidebar.
2. Click **+ New Workflow**.
3. Enter a name and optional description.
4. Click **Create Workflow** to open the node editor.

## Node types

| Node | Description |
|---|---|
| Start | Entry point — every workflow must have exactly one |
| End | Exit point — every workflow must have exactly one |
| Task | A discrete step (call a function, send an email, etc.) |
| Decision | A conditional branch (if/else) |
| Delay | A time-based pause |
| Notification | Send a message to a user or system |

## Validity

A workflow is **valid** when it has at least one Start node and one End node, and all nodes are reachable from Start. Invalid workflows count against the Build Status.

## Workflow status

Set a workflow to **Active** when it represents a real process you intend to implement. **Draft** workflows are excluded from the Build Status check, so you can sketch ideas without affecting project health.
""",
            },
        ],
    },
    {
        'title': 'Git Integration',
        'slug': 'git-integration',
        'icon': 'github',
        'description': 'Link a repository to your project and track commits alongside your work.',
        'order': 10,
        'articles': [
            {
                'slug': 'connecting-a-repository',
                'title': 'Connecting a repository',
                'order': 1,
                'content': """# Connecting a repository

The Git Integration lets you link an external Git repository (GitHub, GitLab, Bitbucket, or any self-hosted remote) to your ForgeFlow project.

## Connecting

1. Open **Git Integration** from the sidebar.
2. Click **Connect Repository**.
3. Paste the repository URL (HTTPS clone URL recommended).
4. Click **Connect**.

## What it tracks

Once connected, the Git Integration panel shows:
- **Recent commits** — the latest commit messages and authors from the linked repository
- **Branch** — the currently tracked branch
- **Last sync** — when ForgeFlow last fetched from the remote

## Disconnecting

Click **Disconnect** in the Git Integration panel to remove the repository link. This does not affect the repository itself.

## Limitations

ForgeFlow reads repository metadata only — it does not clone, push, or modify the repository. Commit data is fetched on demand when you visit the Git Integration page.
""",
            },
        ],
    },
]


class Command(BaseCommand):
    help = 'Seed the docs app with initial ForgeFlow documentation content'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Delete all existing docs before seeding',
        )

    def handle(self, *args, **options):
        if options['clear']:
            DocArticle.objects.all().delete()
            DocSection.objects.all().delete()
            self.stdout.write('Cleared existing documentation.')

        created_sections = 0
        created_articles = 0
        updated_articles = 0

        for section_data in SECTIONS:
            articles_data = section_data.pop('articles')
            section, section_created = DocSection.objects.update_or_create(
                slug=section_data['slug'],
                defaults=section_data,
            )
            if section_created:
                created_sections += 1

            for article_data in articles_data:
                content = article_data.pop('content')
                article, article_created = DocArticle.objects.update_or_create(
                    slug=article_data['slug'],
                    defaults={**article_data, 'section': section, 'content': content},
                )
                if article_created:
                    created_articles += 1
                else:
                    updated_articles += 1

            section_data['articles'] = articles_data

        self.stdout.write(self.style.SUCCESS(
            f'Done — {created_sections} section(s) created, '
            f'{created_articles} article(s) created, '
            f'{updated_articles} article(s) updated.'
        ))
