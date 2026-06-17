from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import ComponentBindingViewSet, PageComponentViewSet, PageViewSet, UIBuilderOverviewView

router = SimpleRouter()
router.register(r'pages', PageViewSet, basename='page')
router.register(r'components', PageComponentViewSet, basename='pagecomponent')
router.register(r'bindings', ComponentBindingViewSet, basename='componentbinding')

urlpatterns = [
    path('', UIBuilderOverviewView.as_view(), name='ui_builder_overview'),
    path('', include(router.urls)),
]
