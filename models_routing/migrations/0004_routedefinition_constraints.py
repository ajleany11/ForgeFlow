from django.db import migrations


def deduplicate_routes(apps, schema_editor):
    """Keep the most recently created route for each (model, url_pattern) pair."""
    RouteDefinition = apps.get_model('models_routing', 'RouteDefinition')
    seen = set()
    for route in RouteDefinition.objects.order_by('model_id', 'url_pattern', '-id'):
        key = (route.model_id, route.url_pattern)
        if key in seen:
            route.delete()
        else:
            seen.add(key)


class Migration(migrations.Migration):

    dependencies = [
        ('models_routing', '0003_relationshipdefinition_timestamps'),
    ]

    operations = [
        migrations.RunPython(deduplicate_routes, migrations.RunPython.noop),
        migrations.AlterUniqueTogether(
            name='routedefinition',
            unique_together={('model', 'url_pattern')},
        ),
        migrations.AlterModelOptions(
            name='routedefinition',
            options={
                'ordering': ['model', 'url_pattern'],
                'verbose_name': 'route definition',
                'verbose_name_plural': 'route definitions',
            },
        ),
    ]
