from rest_framework import permissions, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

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


class UIBuilderOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'UI Builder',
            'status': 'ready',
            'description': 'Backend endpoint for live UI Builder metadata.',
        })
