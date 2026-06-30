from django.db import migrations, models


TARGET_FIELDS = (
    ('task_id', 'task', 'task_title'),
    ('sprint_id', 'sprint', 'sprint_name'),
    ('milestone_id', 'milestone', 'milestone_title'),
    ('discussion_thread_id', 'discussion', ''),
)


def backfill_activity_targets(apps, schema_editor):
    Activity = apps.get_model('projects', 'Activity')
    for activity in Activity.objects.iterator():
        metadata = activity.metadata or {}
        for id_key, object_type, name_key in TARGET_FIELDS:
            object_id = metadata.get(id_key)
            if object_id is None:
                continue
            activity.object_type = object_type
            activity.object_id = str(object_id)
            activity.target_name = str(metadata.get(name_key) or '') if name_key else ''
            activity.save(update_fields=['object_type', 'object_id', 'target_name'])
            break


class Migration(migrations.Migration):

    dependencies = [
        ('projects', '0006_projectmember_notifications_seen_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='activity',
            name='object_id',
            field=models.CharField(blank=True, default='', max_length=64),
        ),
        migrations.AddField(
            model_name='activity',
            name='object_type',
            field=models.CharField(blank=True, default='', max_length=32),
        ),
        migrations.AddField(
            model_name='activity',
            name='target_name',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.AlterField(
            model_name='activity',
            name='activity_type',
            field=models.CharField(
                choices=[
                    ('created', 'Created'),
                    ('updated', 'Updated'),
                    ('deleted', 'Deleted'),
                    ('moved', 'Moved'),
                    ('commented', 'Commented'),
                    ('assigned', 'Assigned'),
                    ('completed', 'Completed'),
                    ('generated', 'Generated'),
                    ('exported', 'Exported'),
                    ('permission_changed', 'Permission Changed'),
                    ('member_added', 'Member Added'),
                    ('member_removed', 'Member Removed'),
                    ('other', 'Other'),
                ],
                default='other',
                max_length=20,
            ),
        ),
        migrations.RunPython(backfill_activity_targets, migrations.RunPython.noop),
    ]
