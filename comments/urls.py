from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import CommentEntityTypesView, CommentViewSet

router = SimpleRouter()
router.register(r'', CommentViewSet, basename='comment')

urlpatterns = [
    path('entity-types/', CommentEntityTypesView.as_view(), name='comment_entity_types'),
    path('', include(router.urls)),
]
