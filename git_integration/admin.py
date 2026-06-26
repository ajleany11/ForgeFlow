from django.contrib import admin

from .models import GitIntegration


@admin.register(GitIntegration)
class GitIntegrationAdmin(admin.ModelAdmin):
    list_display = ('project', 'provider', 'repository_url', 'last_sync_status', 'last_synced_at')
    list_filter = ('provider', 'last_sync_status')
    search_fields = ('repository_url',)
    readonly_fields = ('connected_at', 'updated_at', 'last_synced_at', 'sync_data')
