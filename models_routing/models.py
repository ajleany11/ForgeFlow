from django.db import IntegrityError, models, transaction

# Single source of truth for FieldDefinition.field_type short codes. Several
# apps (designer, api_designer, generator) each used to maintain their own
# copy of "code -> Django field name" / "code -> DRF field name" mappings;
# they now all derive from this registry instead of drifting independently.
FIELD_TYPE_REGISTRY = {
    'char':     {'django_field': 'CharField',     'drf_field': 'CharField',     'description': 'Short text up to 200 characters', 'model_kwargs': {'max_length': 255}},
    'text':     {'django_field': 'TextField',     'drf_field': 'CharField',     'description': 'Long text, unlimited length',      'model_kwargs': {}},
    'int':      {'django_field': 'IntegerField',  'drf_field': 'IntegerField',  'description': 'Whole number',                    'model_kwargs': {}},
    'float':    {'django_field': 'FloatField',    'drf_field': 'FloatField',    'description': 'Decimal number',                  'model_kwargs': {}},
    'bool':     {'django_field': 'BooleanField',  'drf_field': 'BooleanField',  'description': 'True or False',                   'model_kwargs': {}},
    'date':     {'django_field': 'DateField',     'drf_field': 'DateField',     'description': 'Date only (YYYY-MM-DD)',          'model_kwargs': {}},
    'datetime': {'django_field': 'DateTimeField', 'drf_field': 'DateTimeField', 'description': 'Date and time',                   'model_kwargs': {}},
    'json':     {'django_field': 'JSONField',     'drf_field': 'JSONField',     'description': 'Arbitrary JSON data',             'model_kwargs': {}},
    'email':    {'django_field': 'EmailField',    'drf_field': 'EmailField',    'description': 'Validated email address',         'model_kwargs': {}},
    'slug':     {'django_field': 'SlugField',     'drf_field': 'SlugField',     'description': 'URL-safe identifier',             'model_kwargs': {}},
    'url':      {'django_field': 'URLField',      'drf_field': 'URLField',      'description': 'Validated URL',                   'model_kwargs': {}},
}

# Names that conflict with Django auto-fields, Python builtins, or keywords.
# Shared by models_routing's own model/field validation (views.py) and by
# FieldDefinitionSerializer.validate_name (serializers.py) — previously two
# independently-maintained copies of the same set.
RESERVED_FIELD_NAMES = {
    'id', 'pk', 'created_at', 'updated_at',
    'class', 'def', 'import', 'from', 'return', 'if', 'for', 'while', 'pass',
    'object', 'type', 'lambda', 'none', 'true', 'false', 'and', 'or', 'not',
    'in', 'is', 'del', 'with', 'as', 'try', 'except', 'finally', 'raise',
    'yield', 'global', 'nonlocal', 'assert', 'break', 'continue', 'else',
    'elif', 'print', 'list', 'dict', 'set', 'tuple',
}


class ModelDefinition(models.Model):
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='models')
    name = models.CharField(max_length=200)
    app_label = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('name', 'project')
        ordering = ['project', 'app_label', 'name']
        verbose_name = 'model definition'
        verbose_name_plural = 'model definitions'

    def __str__(self):
        return f"{self.app_label}.{self.name}"


class FieldDefinition(models.Model):
    FIELD_TYPE_CHOICES = [
        (code, meta['django_field']) for code, meta in FIELD_TYPE_REGISTRY.items()
    ]

    model = models.ForeignKey(ModelDefinition, on_delete=models.CASCADE, related_name='fields')
    name = models.CharField(max_length=200)
    field_type = models.CharField(max_length=50, choices=FIELD_TYPE_CHOICES)
    required = models.BooleanField(default=False)
    unique = models.BooleanField(default=False)
    indexed = models.BooleanField(default=False)
    default = models.TextField(blank=True)
    help_text = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = ('model', 'name')
        ordering = ['model', 'order', 'name']
        verbose_name = 'field definition'
        verbose_name_plural = 'field definitions'

    def __str__(self):
        return f"{self.model}: {self.name} ({self.field_type})"


