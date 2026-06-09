from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView


class UIBuilderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'UI Builder',
            'status': 'ready',
            'description': 'Backend endpoint for UI Builder metadata and structure.',
        })
