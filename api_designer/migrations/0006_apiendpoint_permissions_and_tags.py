from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('api_designer', '0005_apischema_created_by')]

    operations = [
        migrations.AddField(
            model_name='apiendpoint', name='permission_requirement',
            field=models.CharField(blank=True, default='IsAuthenticated', max_length=120),
        ),
        migrations.AddField(
            model_name='apiendpoint', name='tags', field=models.JSONField(blank=True, default=list),
        ),
    ]
