from django.urls import path
from . import views
urlpatterns = [
    path("", views.catalog, name="catalog"),
    path("product/<slug:slug>/", views.detail, name="detail"),
    path("cart/", views.cart, name="cart"),
    path("cart/update/", views.update_cart, name="update_cart"),
    path("register/", views.register, name="register"),
    path("login/", views.signin, name="login"),
    path("logout/", views.signout, name="logout"),
    path("checkout/", views.checkout, name="checkout"),
    path("orders/", views.orders, name="orders"),
]
