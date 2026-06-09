from rest_framework import permissions, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Activity, Project, ProjectMember
from .serializers import ProjectSerializer


class ProjectViewSet(viewsets.ModelViewSet):
    queryset = Project.objects.all()
    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class DashboardMetricsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        total_projects = Project.objects.count()
        total_members = ProjectMember.objects.count()
        total_activities = Activity.objects.count()
        created_projects = Project.objects.filter(created_by=request.user).count()
        joined_projects = Project.objects.filter(members__user=request.user).distinct().count()
        recent_activities = Activity.objects.order_by('-created_at')[:5].values(
            'id',
            'project__name',
            'user__username',
            'activity_type',
            'description',
            'created_at',
        )

        return Response({
            'total_projects': total_projects,
            'total_members': total_members,
            'total_activities': total_activities,
            'created_projects': created_projects,
            'joined_projects': joined_projects,
            'recent_activities': list(recent_activities),
        })
