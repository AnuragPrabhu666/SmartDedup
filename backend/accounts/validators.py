from django.core.exceptions import ValidationError


class NumberAndSpecialCharacterValidator:
    def validate(self, password, user=None):
        errors = []
        if not any(character.isdigit() for character in password):
            errors.append(
                ValidationError(
                    "Password must contain at least one number.",
                    code="password_no_number",
                )
            )
        if not any(
            not character.isalnum() and not character.isspace()
            for character in password
        ):
            errors.append(
                ValidationError(
                    "Password must contain at least one special character.",
                    code="password_no_special_character",
                )
            )
        if errors:
            raise ValidationError(errors)

    def get_help_text(self):
        return "Your password must contain at least one number and one special character."
