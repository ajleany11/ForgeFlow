from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import GeneratorViewSet

router = DefaultRouter()
router.register(r'', GeneratorViewSet, basename='generator')

urlpatterns = [
    path('', include(router.urls)),
]
