from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import APIDesignerOverviewView, APIDesignerViewSet

router = DefaultRouter()
router.register(r'', APIDesignerViewSet, basename='api-designer')

urlpatterns = [
    path('', APIDesignerOverviewView.as_view(), name='api_designer_overview'),
    path('metadata/', APIDesignerOverviewView.as_view(), name='api_designer_metadata'),
    path('', include(router.urls)),
]
