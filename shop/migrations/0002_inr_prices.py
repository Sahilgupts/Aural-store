from django.db import migrations

PRICES = {
    "studio-pro-headphones": ("249.00", "20999.00"),
    "airpods-studio-buds": ("129.00", "10999.00"),
    "mono-portable-speaker": ("89.00", "7499.00"),
    "pulse-smart-watch": ("179.00", "14999.00"),
    "studio-lite-headphones": ("149.00", "12499.00"),
    "cloud-mini-speaker": ("69.00", "5799.00"),
}

def convert(apps, schema_editor):
    Product = apps.get_model("shop", "Product")
    for slug, (old, new) in PRICES.items():
        Product.objects.filter(slug=slug, price=old).update(price=new)

class Migration(migrations.Migration):
    dependencies = [("shop", "0001_initial")]
    operations = [migrations.RunPython(convert, migrations.RunPython.noop)]
