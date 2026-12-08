from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .serializers import LoginSerializer
from .views import (
    ChangePasswordView,
    DeleteAccountView,
    FreeTrialView,
    LogoutView,
    MeView,
    PasswordResetCompleteView,
    PasswordResetConfirmView,
    PasswordResetOTPVerifyView,
    PasswordResetRequestView,
    RegisterView,
)


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("free-trial/", FreeTrialView.as_view(), name="free-trial"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("login/", LoginView.as_view(), name="login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", MeView.as_view(), name="me"),
    path("change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("delete-account/", DeleteAccountView.as_view(), name="delete-account"),
    path(
        "password-reset/",
        PasswordResetRequestView.as_view(),
        name="password-reset-request",
    ),
    path(
        "password-reset/confirm/",
        PasswordResetConfirmView.as_view(),
        name="password-reset-confirm",
    ),
    path(
        "password-reset/verify-otp/",
        PasswordResetOTPVerifyView.as_view(),
        name="password-reset-verify-otp",
    ),
    path(
        "password-reset/complete/",
        PasswordResetCompleteView.as_view(),
        name="password-reset-complete",
    ),
]