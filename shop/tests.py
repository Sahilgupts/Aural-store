from django.test import TestCase
from django.contrib.auth import get_user_model
from .models import Product, Order

class StoreTests(TestCase):
    def setUp(self):
        self.product = Product.objects.create(name="Test Headphones", slug="test", category="Headphones",
            price="99.00", description="Wireless", artwork="photo-0.jpg", stock=3)

    def test_catalog_and_detail(self):
        self.assertContains(self.client.get("/"), "Test Headphones")
        self.assertContains(self.client.get("/product/test/"), "Wireless")
        self.assertNotContains(self.client.get("/?q=missing"), "Test Headphones")

    def test_checkout(self):
        self.client.post("/cart/update/", {"product_id": self.product.pk, "quantity": 2, "action": "add"})
        self.assertContains(self.client.get("/cart/"), "198.00")
        self.assertEqual(self.client.get("/checkout/").status_code, 302)
        user = get_user_model().objects.create_user(username="buyer", password="TestPass123!")
        self.client.force_login(user)
        response = self.client.post("/checkout/", {"full_name": "Test Buyer", "address": "123 Test Street"})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(Order.objects.get().total, 198)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 1)
        self.assertEqual(self.client.session["cart"], {})

    def test_registration(self):
        response = self.client.post("/register/", {"username": "newbuyer", "password1": "TestPass123!", "password2": "TestPass123!"})
        self.assertEqual(response.status_code, 302)
        self.assertTrue(get_user_model().objects.filter(username="newbuyer").exists())
