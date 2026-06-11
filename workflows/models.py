from django.db import models


class Workflow(models.Model):
    """Main workflow model representing a complete workflow process."""
    
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('active', 'Active'),
        ('archived', 'Archived'),
    ]
    
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='workflows', null=True, blank=True)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return self.name
    
    class Meta:
        ordering = ['-updated_at']


class WorkflowNode(models.Model):
    """Represents a node (step/task) in a workflow."""
    
    NODE_TYPE_CHOICES = [
        ('start', 'Start'),
        ('task', 'Task'),
        ('approval', 'Approval'),
        ('condition', 'Condition'),
        ('notification', 'Notification'),
        ('end', 'End'),
    ]
    
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='nodes')
    node_id = models.CharField(max_length=255)  # Unique identifier within workflow
    node_type = models.CharField(max_length=50, choices=NODE_TYPE_CHOICES)
    label = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    
    # Position coordinates for UI rendering
    x = models.FloatField(default=0)
    y = models.FloatField(default=0)
    
    # Configuration/data for the node (stored as JSON)
    config = models.JSONField(default=dict, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.workflow.name} - {self.label}"
    
    class Meta:
        unique_together = ('workflow', 'node_id')
        ordering = ['created_at']


class WorkflowEdge(models.Model):
    """Represents a connection between two nodes in a workflow."""
    
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='edges')
    source_node = models.ForeignKey(WorkflowNode, on_delete=models.CASCADE, related_name='outgoing_edges')
    target_node = models.ForeignKey(WorkflowNode, on_delete=models.CASCADE, related_name='incoming_edges')
    label = models.CharField(max_length=255, blank=True)  # For conditional flows
    
    # Configuration/data for the edge
    config = models.JSONField(default=dict, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.source_node.label} -> {self.target_node.label}"
    
    class Meta:
        unique_together = ('source_node', 'target_node')
        ordering = ['created_at']
