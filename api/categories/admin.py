from django.contrib import admin

from categories.models import Label, Subcategory


@admin.register(Subcategory)
class SubcategoryAdmin(admin.ModelAdmin):
    list_display = ("key", "name_key", "polarity", "user", "deleted_at")
    readonly_fields = ("id", "user", "change_seq", "created_at", "updated_at")


@admin.register(Label)
class LabelAdmin(admin.ModelAdmin):
    list_display = ("name", "deleted_at", "created_at")
    readonly_fields = ("id", "user", "change_seq", "created_at", "updated_at")
