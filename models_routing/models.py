from django.db import models


class ModelDefinition(models.Model):
    name = models.CharField(max_length=200)
    app_label = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('name', 'app_label')
        ordering = ['app_label', 'name']
        verbose_name = 'model definition'
        verbose_name_plural = 'model definitions'

    def __str__(self):
        return f"{self.app_label}.{self.name}"


class FieldDefinition(models.Model):
    FIELD_TYPE_CHOICES = [
        ('char', 'CharField'),
        ('text', 'TextField'),
        ('int', 'IntegerField'),
        ('float', 'FloatField'),
        ('bool', 'BooleanField'),
        ('date', 'DateField'),
        ('datetime', 'DateTimeField'),
        ('json', 'JSONField'),
        ('email', 'EmailField'),
        ('slug', 'SlugField'),
        ('url', 'URLField'),
    ]

    model = models.ForeignKey(ModelDefinition, on_delete=models.CASCADE, related_name='fields')
    name = models.CharField(max_length=200)
    field_type = models.CharField(max_length=50, choices=FIELD_TYPE_CHOICES)
    required = models.BooleanField(default=False)
    unique = models.BooleanField(default=False)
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

    class Meta:
        verbose_name = 'relationship definition'
        verbose_name_plural = 'relationship definitions'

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
    url_pattern = models.CharField(max_length=255)
    methods = models.JSONField(default=list, blank=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'route definition'
        verbose_name_plural = 'route definitions'

    def __str__(self):
        methods = ','.join(self.methods) if self.methods else 'UNSPECIFIED'
        return f"{self.model} [{methods}] -> {self.url_pattern}"
