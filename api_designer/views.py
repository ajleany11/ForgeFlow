from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from .serializers import DRFPreviewSerializer

from .serializers import DRFPreviewSerializer


class APIDesignerViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['post'], url_path='preview')
    def preview(self, request):
        serializer = DRFPreviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        serializer_name = serializer.build_serializer_name()
        viewset_name = serializer.build_viewset_name()
        router_prefix = serializer.build_router_prefix()
        router_basename = serializer.build_router_basename()

        field_lines = serializer.get_field_lines()

        serializer_code = '\n'.join([
            'from rest_framework import serializers',
            '',
            f'class {serializer_name}(serializers.Serializer):',
            *field_lines,
        ])

        viewset_code = '\n'.join([
            'from rest_framework import viewsets',
            f'from .serializers import {serializer_name}',
            '',
            f'class {viewset_name}(viewsets.ModelViewSet):',
            f'    serializer_class = {serializer_name}',
            '    queryset = []  # Replace with your queryset',
        ])

        router_code = '\n'.join([
            'from rest_framework.routers import DefaultRouter',
            f'from .views import {viewset_name}',
            '',
            'router = DefaultRouter()',
            f"router.register(r'{router_prefix}', {viewset_name}, basename='{router_basename}')",
            '',
            'urlpatterns = router.urls',
        ])

        return Response({
            'serializer': serializer_code,
            'viewset': viewset_code,
            'router': router_code,
        }, status=status.HTTP_200_OK)


class APIDesignerOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['post'], url_path='preview')
    def preview(self, request):
        serializer = DRFPreviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        serializer_name = serializer.build_serializer_name()
        viewset_name = serializer.build_viewset_name()
        router_prefix = serializer.build_router_prefix()
        router_basename = serializer.build_router_basename()

        field_lines = serializer.get_field_lines()

        serializer_code = '\n'.join([
            'from rest_framework import serializers',
            '',
            f'class {serializer_name}(serializers.Serializer):',
            *field_lines,
        ])

        viewset_code = '\n'.join([
            'from rest_framework import viewsets',
            f'from .serializers import {serializer_name}',
            '',
            f'class {viewset_name}(viewsets.ModelViewSet):',
            f'    serializer_class = {serializer_name}',
            '    queryset = []  # Replace with your queryset',
        ])

        router_code = '\n'.join([
            'from rest_framework.routers import DefaultRouter',
            f'from .views import {viewset_name}',
            '',
            'router = DefaultRouter()',
            f"router.register(r'{router_prefix}', {viewset_name}, basename='{router_basename}')",
            '',
            'urlpatterns = router.urls',
        ])

        return Response({
            'page': 'API Designer',
            'status': 'ready',
            'description': 'Backend endpoint for live API Designer metadata.',
        })
