"""
git_integration/serializers.py

GitIntegrationSerializer — connect/update/view a project's Git connection.

'project' is writable (this is a flat, top-level ViewSet, not nested under
ProjectViewSet) but scoped in __init__ to the requesting user's accessible
projects, mirroring WorkflowSerializer's pattern, to prevent IDOR.

'access_token' is write-only — it's never echoed back in API responses.
`has_access_token` is a computed boolean so the frontend can show "token
configured" without ever seeing the value.
"""

from django.db import models as db_models
from rest_framework import serializers

from projects.models import Project

from .models import GitIntegration


class GitIntegrationSerializer(serializers.ModelSerializer):
    provider_display = serializers.CharField(source='get_provider_display', read_only=True)
    connected_by_username = serializers.CharField(source='connected_by.username', read_only=True, default=None)
    has_access_token = serializers.SerializerMethodField()
    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none()  # scoped to user in __init__
    )

    class Meta:
        model = GitIntegration
        fields = [
            'id',
            'project',
            'provider',
            'provider_display',
            'repository_url',
            'default_branch',
            'access_token',
            'has_access_token',
            'connected_by',
            'connected_by_username',
            'connected_at',
            'updated_at',
            'last_synced_at',
            'last_sync_status',
            'last_sync_error',
            'sync_data',
        ]
        read_only_fields = [
            'id', 'connected_by', 'connected_by_username', 'connected_at', 'updated_at',
            'last_synced_at', 'last_sync_status', 'last_sync_error', 'sync_data',
        ]
        extra_kwargs = {
            'access_token': {'write_only': True, 'required': False, 'allow_blank': True},
        }

    def __init__(self, *args, **kwargs):
        """Scope 'project' queryset to the requesting user's accessible projects."""
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        if request and hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user
            self.fields['project'].queryset = Project.objects.filter(
                db_models.Q(created_by=user) | db_models.Q(members__user=user)
            ).distinct()

    def get_has_access_token(self, obj) -> bool:
        return bool(obj.access_token)

    def validate_repository_url(self, value):
        value = value.strip()
        if not value.startswith(('http://', 'https://')):
            raise serializers.ValidationError('Repository URL must start with http:// or https://.')
        return value
