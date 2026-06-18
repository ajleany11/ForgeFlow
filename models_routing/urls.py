from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import (
    FieldTypesView,
    ModelDefinitionViewSet,
    ModelsRoutingOverviewView,
    RelationshipDefinitionViewSet,
    RouteDefinitionViewSet,
    ValidationView,
)

# Field CRUD is exposed exclusively via ModelDefinitionViewSet's nested
# 'fields' / 'fields/<field_id>' / 'reorder-fields' actions below — there is
# no separate flat fields router.
router = SimpleRouter()
router.register(r'models', ModelDefinitionViewSet, basename='model')
router.register(r'relationships', RelationshipDefinitionViewSet, basename='relationship')
router.register(r'routes', RouteDefinitionViewSet, basename='route')

urlpatterns = [
    path('', ModelsRoutingOverviewView.as_view(), name='models_routing_overview'),
    path('field-types/', FieldTypesView.as_view(), name='field_types'),
    path('validate/', ValidationView.as_view(), name='validate'),
    path('', include(router.urls)),
]
