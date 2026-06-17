from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import ArchitectureView, CanvasStateViewSet, ERDDataView

router = SimpleRouter()
router.register(r'canvases', CanvasStateViewSet, basename='canvas')

urlpatterns = [
    path('', ArchitectureView.as_view(), name='architecture'),
    path('erd/', ERDDataView.as_view(), name='erd_data'),
    path('', include(router.urls)),
]
