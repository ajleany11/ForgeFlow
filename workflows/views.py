from rest_framework import permissions, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Workflow
from .serializers import WorkflowGraphSerializer


class WorkflowViewSet(viewsets.ModelViewSet):
    queryset = Workflow.objects.all()
    serializer_class = WorkflowGraphSerializer
    permission_classes = [permissions.IsAuthenticated]


class WorkflowsOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Workflows',
            'status': 'ready',
            'description': 'Backend endpoint for live Workflows metadata.',
        })


class WorkflowValidateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = WorkflowGraphSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response({
            'valid': True,
            'workflow': serializer.validated_data,
        })
