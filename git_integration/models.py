from django.db import models


class GitIntegration(models.Model):
    """A project's connection to an external Git repository.

    One-to-one with Project: a project can be connected to exactly one
    repository at a time. `sync_data` caches the most recent live metadata
    fetched from the provider's API (repo info + latest commit on
    `default_branch`); it's refreshed by the `sync` action, not on every read.
    """

    PROVIDER_CHOICES = [
        ('github', 'GitHub'),
        ('gitlab', 'GitLab'),
        ('bitbucket', 'Bitbucket'),
        ('other', 'Other'),
    ]

    SYNC_STATUS_CHOICES = [
        ('success', 'Success'),
        ('error', 'Error'),
    ]

    project = models.OneToOneField('projects.Project', on_delete=models.CASCADE, related_name='git_integration')
    provider = models.CharField(max_length=20, choices=PROVIDER_CHOICES, default='github')
    repository_url = models.URLField()
    default_branch = models.CharField(max_length=100, default='main')
    access_token = models.CharField(max_length=255, blank=True)

    connected_by = models.ForeignKey(
        'accounts.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='git_integrations',
    )
    connected_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_sync_status = models.CharField(max_length=20, choices=SYNC_STATUS_CHOICES, blank=True)
    last_sync_error = models.TextField(blank=True)
    sync_data = models.JSONField(default=dict, blank=True)

    class Meta:
        verbose_name = 'git integration'
        verbose_name_plural = 'git integrations'
        ordering = ['project']

    def __str__(self):
        return f'{self.project}: {self.repository_url}'
