from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import APIDesignerOverviewView, APIDesignerViewSet

router = DefaultRouter()
router.register(r'', APIDesignerViewSet, basename='api-designer')

urlpatterns = [
    path('metadata/', APIDesignerOverviewView.as_view(), name='api_designer_metadata'),
    path('', include(router.urls)),
]
