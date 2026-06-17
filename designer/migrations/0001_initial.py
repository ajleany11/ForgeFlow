import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('projects', '0002_graphchange_milestone_sprint_task_timelineevent'),
    ]

    operations = [
        migrations.CreateModel(
            name='CanvasState',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(default='Untitled Canvas', max_length=200)),
                ('canvas_type', models.CharField(
                    choices=[('erd', 'Entity Relationship Diagram'), ('architecture', 'Architecture')],
                    default='erd',
                    max_length=20,
                )),
                ('nodes', models.JSONField(blank=True, default=list)),
                ('edges', models.JSONField(blank=True, default=list)),
                ('viewport', models.JSONField(blank=True, default=dict)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('project', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='canvases',
                    to='projects.project',
                )),
            ],
            options={
                'verbose_name': 'canvas state',
                'verbose_name_plural': 'canvas states',
                'ordering': ['project', 'canvas_type', 'name'],
            },
        ),
        migrations.AlterUniqueTogether(
            name='canvasstate',
            unique_together={('project', 'name')},
        ),
    ]
