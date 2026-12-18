from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from accounts.models import Locale
from categories.models import Category, Label, LifeArea, LifeCategory, Subcategory
from categories.selectors.tree import suggestions_for
from core.enums import CategoryColor, LifeAreaKey, MeasureUnit, Polarity


class CategorySerializer(serializers.ModelSerializer):
    habits_count = serializers.IntegerField(read_only=True, min_value=0)

    class Meta:
        model = Category
        fields = ["id", "name", "color", "sort_order", "habits_count", "created_at", "updated_at"]
        read_only_fields = fields


class CategoryInputSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=40)
    color = serializers.ChoiceField(choices=CategoryColor.choices)
    sort_order = serializers.IntegerField(required=False)


class CategoryUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=40, required=False)
    color = serializers.ChoiceField(choices=CategoryColor.choices, required=False)
    sort_order = serializers.IntegerField(required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class LifeAreaSerializer(serializers.ModelSerializer):
    key = serializers.ChoiceField(choices=LifeAreaKey.choices, read_only=True)

    class Meta:
        model = LifeArea
        fields = ["key", "name_es", "name_en", "description_es", "description_en"]
        read_only_fields = fields


class UnitSuggestionSerializer(serializers.Serializer):
    unit = serializers.ChoiceField(choices=MeasureUnit.choices)
    minimum = serializers.IntegerField(min_value=0, allow_null=True)
    target = serializers.IntegerField(min_value=0, allow_null=True)
    serving = serializers.IntegerField(min_value=1, allow_null=True)


class SubcategorySerializer(serializers.ModelSerializer):
    key = serializers.CharField(allow_null=True)
    category = serializers.CharField(source="category.key")
    polarity = serializers.ChoiceField(choices=Polarity.choices)
    name_es = serializers.CharField(allow_null=True, max_length=40)
    name_en = serializers.CharField(allow_null=True, max_length=40)
    created_locale = serializers.ChoiceField(choices=Locale.choices, allow_null=True)
    is_custom = serializers.SerializerMethodField()
    allowed_units = serializers.ListField(
        child=serializers.ChoiceField(choices=MeasureUnit.choices), min_length=1
    )
    default_unit = serializers.ChoiceField(choices=MeasureUnit.choices)
    suggestions = serializers.SerializerMethodField()

    class Meta:
        model = Subcategory
        fields = [
            "id",
            "key",
            "category",
            "polarity",
            "name_es",
            "name_en",
            "created_locale",
            "is_custom",
            "allowed_units",
            "default_unit",
            "suggestions",
        ]
        read_only_fields = fields

    def get_is_custom(self, obj: Subcategory) -> bool:
        return not obj.is_factory

    @extend_schema_field(UnitSuggestionSerializer(many=True))
    def get_suggestions(self, obj: Subcategory) -> list[dict]:
        return suggestions_for(obj)


class LifeCategoryTreeSerializer(serializers.ModelSerializer):
    subcategories = SubcategorySerializer(many=True, read_only=True, source="tree_subcategories")

    class Meta:
        model = LifeCategory
        fields = ["key", "name_es", "name_en", "subcategories"]
        read_only_fields = fields


class LifeAreaTreeSerializer(serializers.ModelSerializer):
    key = serializers.ChoiceField(choices=LifeAreaKey.choices, read_only=True)
    categories = LifeCategoryTreeSerializer(many=True, read_only=True, source="tree_categories")

    class Meta:
        model = LifeArea
        fields = ["key", "name_es", "name_en", "description_es", "description_en", "categories"]
        read_only_fields = fields


class SubcategoryCreateSerializer(serializers.Serializer):
    category = serializers.CharField(max_length=60)
    name = serializers.CharField(min_length=1, max_length=40)
    name_alt = serializers.CharField(
        max_length=40, required=False, allow_null=True, allow_blank=True
    )
    polarity = serializers.ChoiceField(choices=Polarity.choices)


class SubcategoryUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=40, required=False)
    name_alt = serializers.CharField(
        max_length=40, required=False, allow_null=True, allow_blank=True
    )


class LabelSerializer(serializers.ModelSerializer):
    created_locale = serializers.ChoiceField(choices=Locale.choices)
    habits_count = serializers.IntegerField(read_only=True, min_value=0)

    class Meta:
        model = Label
        fields = [
            "id",
            "name",
            "name_alt",
            "created_locale",
            "habits_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class LabelInputSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=30)
    name_alt = serializers.CharField(
        max_length=30, required=False, allow_null=True, allow_blank=True
    )


class LabelUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=30, required=False)
    name_alt = serializers.CharField(
        max_length=30, required=False, allow_null=True, allow_blank=True
    )
    updated_at = serializers.DateTimeField(required=False, write_only=True)
