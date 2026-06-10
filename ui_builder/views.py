from rest_framework import permissions, viewsets

from .models import ComponentBinding, Page, PageComponent
from .serializers import ComponentBindingSerializer, PageComponentSerializer, PageSerializer


class PageViewSet(viewsets.ModelViewSet):
    queryset = Page.objects.all()
    serializer_class = PageSerializer
    permission_classes = [permissions.IsAuthenticated]


class PageComponentViewSet(viewsets.ModelViewSet):
    queryset = PageComponent.objects.all()
    serializer_class = PageComponentSerializer
    permission_classes = [permissions.IsAuthenticated]


class ComponentBindingViewSet(viewsets.ModelViewSet):
    queryset = ComponentBinding.objects.all()
    serializer_class = ComponentBindingSerializer
    permission_classes = [permissions.IsAuthenticated]
