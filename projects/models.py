from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class Project(models.Model):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, unique=True)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='created_projects')
    settings = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'project'
        verbose_name_plural = 'projects'

    def __str__(self):
        return self.name


class ProjectMember(models.Model):
    ROLE_CHOICES = [
        ('owner', 'Owner'),
        ('developer', 'Developer'),
        ('reviewer', 'Reviewer'),
    ]
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='project_memberships')
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='members')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='developer')
    notifications_seen_at = models.DateTimeField(null=True, blank=True)
    joined_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'project')
        verbose_name = 'project member'
        verbose_name_plural = 'project members'

    def __str__(self):
        return f"{self.user.username} - {self.project.name} ({self.role})"


class ProjectInvitation(models.Model):
    """
    A pending invite to join a project. Inviting a user no longer creates a
    ProjectMember directly — it creates one of these, which the invited user
    must accept (via /invitations/{id}/respond/) before membership is granted.
    """
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('declined', 'Declined'),
    ]

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='invitations')
    invited_user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='project_invitations')
    invited_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='sent_invitations')
    role = models.CharField(max_length=20, choices=ProjectMember.ROLE_CHOICES, default='developer')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ('project', 'invited_user')
        ordering = ['-created_at']
        verbose_name = 'project invitation'
        verbose_name_plural = 'project invitations'

    def __str__(self):
        return f"{self.invited_user.username} -> {self.project.name} ({self.status})"


class Activity(models.Model):
    ACTIVITY_TYPES = [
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
    ]

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='activities')
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='activities')
    activity_type = models.CharField(max_length=20, choices=ACTIVITY_TYPES, default='other')
    description = models.TextField()
    object_type = models.CharField(max_length=32, blank=True, default='')
    object_id = models.CharField(max_length=64, blank=True, default='')
    target_name = models.CharField(max_length=255, blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'activity'
        verbose_name_plural = 'activities'

    def save(self, *args, **kwargs):
        """Persist an in-app notification for each current project member."""
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new:
            Notification.objects.bulk_create([
                Notification(project=self.project, user_id=user_id, activity=self, message=self.description)
                for user_id in ProjectMember.objects.filter(project=self.project).values_list('user_id', flat=True)
            ])

    def __str__(self):
        return f"{self.user.username if self.user else 'Unknown'} - {self.activity_type} on {self.project.name}"


class Notification(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='notifications')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='forgeflow_notifications')
    activity = models.ForeignKey(Activity, on_delete=models.CASCADE, related_name='notifications')
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['project', 'user', 'read_at'])]


class Task(models.Model):
    STATUS_CHOICES = [
        ('todo', 'To Do'),
        ('in_progress', 'In Progress'),
        ('in_review', 'In Review'),
        ('done', 'Done'),
    ]

    PRIORITY_CHOICES = [
        ('high', 'High'),
        ('medium', 'Medium'),
        ('low', 'Low'),
    ]

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='tasks')
    owner = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    sprint = models.ForeignKey('Sprint', on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    timeline_event = models.ForeignKey('TimelineEvent', on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    milestone = models.ForeignKey('Milestone', on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='todo')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='medium')
    estimate = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    labels = models.JSONField(default=list, blank=True)
    due_date = models.DateField(null=True, blank=True)
    position = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'task'
        verbose_name_plural = 'tasks'

    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"


class Milestone(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='milestones')
    title = models.CharField(max_length=200)
    date = models.DateField()
    percent = models.PositiveIntegerField(default=0)
    tone = models.CharField(max_length=20, default='#6a45d8')
    completed = models.BooleanField(default=False)

    class Meta:
        ordering = ['date']
        verbose_name = 'milestone'
        verbose_name_plural = 'milestones'

    def __str__(self):
        return self.title


class Sprint(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='sprints')
    name = models.CharField(max_length=200)
    start_date = models.DateField()
    end_date = models.DateField()
    progress = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-start_date']
        verbose_name = 'sprint'
        verbose_name_plural = 'sprints'

    def __str__(self):
        return self.name


class TimelineEvent(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='timeline_rows')
    label = models.CharField(max_length=200)
    start_date = models.DateField()
    end_date = models.DateField()
    color = models.CharField(max_length=20, default='#55b95e')

    class Meta:
        ordering = ['start_date']
        verbose_name = 'timeline event'
        verbose_name_plural = 'timeline events'

    def __str__(self):
        return self.label


class GraphChange(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='graph_changes')
    title = models.CharField(max_length=200)
    author_name = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
    tone = models.CharField(max_length=20, default='#6a45d8')

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'graph change'
        verbose_name_plural = 'graph changes'

    def __str__(self):
        return self.title
