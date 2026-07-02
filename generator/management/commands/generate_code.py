from django.core.management.base import BaseCommand
from generator.codegen import generate_named_preview


class Command(BaseCommand):
    help = 'Print a syntactically valid generated component preview'

    def add_arguments(self, parser):
        parser.add_argument('name', type=str, help='Name of the component to generate')
        parser.add_argument('--language', type=str, default='python', help='Target language')

    def handle(self, *args, **options):
        name = options['name']
        language = options.get('language', 'python')
        self.stdout.write(generate_named_preview(name, language))
