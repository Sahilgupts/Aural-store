from pathlib import Path
import json
from django.conf import settings
from django.core.management.base import BaseCommand
from shop.models import Product
class Command(BaseCommand):
    def handle(self, *args, **options):
        rows = json.loads((Path(settings.BASE_DIR)/"market-photos.json").read_text(encoding="utf-8"))
        for name, category, price, filename in rows:
            Product.objects.get_or_create(slug="market-" + filename.removesuffix(".jpg"),
                defaults=dict(name=name, category=category, price=price, artwork=filename, stock=25,
                    description=name + " - sample marketplace listing.", badge="Popular"))
        self.stdout.write("Photo catalog ready.")
