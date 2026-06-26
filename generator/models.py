from django.db import models


class GeneratedFile(models.Model):
    CATEGORY_CHOICES = [
        ('models', 'Models'),
        ('serializers', 'Serializers'),
        ('views', 'Views'),
        ('urls', 'URLs'),
        ('admin', 'Admin'),
        ('tests', 'Tests'),
        ('frontend_api', 'Frontend API Client'),
        ('frontend_component', 'Frontend Component'),
    ]

    # Categories whose files belong under the export package's frontend/
    # folder rather than backend/ — see generator/views.py's export action.
    FRONTEND_CATEGORIES = {'frontend_api', 'frontend_component'}

    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='generated_files')
    app_label = models.CharField(max_length=200)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    path = models.CharField(max_length=255)
    content = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('project', 'path')
        ordering = ['project', 'app_label', 'category', 'path']
        verbose_name = 'generated file'
        verbose_name_plural = 'generated files'

    def __str__(self):
        return f"{self.project}: {self.path}"
