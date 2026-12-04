from django.core.management.base import BaseCommand

from apps.delivery.models import CampusResidence

SAMPLE = [
    ("Residence A", "Sample entry. Rename it in the admin."),
    ("Residence B", "Sample entry. Rename it in the admin."),
    ("Residence C", "Sample entry. Rename it in the admin."),
]


class Command(BaseCommand):
    help = "Create sample campus residences (rename or replace them in the admin)."

    def handle(self, *args, **options):
        created = 0
        for name, description in SAMPLE:
            _, was_created = CampusResidence.objects.get_or_create(
                name=name, defaults={"description": description}
            )
            created += int(was_created)
        self.stdout.write(self.style.SUCCESS(f"{created} residence(s) created."))