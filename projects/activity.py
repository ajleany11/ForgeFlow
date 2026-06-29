from .models import Activity


def log_project_activity(project, user, activity_type, description, metadata=None):
    """Create one project activity entry with a consistent payload shape."""
    return Activity.objects.create(
        project=project,
        user=user,
        activity_type=activity_type,
        description=description,
        metadata=metadata or {},
    )
