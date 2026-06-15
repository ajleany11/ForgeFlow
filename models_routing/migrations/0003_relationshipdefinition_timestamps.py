import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('models_routing', '0002_alter_modeldefinition_options_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='relationshipdefinition',
            name='created_at',
            field=models.DateTimeField(auto_now_add=True, default=django.utils.timezone.now),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='relationshipdefinition',
            name='updated_at',
            field=models.DateTimeField(auto_now=True),
        ),
        migrations.AlterUniqueTogether(
            name='relationshipdefinition',
            unique_together={('from_model', 'to_model', 'relationship_type')},
        ),
        migrations.AlterModelOptions(
            name='relationshipdefinition',
            options={
                'ordering': ['from_model', 'relationship_type'],
                'verbose_name': 'relationship definition',
                'verbose_name_plural': 'relationship definitions',
            },
        ),
    ]
