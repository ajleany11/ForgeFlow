"""
git_integration/views.py

GitIntegrationViewSet — connect, view, update, disconnect, and sync a
project's Git repository connection.

Standard endpoints
-------------------
GET    /api/git-integration/?project=<id>   — list (0 or 1 items; one-to-one with project)
POST   /api/git-integration/                — connect a repo to a project
GET    /api/git-integration/{id}/           — retrieve
PATCH  /api/git-integration/{id}/           — update connection settings
DELETE /api/git-integration/{id}/           — disconnect

Sub-action
----------
POST /api/git-integration/{id}/sync/
  Fetches live repo metadata + latest commit from the provider's API
  (GitHub only, today) and stores it in `sync_data`. Returns the updated
  record either way — check `last_sync_status` for 'success' vs 'error'.

Security
--------
get_queryset() scopes to projects the user created or is a member of.
perform_create/perform_update/perform_destroy enforce reviewer-read-only
via assert_project_write_access. The `sync` action requires write access
too, since it persists fetched data onto the project's record.
"""

from django.db import models as db_models
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from projects.permissions import assert_project_write_access, has_project_access

from .models import GitIntegration
from .serializers import GitIntegrationSerializer
from .services import GitSyncError, sync_github_repository


class GitIntegrationViewSet(viewsets.ModelViewSet):
    serializer_class = GitIntegrationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = GitIntegration.objects.select_related('project', 'connected_by').filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).distinct()

        project_id = self.request.query_params.get('project')
        if project_id:
            qs = qs.filter(project_id=project_id)
        return qs

    def perform_create(self, serializer):
        """Validate project access, enforce one-integration-per-project, and stamp the connecting user."""
        project = serializer.validated_data.get('project')
        if not has_project_access(project, self.request.user):
            raise PermissionDenied('You do not have access to this project.')
        assert_project_write_access(project, self.request.user)

        if GitIntegration.objects.filter(project=project).exists():
            raise ValidationError({'project': 'This project is already connected to a Git repository.'})

        serializer.save(connected_by=self.request.user)

    def perform_update(self, serializer):
        """Reviewers may not edit connection settings."""
        assert_project_write_access(serializer.instance.project, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        """Reviewers may not disconnect a repository."""
        assert_project_write_access(instance.project, self.request.user)
        instance.delete()

    @action(detail=True, methods=['post'], url_path='sync')
    def sync(self, request, pk=None):
        """
        POST /api/git-integration/{id}/sync/

        Fetches live data from the provider's API and stores it on the
        integration. Always returns 200/502 with the updated record — never
        leaves the integration in a stale state, even on failure, so the
        frontend can show exactly when the last sync attempt happened and why
        it failed.
        """
        integration = self.get_object()
        assert_project_write_access(integration.project, request.user)

        try:
            sync_data = sync_github_repository(integration)
        except GitSyncError as exc:
            integration.last_sync_status = 'error'
            integration.last_sync_error = str(exc)
            integration.last_synced_at = timezone.now()
            integration.save(update_fields=['last_sync_status', 'last_sync_error', 'last_synced_at'])
            return Response(GitIntegrationSerializer(integration, context={'request': request}).data,
                             status=status.HTTP_502_BAD_GATEWAY)

        integration.sync_data = sync_data
        integration.last_sync_status = 'success'
        integration.last_sync_error = ''
        integration.last_synced_at = timezone.now()
        integration.save(update_fields=['sync_data', 'last_sync_status', 'last_sync_error', 'last_synced_at'])
        return Response(GitIntegrationSerializer(integration, context={'request': request}).data)
