from django.db import models

HTTP_METHOD_CHOICES = [
    ("GET", "GET"),
    ("POST", "POST"),
    ("PUT", "PUT"),
    ("PATCH", "PATCH"),
    ("DELETE", "DELETE"),
]

PERMISSION_CHOICES = [
    ("AllowAny", "Allow Any"),
    ("IsAuthenticated", "Is Authenticated"),
    ("IsAdminUser", "Is Admin User"),
    ("IsAuthenticatedOrReadOnly", "Is Authenticated Or Read Only"),
]


class ApiSchema(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)
    schema = models.JSONField()
    version = models.CharField(max_length=50, blank=True)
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
    permission = models.CharField(
        max_length=80,
        choices=PERMISSION_CHOICES,
        default="IsAuthenticated",
    )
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
        constraints = [
            models.UniqueConstraint(
                fields=["project", "path", "method"],
                name="unique_api_endpoint_project_path_method",
            )
        ]

    def __str__(self):
        return f"{self.method} {self.path}"
