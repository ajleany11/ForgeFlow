from django.db import models


class Page(models.Model):
    """A UI builder page that can contain multiple components."""

    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('published', 'Published'),
        ('archived', 'Archived'),
    ]

    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='pages', null=True, blank=True)
    name = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ['name']


class PageComponent(models.Model):
    """A component instance placed onto a page."""

    COMPONENT_TYPE_CHOICES = [
        ('container', 'Container'),
        ('row', 'Row'),
        ('column', 'Column'),
        ('table', 'Table'),
        ('form', 'Form'),
        ('card', 'Card'),
        ('button', 'Button'),
        ('input', 'Input'),
        ('select', 'Select'),
        ('checkbox', 'Checkbox'),
        ('radio', 'Radio'),
        ('image', 'Image'),
        ('text', 'Text'),
        ('chart', 'Chart'),
        ('tabs', 'Tabs'),
        ('modal', 'Modal'),
    ]

    page = models.ForeignKey(Page, on_delete=models.CASCADE, related_name='components')
    component_id = models.CharField(max_length=255)
    component_type = models.CharField(max_length=50, choices=COMPONENT_TYPE_CHOICES)
    label = models.CharField(max_length=255, blank=True)
    config = models.JSONField(default=dict, blank=True)
    order = models.PositiveIntegerField(default=0)
    parent = models.ForeignKey('self', null=True, blank=True, on_delete=models.CASCADE, related_name='children')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.page.name} - {self.component_type} ({self.component_id})"

    class Meta:
        unique_together = ('page', 'component_id')
        ordering = ['page', 'order']


class ComponentBinding(models.Model):
    """Binding between a component and a data source or workflow value."""

    BINDING_TYPE_CHOICES = [
        ('field', 'Field'),
        ('action', 'Action'),
        ('state', 'State'),
        ('route', 'Route'),
        ('context', 'Context'),
    ]

    component = models.ForeignKey(PageComponent, on_delete=models.CASCADE, related_name='bindings')
    binding_type = models.CharField(max_length=50, choices=BINDING_TYPE_CHOICES)
    source = models.CharField(max_length=255)
    property_name = models.CharField(max_length=255)
    settings = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.component.component_id}: {self.binding_type} -> {self.property_name}"

    class Meta:
        ordering = ['component', 'binding_type']

