"""
workflows/urls.py

URL configuration for the Workflows app (mounted at /api/workflows/).

Router registrations
--------------------
  r''              → WorkflowViewSet  (list/detail + nested node/edge actions)
  r'nodes'         → WorkflowNodeViewSet  (flat node CRUD)
  r'edges'         → WorkflowEdgeViewSet  (flat edge CRUD)

All three ViewSets use lookup_value_regex = r'\\d+', which ensures that the
URL segments 'nodes' and 'edges' do not accidentally match the {pk} slot of
the WorkflowViewSet detail route.

Named URL patterns
------------------
  workflows_overview — GET  /api/workflows/overview/
  workflow_validate  — POST /api/workflows/validate/

Workflow-instance actions (via WorkflowViewSet @action)
-------------------------------------------------------
  POST /api/workflows/{id}/validate/  — structural analysis of a saved workflow
  POST /api/workflows/{id}/simulate/  — BFS execution simulation of a saved workflow
"""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    WorkflowEdgeViewSet,
    WorkflowNodeViewSet,
    WorkflowValidateView,
    WorkflowViewSet,
    WorkflowsOverviewView,
)

router = DefaultRouter()
router.register(r'', WorkflowViewSet, basename='workflow')
router.register(r'nodes', WorkflowNodeViewSet, basename='workflow-node')
router.register(r'edges', WorkflowEdgeViewSet, basename='workflow-edge')

urlpatterns = [
    # Specific named views are listed first so they take precedence over the
    # router's catch-all patterns.
    path('overview/', WorkflowsOverviewView.as_view(), name='workflows_overview'),
    path('validate/', WorkflowValidateView.as_view(), name='workflow_validate'),
    path('', include(router.urls)),
]
