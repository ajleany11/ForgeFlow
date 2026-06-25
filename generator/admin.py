from django.contrib import admin

from .models import GeneratedFile


@admin.register(GeneratedFile)
class GeneratedFileAdmin(admin.ModelAdmin):
    list_display = ('project', 'app_label', 'category', 'path', 'updated_at')
    list_filter = ('category', 'app_label')
    search_fields = ('path', 'app_label')
