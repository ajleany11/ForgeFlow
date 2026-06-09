from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView


class APIDesignerView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'page': 'API Designer',
            'status': 'ready',
            'description': 'Backend endpoint for API Designer metadata.',
        })
