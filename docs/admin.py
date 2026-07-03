from django.contrib import admin
from .models import DocSection, DocArticle


@admin.register(DocSection)
class DocSectionAdmin(admin.ModelAdmin):
    list_display = ['title', 'slug', 'order']
    prepopulated_fields = {'slug': ('title',)}
    ordering = ['order']


@admin.register(DocArticle)
class DocArticleAdmin(admin.ModelAdmin):
    list_display = ['title', 'section', 'slug', 'order', 'updated_at']
    list_filter = ['section']
    prepopulated_fields = {'slug': ('title',)}
    ordering = ['section__order', 'order']
