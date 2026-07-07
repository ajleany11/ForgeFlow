from django.db import migrations, models


def backfill_roots(apps, schema_editor):
    GeneratedFile = apps.get_model('generator', 'GeneratedFile')
    GeneratedFile.objects.filter(category__in=['frontend_api', 'frontend_component']).update(root='frontend')


class Migration(migrations.Migration):
    dependencies = [('generator', '0002_alter_generatedfile_category')]

    operations = [
        migrations.AddField(
            model_name='generatedfile',
            name='root',
            field=models.CharField(
                choices=[('backend', 'Backend'), ('frontend', 'Frontend'), ('docs', 'Documentation')],
                default='backend',
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name='generatedfile',
            name='category',
            field=models.CharField(
                choices=[
                    ('models', 'Models'), ('serializers', 'Serializers'), ('views', 'Views'),
                    ('urls', 'URLs'), ('admin', 'Admin'), ('tests', 'Tests'),
                    ('frontend_api', 'Frontend API Client'), ('frontend_component', 'Frontend Component'),
                    ('backend_scaffold', 'Backend Scaffold'), ('frontend_scaffold', 'Frontend Scaffold'),
                    ('frontend_page', 'Frontend Page'), ('workflow', 'Workflow Stub'),
                    ('configuration', 'Configuration'), ('documentation', 'Documentation'),
                ],
                max_length=30,
            ),
        ),
        migrations.RunPython(backfill_roots, migrations.RunPython.noop),
        migrations.AlterUniqueTogether(
            name='generatedfile',
            unique_together={('project', 'root', 'path')},
        ),
        migrations.AlterModelOptions(
            name='generatedfile',
            options={
                'ordering': ['project', 'root', 'app_label', 'category', 'path'],
                'verbose_name': 'generated file',
                'verbose_name_plural': 'generated files',
            },
        ),
    ]
