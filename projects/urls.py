from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import DashboardMetricsView, InvitationRespondView, MyInvitationsView, ProjectViewSet

router = DefaultRouter()
router.register(r'projects', ProjectViewSet, basename='project')

urlpatterns = [
    path('projects/metrics/', DashboardMetricsView.as_view(), name='dashboard_metrics'),
    path('invitations/', MyInvitationsView.as_view(), name='my_invitations'),
    path('invitations/<int:invitation_id>/respond/', InvitationRespondView.as_view(), name='invitation_respond'),
    path('', include(router.urls)),
]