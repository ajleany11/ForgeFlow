from django.urls import include, path
from rest_framework_nested import routers

from .views import (
    FieldDefinitionViewSet,
    FieldTypesView,
    ModelDefinitionViewSet,
    ModelsRoutingOverviewView,
    RelationshipDefinitionViewSet,
    RouteDefinitionViewSet,
    ValidationView,
)

router = routers.SimpleRouter()
router.register(r'models', ModelDefinitionViewSet, basename='model')
router.register(r'relationships', RelationshipDefinitionViewSet, basename='relationship')
router.register(r'routes', RouteDefinitionViewSet, basename='route')

# Nested routes for fields under models
models_router = routers.NestedSimpleRouter(router, 'models', lookup='model')
models_router.register(r'fields', FieldDefinitionViewSet, basename='model-fields')

urlpatterns = [
    path('', ModelsRoutingOverviewView.as_view(), name='models_routing_overview'),
    path('field-types/', FieldTypesView.as_view(), name='field_types'),
    path('validate/', ValidationView.as_view(), name='validate'),
    path('', include(router.urls)),
    path('', include(models_router.urls)),
]
