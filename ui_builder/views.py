from django.db import models as db_models
from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ComponentBinding, Page, PageComponent
from .serializers import ComponentBindingSerializer, PageComponentSerializer, PageSerializer


class PageViewSet(viewsets.ModelViewSet):
    serializer_class = PageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Page.objects.filter(
            db_models.Q(project__created_by=user) | db_models.Q(project__members__user=user)
        ).distinct()

    def perform_create(self, serializer):
        project = serializer.validated_data.get('project')
        if project:
            user = self.request.user
            has_access = (
                project.created_by == user or
                project.members.filter(user=user).exists()
            )
            if not has_access:
                raise PermissionDenied('You do not have access to this project.')
        serializer.save()


class PageComponentViewSet(viewsets.ModelViewSet):
    serializer_class = PageComponentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return PageComponent.objects.filter(
            db_models.Q(page__project__created_by=user) | db_models.Q(page__project__members__user=user)
        ).distinct()


class ComponentBindingViewSet(viewsets.ModelViewSet):
    serializer_class = ComponentBindingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return ComponentBinding.objects.filter(
            db_models.Q(component__page__project__created_by=user) |
            db_models.Q(component__page__project__members__user=user)
        ).distinct()


class UIBuilderOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'UI Builder',
            'status': 'ready',
            'description': 'Backend endpoint for live UI Builder metadata.',
        })
