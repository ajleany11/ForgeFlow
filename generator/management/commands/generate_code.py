from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Generate skeleton code for a component (placeholder)'

    def add_arguments(self, parser):
        parser.add_argument('name', type=str, help='Name of the component to generate')
        parser.add_argument('--language', type=str, default='python', help='Target language')

    def handle(self, *args, **options):
        name = options['name']
        language = options.get('language', 'python')
        self.stdout.write(self.style.SUCCESS(f'Generating {name} in {language} (no-op placeholder)'))
