from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('ui_builder', '0001_initial')]

    operations = [
        migrations.AlterField(
            model_name='pagecomponent', name='component_type',
            field=models.CharField(choices=[('container', 'Container'), ('row', 'Row'), ('column', 'Column'), ('table', 'Table'), ('form', 'Form'), ('card', 'Card'), ('button', 'Button'), ('input', 'Input'), ('select', 'Select'), ('checkbox', 'Checkbox'), ('radio', 'Radio'), ('image', 'Image'), ('text', 'Text'), ('chart', 'Chart'), ('tabs', 'Tabs'), ('modal', 'Modal')], max_length=50),
        ),
    ]
