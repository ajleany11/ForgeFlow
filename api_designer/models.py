from django.conf import settings
from django.db import models

HTTP_METHOD_CHOICES = [
    ("GET", "GET"),
    ("POST", "POST"),
    ("PUT", "PUT"),
    ("PATCH", "PATCH"),
    ("DELETE", "DELETE"),
]


class ApiSchema(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)
    schema = models.JSONField()
    version = models.CharField(max_length=50, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='api_schemas',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ApiEndpoint(models.Model):
    name = models.CharField(max_length=255)
    path = models.CharField(max_length=255)
    method = models.CharField(max_length=10, choices=HTTP_METHOD_CHOICES, default="GET")
    description = models.TextField(blank=True)
    permission_requirement = models.CharField(max_length=120, blank=True, default='IsAuthenticated')
    tags = models.JSONField(default=list, blank=True)
    request_schema = models.ForeignKey(
        ApiSchema,
        null=True,
        blank=True,
        related_name="request_endpoints",
        on_delete=models.SET_NULL,
    )
    response_schema = models.ForeignKey(
        ApiSchema,
        null=True,
        blank=True,
        related_name="response_endpoints",
        on_delete=models.SET_NULL,
    )
    route_definition = models.ForeignKey(
        'models_routing.RouteDefinition',
        null=True,
        blank=True,
        related_name='api_endpoints',
        on_delete=models.SET_NULL,
    )
    project = models.ForeignKey(
        'projects.Project',
        null=True,
        blank=True,
        related_name='api_endpoints',
        on_delete=models.SET_NULL,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["path", "method"]
        unique_together = [["path", "method"]]

    def __str__(self):
        return f"{self.method} {self.path}"
