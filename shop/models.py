from django.conf import settings
from django.db import models

class Product(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    category = models.CharField(max_length=60)
    price = models.DecimalField(max_digits=9, decimal_places=2)
    description = models.TextField()
    artwork = models.CharField(max_length=60)
    stock = models.PositiveIntegerField(default=20)
    badge = models.CharField(max_length=30, blank=True)
    featured = models.BooleanField(default=False)
    @property
    def image_path(self):
        return "shop/" + (self.artwork if self.artwork.endswith(".jpg") else self.artwork + ".svg")

    def __str__(self):
        return self.name

class Order(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    full_name = models.CharField(max_length=120)
    address = models.TextField()
    total = models.DecimalField(max_digits=10, decimal_places=2)
    created = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=30, default="Placed")

class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name="items", on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    name = models.CharField(max_length=120)
    price = models.DecimalField(max_digits=9, decimal_places=2)
    quantity = models.PositiveIntegerField()
