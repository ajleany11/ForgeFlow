from rest_framework import serializers
from .models import DocSection, DocArticle


class DocArticleSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = DocArticle
        fields = ['id', 'title', 'slug', 'order', 'updated_at']


class DocArticleSerializer(serializers.ModelSerializer):
    section_title = serializers.CharField(source='section.title', read_only=True)
    section_slug = serializers.CharField(source='section.slug', read_only=True)

    class Meta:
        model = DocArticle
        fields = ['id', 'title', 'slug', 'content', 'order', 'updated_at', 'section_title', 'section_slug']


class DocSectionSerializer(serializers.ModelSerializer):
    articles = DocArticleSummarySerializer(many=True, read_only=True)

    class Meta:
        model = DocSection
        fields = ['id', 'title', 'slug', 'icon', 'description', 'order', 'articles']
