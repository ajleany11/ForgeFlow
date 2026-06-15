from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('models_routing', '0003_relationshipdefinition_timestamps'),
    ]

    operations = [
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
