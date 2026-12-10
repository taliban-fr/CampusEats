from decimal import Decimal

from django.core.management.base import BaseCommand

from apps.delivery.models import CampusResidence

RESIDENCES = [
    ("Achievers Hostel", "-0.3982156506504638", "36.95625457344427"),
    ("Archbishop Kirima Memorial Hostels", "-0.39393410536896195", "36.95307453588894"),
    ("Baraka Hostel", "-0.39238281111220996", "36.96584149698936"),
    ("Bella Residence", "-0.3973547749336329", "36.9560071938083"),
    ("Grace Apartments", "-0.3970033213915722", "36.95779416134148"),
    ("Innovators Apartments", "-0.39869859796275775", "36.95679426638869"),
    ("Kimathi Student Centre Hostels (Greens)", "-0.39747537882327677", "36.957010956348476"),
    ("Kings & Queens Hostel", "-0.40377088552185075", "36.95443224781019"),
    ("Maisha Hostels", "-0.39456071343292176", "36.9641463409771"),
    ("New Sunrise Hostel", "-0.39443197045442224", "36.964832151239605"),
    ("Nyeri View Hostel", "-0.3958074120778282", "36.94556423260759"),
    ("Paradise Hostels", "-0.3980761791518678", "36.95668909128286"),
    ("Takimu Apartments", "-0.392836466117305", "36.96575763424513"),
    ("Tamaal Hostel A", "-0.39483965654617864", "36.9629281735966"),
    ("Urban Suites", "-0.3927153972176409", "36.96621256602852"),
    ("Wamu Apartments", "-0.3932089120593861", "36.96358844153003"),
    ("Prides Hostel", "-0.402451271373256", "36.95330572008052"),
    ("El Shadai Hostels", "-0.40339538558264126", "36.95431423061946"),
]


def six_places(value):
    return Decimal(value).quantize(Decimal("0.000001"))


class Command(BaseCommand):
    help = "Create or update the campus residences with their map coordinates."

    def add_arguments(self, parser):
        parser.add_argument(
            "--deactivate-others",
            action="store_true",
            help="Hide residences that are not in this list. They are not deleted.",
        )

    def handle(self, *args, **options):
        created = updated = 0
        for name, lat, lng in RESIDENCES:
            _, was_created = CampusResidence.objects.update_or_create(
                name=name,
                defaults={"latitude": six_places(lat), "longitude": six_places(lng), "is_active": True},
            )
            created += int(was_created)
            updated += int(not was_created)
        self.stdout.write(self.style.SUCCESS(f"{created} created, {updated} updated."))

        if options["deactivate_others"]:
            hidden = (
                CampusResidence.objects.exclude(name__in=[r[0] for r in RESIDENCES])
                .filter(is_active=True)
                .update(is_active=False)
            )
            self.stdout.write(self.style.WARNING(f"{hidden} other residence(s) hidden."))