class RelationshipDefinition(models.Model):
    RELATIONSHIP_TYPE_CHOICES = [
        ('fk', 'ForeignKey'),
        ('oto', 'OneToOne'),
        ('mtm', 'ManyToMany'),
    ]

    from_model = models.ForeignKey(ModelDefinition, on_delete=models.CASCADE, related_name='outgoing_relationships')
    to_model = models.ForeignKey(ModelDefinition, on_delete=models.CASCADE, related_name='incoming_relationships')
    relationship_type = models.CharField(max_length=10, choices=RELATIONSHIP_TYPE_CHOICES)
    field_name = models.CharField(max_length=200, blank=True)
    required = models.BooleanField(default=False)
    help_text = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('from_model', 'to_model', 'relationship_type')
        verbose_name = 'relationship definition'
        verbose_name_plural = 'relationship definitions'
        ordering = ['from_model', 'relationship_type']

    def __str__(self):
        return f"{self.from_model} -> {self.to_model} ({self.relationship_type})"


class RouteDefinition(models.Model):
    HTTP_METHOD_CHOICES = [
        ('GET', 'GET'),
        ('POST', 'POST'),
        ('PUT', 'PUT'),
        ('PATCH', 'PATCH'),
        ('DELETE', 'DELETE'),
    ]

    model = models.ForeignKey(ModelDefinition, on_delete=models.CASCADE, related_name='routes')
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='routes', null=True, blank=True)
    url_pattern = models.CharField(max_length=255)
    methods = models.JSONField(default=list, blank=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('model', 'url_pattern')
        ordering = ['model', 'url_pattern']
        verbose_name = 'route definition'
        verbose_name_plural = 'route definitions'

    def __str__(self):
        methods = ','.join(self.methods) if self.methods else 'UNSPECIFIED'
        return f"{self.model} [{methods}] -> {self.url_pattern}"

    def save(self, *args, **kwargs):
        previous_path = None
        previous_methods = []
        if self.pk:
            original = RouteDefinition.objects.filter(pk=self.pk).first()
            if original:
                previous_path = original.url_pattern
                previous_methods = [m.strip().upper() for m in (original.methods or []) if m]

        super().save(*args, **kwargs)
        self.sync_api_endpoints(previous_path=previous_path, previous_methods=previous_methods)

    def delete(self, *args, **kwargs):
        original_pk = self.pk
        self.remove_api_endpoints()
        result = super().delete(*args, **kwargs)
        self.pk = original_pk
        return result

    def normalize_methods(self, methods):
        return [m.strip().upper() for m in (methods or []) if isinstance(m, str) and m.strip()]

    @transaction.atomic
    def sync_api_endpoints(self, previous_path=None, previous_methods=None):
        from api_designer.models import ApiEndpoint

        new_methods = set(self.normalize_methods(self.methods))
        previous_methods = set(previous_methods or [])

        # Remove endpoints tied to the previous route configuration when the URL path changes.
        if previous_path and previous_path != self.url_pattern:
            ApiEndpoint.objects.filter(
                route_definition=self,
                path=previous_path,
                method__in=previous_methods,
            ).delete()

        existing_endpoints = {endpoint.method: endpoint for endpoint in ApiEndpoint.objects.filter(route_definition=self)}

        for method in new_methods:
            endpoint = existing_endpoints.pop(method, None)
            if endpoint:
                endpoint.name = f"{self.model.name} {method}"
                endpoint.path = self.url_pattern
                endpoint.description = self.description
                endpoint.project = self.project
                endpoint.save()
            else:
                try:
                    ApiEndpoint.objects.create(
                        name=f"{self.model.name} {method}",
                        path=self.url_pattern,
                        method=method,
                        description=self.description,
                        route_definition=self,
                        project=self.project,
                    )
                except IntegrityError:
                    pass

        # Remove any endpoints that no longer belong to this route.
        for orphan in existing_endpoints.values():
            orphan.delete()

    def remove_api_endpoints(self):
        from api_designer.models import ApiEndpoint

        ApiEndpoint.objects.filter(route_definition=self).delete()
