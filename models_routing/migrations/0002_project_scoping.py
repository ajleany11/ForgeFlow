import django.db.models.deletion
from django.db import migrations, models


def assign_default_projects(apps, schema_editor):
    Project = apps.get_model('projects', 'Project')
    ModelDefinition = apps.get_model('models_routing', 'ModelDefinition')
    RouteDefinition = apps.get_model('models_routing', 'RouteDefinition')

    project, _ = Project.objects.get_or_create(
        slug='default-project',
        defaults={'name': 'Default Project'},
    )

    ModelDefinition.objects.filter(project__isnull=True).update(project=project)

    for route in RouteDefinition.objects.filter(project__isnull=True).select_related('model'):
        route.project = route.model.project if route.model and route.model.project_id else project
        route.save(update_fields=['project'])


class Migration(migrations.Migration):

    dependencies = [
        ('projects', '0001_initial'),
        ('models_routing', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='modeldefinition',
            name='project',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='models',
                to='projects.project',
            ),
        ),
        migrations.AddField(
            model_name='routedefinition',
            name='project',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='routes',
                to='projects.project',
            ),
        ),
        migrations.RunPython(assign_default_projects, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='modeldefinition',
            name='project',
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name='models',
                to='projects.project',
            ),
        ),
        migrations.AlterUniqueTogether(
            name='modeldefinition',
            unique_together={('name', 'project')},
        ),
        migrations.AlterModelOptions(
            name='modeldefinition',
            options={
                'ordering': ['project', 'app_label', 'name'],
                'verbose_name': 'model definition',
                'verbose_name_plural': 'model definitions',
            },
        ),
    ]
