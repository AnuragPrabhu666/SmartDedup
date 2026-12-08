import logging
import secrets
import smtplib
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils.encoding import force_bytes, force_str
from django.utils import timezone
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import (
    ChangePasswordSerializer,
    DeleteAccountSerializer,
    PasswordResetCompleteSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetOTPSerializer,
    PasswordResetRequestSerializer,
    ProfileSerializer,
    RegisterSerializer,
)
from .models import PasswordResetCode

User = get_user_model()
logger = logging.getLogger(__name__)
PASSWORD_RESET_OTP_TTL = timedelta(minutes=10)
PASSWORD_RESET_OTP_MAX_ATTEMPTS = 5
PASSWORD_RESET_SIGNING_SALT = "accounts.password-reset-otp"


def delete_user_and_stored_files(user):
    stored_files = [
        (uploaded.file.storage, uploaded.file.name)
        for uploaded in user.files.all()
        if uploaded.file
    ]
    stored_files.extend(
        (blob.data.storage, blob.data.name)
        for blob in user.chunk_blobs.all()
        if blob.data
    )

    def delete_files():
        for storage, name in stored_files:
            storage.delete(name)

    with transaction.atomic():
        user.delete()
        transaction.on_commit(delete_files)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save()
        return Response({"detail": "Password changed."}, status=status.HTTP_200_OK)


class FreeTrialView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user = None
        for _ in range(5):
            username = f"trial_{secrets.token_hex(3)}"
            try:
                with transaction.atomic():
                    user = User.objects.create_user(
                        username=username,
                        email=f"{username}@trial.smartdedup.invalid",
                        password=secrets.token_urlsafe(32),
                        is_trial=True,
                    )
                break
            except IntegrityError:
                continue

        if user is None:
            logger.error("Could not allocate a unique free-trial username.")
            return Response(
                {"detail": "Could not start a free trial. Please try again."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        refresh = RefreshToken.for_user(user)
        return Response(
            {"access": str(refresh.access_token), "refresh": str(refresh)},
            status=status.HTTP_201_CREATED,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.is_trial:
            delete_user_and_stored_files(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class DeleteAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = DeleteAccountSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)

        delete_user_and_stored_files(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            is_active=True,
        ).first()

        if user:
            if (
                settings.EMAIL_BACKEND
                == "django.core.mail.backends.smtp.EmailBackend"
                and (
                    not settings.EMAIL_HOST_USER
                    or not settings.EMAIL_HOST_PASSWORD
                )
            ):
                return Response(
                    {
                        "detail": (
                            "Email is not configured. Set EMAIL_HOST_USER to your Gmail "
                            "address and EMAIL_HOST_PASSWORD to its Google App Password "
                            "in backend/.env, then restart Django."
                        )
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

            otp = f"{secrets.randbelow(1_000_000):06d}"
            challenge = PasswordResetCode.objects.create(
                user=user,
                code_hash=make_password(otp),
                expires_at=timezone.now() + PASSWORD_RESET_OTP_TTL,
            )
            try:
                sent = send_mail(
                    subject="Your SmartDedup password reset code",
                    message=(
                        "We received a request to reset your SmartDedup password.\n\n"
                        f"Your 6-digit verification code is: {otp}\n\n"
                        "This code expires in 10 minutes. If you did not request this, "
                        "you can ignore this email."
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=False,
                )
            except smtplib.SMTPAuthenticationError:
                challenge.delete()
                logger.exception("Gmail rejected password reset SMTP credentials.")
                return Response(
                    {
                        "detail": (
                            "Gmail rejected the SMTP credentials. Use the sender Gmail "
                            "address and a newly generated Google App Password, not the "
                            "regular Gmail password."
                        )
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except (OSError, smtplib.SMTPException):
                challenge.delete()
                logger.exception("Could not send password reset OTP email.")
                return Response(
                    {
                        "detail": (
                            "Could not send the verification email. Check your Gmail "
                            "SMTP settings and App Password in backend/.env."
                        )
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            if sent != 1:
                challenge.delete()
                logger.error("Password reset OTP email was not accepted by the mail backend.")
                return Response(
                    {"detail": "The verification email was not sent. Check your email settings."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            PasswordResetCode.objects.filter(user=user).exclude(pk=challenge.pk).delete()

        return Response(
            {
                "detail": (
                    "If an account exists for that email, a password reset code "
                    "has been sent."
                )
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetOTPVerifyView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        now = timezone.now()

        with transaction.atomic():
            challenge = (
                PasswordResetCode.objects.select_for_update()
                .filter(
                    user__email__iexact=values["email"],
                    user__is_active=True,
                    expires_at__gt=now,
                    used_at__isnull=True,
                )
                .first()
            )

            if (
                challenge is None
                or challenge.attempts >= PASSWORD_RESET_OTP_MAX_ATTEMPTS
                or not check_password(values["otp"], challenge.code_hash)
            ):
                if challenge and challenge.attempts < PASSWORD_RESET_OTP_MAX_ATTEMPTS:
                    challenge.attempts += 1
                    if challenge.attempts >= PASSWORD_RESET_OTP_MAX_ATTEMPTS:
                        challenge.used_at = now
                    challenge.save(update_fields=["attempts", "used_at"])
                return Response(
                    {"detail": "The verification code is invalid or has expired."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            challenge.verified_at = now
            challenge.save(update_fields=["verified_at"])
            reset_token = signing.dumps(
                challenge.pk,
                salt=PASSWORD_RESET_SIGNING_SALT,
                compress=True,
            )

        return Response({"reset_token": reset_token}, status=status.HTTP_200_OK)


class PasswordResetCompleteView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetCompleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data

        try:
            challenge_id = signing.loads(
                values["reset_token"],
                salt=PASSWORD_RESET_SIGNING_SALT,
                max_age=int(PASSWORD_RESET_OTP_TTL.total_seconds()),
            )
        except signing.BadSignature:
            challenge_id = None

        with transaction.atomic():
            challenge = None
            if challenge_id is not None:
                challenge = (
                    PasswordResetCode.objects.select_for_update()
                    .select_related("user")
                    .filter(
                        pk=challenge_id,
                        verified_at__isnull=False,
                        expires_at__gt=timezone.now(),
                        used_at__isnull=True,
                        user__is_active=True,
                    )
                    .first()
                )

            if challenge is None:
                return Response(
                    {"detail": "The verification has expired. Request a new code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            challenge.user.set_password(values["new_password"])
            challenge.user.save(update_fields=["password"])
            PasswordResetCode.objects.filter(user=challenge.user).delete()

        return Response(
            {"detail": "Password reset successfully. You can now log in."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data

        try:
            user_id = force_str(urlsafe_base64_decode(values["uid"]))
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        if user is None or not default_token_generator.check_token(user, values["token"]):
            return Response(
                {"detail": "This password reset link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(values["new_password"])
        user.save(update_fields=["password"])
        return Response(
            {"detail": "Password reset successfully. You can now log in."},
            status=status.HTTP_200_OK,
        )