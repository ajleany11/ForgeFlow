from django.db import models as db_models
from rest_framework import permissions, viewsets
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
