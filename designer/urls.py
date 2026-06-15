from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import ArchitectureView, CanvasStateViewSet

router = SimpleRouter()
router.register(r'canvases', CanvasStateViewSet, basename='canvas')

urlpatterns = [
    path('', ArchitectureView.as_view(), name='architecture'),
    path('', include(router.urls)),
]
