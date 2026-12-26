from django.core.management.base import BaseCommand
from django.utils.text import slugify
from shop.models import Product

ITEMS = [
    ("Studio Pro Headphones", "Headphones", "20999.00", "headphones", "Bestseller", True, "Immersive wireless over-ear headphones with adaptive noise cancellation and all-day comfort."),
    ("AirPods Studio Buds", "Earbuds", "10999.00", "buds", "New arrival", False, "Compact true wireless earbuds with clear calls, rich bass and a pocket-sized charging case."),
    ("Mono Portable Speaker", "Speakers", "7499.00", "speaker", "", False, "A portable wireless speaker with room-filling sound and a tactile woven finish."),
    ("Pulse Smart Watch", "Wearables", "14999.00", "watch", "Popular", False, "A refined everyday smartwatch with activity tracking and a bright responsive display."),
    ("Studio Lite Headphones", "Headphones", "12499.00", "light", "", False, "Lightweight wireless headphones designed for focused work and relaxed listening."),
    ("Cloud Mini Speaker", "Speakers", "5799.00", "mini", "New arrival", False, "A compact desktop speaker with warm, balanced sound."),
]

class Command(BaseCommand):
    def handle(self, *args, **options):
        for name, category, price, artwork, badge, featured, description in ITEMS:
            Product.objects.get_or_create(slug=slugify(name), defaults=dict(name=name, category=category,
                price=price, artwork=artwork, badge=badge, featured=featured, description=description, stock=25))
        self.stdout.write(self.style.SUCCESS("Store catalog ready."))
