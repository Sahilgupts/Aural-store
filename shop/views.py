from decimal import Decimal
from django.contrib import messages
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import UserCreationForm, AuthenticationForm
from django.db import transaction
from django.db.models import Q, F
from django.http import JsonResponse
from django.shortcuts import render, redirect, get_object_or_404
from django.views.decorators.http import require_POST
from django.utils.http import url_has_allowed_host_and_scheme
from .models import Product, Order, OrderItem

def catalog(request):
    products = Product.objects.filter(artwork__endswith=".jpg").order_by("-featured", "id")
    q = request.GET.get("q", "").strip()
    category = request.GET.get("category", "")
    if q:
        products = products.filter(Q(name__icontains=q) | Q(category__icontains=q))
    if category:
        products = products.filter(category=category)
    sort = request.GET.get("sort", "")
    if sort in ("price", "-price", "name"):
        products = products.order_by(sort)
    return render(request, "shop/catalog.html", {
        "products": products, "categories": Product.objects.filter(artwork__endswith=".jpg").order_by("category").values_list("category", flat=True).distinct(),
        "featured": Product.objects.filter(featured=True).first(), "q": q, "category": category,
    })

def detail(request, slug):
    return render(request, "shop/detail.html", {"product": get_object_or_404(Product, slug=slug)})

def cart_lines(request):
    cart = request.session.get("cart", {})
    products = Product.objects.filter(pk__in=list(cart))
    lines = [{"product": p, "quantity": cart[str(p.pk)], "subtotal": p.price * cart[str(p.pk)]} for p in products]
    return lines, sum((line["subtotal"] for line in lines), Decimal("0.00"))

def cart(request):
    lines, total = cart_lines(request)
    return render(request, "shop/cart.html", {"lines": lines, "total": total})

@require_POST
def update_cart(request):
    product = get_object_or_404(Product, pk=request.POST.get("product_id"))
    cart = request.session.get("cart", {})
    try:
        quantity = int(request.POST.get("quantity", 1))
    except (ValueError, TypeError):
        quantity = 1
    key = str(product.pk)
    if request.POST.get("action") == "add":
        quantity += cart.get(key, 0)
    quantity = max(0, min(quantity, product.stock))
    if quantity:
        cart[key] = quantity
    else:
        cart.pop(key, None)
    request.session["cart"] = cart
    request.session.set_expiry(60 * 60 * 24 * 30)
    if request.headers.get("X-Requested-With") == "XMLHttpRequest":
        return JsonResponse({"count": sum(cart.values()), "quantity": quantity})
    return redirect("cart")

def register(request):
    form = UserCreationForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        user = form.save()
        login(request, user)
        return redirect("catalog")
    return render(request, "shop/auth.html", {"form": form, "register": True})

def signin(request):
    form = AuthenticationForm(request, data=request.POST or None)
    if request.method == "POST" and form.is_valid():
        login(request, form.get_user())
        target = request.GET.get("next", "")
        if target and url_has_allowed_host_and_scheme(target, allowed_hosts={request.get_host()}, require_https=request.is_secure()):
            return redirect(target)
        return redirect("catalog")
    return render(request, "shop/auth.html", {"form": form})

@require_POST
def signout(request):
    logout(request)
    return redirect("catalog")

@login_required
def checkout(request):
    lines, total = cart_lines(request)
    if not lines:
        return redirect("cart")
    if request.method == "POST":
        name = request.POST.get("full_name", "").strip()[:120]
        address = request.POST.get("address", "").strip()[:1000]
        if not name or not address:
            messages.error(request, "Please enter your name and shipping address.")
        else:
            with transaction.atomic():
                order = Order.objects.create(user=request.user, full_name=name, address=address, total=total)
                for line in lines:
                    p = line["product"]
                    changed = Product.objects.filter(pk=p.pk, stock__gte=line["quantity"]).update(stock=F("stock") - line["quantity"])
                    if not changed:
                        transaction.set_rollback(True)
                        messages.error(request, "An item has insufficient stock. Please update your cart.")
                        return redirect("cart")
                    OrderItem.objects.create(order=order, product=p, name=p.name, price=p.price, quantity=line["quantity"])
            request.session["cart"] = {}
            messages.success(request, f"Order #{order.pk} placed successfully.")
            return redirect("orders")
    return render(request, "shop/checkout.html", {"lines": lines, "total": total})

@login_required
def orders(request):
    return render(request, "shop/orders.html", {"orders": Order.objects.filter(user=request.user).order_by("-created")})
