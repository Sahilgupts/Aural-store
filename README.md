# Aural Store

A responsive Django storefront for audio and smart accessories. The catalog supports search and category filters, product details, a session shopping bag, registration and login, checkout, order history, and Django administration.

## Run locally

Use Python 3.12 or newer.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_shop
python manage.py runserver
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). To manage products and orders, run `python manage.py createsuperuser` and visit [the admin](http://127.0.0.1:8000/admin/).

## Verification

```powershell
python manage.py test
```

SQLite is used for local development. Checkout records orders and updates stock atomically. It does not collect payments or arrange shipping. The included catalog and product illustrations are sample content.

Before deploying publicly, set a strong `DJANGO_SECRET_KEY`, set `DJANGO_DEBUG=0`, configure `DJANGO_ALLOWED_HOSTS`, HTTPS and secure cookies, and use a production server and database. Configure payment and fulfillment integrations if needed.
