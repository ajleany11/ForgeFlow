from django.urls import path

from .views import WorkflowsView

urlpatterns = [
    path('', WorkflowsView.as_view(), name='workflows'),
]
