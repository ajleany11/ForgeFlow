from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('projects', '0010_task_milestone')]

    operations = [
        migrations.CreateModel(
            name='Notification',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('message', models.TextField()), ('created_at', models.DateTimeField(auto_now_add=True)), ('read_at', models.DateTimeField(blank=True, null=True)),
                ('activity', models.ForeignKey(on_delete=models.deletion.CASCADE, related_name='notifications', to='projects.activity')),
                ('project', models.ForeignKey(on_delete=models.deletion.CASCADE, related_name='notifications', to='projects.project')),
                ('user', models.ForeignKey(on_delete=models.deletion.CASCADE, related_name='forgeflow_notifications', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['-created_at']},
        ),
        migrations.AddIndex(model_name='notification', index=models.Index(fields=['project', 'user', 'read_at'], name='projects_no_project_73ecd8_idx')),
    ]
