# Generator app

This `generator` app provides code generation and preview utilities for ForgeFlow.

Platform documentation: [Generator architecture](../documentation/developer-guide/generator/overview.md) and [generated package validation](../documentation/developer-guide/generator/generated-package.md).

Structure:
- `serializers.py` - input serializers for generation previews
- `views.py` - IR, validation, generation, file, preview, and ZIP export actions
- `scaffold.py` - complete Django, React, workflow, and documentation scaffolds
- `management/commands/generate_code.py` - legacy named preview command

Usage:
- Preview endpoint: `POST /api/generator/preview/` (authenticated)
- Full project generation: `POST /api/generator/generate/` with `{ "project_id": 1 }`
- Management preview: `python manage.py generate_code <name> --language typescript`
