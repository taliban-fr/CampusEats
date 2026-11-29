from django.core.management.base import BaseCommand
from apps.menu.models import FoodCategory, FoodItem, CustomizationOption


class Command(BaseCommand):
    help = 'Populates the database with sample CampusEats categories and menu items'

    def handle(self, *args, **kwargs):
        menu_data = [
            {
                "category": "Quick Bites & Street Food",
                "description": "Fast, affordable campus favorites like chapati, smokies, and samosas.",
                "items": [
                    {
                        "name": "Campus Chapati Smokie Rolex",
                        "description": "Soft layered chapati rolled with a two-egg omelette, two smokies, kachumbari, and house mayo.",
                        "price": 180,
                        "prep_minutes": 8,
                        "options": [
                            {"name": "Extra Smokie", "extra_price": 50},
                            {"name": "Add Avocado", "extra_price": 40},
                        ]
                    },
                    {
                        "name": "Crispy Beef Samosa Trio",
                        "description": "Three golden-fried spiced minced beef samosas served with fresh lemon wedges and chili dip.",
                        "price": 150,
                        "prep_minutes": 5,
                        "options": [
                            {"name": "Extra Chili Dip", "extra_price": 20},
                            {"name": "Add 1 Extra Samosa", "extra_price": 50},
                        ]
                    },
                    {
                        "name": "Loaded Mutura & Kachumbari Bowl",
                        "description": "Grilled spiced Kenyan sausage chopped and served with tangy tomato-onion kachumbari.",
                        "price": 120,
                        "prep_minutes": 7,
                        "options": [
                            {"name": "Extra Spicy Pili-Pili", "extra_price": 0},
                            {"name": "Add Roast Potato", "extra_price": 50},
                        ]
                    },
                ]
            },
            {
                "category": "Heavy Meals & Combos",
                "description": "Filling plates with ugali, rice, pilau, and stews for hungry students.",
                "items": [
                    {
                        "name": "Student Special Beef Pilau",
                        "description": "Spiced coastal-style beef pilau served with fresh kachumbari and spicy pili-pili sauce.",
                        "price": 300,
                        "prep_minutes": 12,
                        "options": [
                            {"name": "Large Portion", "extra_price": 100},
                            {"name": "Extra Beef Chunks", "extra_price": 120},
                        ]
                    },
                    {
                        "name": "Ugali, Sukuma Wiki & Wet Fry Beef",
                        "description": "Generous serving of hot ugali, sautéed greens, and tender pan-fried beef stew.",
                        "price": 280,
                        "prep_minutes": 15,
                        "options": [
                            {"name": "Add Fried Egg", "extra_price": 40},
                            {"name": "Extra Ugali", "extra_price": 50},
                        ]
                    },
                    {
                        "name": "Githeri Special with Avocado",
                        "description": "Slow-cooked maize and beans fried with onions, tomatoes, coriander, and topped with sliced avocado.",
                        "price": 160,
                        "prep_minutes": 10,
                        "options": [
                            {"name": "Add Beef Cubes", "extra_price": 80},
                            {"name": "Add Chapati", "extra_price": 30},
                        ]
                    },
                ]
            },
            {
                "category": "Burgers & Fries",
                "description": "Loaded burgers, masala chips, and crispy chicken combos.",
                "items": [
                    {
                        "name": "Masala Chips & Quarter Chicken",
                        "description": "Crispy fries tossed in tangy spicy masala sauce, served with a grilled quarter chicken.",
                        "price": 450,
                        "prep_minutes": 15,
                        "options": [
                            {"name": "Extra Garlic Mayo", "extra_price": 30},
                            {"name": "Upgrade to Half Chicken", "extra_price": 250},
                        ]
                    },
                    {
                        "name": "The Dean's Double Smash Burger",
                        "description": "Two juicy beef patties, melted cheddar, caramelized onions, lettuce, and house burger sauce.",
                        "price": 500,
                        "prep_minutes": 14,
                        "options": [
                            {"name": "Add Regular Fries", "extra_price": 120},
                            {"name": "Extra Cheese Slice", "extra_price": 60},
                        ]
                    },
                ]
            },
            {
                "category": "Drinks & Smoothies",
                "description": "Fresh juices, sodas, milkshakes, and iced coffee for study sessions.",
                "items": [
                    {
                        "name": "Late-Night Study Iced Mocha",
                        "description": "Double-shot espresso blended with cold milk, chocolate syrup, and ice.",
                        "price": 250,
                        "prep_minutes": 5,
                        "options": [
                            {"name": "Large Cup (500ml)", "extra_price": 70},
                            {"name": "Whipped Cream Topping", "extra_price": 50},
                        ]
                    },
                    {
                        "name": "Fresh Mango & Passion Smoothie",
                        "description": "Chilled blend of ripe Kenyan mangoes and fresh passion fruit pulp.",
                        "price": 200,
                        "prep_minutes": 5,
                        "options": [
                            {"name": "Add Chia Seeds", "extra_price": 30},
                            {"name": "Large Cup (500ml)", "extra_price": 60},
                        ]
                    },
                ]
            }
        ]

        for cat_data in menu_data:
            category, _ = FoodCategory.objects.get_or_create(
                name=cat_data["category"],
                defaults={
                    "description": cat_data["description"],
                    "is_active": True
                }
            )
            
            for item_data in cat_data["items"]:
                food_item, created = FoodItem.objects.get_or_create(
                    category=category,
                    name=item_data["name"],
                    defaults={
                        "description": item_data["description"],
                        "price": item_data["price"],
                        "prep_minutes": item_data["prep_minutes"],
                        "is_available": True
                    }
                )
                
                if created:
                    for opt in item_data["options"]:
                        CustomizationOption.objects.create(
                            food_item=food_item,  # Adjust ForeignKey field name if needed
                            name=opt["name"],
                            extra_price=opt["extra_price"],
                            is_available=True
                        )

        self.stdout.write(self.style.SUCCESS('Successfully seeded CampusEats menu!'))
