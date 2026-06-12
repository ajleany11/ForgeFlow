from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Project, ProjectMember, Task

User = get_user_model()


class ProjectSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Project
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'created_by',
            'created_by_username',
            'settings',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'created_by',
            'created_by_username',
            'created_at',
            'updated_at',
        ]


class ProjectMemberSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    full_name = serializers.CharField(source='user.get_full_name', read_only=True)
    initials = serializers.SerializerMethodField()
    color = serializers.SerializerMethodField()
    
    class Meta:
        model = ProjectMember
        fields = [
            'id',
            'user',
            'username',
            'email',
            'full_name',
            'initials',
            'color',
            'project',
            'role',
            'joined_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'joined_at', 'updated_at']
    
    def get_initials(self, obj):
        full_name = obj.user.get_full_name()
        if full_name:
            parts = full_name.split()
            if len(parts) >= 2:
                return (parts[0][0] + parts[1][0]).upper()
            return full_name[:2].upper()
        return obj.user.username[:2].upper()
    
    def get_color(self, obj):
        from .views import get_color_for_value
        value = obj.user.get_full_name() or obj.user.username
        return get_color_for_value(value)


class TaskSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source='owner.username', read_only=True)
    owner_full_name = serializers.CharField(source='owner.get_full_name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    priority_display = serializers.CharField(source='get_priority_display', read_only=True)
    
    class Meta:
        model = Task
        fields = [
            'id',
            'project',
            'owner',
            'owner_name',
            'owner_full_name',
            'title',
            'description',
            'status',
            'status_display',
            'priority',
            'priority_display',
            'due_date',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']