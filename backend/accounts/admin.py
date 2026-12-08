from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    # Show the role field when editing a user
    fieldsets = UserAdmin.fieldsets + (("Extra", {"fields": ("role",)}),)
    # Show email and role when creating a user
    add_fieldsets = UserAdmin.add_fieldsets + (("Extra", {"fields": ("email", "role")}),)
    # Columns in the user list
    list_display = ("username", "email", "role", "is_active")