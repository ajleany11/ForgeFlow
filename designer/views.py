from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView


class ArchitectureView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'Architecture',
            'status': 'ready',
            'description': 'Backend endpoint for architecture page metadata.',
        })
