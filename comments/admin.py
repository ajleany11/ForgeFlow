from django.contrib import admin

from .models import Comment, DiscussionThread

admin.site.register(Comment)
admin.site.register(DiscussionThread)
