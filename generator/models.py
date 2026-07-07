from django.db import models


class GeneratedFile(models.Model):
    ROOT_CHOICES = [
        ('backend', 'Backend'),
        ('frontend', 'Frontend'),
        ('docs', 'Documentation'),
    ]
    CATEGORY_CHOICES = [
        ('models', 'Models'),
        ('serializers', 'Serializers'),
        ('views', 'Views'),
        ('urls', 'URLs'),
        ('admin', 'Admin'),
        ('tests', 'Tests'),
        ('frontend_api', 'Frontend API Client'),
        ('frontend_component', 'Frontend Component'),
        ('backend_scaffold', 'Backend Scaffold'),
        ('frontend_scaffold', 'Frontend Scaffold'),
        ('frontend_page', 'Frontend Page'),
        ('workflow', 'Workflow Stub'),
        ('configuration', 'Configuration'),
        ('documentation', 'Documentation'),
    ]

    # Categories whose files belong under the export package's frontend/
    # folder rather than backend/ — see generator/views.py's export action.
    FRONTEND_CATEGORIES = {'frontend_api', 'frontend_component'}

    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='generated_files')
    root = models.CharField(max_length=20, choices=ROOT_CHOICES, default='backend')
    app_label = models.CharField(max_length=200)
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES)
    path = models.CharField(max_length=255)
    content = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('project', 'root', 'path')
        ordering = ['project', 'root', 'app_label', 'category', 'path']
        verbose_name = 'generated file'
        verbose_name_plural = 'generated files'

    def __str__(self):
        return f"{self.project}: {self.path}"
