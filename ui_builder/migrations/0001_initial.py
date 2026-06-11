import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('projects', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='Page',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=255)),
                ('slug', models.SlugField(max_length=255, unique=True)),
                ('description', models.TextField(blank=True)),
                ('status', models.CharField(choices=[('draft', 'Draft'), ('published', 'Published'), ('archived', 'Archived')], default='draft', max_length=20)),
                ('metadata', models.JSONField(blank=True, default=dict)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='pages', to='projects.project')),
            ],
            options={
                'ordering': ['name'],
            },
        ),
        migrations.CreateModel(
            name='PageComponent',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('component_id', models.CharField(max_length=255)),
                ('component_type', models.CharField(choices=[('container', 'Container'), ('table', 'Table'), ('form', 'Form'), ('card', 'Card'), ('button', 'Button'), ('input', 'Input'), ('select', 'Select'), ('checkbox', 'Checkbox'), ('radio', 'Radio'), ('image', 'Image'), ('text', 'Text'), ('chart', 'Chart'), ('tabs', 'Tabs')], max_length=50)),
                ('label', models.CharField(blank=True, max_length=255)),
                ('config', models.JSONField(blank=True, default=dict)),
                ('order', models.PositiveIntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('page', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='components', to='ui_builder.page')),
                ('parent', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='children', to='ui_builder.pagecomponent')),
            ],
            options={
                'ordering': ['page', 'order'],
                'unique_together': {('page', 'component_id')},
            },
        ),
        migrations.CreateModel(
            name='ComponentBinding',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('binding_type', models.CharField(choices=[('field', 'Field'), ('action', 'Action'), ('state', 'State'), ('route', 'Route'), ('context', 'Context')], max_length=50)),
                ('source', models.CharField(max_length=255)),
                ('property_name', models.CharField(max_length=255)),
                ('settings', models.JSONField(blank=True, default=dict)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('component', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='bindings', to='ui_builder.pagecomponent')),
            ],
            options={
                'ordering': ['component', 'binding_type'],
            },
        ),
    ]
