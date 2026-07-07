"""
URL configuration for ForgeFlow project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView

urlpatterns = [
    # django admin
    path('admin/', admin.site.urls),

    # Machine-readable API schema used by the repository documentation.
    path('api/schema/', SpectacularAPIView.as_view(), name='api-schema'),

    # User management
    path('api/auth/', include('accounts.urls')),

    # Project API
    path('api/', include('projects.urls')),

    # Models Routing API
    path('api/models-routing/', include('models_routing.urls')),

    # UI Builder API
    path('api/ui-builder/', include('ui_builder.urls')),

    # Architecture API
    path('api/architecture/', include('designer.urls')),

    # API Designer API
    path('api/api-designer/', include('api_designer.urls')),

    # Workflows API
    path('api/workflows/', include('workflows.urls')),

    # Generator API
    path('api/generator/', include('generator.urls')),

    # Comments API
    path('api/comments/', include('comments.urls')),
    path(
        'api/projects/<int:project_id>/discussions/',
        include('comments.discussion_urls'),
    ),

    # Git Integration API
    path('api/git-integration/', include('git_integration.urls')),

    # In-app Documentation API
    path('api/docs/', include('docs.urls')),
]
