from django.contrib import admin

from .models import (
    Activity,
    GraphChange,
    Milestone,
    Project,
    ProjectInvitation,
    ProjectMember,
    Sprint,
    Task,
    TimelineEvent,
)


admin.site.register(Project)
admin.site.register(ProjectMember)
admin.site.register(ProjectInvitation)
admin.site.register(Activity)
admin.site.register(Task)
admin.site.register(Milestone)
admin.site.register(Sprint)
admin.site.register(TimelineEvent)
admin.site.register(GraphChange)
