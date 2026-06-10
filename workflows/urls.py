from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import WorkflowValidateView, WorkflowViewSet

router = DefaultRouter()
router.register(r'', WorkflowViewSet, basename='workflow')

urlpatterns = [
    path('validate/', WorkflowValidateView.as_view(), name='workflow_validate'),
    path('', include(router.urls)),
]
