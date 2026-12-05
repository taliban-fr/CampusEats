# CampusEats

**Order Smart. Eat Fresh. Skip the Queue.**

A full-stack web platform for ordering university cafeteria food online. Customers browse the menu, order for cafeteria collection or free campus delivery, and pay by M-Pesa or cash. Cafeteria staff manage menus, orders, inventory, riders and sales reports from a dashboard.

> **Status: Version 1 in development.** Roadmap phases 1 to 4 are complete and Phase 5 is nearly done: the cart, the orders and delivery API, and the checkout, order confirmation and "My orders" pages are built and tested. The delivery map pin is the remaining Phase 5 item, and payments (Phase 6) come next. See [Roadmap](#15-roadmap).
>
> **How to use this document.** It is both the project README and a learning guide. Sections 6 to 8 walk through the code in the order data flows. Section 4.1 gives a suggested reading order. If a term is unfamiliar, check the [Glossary](#17-glossary).

---

## Table of contents

1. [Overview](#1-overview)
2. [How the system fits together](#2-how-the-system-fits-together)
3. [Tech stack and why](#3-tech-stack-and-why)
4. [Repository structure](#4-repository-structure)
5. [Running the project](#5-running-the-project)
6. [Backend walkthrough](#6-backend-walkthrough)
7. [Authentication walkthrough](#7-authentication-walkthrough)
8. [Frontend walkthrough](#8-frontend-walkthrough)
9. [Design system](#9-design-system)
10. [Business rules and data integrity](#10-business-rules-and-data-integrity)
11. [API reference](#11-api-reference)
12. [Security checklist](#12-security-checklist)
13. [Git workflow](#13-git-workflow)
14. [Architecture decisions](#14-architecture-decisions)
15. [Roadmap](#15-roadmap)
16. [Troubleshooting](#16-troubleshooting)
17. [Glossary](#17-glossary)

---

## 1. Overview

### 1.1 The problem

During busy periods (breakfast, lunch, short breaks between lectures) campus cafeterias suffer long queues, order mix-ups and unpredictable waiting times. Customers have little time to browse a menu and wait to order. CampusEats provides a digital ordering channel for customers and an order workflow for staff so that collection and delivery become predictable.

### 1.2 Version 1 scope

| In scope | Out of scope (Version 1) |
|---|---|
| One university cafeteria | Multiple cafeterias or a marketplace |
| Cafeteria collection and free delivery to approved campus residences | Off-campus delivery |
| M-Pesa (Daraja sandbox first) and cash at collection | Other payment methods |
| Staff-managed menu, inventory, orders and rider assignment | A separate rider app or rider dashboard |
| Basic reports (orders, sales, popular items) | Loyalty points, AI recommendations |
| Customer accounts, order history and tracking | Guest checkout (removed, see [ADR-6](#14-architecture-decisions)) |

### 1.3 Users and roles

| Role | Stored as | Can do |
|---|---|---|
| Customer (student, lecturer/staff, visitor) | `customer` | Register, log in, browse, customise food, order, pay, track orders, review |
| Cafeteria staff | `staff` | See incoming orders, update preparation status, assign a rider, update delivery progress |
| Cafeteria manager | `manager` | Everything staff can do, plus menu, prices, stock, reports |
| System administrator | `admin` | Manage users and roles and system configuration |

Customers can create their own accounts. Staff, manager and admin accounts are created by an administrator in the Django admin. The registration endpoint can never create them.

### 1.4 Fulfilment options

| Option | Customer flow | What the system records |
|---|---|---|
| Collect at cafeteria | Order online, collect when ready | No delivery record. Staff mark the order Ready, then Completed. |
| Free campus delivery | Choose a residence or drop a map pin, add room and instructions | A delivery record is created. Staff assign a cafeteria-employed rider and update delivery status. Delivery fee is always KSh 0. |

### 1.5 Progress snapshot

**Built and working**

- Repository, GitHub workflow, PostgreSQL database, environment configuration
- Django backend: custom user model, roles, customer profile, menu models, read-only menu API with search and filters, Django admin
- Authentication API: register, login, logout, current user, CSRF endpoint, rate limiting, role permission classes
- Orders API: server-priced order creation, price snapshots, collection and delivery orders, duplicate-submission protection, "my orders" endpoints, list of approved campus residences
- 26 automated tests (9 authentication, 17 orders)
- React frontend: design system, branded navbar and footer, home page, menu page, login and register pages, route guard, account menu
- Cart: Add to Cart with a customisation modal (extras, quantity, special instructions), cart page, quantity steppers, toast feedback, and a cart that survives page refreshes
- Checkout: collection or free campus delivery, residence picker, room number and instructions, payment choice (cash only for collection), "Place order" protected against double submission
- Order confirmation and details page with a status progress tracker, and a My orders list with All, Active and Past filters

**Not built yet**

- Payments (cash recording and M-Pesa). Orders are currently saved as unpaid.
- Delivery map pin (Leaflet and OpenStreetMap)
- Customer account dashboard, staff dashboard, inventory, reports, reviews, notifications
- About and Contact content (the project owner is designing these)

---

## 2. How the system fits together

CampusEats is a **single-page application (SPA)** talking to a **REST API**. Two separate programs run during development:

```mermaid
flowchart LR
    B["Browser"] -->|"http://localhost:5173"| V["Vite dev server<br/>serves the React app"]
    V -->|"proxies /api and /media"| D["Django + Django REST Framework<br/>http://127.0.0.1:8000"]
    D --> P[("PostgreSQL<br/>database: campuseats")]
    D --> M["backend/media<br/>uploaded food photos"]
```

| Layer | Technology | Responsibility |
|---|---|---|
| Presentation | React, Vite, Bootstrap | Everything the user sees and clicks. Holds no business rules. |
| Application (API) | Django, Django REST Framework | Validation, permissions, business rules, JSON responses |
| Data | PostgreSQL | Permanent storage of users, menu, and later orders and payments |

**Why the Vite proxy matters.** The browser only ever talks to `localhost:5173`. Requests starting with `/api` or `/media` are forwarded to Django. Because the browser sees one origin, cookies work normally, CORS problems disappear and CSRF protection is simple. In production, Django will serve the built React files itself, giving the same single-origin behaviour.

### 2.1 Worked example: loading the menu page

1. The browser opens `http://localhost:5173/menu`. Vite serves `index.html` and the React bundle.
2. `src/main.jsx` mounts `<App />`. `App.jsx` matches `/menu` and renders `PublicLayout` (navbar and footer) with `Menu` inside its `<Outlet />`.
3. `Menu.jsx` runs a `useEffect`. After a 300 ms debounce it calls `getMenuItems({ category, search })` from `src/services/api.js`.
4. Axios sends `GET /api/v1/menu/items/?category=1`. The URL is relative, so it goes to port 5173.
5. `vite.config.js` proxies `/api` to `http://127.0.0.1:8000`.
6. Django resolves the URL: `_campus_eats/urls.py` then `apps/menu/urls.py` (router) then `FoodItemViewSet`.
7. The viewset filters rows (category, availability, search), loads related category and options efficiently, and `FoodItemSerializer` turns each row into JSON.
8. The JSON travels back through the proxy and axios. `setItems(data)` updates React state and one `FoodCard` is rendered per item. Image URLs (`/media/food/...`) also go through the proxy.

The login flow is traced in [section 7](#7-authentication-walkthrough).

---

## 3. Tech stack and why

| Area | Technology | Where it is used | Why |
|---|---|---|---|
| Frontend framework | React with Vite | `frontend/` | Component model, fast dev server, mainstream for student and professional projects |
| UI framework | Bootstrap 5 + Bootstrap Icons | Grid, forms, navbar, cards, icons | Responsive layout without writing it all by hand |
| Custom styling | CSS (`theme.css`) | Brand identity | Bootstrap provides structure, our CSS provides the CampusEats look |
| Fonts | Plus Jakarta Sans, Fraunces (Google Fonts) | `index.html`, `theme.css` | Crisp sans for UI and body, warm serif for headings and accents |
| Routing | React Router | `App.jsx`, `routes/` | Pages and protected routes without page reloads |
| HTTP client | Axios | `services/api.js` | Cookie and CSRF handling, cleaner than raw fetch |
| Backend language and framework | Python 3.14, Django 5.2 LTS | `backend/` | Models, admin, auth foundations, security defaults |
| API framework | Django REST Framework 3.18 | Serializers, viewsets, permissions, throttling | Fast, consistent REST endpoints |
| Filtering | django-filter | Menu filters | `?category=` and `?is_available=` for free |
| Database | PostgreSQL via psycopg 3 | Persistent data | Reliable relational storage and transactions |
| Config | django-environ | `settings.py` | Secrets stay in `.env`, not Git |
| CORS | django-cors-headers | `settings.py` | Allows the dev origin explicitly |
| Images | Pillow | `ImageField` on `FoodItem` | Required by Django for image uploads |
| API schema | drf-spectacular | Installed, not yet routed | OpenAPI docs later |
| Planned | Leaflet and OpenStreetMap, Safaricom Daraja | Delivery map pin, M-Pesa STK Push | Later roadmap phases |
| Version control | Git and GitHub | Whole project | Commit history is part of the school assessment |

Exact versions are pinned in `backend/requirements.txt`. The installed Django is **5.2.19 (long-term support)**. The project's first files were generated by Django 6.1.3, so the primary-key type is pinned explicitly in `settings.py` to behave the same on both (see [ADR-17](#14-architecture-decisions)). Other key packages at install time: djangorestframework 3.18, psycopg 3.3, django-cors-headers 4.9, django-environ 0.14, django-filter 26.2, Pillow 13.0, drf-spectacular 0.30.

---

## 4. Repository structure

```
CampusEats/
├── backend/                         Django + DRF API
│   ├── _campus_eats/                Project configuration package
│   │   ├── settings.py              All configuration (reads .env)
│   │   ├── urls.py                  Top-level URL map
│   │   ├── asgi.py / wsgi.py        Server entry points
│   ├── apps/
│   │   ├── accounts/                Users, roles, authentication
│   │   │   ├── models.py            User, CustomerProfile
│   │   │   ├── serializers.py       Register, Login, User output
│   │   │   ├── views.py             Csrf, Register, Login, Logout, Me
│   │   │   ├── urls.py              /api/v1/auth/* routes
│   │   │   ├── permissions.py       IsStaffMember, IsManager
│   │   │   ├── admin.py             Admin screens with role field
│   │   │   ├── tests.py             9 automated tests
│   │   │   └── migrations/          0001_initial, 0002 (BigAutoField ids)
│   │   ├── menu/                    Food catalogue
│   │   │   ├── models.py            FoodCategory, FoodItem, CustomizationOption
│   │   │   ├── serializers.py       JSON shapes
│   │   │   ├── views.py             Read-only viewsets, search, filters
│   │   │   ├── urls.py              Router for /categories/ and /items/
│   │   │   ├── admin.py             Admin with inline options
│   │   │   └── migrations/          0001_initial, 0002 (BigAutoField ids)
│   │   ├── orders/                  Orders and the order-creation rules
│   │   │   ├── models.py            Order, OrderItem
│   │   │   ├── services.py          create_order(): the pricing and validation logic
│   │   │   ├── serializers.py       Input (no prices) and output shapes
│   │   │   ├── views.py             OrderViewSet (create, list, retrieve)
│   │   │   ├── urls.py              /api/v1/orders/ routes
│   │   │   ├── admin.py             Orders with read-only items and delivery
│   │   │   └── tests.py             17 automated tests
│   │   ├── delivery/                Campus residences and delivery records
│   │   │   ├── models.py            CampusResidence, Delivery
│   │   │   ├── serializers.py, views.py, urls.py, admin.py
│   │   │   └── management/commands/seed_residences.py   Sample residences
│   │   └── (planned) payments, inventory, reviews, notifications, reports
│   ├── media/                       Uploaded images (git-ignored)
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env                         Real secrets (git-ignored)
│   └── .env.example                 Safe template (committed)
│
├── frontend/                        React single-page app
│   ├── index.html                   Page shell, Google Fonts links
│   ├── vite.config.js               Dev proxy to Django
│   ├── public/favicon.png
│   └── src/
│       ├── main.jsx                 Entry point, CSS import order
│       ├── App.jsx                  Router, providers, route table
│       ├── assets/
│       │   ├── images/              logo.png, hero.jpg, delivery.jpg
│       │   └── styles/theme.css     The whole design system
│       ├── layouts/PublicLayout.jsx Navbar + page + footer + cart toast
│       ├── components/
│       │   ├── common/              Brand.jsx, Field.jsx, QuantityStepper.jsx, ChoiceCard.jsx
│       │   ├── navbar/              Navbar.jsx, AccountMenu.jsx
│       │   ├── footer/Footer.jsx
│       │   ├── food/                FoodCard.jsx, ItemModal.jsx
│       │   ├── orders/              StatusBadge.jsx, OrderProgress.jsx
│       │   └── cart/CartToast.jsx
│       ├── context/                 auth-context.js, AuthProvider.jsx,
│       │                            cart-context.js, CartProvider.jsx
│       ├── hooks/                   useAuth.js, useCart.js
│       ├── routes/RequireAuth.jsx   Route guard
│       ├── services/api.js          The only place that talks to the API
│       ├── utils/                   money.js, ids.js, format.js
│       └── pages/
│           ├── public/              Home, Menu, About, Contact, ComingSoon
│           ├── auth/                Login, Register
│           └── customer/            Cart, Checkout, OrderDetail, MyOrders
│
├── docs/                            Extra documentation
├── .gitignore
└── README.md                        This file
```

A later UI-polish commit also restyled Login and Register with a split-screen `AuthShell` layout and more compact forms. This guide describes their logic, not that styling, so check the exact location of `AuthShell` in your project.

### 4.1 Suggested reading order

Read the code in the order a request travels.

**Backend**

1. `backend/_campus_eats/settings.py` to see how everything is wired
2. `backend/_campus_eats/urls.py` for the URL map
3. `apps/accounts/models.py`, `apps/menu/models.py`, then `apps/delivery/models.py` and `apps/orders/models.py` for the data
4. `apps/menu/serializers.py`, `views.py`, `urls.py` for the first API
5. `apps/accounts/serializers.py`, `views.py`, `permissions.py` for authentication
6. `apps/orders/services.py` (the heart of the system), then its `serializers.py`, `views.py`, `urls.py`
7. `apps/accounts/tests.py` and `apps/orders/tests.py` to see the rules written as checks

**Frontend**

1. `frontend/index.html` then `src/main.jsx` then `src/App.jsx`
2. `src/services/api.js` and `src/utils/money.js`
3. `src/context/AuthProvider.jsx`, `src/hooks/useAuth.js`, `src/routes/RequireAuth.jsx`
4. `src/context/CartProvider.jsx`, `src/hooks/useCart.js`
5. `src/layouts/PublicLayout.jsx`, then `components/navbar/Navbar.jsx`
6. `src/pages/public/Home.jsx`, `Menu.jsx`, `components/food/FoodCard.jsx`, `ItemModal.jsx`
7. `src/pages/customer/Cart.jsx`, then `Checkout.jsx`, `OrderDetail.jsx`, `MyOrders.jsx`
8. `src/pages/auth/Login.jsx`, `Register.jsx`
9. `src/assets/styles/theme.css` last, to see how it all looks

---

## 5. Running the project

### 5.1 Prerequisites

| Tool | Version used | Check |
|---|---|---|
| Python | 3.14 (3.12+ works) | `python --version` |
| Node.js | 20+ | `node --version` |
| PostgreSQL | 16+ | `psql --version` |
| Git | any recent | `git --version` |

Commands below are for **Windows PowerShell**. On macOS or Linux, activate the virtual environment with `source .venv/bin/activate` instead.

### 5.2 First-time setup

**1. Create the database** (SQL editor or `psql -U postgres`):

```sql
CREATE USER campuseats_user WITH PASSWORD 'choose-a-strong-password';
CREATE DATABASE campuseats OWNER campuseats_user;
ALTER USER campuseats_user CREATEDB;   -- lets Django create its temporary test database
```

**2. Backend:**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
python -m pip install -r requirements.txt
copy .env.example .env                # then edit .env with your real values
python manage.py migrate
python manage.py seed_residences      # three sample campus residences (rename them in the admin)
python manage.py createsuperuser
```

**3. Frontend:**

```powershell
cd frontend
npm install
```

### 5.3 Environment variables (`backend/.env`)

| Key | Example | Meaning |
|---|---|---|
| `DJANGO_SECRET_KEY` | long random string | Signs sessions and CSRF tokens. Generate with `python -c "from django.core.management.utils import get_random_secret_key as g; print(g())"` |
| `DEBUG` | `True` | `True` in development, `False` in production |
| `ALLOWED_HOSTS` | `127.0.0.1,localhost` | Hostnames Django will answer to |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | `campuseats`, `campuseats_user`, your password | Database login |
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `5432` | Where PostgreSQL runs |

`.env` is listed in `.gitignore`. Never commit it. `.env.example` has the same keys with fake values.

### 5.4 Every day: two terminals

```powershell
# Terminal 1: API
cd backend
.\.venv\Scripts\Activate.ps1
python manage.py runserver            # http://127.0.0.1:8000

# Terminal 2: website
cd frontend
npm run dev                           # http://localhost:5173
```

Always open the site at **`http://localhost:5173`**.

### 5.5 One-time admin tasks

1. Open `http://127.0.0.1:8000/admin/` and log in with your superuser.
2. **Users**: open your superuser and set **Role** to *System administrator*. (It was created as Customer by default.)
3. **Food categories** and **Food items**: add categories, then items with price and photo. Add *customization options* (for example Extra Chapati, +20) inline on an item. An option switched off with `is_available` never reaches customers.
4. **Campus residences**: rename the three sample entries to your real residences, add more, or deactivate any that should not appear at checkout.
5. **Orders**: until the staff dashboard exists, staff can view orders here (items, delivery details and totals are read-only) and change an order's status.
6. To create staff or manager accounts, add a user, set their **Role**, and tick **Staff status** if they need admin access.

### 5.6 Handy commands

Run these from the `backend` folder with the virtual environment active.

| Task | Command |
|---|---|
| Run all backend tests (26) | `python manage.py test` |
| Run one app's tests | `python manage.py test apps.orders` |
| Check configuration | `python manage.py check` |
| After editing a model | `python manage.py makemigrations`, read the output, then `python manage.py migrate` |
| Confirm no migration is pending | `python manage.py makemigrations --check --dry-run` |
| Create sample residences | `python manage.py seed_residences` |
| Save installed packages | `python -m pip freeze \| Out-File requirements.txt -Encoding ascii` |
| Production build of the site | `npm run build` (inside `frontend/`) |

### 5.7 Windows and PowerShell notes

- **Know which folder you are in.** The prompt shows it. If it ends in `CampusEats>` you are in the repo root and paths start with `backend\`. If it ends in `CampusEats\backend>` drop that prefix. Run `git` commands from the repo root.
- **Tests must run from the `backend` folder.** From the repo root Django finds 0 tests.
- **Use `python -m pip`, not `pip`.** Windows Application Control can block the `pip.exe` launcher while `python.exe` still works.
- **Paste only commands.** Text from "expected output" blocks is not a command and PowerShell will complain.
- **Read the output before the next step.** Many problems (a missing file, a stray migration) show up in the first command's output.

---

## 6. Backend walkthrough

### 6.1 Project configuration: `backend/_campus_eats/settings.py`

The project package is named `_campus_eats` (it is the name given to `django-admin startproject`). Wherever Django docs say `config` or `mysite`, read `_campus_eats`.

| Setting | What we did | Why |
|---|---|---|
| `environ.Env.read_env(BASE_DIR / ".env")` | Reads secrets from `.env`. Must come **after** `BASE_DIR` is defined. | Secrets never enter Git |
| `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` | Read with `env(...)` | Different values on laptop and server |
| `INSTALLED_APPS` | Added `rest_framework`, `corsheaders`, `drf_spectacular`, `django_filters`, `apps.accounts`, `apps.menu`, `apps.orders`, `apps.delivery` | Registers libraries and our four apps |
| `MIDDLEWARE` | `CorsMiddleware` placed first | CORS headers must be added before other middleware can respond |
| `AUTH_USER_MODEL = "accounts.User"` | Points Django at our custom user | Must be set **before the first migration**. Changing it later is very painful. |
| `DATABASES` | PostgreSQL, credentials from `.env` | Production-grade database from day one |
| `REST_FRAMEWORK` | `SessionAuthentication`, default permission `IsAuthenticatedOrReadOnly`, throttle rates `login: 10/min`, `register: 10/hour`, `order_create: 30/hour`, schema class for drf-spectacular | Cookie-based login, public can read and must log in to write, brute-force protection |
| `MEDIA_URL`, `MEDIA_ROOT` | `/media/` and `backend/media/` | Where uploaded food photos live |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | `http://localhost:5173` | Names the frontend origin explicitly |
| `TIME_ZONE` | `Africa/Nairobi` | Correct order timestamps |
| `DEFAULT_AUTO_FIELD` | `django.db.models.BigAutoField`, defined **once** | Pins the primary-key type for every model. Without it Django's default differs between versions (5.2 and 6.x) and it generates unwanted "alter id" migrations. Pinning makes the project behave the same everywhere. |
| `if not DEBUG:` block | `SESSION_COOKIE_SECURE` and `CSRF_COOKIE_SECURE` set to `True` | In production, cookies travel only over HTTPS |

The table describes the intended configuration. Open your own `settings.py` and confirm each item is present (especially the time zone, the throttle rates and the `if not DEBUG:` cookie block, which were added in later steps).

### 6.2 URL map: `backend/_campus_eats/urls.py`

```python
urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/menu/", include("apps.menu.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/orders/", include("apps.orders.urls")),
    path("api/v1/delivery/", include("apps.delivery.urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
```

| URL prefix | Goes to |
|---|---|
| `/admin/` | Django admin (staff data entry) |
| `/api/v1/menu/` | `apps/menu/urls.py` |
| `/api/v1/auth/` | `apps/accounts/urls.py` |
| `/api/v1/orders/` | `apps/orders/urls.py` |
| `/api/v1/delivery/` | `apps/delivery/urls.py` |
| `/media/` | Uploaded images (development only; production uses the web server) |

The `/api/v1/` prefix is **versioning**. If the API ever changes in a breaking way, a `/api/v2/` can be added without breaking old clients.

### 6.3 The accounts app: `apps/accounts/models.py`

```python
class User(AbstractUser):
    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        STAFF = "staff", "Cafeteria staff"
        MANAGER = "manager", "Cafeteria manager"
        ADMIN = "admin", "System administrator"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)
```

- `AbstractUser` already provides username, hashed password, names, `is_active`, `is_staff`, `is_superuser`, `last_login`, groups and permissions. We add only what we need.
- **Why a custom user from day one:** adding a field to Django's built-in user later requires a risky migration. Starting custom is free.
- **Two different "staff" ideas.** Django's `is_staff` means "may log into `/admin/`". Our `role` means "what this person may do inside CampusEats". They are independent on purpose.
- **Convention:** `username` is set to the lower-cased email address when a customer registers, so Django's built-in uniqueness and login machinery keep working while people log in with email.

```python
class CustomerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    phone = models.CharField(max_length=20, blank=True)
    customer_type = models.CharField(max_length=20, choices=CustomerType.choices, default=CustomerType.STUDENT)
    institution_id = models.CharField(max_length=50, blank=True)
```

A one-to-one profile keeps customer-only details (phone, student or staff number) out of the user table. Staff and admin accounts have **no profile**, and the code handles that (`getattr(obj, "profile", None)` in `UserSerializer`).

`apps/accounts/admin.py` registers `User` using Django's `UserAdmin` with an extra **Role** section, so passwords are hashed correctly and roles can be assigned from the admin.

### 6.4 The menu app: `apps/menu/models.py`

```python
class FoodCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

class FoodItem(models.Model):
    category = models.ForeignKey(FoodCategory, on_delete=models.PROTECT, related_name="items")
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=8, decimal_places=2)   # KSh
    image = models.ImageField(upload_to="food/", blank=True)
    is_available = models.BooleanField(default=True)
    prep_minutes = models.PositiveSmallIntegerField(default=10)

class CustomizationOption(models.Model):
    food_item = models.ForeignKey(FoodItem, on_delete=models.CASCADE, related_name="options")
    name = models.CharField(max_length=100)
    extra_price = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    is_available = models.BooleanField(default=True)
```

Design choices worth understanding:

| Choice | Reason |
|---|---|
| `DecimalField` for money | Floating-point numbers cannot represent money exactly (0.1 + 0.2 is not 0.3). Decimals are exact. |
| `on_delete=PROTECT` on `FoodItem.category` | You cannot delete a category that still has food in it, which prevents accidental data loss |
| `on_delete=CASCADE` on `CustomizationOption.food_item` | Options are meaningless without their item, so they are deleted with it |
| `related_name="items"` / `"options"` | Lets code and serializers write `category.items` and `item.options` |
| `is_available` flags | Staff can hide an item (sold out) without deleting it or its order history |
| `is_active` on categories | A whole category can be switched off, hiding all its items from the menu |
| `ImageField(upload_to="food/")` | Files are stored under `backend/media/food/`. The database stores only the file path. |

`apps/menu/admin.py` shows `FoodItem` with a list of name, category, price and availability, filters, and an **inline** table to add customization options on the same page.

### 6.5 The menu API: serializers, viewsets, router

**Serializer** (`apps/menu/serializers.py`) converts database rows into JSON and back.

```python
class FoodItemSerializer(serializers.ModelSerializer):
    options = OptionSerializer(many=True, read_only=True)          # nested list
    category_name = serializers.CharField(source="category.name", read_only=True)
    class Meta:
        model = FoodItem
        fields = ["id", "category", "category_name", "name", "description",
                  "price", "image", "is_available", "prep_minutes", "options"]
```

**Viewset** (`apps/menu/views.py`) decides what rows to return.

```python
class FoodItemViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = (FoodItem.objects.filter(category__is_active=True)
                .select_related("category")
                .prefetch_related(Prefetch("options", queryset=CustomizationOption.objects.filter(is_available=True))))
    serializer_class = FoodItemSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["category", "is_available"]
    search_fields = ["name", "description"]
```

- `ReadOnlyModelViewSet` gives only list and retrieve. The public API cannot create or edit food. Managers use the admin now and protected staff endpoints later.
- `select_related("category")` and `prefetch_related("options")` avoid the **N+1 query problem**: without them Django would run one extra query per item for its category and another for its options. With them it runs two queries in total however many items there are.
- `Prefetch("options", queryset=...filter(is_available=True))` loads only the extras that are switched on, so a disabled extra can never be chosen.
- `filterset_fields` provides `?category=1` and `?is_available=true`. `search_fields` provides `?search=rice`, matched against name and description.

**Router** (`apps/menu/urls.py`) generates the URLs from the viewsets:

| Method and URL | Result |
|---|---|
| `GET /api/v1/menu/categories/` | Active categories |
| `GET /api/v1/menu/items/` | Items with nested options. Supports `?category=`, `?is_available=`, `?search=` |
| `GET /api/v1/menu/items/{id}/` | One item |

### 6.6 What happens inside Django for any API request

```mermaid
flowchart LR
    R["HTTP request"] --> MW["Middleware<br/>CORS, session, CSRF, auth"]
    MW --> U["URL router"]
    U --> V["View or viewset"]
    V --> C["Throttle, authentication,<br/>permission checks"]
    C --> S["Serializer validates input"]
    S --> O["Model and database<br/>queries"]
    O --> S2["Serializer builds output"]
    S2 --> RES["JSON response"]
```

Rule of thumb: **models** define data, **serializers** validate and shape it, **views** decide who can do what, **urls** connect paths to views.

### 6.7 The delivery app: `apps/delivery/models.py`

```python
class CampusResidence(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.CharField(max_length=255, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    is_active = models.BooleanField(default=True)

class Delivery(models.Model):
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="delivery")
    residence = models.ForeignKey(CampusResidence, null=True, blank=True, on_delete=models.SET_NULL, related_name="deliveries")
    destination_name = models.CharField(max_length=120)      # snapshot
    latitude = ...; longitude = ...                          # reserved for the map pin
    room_number = models.CharField(max_length=30)
    instructions = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.AWAITING_ASSIGNMENT)
```

| Choice | Reason |
|---|---|
| `CampusResidence` is a table, not a hard-coded list | Managers add, rename or deactivate residences in the admin without code changes |
| `Delivery.order` is a `OneToOneField` | A delivery order has exactly one delivery record. Collection orders have none (`order.delivery` does not exist). |
| `residence` uses `SET_NULL`, and `destination_name` copies the name | If a residence is later renamed, deactivated or deleted, past orders still show where they were delivered |
| Nullable `latitude` and `longitude` | Prepared for the Leaflet map pin so adding it needs no new migration |
| Status choices | The five delivery statuses from the blueprint (awaiting assignment, rider assigned, picked up, out for delivery, delivered). Only the first is used so far. |

There is no rider field yet. It is added in Phase 7 when staff can assign riders.

**API:** `GET /api/v1/delivery/residences/` returns the active residences (`ResidenceViewSet`, read-only). The admin lists them with an active filter, and `python manage.py seed_residences` creates three sample entries (Residence A, B, C) to rename.

### 6.8 The orders app: `apps/orders/models.py`

`Order` holds the customer's choices and the money. `OrderItem` holds each line **as it was at purchase time**.

| `Order` field | Purpose |
|---|---|
| `reference` | Human-readable unique code such as `CE-261204-7K4Q` (date plus 4 characters without confusing letters). Used in URLs instead of a numeric ID. |
| `customer` | The user who placed it (`PROTECT`, so sales history cannot be deleted with a user) |
| `fulfilment_type` | `collection` or `delivery` |
| `status` | `pending` (default), `confirmed`, `preparing`, `ready`, `completed`, `cancelled` |
| `payment_method` | `mpesa` or `cash` |
| `payment_status` | `unpaid` (default), `paid`, `failed`. Only the server will ever change it. |
| `contact_phone` | Copy of the phone number used for this order (rider contact, M-Pesa) |
| `subtotal`, `delivery_fee`, `total` | Calculated by the server. `delivery_fee` is always `0.00` in Version 1. |
| `idempotency_key` | UUID sent by the browser once per checkout attempt (see below) |

| `OrderItem` field | Purpose |
|---|---|
| `food_item` | Link to the menu item (`PROTECT`: you cannot delete a dish that has been ordered, mark it unavailable instead) |
| `name`, `unit_price` | Snapshot of the dish name and base price |
| `options`, `options_price` | Snapshot of the chosen extras (id, name, price) and their total per unit |
| `quantity`, `note` | How many, and the customer's special instructions |
| `line_total` | `(unit_price + options_price) x quantity` |

A database constraint makes `(customer, idempotency_key)` unique. That is the safety net behind duplicate-submission protection.

### 6.9 How an order is created: `apps/orders/services.py`

This is the most important file in the project. Views stay thin and the rules live in `create_order()`.

```mermaid
flowchart TD
    A["POST /api/v1/orders/"] --> B["OrderCreateSerializer<br/>shape and limits, no prices accepted"]
    B --> C["create_order(user, data)"]
    C --> D{"Idempotency key<br/>used before?"}
    D -->|"yes"| E["Return the existing order<br/>status 200"]
    D -->|"no"| F["Start a database transaction"]
    F --> G["Rule: cash only for collection"]
    G --> H["Load items and options<br/>from the database"]
    H --> I["Reject unavailable items,<br/>wrong or switched-off options"]
    I --> J["Calculate line totals, subtotal,<br/>delivery fee 0, total"]
    J --> K["Delivery only: active residence<br/>and room number required"]
    K --> L["Create Order, OrderItems, Delivery"]
    L --> M["Commit, status 201"]
```

The key lines, where the money is calculated from **database** values:

```python
options_price = sum((o.extra_price for o in chosen), Decimal("0.00"))
line_total = (food.price + options_price) * quantity
subtotal += line_total
...
delivery_fee = Decimal("0.00")      # free delivery in Version 1
total = subtotal + delivery_fee
```

Worked example: Smocha costs 70, the extra smokie option adds 40, quantity 2. Line total = (70 + 40) x 2 = **220**. Even if the browser sends `"price": 1` or `"total": 1`, those keys are not part of the input serializer, so they are ignored.

What the service guarantees:

| Guarantee | How |
|---|---|
| Prices come from the database, never from the browser | Items and options are loaded by ID, and totals are computed in Python with `Decimal` |
| Nothing unavailable can be bought | Missing item, inactive category, `is_available=False`, an option from a different dish or a switched-off option all fail with a `400` listing the problem |
| All or nothing | Everything runs inside `transaction.atomic()` |
| No duplicate orders | The same `idempotency_key` returns the first order. If two identical requests race each other, the database constraint keeps only one and the loser fetches it. |
| Delivery orders are complete | An active residence and a room number are required. Collection orders ignore delivery fields. |
| Cash is for collection | A delivery order paid in cash is rejected (see [ADR-15](#14-architecture-decisions)) |
| A contact phone always exists | Uses the number in the request (normalised to `254...`) or the customer's profile phone |

### 6.10 The orders API layer: `serializers.py`, `views.py`, `urls.py`

- `OrderCreateSerializer` accepts only: `items` (each `item`, `quantity` 1 to 20, `options` list, `note` up to 200 characters; 1 to 30 lines), `fulfilment_type`, `payment_method`, optional `contact_phone`, `residence`, `room_number`, `delivery_instructions`, and `idempotency_key`.
- `OrderSerializer` is the output: reference, status and display labels, payment fields, totals, items with their snapshots, and `delivery` (which is `null` for collection orders).
- `OrderViewSet` offers create, list and retrieve only. `get_queryset` filters by `customer=request.user`, so asking for someone else's reference returns `404`, as if it did not exist.
- Orders are looked up by `reference` (`lookup_field`), and creation is rate-limited by the `order_create` throttle scope (30 per hour).
- Staff will get their own endpoints and permission classes later. Customers never see other people's orders.
- `apps/orders/admin.py` shows orders with items and delivery as read-only inlines, so money values cannot be edited by accident.

The 17 order tests (`apps/orders/tests.py`) cover: server-side totals ignoring client prices, price snapshots surviving a menu price change, reference format, unavailable items, options from another dish, quantity limits, empty cart, phone defaulting to the profile, delivery requiring residence and room, a complete delivery order with fee 0, inactive residences, cash rejected for delivery, collection ignoring delivery fields, idempotency, owner-only access, login required, and the residence list.

---

## 7. Authentication walkthrough

### 7.1 Concepts

- **Authentication** answers "who are you?". **Authorization** answers "what may you do?". Login is authentication. Roles and permission classes are authorization.
- **Session authentication.** After a correct login, Django creates a session record on the server and sends the browser a `sessionid` cookie. The cookie is **HttpOnly**, so JavaScript cannot read it, which means an XSS bug cannot steal it. Every later request carries the cookie automatically and Django looks up who it belongs to.
- **CSRF (Cross-Site Request Forgery).** Browsers attach cookies automatically, even when a request is triggered by a malicious website. Defence: the server also sets a readable `csrftoken` cookie, and our JavaScript copies its value into an `X-CSRFToken` header on every write request. A foreign site cannot read our cookie, so it cannot forge the header.
- **Why we added a CSRF endpoint.** The React app calls `GET /api/v1/auth/csrf/` once at start-up so the cookie exists before the first login.
- **Why login and register use `csrf_protect`.** DRF's `SessionAuthentication` only enforces CSRF for users who are *already* logged in. Login and register are used by logged-out people, so we explicitly require CSRF there (this also prevents "login CSRF").

### 7.2 Registration: `apps/accounts/serializers.py` and `views.py`

`RegisterSerializer` fields: first name, last name, email, phone, customer type, optional student or staff number, password.

| Rule | Implementation | Reason |
|---|---|---|
| Email normalised | `validate_email` lower-cases and trims | `Amina@x.com` and `amina@x.com` must be the same account |
| Email unique, case-insensitive | `User.objects.filter(email__iexact=...)` | Prevents duplicate accounts |
| Phone normalised | `normalize_ke_phone` turns `0712 345 678`, `+254712345678` etc. into `254712345678` | M-Pesa's Daraja API requires this exact format |
| Password strength | `validate_password` uses Django's validators (min length 8, not too common, not all numeric, not too similar to the user's details) | Blocks weak passwords on the server, not only in the browser |
| Role cannot be chosen | `create()` always sets `role=User.Role.CUSTOMER` | Otherwise anyone could register as admin |
| All-or-nothing creation | `@transaction.atomic` around user and profile creation | No half-created accounts |

After creating the user, `RegisterView` calls `login(request, user)` so the new customer is signed in immediately, then returns the user as JSON with status `201`.

### 7.3 Login, logout, current user

| Endpoint | Behaviour |
|---|---|
| `POST /auth/login/` | `LoginSerializer` finds the account by email (case-insensitive), then calls Django's `authenticate` with that account's username. Wrong email or wrong password both produce the **same** message, "Invalid email or password.", so attackers cannot discover which emails are registered. |
| `POST /auth/logout/` | Requires a logged-in user. `logout(request)` destroys the session. Returns `204`. |
| `GET /auth/me/` | Always `200`. Returns `{"user": {...}}` or `{"user": null}`. We chose this over a `401` so anonymous visitors do not produce red errors in the browser console on every page load. |
| `GET /auth/csrf/` | Sets the `csrftoken` cookie. Returns `204`. |

`login` and `register` carry a `ScopedRateThrottle` (10 login attempts per minute, 10 registrations per hour per client) to slow brute-force attacks.

### 7.4 Authorization building blocks: `apps/accounts/permissions.py`

```python
class IsStaffMember(_RolePermission):
    allowed_roles = (User.Role.STAFF, User.Role.MANAGER, User.Role.ADMIN)

class IsManager(_RolePermission):
    allowed_roles = (User.Role.MANAGER, User.Role.ADMIN)
```

These are not used yet. In later phases staff endpoints will declare `permission_classes = [IsStaffMember]`, so even someone who types the URL by hand gets `403` unless the server says their role is allowed. **Hiding a button in React is never security. The server decides.**

### 7.5 The full login flow

```mermaid
sequenceDiagram
    participant R as React app
    participant D as Django API
    R->>D: GET /api/v1/auth/csrf/
    D-->>R: 204 and csrftoken cookie
    R->>D: GET /api/v1/auth/me/
    D-->>R: user is null
    R->>D: POST /api/v1/auth/login/ with X-CSRFToken header
    D-->>R: 200 with user object and sessionid cookie
    R->>D: GET /api/v1/auth/me/ with cookies sent automatically
    D-->>R: user object
```

### 7.6 The frontend side of authentication

**`src/context/AuthProvider.jsx`** is the single source of truth for "who is logged in". It exposes `user`, `loading`, `isStaff`, `login`, `register`, `logout`.

```jsx
useEffect(() => {
  let active = true;
  (async () => {
    try {
      await api.fetchCsrf();           // 1. make sure the CSRF cookie exists
      const me = await api.getMe();    // 2. who is logged in (null if nobody)
      if (active) setUser(me);
    } catch { if (active) setUser(null); }
    finally { if (active) setLoading(false); }
  })();
  return () => { active = false; };    // ignore results if the component unmounted
}, []);
```

- `loading` stays `true` until that check finishes, so pages do not wrongly flash "logged out".
- `src/hooks/useAuth.js` is a small custom hook (`useContext` plus a helpful error) so components write `const { user, login } = useAuth();`.
- `src/routes/RequireAuth.jsx` is a **route guard**. Used as a layout route it shows a loading message while checking, redirects visitors to `/login` (remembering where they were going in `state.from`), and optionally checks `roles`.
- `Login.jsx` and `Register.jsx` read `location.state.from`, so after logging in you return to the page you originally wanted. If you are already logged in they redirect away immediately.
- `Navbar.jsx` shows a Log in button, or `AccountMenu.jsx` (first name, My account, Log out) when `user` exists. During `loading` it renders an invisible placeholder so the button does not flicker.

### 7.7 Automated tests: `apps/accounts/tests.py`

Run with `python manage.py test apps.accounts`, or `python manage.py test` from the `backend` folder to run all 26 tests (9 authentication and 17 orders). Django builds a temporary `test_campuseats` database for each run.

| Test | Proves |
|---|---|
| register creates a customer and logs in | Role is customer, phone stored as `2547...`, session works |
| register cannot choose a role | Sending `"role": "admin"` has no effect |
| duplicate email rejected, case-insensitive | `AMINA@...` collides with `amina@...` |
| weak password rejected | `12345678` fails with a `password` error |
| invalid phone rejected | `12345` fails with a `phone` error |
| login and logout | Session starts and ends correctly |
| wrong password gives a generic error | Status `400`, no account hints |
| `me` is null for visitors | Anonymous users get `user: null` |
| login requires a CSRF token | Without the header: `403`. With it: `200` |

---

## 8. Frontend walkthrough

### 8.1 Start-up chain

| File | Role |
|---|---|
| `index.html` | Page shell. Preconnects to Google Fonts and loads Plus Jakarta Sans and Fraunces. Sets the favicon and the title. |
| `src/main.jsx` | Imports CSS in a deliberate order (Bootstrap, then `theme.css` so our rules win, then Bootstrap icons and JS), then mounts `<App />`. |
| `src/App.jsx` | `BrowserRouter` wraps `AuthProvider` and `CartProvider`, which wrap the route table. |

### 8.2 Route table (`src/App.jsx`)

| Path | Component | Access |
|---|---|---|
| `/` | `Home` | Public |
| `/menu` | `Menu` (accepts `?category=`) | Public |
| `/about`, `/contact` | `About`, `Contact` | Public (placeholders) |
| `/login`, `/register` | `Login`, `Register` | Public (redirect away if already logged in) |
| `/cart` | `Cart` | Public |
| `/checkout` | `Checkout` inside `<RequireAuth />` | Logged-in users only |
| `/orders/:reference` | `OrderDetail` inside `<RequireAuth />` | Logged-in users only (your own orders) |
| `/account/orders` | `MyOrders` inside `<RequireAuth />` | Logged-in users only |
| `/account` | `ComingSoon` inside `<RequireAuth />` | Logged-in users only |
| `*` | `NotFound` | Any unknown URL |

All of these are children of one parent route using `PublicLayout`, which renders `<Navbar />`, then `<Outlet />` (where the matched page appears), then `<Footer />`. A **layout route** like this means the navbar and footer are written once.

### 8.3 The service layer: `src/services/api.js`

The rule: **components never call Axios directly.** They import named functions from this file.

```js
export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,           // send the session cookie
  xsrfCookieName: "csrftoken",     // read Django's CSRF cookie...
  xsrfHeaderName: "X-CSRFToken",   // ...and send it in Django's header
});
```

Exports: `getMenuItems`, `getCategories`, `fetchCsrf`, `getMe`, `registerUser`, `loginUser`, `logoutUser`, `getResidences`, `createOrder`, `getOrders`, `getOrder`, and two error helpers: `errorMessage(err)` (one readable sentence) and `fieldErrors(err)` (a `{ field: message }` map that handles both string and list messages).

Benefits: one place to change URLs, one place for cookie and CSRF settings, and easy mocking in tests later.

### 8.4 Components

| Component | What it does | Notable detail |
|---|---|---|
| `common/Brand.jsx` | Logo tile plus two-line wordmark, links home | Used in navbar and footer so the brand is defined once |
| `common/Field.jsx` | Label, input, hint and error message | Wires `aria-invalid` and `aria-describedby` for accessibility and shows Bootstrap's `is-invalid` state |
| `navbar/Navbar.jsx` | Brand, links, Menu dropdown, login or account, cart | State: `open` (mobile menu), `menuOpen` (dropdown), `categories` (fetched from the API so the dropdown always matches the database). Closes menus on route change and on outside click. Cart count is a placeholder (`0`) until `CartContext` exists. |
| `navbar/AccountMenu.jsx` | Name button with My account and Log out | Uses `useRef` to detect clicks outside |
| `footer/Footer.jsx` | Brand, quick links, ordering info, visit details | Hours and email are placeholders to replace |
| `food/FoodCard.jsx` | One menu item | Image or placeholder, Sold out and Customisable badges, preparation time, price and Add to Cart. Simple dishes are added at once, dishes with extras open the item modal, and the photo and name open the modal too. Disabled when sold out. |
| `food/ItemModal.jsx` | Details and customisation dialog | Extras as checkboxes, special instructions, quantity, live total. Rendered through a portal, closes with Escape, locks scrolling and manages focus. |
| `common/QuantityStepper.jsx` | Minus, number and plus buttons | Reused in the modal and the cart page, with accessible labels |
| `cart/CartToast.jsx` | "Added to your cart" message with a View cart link | Lives in a `role="status"` region so screen readers announce it |
| `common/ChoiceCard.jsx` | A radio button styled as a selectable card | Used for collection or delivery and for payment. The real input stays in the page (visually hidden) so keyboard and screen readers work. |
| `orders/StatusBadge.jsx` | Coloured pill for an order status | Pending, confirmed, preparing, ready, completed, cancelled |
| `orders/OrderProgress.jsx` | Numbered progress tracker | Done, current and upcoming steps, or a cancelled notice |

### 8.5 Pages

**`Home.jsx`**

1. Hero with photo, dark green overlay, tagline pill, two-line headline, buttons and a floating "Free Delivery" stamp (all animated on load).
2. Perks bar overlapping the hero.
3. Popular Menu: fetches all items, keeps `is_available` ones, shows the first four, plus category chips linking to `/menu?category=ID`.
4. How it works (three steps).
5. Delivery banner with a partial image.

**`Menu.jsx`**

```jsx
const [params, setParams] = useSearchParams();
const category = params.get("category") || "";   // the URL is the single source of truth

useEffect(() => {
  setLoading(true);
  const timer = setTimeout(() => { getMenuItems(query)...; }, 300);   // debounce typing
  return () => clearTimeout(timer);   // cancel the pending call if the user keeps typing
}, [category, search]);
```

- The selected category lives in the **URL**, so `/menu?category=2` can be linked to and the browser Back button works.
- **Debounce:** the API is called 300 ms after the user stops typing, not on every keystroke.
- It handles four states cleanly: loading (skeleton cards), error (alert), empty (message and Clear filters), and success (grid).

**`Login.jsx` and `Register.jsx`** use **controlled inputs** (React state is the source of truth for each field). Registration maps server validation errors (`{ field: [messages] }`) to the matching input, checks "passwords match" in the browser, and shows rate-limit or general errors in an alert. Both disable the button while submitting to prevent double submissions. (A later UI-polish commit restyled these pages with a split-screen `AuthShell` and compact forms. This section describes their logic, not their styling.)

**`Cart.jsx`** (in `pages/customer/`) lists cart lines with extras, notes, quantity steppers and Remove, shows a sticky order summary with an estimated total and delivery "Free (KSh 0)", and links to checkout. See [section 8.7](#87-the-cart-in-depth).

**`Checkout.jsx`**, **`OrderDetail.jsx`** and **`MyOrders.jsx`** (also in `pages/customer/`) take the cart through to a placed order, show a confirmation with status progress, and list the customer's orders. See [section 8.8](#88-checkout-and-orders-in-depth).

**`ComingSoon.jsx`** provides a placeholder page and the `NotFound` (404) page. **About and Contact** are static pages.

### 8.6 React concepts used

| Concept | Where | Idea |
|---|---|---|
| `useState` | Everywhere | Remembers values that change and re-renders on change |
| `useEffect` | Menu, Home, Navbar, AuthProvider | Runs side effects (API calls, event listeners) after render |
| Effect cleanup | Menu timer, AuthProvider `active` flag, AccountMenu listener | Cancels or ignores work when inputs change or the component disappears |
| `useRef` | AccountMenu, Navbar dropdown | Points at a DOM element without causing re-renders |
| `useMemo` | AuthProvider | Keeps the context value stable so consumers do not re-render needlessly |
| Context and custom hook | `AuthProvider` and `useAuth` | Shares logged-in state without passing props through every component |
| Layout routes and `<Outlet />` | `PublicLayout`, `RequireAuth` | Shared shells and guards |
| Controlled inputs | Login, Register, Menu search | Form values live in state |
| Conditional rendering | Navbar, Menu, FoodCard | `loading ? ... : user ? ... : ...` |
| Lists with `key` | Menu cards, nav links | Helps React update lists efficiently |
| `useCallback` | CartProvider, ItemModal, FoodCard | Keeps function identities stable so effects and memoised values do not re-run needlessly |
| Lazy state initialiser | `useState(loadCart)` | Reads `localStorage` once instead of on every render |
| Portals (`createPortal`) | ItemModal | Renders a dialog at the top of the page, outside the card's styling context |
| Persisting state | CartProvider | `useEffect` writes the cart to `localStorage` whenever it changes |
| Route params and navigation state | OrderDetail | `useParams` reads `:reference`, and `useLocation().state.placed` carries a one-off message from checkout |
| Derived data | MyOrders | The Active and Past lists are computed from the loaded orders, not stored separately |

### 8.7 The cart in depth

**Where it lives.** `CartProvider` (in `src/context/CartProvider.jsx`) is a React context placed inside `AuthProvider`. Any component can call `useCart()` to read `items`, `count`, `subtotalCents` or call `addItem`, `updateQuantity`, `removeItem`, `clear`. It also holds a short-lived `notice` that drives the toast.

**The shape of a cart line.**

```js
{
  key: "1:1-2:no onions",          // item id : sorted option ids : note
  itemId: 1, name: "Smocha", image: "...",
  unitCents: 7000,                  // base price in cents
  options: [{ id: 1, name: "Extra Smokie", extraCents: 4000 }],
  quantity: 2,
  note: "No onions"
}
```

| Design choice | Reason |
|---|---|
| Lines are merged by `key` | The same dish with the same extras and the same note increases the quantity. A different extra or note creates a separate line, which matches how the kitchen would prepare it. |
| Money in **integer cents** (`utils/money.js`) | Avoids floating-point errors such as 0.1 + 0.2. `formatKSh()` turns cents into "KSh 1,250". |
| Quantity limited to 1 to 20 | Same limit the server enforces |
| Saved to `localStorage` under `campuseats.cart.v1` | The cart survives a refresh or closing the tab. A cart is not sensitive, unlike login tokens. The saved data is validated when loaded, and storage errors are caught so a blocked or full storage never breaks the site. |
| State is initialised lazily (`useState(loadCart)`) | Storage is read once, not on every render |
| The displayed total is an **estimate** | The browser's prices can be stale or edited. The server recalculates everything when the order is placed, and the cart page says so. |

**Adding to the cart.**

1. On `FoodCard`, **Add to Cart** adds a simple dish immediately. A dish with extras opens `ItemModal`. Clicking the photo or name always opens the modal (disabled for sold-out items).
2. `ItemModal` shows the photo, description, price and preparation time, checkboxes for each available extra, a special-instructions box (up to 200 characters), a quantity stepper, and a button with the live total. It is rendered through a **portal** into `document.body` because cards have a hover transform, which would otherwise trap a fixed-position modal inside the card. It closes with Escape or a click outside, locks background scrolling while open, moves keyboard focus into the dialog, and returns focus to the previous element when closed.
3. `addItem` builds the line, merges or appends it, and sets a notice. `CartToast` announces "Smocha added to your cart" with a **View cart** link for a few seconds. Its wrapper has `role="status"` so screen readers announce it.

**The cart page (`pages/customer/Cart.jsx`).** Lists every line with thumbnail, chosen extras, note, unit price and line total, a quantity stepper, and Remove. The sticky summary shows subtotal, delivery "Free (KSh 0)", and the estimated total, with **Proceed to checkout** linking to `/checkout`. That route is wrapped in `RequireAuth`, so a logged-out customer is sent to Login and then returned to checkout. An empty cart shows a friendly message and a link to the menu.

**Known limitations.** The cart is stored per browser, not per account, so a shared computer shows the previous visitor's cart until it is cleared (clearing after a successful order is part of checkout). Saved prices can go stale; the server price is final. Both are acceptable for Version 1.

**How the cart will reach the server (Phase 5C).** Each line becomes `{ item, quantity, options: [option ids], note }`. Nothing about prices is sent.

### 8.8 Checkout and orders in depth

```mermaid
flowchart LR
    A["Cart"] --> B["Checkout<br/>login required"]
    B --> C["POST /api/v1/orders/"]
    C -->|"201 created or 200 repeat"| D["Order details<br/>with confirmation banner"]
    C -->|"400 problem"| B
    D --> E["My orders"]
```

**Checkout (`pages/customer/Checkout.jsx`)** is a single form in three panels plus a summary:

1. **How would you like your order?** Two `ChoiceCard` radio cards: collect at the cafeteria, or free campus delivery. Choosing delivery reveals a residence dropdown (loaded from `GET /delivery/residences/`), a room number and optional instructions. If no residences are active, the delivery card is disabled with an explanation, and if the list fails to load, a warning appears while collection still works.
2. **Contact.** The phone number is pre-filled from the customer's profile and can be changed.
3. **Payment.** M-Pesa or cash. Cash is disabled for delivery, and switching to delivery while cash is selected switches payment to M-Pesa automatically. This only mirrors the server rule for convenience, because `create_order()` is the authority.
4. **Summary.** Each line with its extras, subtotal, "KSh 0" for delivery or collection, the total estimate, and a **Place order** button.

What is sent (no prices, ever):

```jsx
const payload = {
  items: items.map((l) => ({
    item: l.itemId, quantity: l.quantity,
    options: l.options.map((o) => o.id), note: l.note,
  })),
  fulfilment_type: fulfilment,
  payment_method: payment,
  contact_phone: phone.trim(),
  idempotency_key: attemptKey,
};
if (isDelivery) { payload.residence = ...; payload.room_number = ...; payload.delivery_instructions = ...; }
```

| Behaviour | How it works |
|---|---|
| **Duplicate protection** | `attemptKey = useState(newIdempotencyKey)` creates one UUID per visit to the page (`utils/ids.js` uses `crypto.randomUUID`, with a fallback). The button is disabled while the request is in flight. If the same request is repeated, the server returns the first order instead of creating a second. |
| **Success** | The cart is cleared and the user is sent to `/orders/<reference>` with `state: { placed: true }`, using `replace` so Back does not return to a finished checkout |
| **Server errors** | `fieldErrors(err)` turns the response into `{ field: message }`. Messages for `contact_phone`, `residence`, `room_number`, `delivery_instructions` and `payment_method` appear beside their inputs. Everything else (for example `items`, such as "Pilau is currently unavailable.") appears in a red alert, with a **Review your cart** link for item problems. |
| **Empty cart** | A friendly message instead of the form |
| **Not logged in** | The route is wrapped in `RequireAuth`, so the user logs in and returns to checkout |

**Order details and confirmation (`pages/customer/OrderDetail.jsx`)** loads `GET /orders/<reference>/` with `useParams`. One page serves as both the confirmation and the tracking view:

- A green "Thank you, your order is placed!" banner appears only when the page was opened from checkout (`useLocation().state.placed`).
- The reference, a `StatusBadge`, and a **Refresh status** button (there is no live updating yet).
- `OrderProgress`: Placed, Confirmed, Preparing, Ready, Completed as numbered dots (done, current, upcoming), or a cancelled notice.
- The items with extras and notes, the totals, and a details panel with placed date, collection or delivery details (destination, room, delivery status), payment, and contact phone.
- If the order does not exist **or belongs to someone else**, the page says "We couldn't find that order". The server's `404` is deliberately the same for both.

**My orders (`pages/customer/MyOrders.jsx`)** loads `GET /orders/` and shows a card per order (reference, date, fulfilment, status badge, a short item summary, total, View order). The All, Active and Past pills filter the list in the browser. Active means pending, confirmed, preparing or ready.

**Temporary payment wording.** M-Pesa is not built yet, so Checkout shows an info notice and OrderDetail shows "M-Pesa payment is not switched on yet. Your order is saved as unpaid..." for M-Pesa orders. Both are marked `TEMPORARY` in the code and must be replaced in Phase 6.

**Known limitations.** No order cancellation yet, no automatic status refresh (polling or push), and the `/account` page is still a placeholder.

---

## 9. Design system

All styling lives in `frontend/src/assets/styles/theme.css`, organised into numbered sections: tokens, base typography, utilities, buttons, navbar and brand, footer, hero, home sections, menu and food cards, cart and item modal, checkout and orders, reduced motion. The look comes from **design tokens**: named CSS variables defined once in `:root` and reused everywhere.

### 9.1 Brand direction

Fresh, energetic, welcoming and trustworthy. A bright green navbar and deep forest green surfaces, warm gold for actions and highlights, and warm cream as the page background. Layout inspiration: a polished food-commerce landing page (hero with photo, perks strip, popular menu cards, delivery banner), adapted to a campus feel.

### 9.2 Colour tokens

| Token | Value | Used for |
|---|---|---|
| `--ce-nav-green` | `#2ea817` | Navbar background |
| `--ce-green-700` | `#0f5a21` | Headings, outlines, active pills |
| `--ce-green-900` | `#06380f` | Footer, hero overlay, perks bar, dropdowns |
| `--ce-gold-500` | `#e4b100` | Primary buttons, active nav pill, highlights |
| `--ce-gold-600` | `#c99b00` | Gold hover state |
| `--ce-cream-50` | `#faf8f2` | Page background |
| `--ce-sand-100` | `#f1e9c6` | Soft section background, icon circles |
| `--ce-ink` | `#14231a` | Body text |

To restyle the whole site, change these values. Nothing else needs editing.

### 9.3 Typography

| Role | Font | Where |
|---|---|---|
| Body, UI, wordmark, hero line 1 | Plus Jakarta Sans (`--font-sans`) | Everything by default |
| Headings, prices, hero line 2, card titles | Fraunces (`--font-display`) | `h1`, `h2`, `h3`, `.font-display`, `.price` |

Hero headline: line 1 in crisp white sans (weight 800), line 2 in warm gold Fraunces italic. Fonts are loaded by `<link>` tags in `index.html`, with preconnect hints for speed.

### 9.4 Component catalogue

| Piece | Classes | Notes |
|---|---|---|
| Primary button | `.btn-ce` | Gold with dark green text, pill shape, lifts on hover |
| Secondary button | `.btn-ce-outline` | Green outline |
| On dark backgrounds | `.btn-outline-light.rounded-pill` | White outline |
| Navbar | `.ce-navbar` | Bright green, no border line. Links are pills and the active page is gold. |
| Brand lockup | `.brand`, `.brand-mark`, `.brand-name`, `.brand-sub` | 46 px white logo tile, heavy uppercase name, small wide-tracked subline |
| Hero | `.hero-photo`, `.hero-tag`, `.hero-title`, `.hero-stamp` | Photo, overlay gradient (darkest on the left for text contrast) |
| Perks bar | `.perks-bar`, `.perk` | Overlaps the hero's bottom edge |
| Food card | `.food-card`, `.food-img-wrap`, `.food-badges`, `.price` | 4:3 image crop, hover lift |
| Category pills | `.pill`, `.pill.active`, `.pill-row` | Horizontally scrollable on phones |
| Sticky filter bar | `.filter-bar` | `top: 62px` equals the navbar height. Change both if the navbar height changes. |
| Skeleton loader | `.skeleton` | Shimmer animation while the menu loads |
| Delivery banner | `.delivery-banner` | Image set from React with `style={{ "--banner-img": ... }}`, faded in with a CSS mask |
| Auth card, form focus | `.auth-card`, `.form-control:focus` | Green focus ring on inputs |
| Quantity stepper | `.qty-stepper`, `.qty-value` | Pill-shaped minus, number, plus control |
| Item modal | `.ce-modal`, `.modal-img`, `.option-row` | Rounded dialog. An extra's row highlights when its checkbox is ticked. |
| Cart | `.cart-line`, `.cart-thumb`, `.summary-card` | White cards per line and a sticky summary panel |
| Toast | `.cart-toast-wrap`, `.cart-toast`, `.cart-toast-link` | Fixed bottom-right confirmation |
| Panels | `.panel` | White rounded section card used on checkout and order pages |
| Choice cards | `.choice-card`, `.choice-icon` | Selectable radio cards. Selected state uses `:has(input:checked)`. |
| Order cards and banner | `.order-card`, `.order-ref`, `.confirm-banner` | My orders list items and the green thank-you banner |
| Progress tracker | `.progress-steps`, `.step-dot`, `.step-label` | Numbered dots joined by a line, gold for the current step |

### 9.5 Motion

- **Hero entrance:** elements with `.hero-anim` fade up in sequence. The delay is set inline with the `--d` variable (for example `style={{ "--d": "0.3s" }}`).
- **Delivery stamp:** fades in, then floats continuously (`stampFloat`).
- **Buttons:** lift on hover, press back down on click, and arrows slide right.
- **Cart toast:** slides up using the same `heroFadeUp` keyframes and is announced by screen readers (`role="status"`).
- **Reduced motion:** a media query at the end of the file turns animations and transitions off for visitors who ask their device for less motion.

### 9.6 Accessibility decisions

- Every input has a real `<label>` and errors are linked with `aria-describedby`.
- Decorative images have empty `alt`. Food photos use the item name.
- Visible keyboard focus rings on pills and the brand link; Bootstrap provides them on buttons.
- Gold buttons use dark green text (white on gold fails contrast).
- Motion respects `prefers-reduced-motion`.
- The item modal uses `role="dialog"` and `aria-modal`, is labelled by its title, closes with Escape, locks background scrolling and returns focus to where the user was. (It does not fully trap Tab focus yet. A focus trap is a possible improvement.)
- Quantity buttons carry labels such as "Increase quantity", and the number is in a live region.
- **Known contrast notes:** white text on `#2ea817` is about 3.1 to 1 (below the 4.5 to 1 guideline for small text), so `#1e8811` is the safer navbar colour. The gold `.eyebrow` text is low-contrast on cream backgrounds. Both are listed in [Roadmap](#15-roadmap) as polish items.

### 9.7 Image guidelines

| File | Purpose | Guidance |
|---|---|---|
| `assets/images/logo.png` | Logo in the brand tile | Icon only, square, transparent background, about 256 x 256 |
| `assets/images/hero.jpg` | Hero background | Wide landscape, at least 1920 px, compressed under about 300 KB |
| `assets/images/delivery.jpg` | Delivery banner | Wide, under about 200 KB |
| `backend/media/food/*` | Menu photos (uploaded in admin) | Bright, consistent crop. They are displayed at 4:3. |

Use your own photos or check the licence of any stock image and credit it here.

---

## 10. Business rules and data integrity

### 10.1 Implemented now

| Rule | Where enforced |
|---|---|
| Customers register themselves. Staff, manager and admin accounts are created only by an admin. | `RegisterSerializer.create` forces `role=customer` |
| One account per email address, case-insensitive | `validate_email` |
| Phone numbers stored as `2547XXXXXXXX` / `2541XXXXXXXX` | `normalize_ke_phone` |
| Strong passwords only | Django password validators, checked on the server |
| Login failures reveal nothing about which emails exist | Single generic error message |
| Money is exact | `DecimalField` on the server, integer cents in the cart |
| Hidden items, categories and extras do not appear on the public menu | `is_available` and `category.is_active` filters, `Prefetch` of available options |
| **Prices and totals are calculated by the server** from current database values. Browser prices are ignored. | `create_order()` and the input serializers |
| **Price snapshots.** Every order line stores name, unit price, extras and line total. | `OrderItem` fields |
| Unavailable items, inactive categories, switched-off extras and extras from another dish are rejected | `create_order()` |
| Quantity 1 to 20 per line, 1 to 30 lines, notes up to 200 characters | `OrderLineInputSerializer`, `OrderCreateSerializer` |
| Delivery orders need an active campus residence and a room number. Collection orders ignore delivery fields. | `create_order()` |
| **Delivery is free.** The fee is stored as `0.00` and the total equals the subtotal plus that fee. | `create_order()` |
| **Cash is only for collection orders.** Delivery orders must use M-Pesa. | `create_order()`. The checkout page mirrors this rule for convenience, but the server is the authority. |
| **All-or-nothing orders** | `transaction.atomic()` |
| **Duplicate submissions return the same order** | `idempotency_key` plus a unique database constraint |
| Customers see only their own orders (others get `404`) | `OrderViewSet.get_queryset` |
| Orders are looked up by an unguessable reference, not a sequential ID | `lookup_field = "reference"` |
| Brute-force and spam limits | Throttle scopes: login, register, order creation |
| Only logged-in users may write, anyone may read the menu | Default DRF permission `IsAuthenticatedOrReadOnly`, plus `IsAuthenticated` on orders |

### 10.2 Planned rules (from the blueprint)

1. **Payments.** `payment_status` will be changed only by the server. The M-Pesa callback will be verified, duplicate callbacks ignored (idempotency), and "payment succeeded" never trusted from the browser. A `Payment` attempts model arrives with M-Pesa.
2. **Stock.** Ordering an item will check and update inventory inside the order transaction.
3. **Delivery map pin.** A pin must fall inside the approved campus area. (Residence selection already guarantees a valid destination.)
4. **Status workflows** (below) will be enforced by staff endpoints. Only listed forward transitions are allowed.
5. **Reviews** only for the customer's own completed orders.
6. **Staff** see the cafeteria queue, with permissions enforced on the server (`IsStaffMember`, `IsManager`).

### 10.3 Status workflows

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Confirmed
    Pending --> Cancelled
    Confirmed --> Preparing
    Confirmed --> Cancelled
    Preparing --> Ready
    Ready --> Completed
    Completed --> [*]
    Cancelled --> [*]
```

```mermaid
stateDiagram-v2
    [*] --> Awaiting_assignment
    Awaiting_assignment --> Rider_assigned
    Rider_assigned --> Picked_up
    Picked_up --> Out_for_delivery
    Out_for_delivery --> Delivered
    Delivered --> [*]
```

New orders start as `pending`, and new deliveries as `awaiting_assignment`. Collection orders move Ready to Completed with no delivery record. For delivery orders, Delivered is followed by marking the order Completed. The transitions themselves are not enforced yet (that is Phase 7).

### 10.4 Data model

```mermaid
erDiagram
    USER ||--o| CUSTOMER_PROFILE : has
    USER ||--o{ ORDER : places
    FOOD_CATEGORY ||--o{ FOOD_ITEM : contains
    FOOD_ITEM ||--o{ CUSTOMIZATION_OPTION : offers
    ORDER ||--|{ ORDER_ITEM : contains
    FOOD_ITEM ||--o{ ORDER_ITEM : "snapshotted into"
    ORDER ||--o{ PAYMENT : "paid by"
    ORDER ||--o| DELIVERY : "may have"
    CAMPUS_RESIDENCE ||--o{ DELIVERY : "destination of"
    USER ||--o{ DELIVERY : "rider assigned"
    FOOD_ITEM ||--o| INVENTORY_RECORD : "stock of"
    ORDER ||--o{ REVIEW : "reviewed in"
```

**Built:** `USER`, `CUSTOMER_PROFILE`, `FOOD_CATEGORY`, `FOOD_ITEM`, `CUSTOMIZATION_OPTION`, `ORDER`, `ORDER_ITEM`, `DELIVERY`, `CAMPUS_RESIDENCE`. **Still planned:** `PAYMENT` (one row per payment attempt), the rider link on `DELIVERY`, `INVENTORY_RECORD`, `REVIEW`, and notifications.

For now `payment_method` and `payment_status` sit directly on `ORDER`. When M-Pesa is built, each attempt becomes a `PAYMENT` row that updates the order's status.

### 10.5 Order creation

Implemented in `apps/orders/services.py`. The full flow, with a diagram and the guarantees it gives, is in [section 6.9](#69-how-an-order-is-created-appsordersservicespy).

---

## 11. API reference

Base URL in development: `http://localhost:5173/api/v1/` (proxied to Django). All bodies are JSON. For write requests (`POST`) the `X-CSRFToken` header is required and the front end adds it automatically.

### 11.1 Authentication

| Method | Path | Access | Success | Errors |
|---|---|---|---|---|
| GET | `/auth/csrf/` | Anyone | `204`, sets `csrftoken` cookie | |
| POST | `/auth/register/` | Anyone (CSRF, throttled) | `201` `{ "user": {...} }` and a session cookie | `400` field errors, `403` CSRF, `429` throttled |
| POST | `/auth/login/` | Anyone (CSRF, throttled) | `200` `{ "user": {...} }` and a session cookie | `400` invalid credentials, `403`, `429` |
| POST | `/auth/logout/` | Logged in | `204` | `403` if not logged in or CSRF missing |
| GET | `/auth/me/` | Anyone | `200` `{ "user": {...} }` or `{ "user": null }` | |

Register request:

```json
{
  "first_name": "Amina",
  "last_name": "Wanjiru",
  "email": "amina@example.com",
  "phone": "0712 345 678",
  "customer_type": "student",
  "institution_id": "A123456",
  "password": "Campus!Eats2026"
}
```

User object returned:

```json
{
  "id": 7,
  "email": "amina@example.com",
  "first_name": "Amina",
  "last_name": "Wanjiru",
  "role": "customer",
  "phone": "254712345678",
  "customer_type": "student",
  "institution_id": "A123456"
}
```

Validation errors use DRF's shape, `{ "field": ["message", ...] }`, for example `{ "password": ["This password is too common."] }`. Invalid login returns `{ "non_field_errors": ["Invalid email or password."] }`.

### 11.2 Menu (read-only)

| Method | Path | Query parameters |
|---|---|---|
| GET | `/menu/categories/` | |
| GET | `/menu/items/` | `category=<id>`, `is_available=true`, `search=<text>` |
| GET | `/menu/items/{id}/` | |

Item shape:

```json
{
  "id": 1,
  "category": 1,
  "category_name": "Quick Bites & Street Food",
  "name": "Smocha",
  "description": "Soft layered chapati rolled with a two-egg omelette...",
  "price": "70.00",
  "image": "http://localhost:5173/media/food/smocha.jpeg",
  "is_available": true,
  "prep_minutes": 15,
  "options": [
    { "id": 1, "name": "Extra Smokie", "extra_price": "40.00" },
    { "id": 2, "name": "Extra Chapati", "extra_price": "20.00" }
  ]
}
```

Prices are strings on purpose: JSON numbers are floating-point, strings keep money exact. React converts with `Number(item.price)` for display only.

### 11.3 Orders (login required)

| Method | Path | Success | Errors |
|---|---|---|---|
| POST | `/orders/` | `201` with the new order. `200` with the existing order if the same `idempotency_key` was already used. | `400` validation, `403` not logged in or CSRF missing, `429` throttled (30 per hour) |
| GET | `/orders/` | `200` list of **your** orders, newest first | `403` not logged in |
| GET | `/orders/{reference}/` | `200` one of your orders | `404` if it does not exist **or belongs to someone else** |

The blueprint planned `/orders/{id}/`. The implementation uses the order reference instead (see [ADR-13](#14-architecture-decisions)).

Create request (no prices are accepted, any extra keys are ignored):

```json
{
  "items": [
    { "item": 1, "quantity": 2, "options": [1], "note": "No onions" }
  ],
  "fulfilment_type": "delivery",
  "payment_method": "mpesa",
  "contact_phone": "0712 345 678",
  "residence": 2,
  "room_number": "B12",
  "delivery_instructions": "Call when outside",
  "idempotency_key": "6f1d6a52-0a3e-4a3b-8f0c-2f5a4f6f1c11"
}
```

| Field | Rules |
|---|---|
| `items` | 1 to 30 lines. Each has `item` (menu item id), `quantity` (1 to 20), optional `options` (option ids belonging to that item, max 20) and optional `note` (max 200 characters) |
| `fulfilment_type` | `collection` or `delivery` |
| `payment_method` | `mpesa` or `cash`. Cash is only valid with `collection`. |
| `contact_phone` | Optional. Defaults to the phone number on the customer's profile. Normalised to `254...`. |
| `residence`, `room_number` | Required for `delivery`. Ignored for `collection`. `residence` must be an active residence. |
| `delivery_instructions` | Optional, max 255 characters |
| `idempotency_key` | Optional UUID. Generate one per checkout attempt. Re-sending it returns the original order instead of creating a duplicate. |

Order returned:

```json
{
  "reference": "CE-261204-7K4Q",
  "status": "pending", "status_display": "Pending",
  "fulfilment_type": "delivery", "fulfilment_display": "Campus delivery",
  "payment_method": "mpesa", "payment_method_display": "M-Pesa",
  "payment_status": "unpaid", "payment_status_display": "Unpaid",
  "contact_phone": "254712345678",
  "subtotal": "220.00", "delivery_fee": "0.00", "total": "220.00",
  "created_at": "2026-12-04T12:30:00+03:00",
  "items": [
    {
      "id": 5, "food_item": 1, "name": "Smocha", "unit_price": "70.00",
      "options": [{ "id": 1, "name": "Extra Smokie", "extra_price": "40.00" }],
      "options_price": "40.00", "quantity": 2, "note": "No onions", "line_total": "220.00"
    }
  ],
  "delivery": {
    "destination_name": "Residence B", "room_number": "B12",
    "instructions": "Call when outside",
    "status": "awaiting_assignment", "status_display": "Awaiting assignment"
  }
}
```

For a collection order `delivery` is `null`.

Validation errors use the same shape as elsewhere, but note that a field's message can be **a string or a list of strings**, for example `{ "items": ["Pilau is currently unavailable."] }` or `{ "payment_method": "Cash is only available for collection orders. Please pay by M-Pesa for delivery." }`. Front-end code must handle both.

### 11.4 Delivery (read-only)

| Method | Path | Result |
|---|---|---|
| GET | `/delivery/residences/` | List of active residences: `id`, `name`, `description`, `latitude`, `longitude` |

### 11.5 Planned endpoints

`/orders/{reference}/cancel/`, `/payments/initiate/`, `/payments/callback/`, `/delivery/{id}/`, `/staff/orders/`, `/staff/deliveries/`, `/staff/dashboard/`, `/reviews/`.

---

## 12. Security checklist

| Area | Status | Detail |
|---|---|---|
| Password hashing | Done | Django's built-in hashing. No plain-text passwords. |
| Password rules | Done | Server-side validators |
| Secrets out of Git | Done | `.env` ignored, `.env.example` committed |
| Session cookie HttpOnly | Done | JavaScript cannot read the session |
| CSRF protection | Done | Token cookie plus header, enforced on login, register and logout, with a test |
| Rate limiting | Done | Login and register throttles |
| Roles cannot be self-assigned | Done | Role forced to `customer`, with a test |
| No account enumeration at login | Done | Generic error |
| Secure cookies in production | Done in settings | Applies when `DEBUG=False` over HTTPS |
| Server-side role permissions | Building blocks done | `IsStaffMember`, `IsManager` ready for staff endpoints |
| Backend-calculated prices and totals | Done | `create_order()` recalculates everything from the database. Tested with fake client prices. |
| Order snapshots (name, price, extras) | Done | `OrderItem` copies values at purchase time |
| Orders visible only to their owner | Done | Queryset filtered by user, others get `404` |
| Unguessable order lookup | Done | Reference code instead of sequential IDs |
| Duplicate order protection | Done | Idempotency key plus a unique database constraint |
| Order creation rate limit | Done | `order_create` throttle, 30 per hour |
| Payment callback verification, idempotency | Planned | Phase 6 |
| Delivery pin limited to the campus area | Planned | Map step after checkout. Residence selection already guarantees an approved destination. |
| CORS and `ALLOWED_HOSTS` for deployment | Planned | Phase 10 |
| Dependency updates and `pip` audit | Planned | Before submission |

---

## 13. Git workflow

### 13.1 Branching

- `main` always contains working code.
- Each piece of work happens on a short-lived feature branch, then merges into `main`.

| Branch (examples used so far) | Purpose |
|---|---|
| `feature/landing-and-menu-ui` | First home and menu design |
| `feature/ui-polish` | Photo hero, logo, navbar dropdown, banner |
| `feature/hero-and-brand-polish` | Reference navbar, brand lockup, animation, fonts |
| `feature/auth-api` | Register, login, logout, CSRF, tests, React auth |
| `docs/project-readme` | README and learning guide |
| `feature/checkout-and-orders-ui` | Checkout, order details and confirmation, My orders |
| `feature/cart-and-orders-api` | Cart, order and delivery models, orders API, tests |

```powershell
git checkout -b feature/cart
# ...work and commit...
git push -u origin feature/cart
git checkout main
git merge feature/cart
git push
```

### 13.2 Commit messages

Format: `type(scope): short description`.

| Type | Use for |
|---|---|
| `feat` | New functionality |
| `fix` | Bug fix |
| `chore` | Setup and tooling |
| `docs` | Documentation |
| `test` | Tests |
| `refactor` | Restructuring without changing behaviour |

Examples used in this project: `feat(accounts,menu): add user and menu models, admin and read-only menu API`, `feat(auth): add register, login, logout, session and CSRF endpoints with tests`.

### 13.3 Safety rules

- Check `git status` before every commit. `.env`, `backend/media/`, `.venv/` and `node_modules/` must **not** appear.
- If a secret is ever committed, change that secret. Deleting the file later does not remove it from history.
- Commit at least once per working session. Small commits make a convincing history.
- Tag milestones, for example `git tag -a v0.2 -m "Auth complete"` then `git push --tags`.

### 13.4 Lessons from this project

Real problems met while building, and the habit that prevents each:

| What happened | Habit |
|---|---|
| A second, empty Git repository was created inside `backend/` (VS Code showed `master*` and files with both `U` and `M`) | Check `Test-Path backend\.git`. If a nested repo exists and has no commits, move it out of the project. |
| `git add backend/apps` would have swept up an unreviewed, unwanted migration | Run `git status --short` first and read it. Add specific paths. |
| Migrations were deleted while their tables still existed | Roll back with `python manage.py migrate <app> <previous migration>` **before** deleting a migration file. |
| Instructions were run from the wrong folder (`backend\backend\...`, "Found 0 tests") | Read the prompt. Know whether you are in the repo root or in `backend`. |
| Expected-output text was pasted as if it were a command | Paste only what is inside a code block. |
| A `startapp` app had no `urls.py`, which crashed `makemigrations` | Run `python manage.py check` after adding an app or a URL include. |
| A queryset edit deleted the `serializer_class` line below it | When told to replace a whole file, replace the whole file. Diff your changes in Source Control before committing. |

### 13.5 Polishing and small changes

Polish on a short-lived branch such as `polish/checkout-and-orders-pages`, then merge it.

```powershell
git checkout -b polish/checkout-and-orders-pages     # uncommitted edits come along
git status --short                                    # what changed?
git diff                                              # read the changes
git add path\to\file1 path\to\file2                   # name files, avoid "git add ."
git commit -m "style(checkout): tighten spacing on mobile"
git push -u origin polish/checkout-and-orders-pages   # later: git push
```

| Commit type | Use for |
|---|---|
| `style` | Visual-only changes |
| `fix` | A bug found while polishing |
| `refactor` | Tidying code without changing behaviour |
| `docs` | Documentation |

| I want to... | Command |
|---|---|
| Stage part of a file | `git add -p path\to\file` |
| Unstage a file | `git restore --staged path\to\file` |
| Discard my edits to a file (permanent) | `git restore path\to\file` |
| Fix the last commit before pushing | `git add file` then `git commit --amend` |
| Undo a pushed commit | `git revert <hash>` |
| Park unfinished work | `git stash` and later `git stash pop` |

Before merging, run `npm run build` in `frontend/` and `python manage.py test` in `backend/`. Never force-push `main`. Mark milestones with tags, for example `git tag -a v0.5 -m "Phase 5: cart, orders and checkout"`.

---

## 14. Architecture decisions

| # | Decision | Reasoning |
|---|---|---|
| ADR-1 | React and Django as **separate applications** talking through a REST API | Blueprint requirement. Clear separation, and the same API serves the future staff dashboard. |
| ADR-2 | Vite **dev proxy** for `/api` and `/media` | One origin in the browser: no CORS pain, cookies and CSRF just work. Production mirrors this by letting Django serve the build. |
| ADR-3 | **Session cookies with CSRF**, not JWT in `localStorage` | The session cookie is HttpOnly, so XSS cannot steal it. Simpler and safer for a first-party web app. |
| ADR-4 | **Login with email** and password | Easier for students. Implemented by storing the email as the username and looking accounts up by email. |
| ADR-5 | Only customers self-register. Staff and managers are **created by admins**. | Prevents privilege escalation through the public API. |
| ADR-6 | **Guest checkout removed** (a change from blueprint requirement FR-02) | Ordering requires an account. This removes the need for guest verification, a public tracking page and guest contact fields, and ties order history, reviews and tracking to a user. Tracking lives in the customer dashboard. |
| ADR-7 | **Hybrid Django templates** for selected server-rendered pages | Planned for printable receipts (`/receipts/<ref>/`), the printable daily sales report, HTML order emails, and the production shell that serves the React build. Interactive pages stay in React, so template syntax never appears inside React pages. |
| ADR-8 | Money stored as `Decimal` and sent as strings | Exact arithmetic |
| ADR-9 | Frontend structure follows the blueprint: `components`, `layouts`, `pages`, `services`, `context`, `hooks`, `routes` | Predictable places for everything |
| ADR-10 | Phone numbers normalised to `254...` at registration | Required by M-Pesa and avoids messy data later |
| ADR-11 | Design tokens in CSS variables and a single `theme.css` | One place to rebrand |
| ADR-12 | Project package named `_campus_eats` | Name chosen at `startproject`. Works the same as the conventional `config`. |
| ADR-13 | Orders are looked up by a **reference** (`CE-261204-7K4Q`) instead of a numeric ID | Unguessable and easy to read out at the counter. A deliberate change from the blueprint's `/orders/{id}/`. |
| ADR-14 | An **idempotency key** per checkout attempt | A double click or a retry can never create two orders |
| ADR-15 | **Cash only for collection** orders | The blueprint says "cash at collection" and riders do not handle money in Version 1. This is an interpretation that can be changed in `create_order()`. |
| ADR-16 | `payment_method` and `payment_status` live on `Order` for now. A `Payment` attempts model arrives with M-Pesa in Phase 6. | Fewer moving parts until payments are built |
| ADR-17 | `DEFAULT_AUTO_FIELD = BigAutoField` pinned in settings. Django 5.2 LTS installed. | The default primary-key type differs between Django versions and caused unwanted "alter id" migrations. An explicit setting makes behaviour version-proof. |
| ADR-18 | The cart is React state mirrored to `localStorage`, with money held in integer cents | Survives refresh and avoids floating-point errors. The cart is not sensitive and the server stays the authority on prices. |
| ADR-19 | The delivery destination is **copied** onto the delivery record | Renaming or deactivating a residence never changes past orders |
| ADR-20 | Multi-step business rules live in a **service layer** (`orders/services.py`) | Views stay thin and the rules are easy to test |
| ADR-21 | One page serves as both **order confirmation and order details** (`/orders/:reference`), with a thank-you banner shown only right after checkout | Customers get the same trustworthy view later when they come back to track the order |
| ADR-22 | The idempotency key is generated **once per visit to the checkout page** | Retrying the same request (double click, flaky network) cannot create a second order |
| ADR-23 | The UI shows temporary, honest notices that M-Pesa is not live yet, and orders are saved as unpaid | Avoids implying that a payment happened. The notices are replaced in Phase 6. |

---

## 15. Roadmap

### 15.1 Blueprint phases

| Phase | Work | Status |
|---|---|---|
| 1. Planning | Requirements, architecture, wireframes | Done (blueprint v1.0) |
| 2. Setup | Repo, React and Django, PostgreSQL, environment config | Done |
| 3. Backend foundation | Custom user, roles, menu models, serializers, permissions, tests | Done. Menu API tests and a menu seed command still to add. |
| 4. Customer frontend | Layout, home, menu, login and register, navigation | Done. Food details page, About and Contact content pending. |
| **5. Cart and checkout** | Cart state, order API, collection or delivery, destination form | **Done except the map pin.** The cart, the orders and delivery API, and the checkout, confirmation and My orders pages are built and tested. |
| 6. Payments | Cash at collection, M-Pesa sandbox | Planned |
| 7. Staff operations | Dashboard, order queue, menu management, inventory, delivery assignment | Planned |
| 8. Tracking and notifications | Customer account dashboard, order tracking, notifications | Planned |
| 9. Testing and refinement | Functional, permission, integration, responsive, usability | Planned |
| 10. Deployment and handover | Deploy, document, user guide | Planned |

### 15.2 Phase 5 plan

- [x] **5A. Cart:** `CartProvider`, working Add to Cart with a customisation modal, cart page, toast, persistence
- [x] **5B. Orders API:** `Order`, `OrderItem`, `Delivery`, `CampusResidence`, `create_order()` service, endpoints, 17 order tests
- [x] **5C. Checkout:** collection or delivery choice, residence picker, room number and instructions, payment method (cash only for collection), summary showing delivery KSh 0, "Place order" with an idempotency key, cart cleared on success
- [x] **5C. Order confirmation** page and a **My orders** list
- [ ] Map pin for delivery (Leaflet and OpenStreetMap), after the core flow works

### 15.3 Known gaps and polish list

- Add tests for the menu API and a `seed_menu` management command
- Wire up the API schema (drf-spectacular) at `/api/schema/` and a docs page
- Replace placeholder hours, email and phone in `Footer.jsx` and `Contact.jsx`
- Design and write About and Contact pages
- Check navbar and eyebrow colour contrast (see [9.6](#96-accessibility-decisions))
- Compress hero and banner images
- Food details page (the item modal currently covers this)
- Customer profile page at `/account` (the orders list is done)
- Make validation error messages consistent (always a list of strings)
- Verify `settings.py` matches section 6.1 item by item, including a single `DEFAULT_AUTO_FIELD` line
- Replace the temporary M-Pesa notices in `Checkout.jsx` and `OrderDetail.jsx` when payments go live
- Order cancellation (`/orders/{reference}/cancel/`) and automatic status updates

---

## 16. Troubleshooting

Problems met while building this project, with fixes.

| Symptom | Cause | Fix |
|---|---|---|
| `ERROR: Operation cancelled by user` during `pip install` | Install interrupted (Ctrl+C or window closed) | Run the install again and wait for `Successfully installed` |
| `pip install -r requirements.txt` fails or shows odd characters | `pip freeze > file` in PowerShell writes UTF-16 | Use `pip freeze \| Out-File requirements.txt -Encoding ascii` |
| `.ps1 cannot be loaded because running scripts is disabled` | PowerShell policy | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `"BASE_DIR" is not defined` | `environ.Env.read_env(BASE_DIR / ".env")` placed above the line that defines `BASE_DIR` | Define `BASE_DIR` first, then set up `env` |
| `ModuleNotFoundError: apps` | Missing `apps/__init__.py`, or `name` in `apps.py` is not `apps.accounts` / `apps.menu` | Fix both |
| `relation "accounts_user" does not exist` or admin errors on first migrate | Migrated before `AUTH_USER_MODEL` was set | Reset the database, delete migration files except `__init__.py`, migrate again |
| Red SQL "syntax error at or near USER" in the VS Code database extension | The extension's linter is confused. The statements still ran. | Ignore. Verify in the explorer. |
| `Failed to resolve import "react-router-dom"` | Packages not installed in `frontend/` | `cd frontend`, then `npm install react-router-dom axios bootstrap bootstrap-icons`, restart `npm run dev` |
| `Failed to resolve import ".../logo.png"` | Image file missing | Add the file at that path before saving the import |
| Menu page empty but the API URL works in the browser | Django not running, or Vite not restarted after editing `vite.config.js` | Start `runserver`, restart `npm run dev` |
| Food photos missing | `/media` not proxied, or `MEDIA_ROOT` not set | Check `vite.config.js` and `settings.py` |
| Page layout oddly centred | Leftover Vite template CSS | Empty `src/index.css`, delete `App.css` |
| `403 CSRF Failed` | Using `127.0.0.1:5173`, or the csrf endpoint not called | Use `http://localhost:5173`. Confirm `/api/v1/auth/csrf/` returns `204` in the Network tab. |
| `429 Too Many Requests` | Rate limit hit | Wait a minute, or restart the Django server |
| Tests: `permission denied to create database` | Database user cannot create the test database | `ALTER USER campuseats_user CREATEDB;` |
| Food card titles lose the serif font | `.font-display` missing from the heading rule in `theme.css` | Keep `h1, h2, h3, .font-display { ... }` |
| `ModuleNotFoundError: No module named 'apps.orders.urls'` | A new app has no `urls.py` (`startapp` does not create one) | Create `urls.py` in the app, then run `python manage.py check` |
| `AssertionError: 'FoodItemViewSet' should either include a serializer_class` | Replacing the `queryset` block also removed the `serializer_class` line under it | Restore `serializer_class = FoodItemSerializer`. When told to replace a whole file, replace the whole file. |
| `Program 'pip.exe' failed to run: An Application Control policy has blocked this file` | Windows blocks the pip launcher | Use `python -m pip ...` |
| Unexpected `0002_alter_..._id` migrations in `accounts` or `menu` | The primary-key default differs between Django versions (AutoField vs BigAutoField) | Define `DEFAULT_AUTO_FIELD` once in settings, run `makemigrations`, and read the output before committing. Roll back with `migrate <app> <migration>` before deleting a migration file. |
| `Found 0 test(s)` | Tests were run from the repo root | `cd backend` then `python manage.py test` |
| `Cannot find path '...\backend\backend\...'` | The prompt is already inside `backend` | Drop the `backend\` prefix, or `cd ..` |
| VS Code status bar shows `master*` and files show both `U` and `M` | A second Git repository exists at `backend/.git` | `Test-Path backend\.git`. If it has no commits, move it out of the project. |
| `git add backend/apps` includes files you did not intend | A broad `git add` adds everything, including stray migrations | Run `git status --short` first, then add specific paths |
| PowerShell: `The term 'Migrations' is not recognized` | Expected-output text was pasted as a command | Paste only what is inside a code block |
| After `migrate <app> zero`, `runserver` warns about unapplied migrations | The rollback is intentional | Run `python manage.py migrate` when you are ready to re-apply |

---

## 17. Glossary

| Term | Meaning |
|---|---|
| API / endpoint | A URL the front end calls to read or change data |
| REST | A style of API using URLs for things and HTTP methods (GET, POST...) for actions |
| JSON | The text format used to send data between React and Django |
| SPA | Single-page application: one page loaded once, with JavaScript changing what you see |
| Component | A reusable piece of React interface (a function that returns markup) |
| Props / state | Data passed into a component / data a component remembers and that triggers re-renders when changed |
| Hook | A React function starting with `use` (`useState`, `useEffect`, our own `useAuth`) |
| Context | A way to share data (like the logged-in user) across components without passing props |
| Route guard | A component that checks login or role before showing a page |
| Proxy | A middleman. Vite forwards `/api` requests to Django. |
| Origin | Scheme, host and port together, for example `http://localhost:5173` |
| CORS | Browser rules for requests between different origins |
| CSRF | An attack where another site makes your browser send a request with your cookies. Prevented with a secret token. |
| Session | Server-side record of a logged-in user, found through the `sessionid` cookie |
| HttpOnly cookie | A cookie JavaScript cannot read |
| Model | A Python class describing a database table |
| Migration | A file that applies model changes to the database |
| ORM | Django's way to use Python instead of writing SQL |
| Serializer | Validates incoming data and converts models to JSON and back |
| ViewSet / View | The code that handles a request |
| Router | Generates URLs from viewsets |
| Permission class | A rule deciding who may use an endpoint |
| Throttle | A limit on how often a client may call an endpoint |
| Middleware | Code that runs on every request before and after the view |
| N+1 queries | A performance problem: one query for a list plus one more for every item |
| Transaction | A group of database changes that all succeed or all fail |
| Idempotency | Doing the same operation twice has the same effect as doing it once (important for payment callbacks) |
| Snapshot | A copy of a value (like a price) saved at the time of purchase |
| Design token | A named style value, such as `--ce-gold-500`, defined once and reused |
| Debounce | Waiting until the user stops typing before acting |
| Fixture / seed | Sample data inserted so the app has something to show |
| ADR | Architecture decision record: a short note of what was decided and why |
| Primary key / BigAutoField | The unique ID column of each table, and the 64-bit automatic type pinned with `DEFAULT_AUTO_FIELD` |
| Service layer | Plain Python functions (such as `create_order`) that hold multi-step business rules so views stay thin |
| Lookup field | The value used in a URL to find one record. Orders use `reference` instead of the numeric ID. |
| Portal | A React feature that renders a component elsewhere in the page (the item modal renders into `document.body`) |
| localStorage | Small browser storage used to keep the cart between visits |
| Estimate vs authoritative total | The cart's total is a browser estimate. The server's total, calculated from database prices, is the real one. |
| Nested repository | A second `.git` folder inside a project folder, which confuses Git tools |
