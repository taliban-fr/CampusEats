from io import StringIO

from django.core.management import call_command
from django.test import TestCase

from .models import CampusResidence


class LoadResidencesTests(TestCase):
    def test_loads_all_residences_and_hides_the_others(self):
        CampusResidence.objects.create(name="Old Placeholder")
        call_command("load_residences", "--deactivate-others", stdout=StringIO())
        self.assertEqual(CampusResidence.objects.filter(is_active=True).count(), 18)
        self.assertFalse(CampusResidence.objects.get(name="Old Placeholder").is_active)
        achievers = CampusResidence.objects.get(name="Achievers Hostel")
        self.assertEqual(str(achievers.latitude), "-0.398216")