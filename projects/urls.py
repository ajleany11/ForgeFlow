from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import DashboardMetricsView, ProjectViewSet

router = DefaultRouter()
router.register(r'projects', ProjectViewSet, basename='project')

urlpatterns = [
    path('', include(router.urls)),
    path('projects/metrics/', DashboardMetricsView.as_view(), name='dashboard_metrics'),
]
