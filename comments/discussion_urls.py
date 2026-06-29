from django.urls import path

from .views import (
    DiscussionCommentListCreateView,
    DiscussionThreadDetailView,
    DiscussionThreadListCreateView,
)

urlpatterns = [
    path('', DiscussionThreadListCreateView.as_view(), name='discussion_list_create'),
    path('<int:thread_id>/', DiscussionThreadDetailView.as_view(), name='discussion_detail'),
    path(
        '<int:thread_id>/comments/',
        DiscussionCommentListCreateView.as_view(),
        name='discussion_comments',
    ),
]
