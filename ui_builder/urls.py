from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import ComponentBindingViewSet, PageComponentViewSet, PageViewSet

router = DefaultRouter()
router.register(r'pages', PageViewSet, basename='page')
router.register(r'components', PageComponentViewSet, basename='pagecomponent')
router.register(r'bindings', ComponentBindingViewSet, basename='componentbinding')

urlpatterns = [
    path('', include(router.urls)),
]
