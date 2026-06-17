from django.db import models


class CanvasState(models.Model):
    CANVAS_TYPE_CHOICES = [
        ('erd', 'Entity Relationship Diagram'),
        ('architecture', 'Architecture'),
    ]

    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.CASCADE,
        related_name='canvases',
    )
    name = models.CharField(max_length=200, default='Untitled Canvas')
    canvas_type = models.CharField(max_length=20, choices=CANVAS_TYPE_CHOICES, default='erd')
    nodes = models.JSONField(default=list, blank=True)
    edges = models.JSONField(default=list, blank=True)
    viewport = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('project', 'name')
        ordering = ['project', 'canvas_type', 'name']
        verbose_name = 'canvas state'
        verbose_name_plural = 'canvas states'

    def __str__(self):
        return f"{self.project.name} — {self.name} ({self.canvas_type})"
