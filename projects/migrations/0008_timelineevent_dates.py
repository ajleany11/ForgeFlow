import datetime
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('projects', '0007_activity_audit_fields'),
    ]

    operations = [
        # Add new date fields (nullable so existing rows don't error)
        migrations.AddField(
            model_name='timelineevent',
            name='start_date',
            field=models.DateField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='timelineevent',
            name='end_date',
            field=models.DateField(null=True, blank=True),
        ),
        # Back-fill: existing rows get today as placeholder dates
        migrations.RunSQL(
            sql="""
                UPDATE projects_timelineevent
                SET start_date = date('now'),
                    end_date   = date('now', '+14 days')
                WHERE start_date IS NULL;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
        # Make the fields required now that all rows have values
        migrations.AlterField(
            model_name='timelineevent',
            name='start_date',
            field=models.DateField(),
        ),
        migrations.AlterField(
            model_name='timelineevent',
            name='end_date',
            field=models.DateField(),
        ),
        # Remove the old percentage fields
        migrations.RemoveField(model_name='timelineevent', name='start'),
        migrations.RemoveField(model_name='timelineevent', name='width'),
        # Update ordering
        migrations.AlterModelOptions(
            name='timelineevent',
            options={'ordering': ['start_date'], 'verbose_name': 'timeline event', 'verbose_name_plural': 'timeline events'},
        ),
    ]
