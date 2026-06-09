from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView


class WorkflowsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Workflows',
            'status': 'ready',
            'description': 'Backend endpoint for workflows metadata.',
        })
