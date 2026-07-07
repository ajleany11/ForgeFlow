from django.urls import path
from .views import DocIndexView, DocArticleView

urlpatterns = [
    path('', DocIndexView.as_view(), name='doc-index'),
    path('<slug:article_slug>/', DocArticleView.as_view(), name='doc-article'),
]
