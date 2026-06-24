from django.core.management.base import BaseCommand
from projects.models import Project, ProjectMember


class Command(BaseCommand):
    help = (
        "Ensure every project's creator holds the 'owner' role. Repairs legacy data "
        "predating the auto-enroll-as-owner logic in ProjectViewSet.perform_create: "
        "creates a missing membership or promotes the creator if they were left with "
        "a lesser role, so every project always has at least one owner."
    )

    def handle(self, *args, **options):
        fixed = 0
        for project in Project.objects.select_related('created_by').all():
            if not project.created_by_id:
                continue
            member, created = ProjectMember.objects.get_or_create(
                project=project,
                user=project.created_by,
                defaults={'role': 'owner'},
            )
            if created:
                self.stdout.write(f"Created owner membership: {project.name} -> {project.created_by.username}")
                fixed += 1
            elif member.role != 'owner':
                member.role = 'owner'
                member.save(update_fields=['role'])
                self.stdout.write(f"Promoted to owner: {project.name} -> {project.created_by.username}")
                fixed += 1

        if fixed == 0:
            self.stdout.write(self.style.SUCCESS("All project creators already hold the owner role."))
        else:
            self.stdout.write(self.style.SUCCESS(f"Fixed {fixed} project membership(s)."))
