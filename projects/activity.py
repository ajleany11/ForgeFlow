from .models import Activity


def log_project_activity(
    project,
    user,
    activity_type,
    description,
    metadata=None,
    *,
    object_type='',
    object_id=None,
    target_name='',
):
    """Create one project activity entry with a consistent payload shape."""
    activity = Activity.objects.create(
        project=project,
        user=user,
        activity_type=activity_type,
        description=description,
        object_type=object_type,
        object_id='' if object_id is None else str(object_id),
        target_name=target_name,
        metadata=metadata or {},
    )
    return activity
