from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions
from django.shortcuts import get_object_or_404

from .models import DocSection, DocArticle
from .serializers import DocSectionSerializer, DocArticleSerializer


class DocIndexView(APIView):
    """Return all sections and their article summaries for navigation."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        sections = DocSection.objects.prefetch_related('articles').all()
        return Response(DocSectionSerializer(sections, many=True).data)


class DocArticleView(APIView):
    """Return the full content of a single article by slug."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, article_slug):
        article = get_object_or_404(DocArticle, slug=article_slug)
        return Response(DocArticleSerializer(article).data)
