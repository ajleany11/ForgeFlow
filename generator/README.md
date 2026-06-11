# Generator app

This `generator` app provides code generation and preview utilities for ForgeFlow.

Structure:
- `serializers.py` - input serializers for generation previews
- `views.py` - small ViewSet exposing a `preview` action
- `management/commands/generate_code.py` - placeholder management command

Usage:
- Preview endpoint: `POST /api/generator/preview/` (authenticated)
- Management command: `python manage.py generate_code <name>`
