from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import WorkflowValidateView, WorkflowViewSet, WorkflowsOverviewView

router = DefaultRouter()
router.register(r'', WorkflowViewSet, basename='workflow')

urlpatterns = [
    path('', WorkflowsOverviewView.as_view(), name='workflows_overview'),
    path('metadata/', WorkflowsOverviewView.as_view(), name='workflows_metadata'),
    path('validate/', WorkflowValidateView.as_view(), name='workflow_validate'),
    path('', include(router.urls)),
]
