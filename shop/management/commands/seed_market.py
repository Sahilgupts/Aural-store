from django.core.management.base import BaseCommand
from django.utils.text import slugify
from shop.models import Product
ITEMS = [
 ("Arc Desk Lamp","Home","2499","lamp","Adjustable LED desk lamp."),
 ("Aura Bottle","Lifestyle","899","bottle","Insulated reusable steel bottle."),
 ("Metro Backpack","Lifestyle","2999","backpack","Everyday backpack with a padded laptop sleeve."),
 ("Keytype Keyboard","Accessories","3499","keyboard","Compact wireless keyboard."),
 ("Glide Wireless Mouse","Accessories","1499","mouse","Ergonomic wireless mouse."),
 ("Volt USB Charger","Accessories","1299","charger","Compact dual-port USB charger."),
]
class Command(BaseCommand):
    def handle(self, *args, **kwargs):
        for name, category, price, art, description in ITEMS:
            Product.objects.get_or_create(slug=slugify(name), defaults=dict(
                name=name, category=category, price=price, artwork=art,
                description=description, stock=25, badge="New arrival"))
        self.stdout.write("Marketplace products ready.")
