from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import AuthTestView, LoginView, MeView, RegisterView

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("token/", LoginView.as_view(), name="token_obtain_pair"),
    path("refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", MeView.as_view(), name="me"),
    path("test/", AuthTestView.as_view(), name="auth_test"),
]