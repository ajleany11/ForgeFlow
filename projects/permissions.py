"""
projects/permissions.py

Shared project-role access checks, used by every app whose data is scoped to
a Project (projects, workflows, models_routing, ui_builder, api_designer,
designer). Each app already enforces project *membership* (via get_queryset
filtering and/or its own _assert_project_access-style checks) — these helpers
add the additional *role* check on top: the 'reviewer' role may view project
data but never create/update/delete it.

Usage
-----
Call `assert_project_write_access(project, user)` at the top of any view
method that mutates project-scoped data, after resolving `project` (e.g. via
`self.get_object()` or a parent object's `.project`). It raises
PermissionDenied (-> 403) if the user is a reviewer on that project.

Read access (can the user see this project at all) is intentionally NOT
handled here — that's already enforced per-app via get_queryset/get_object,
which 404s or excludes projects the user isn't a member/creator of.
"""

from rest_framework.exceptions import PermissionDenied


def has_project_access(project, user):
    """
    Whether `user` can view `project` at all — i.e. they created it or hold
    any membership role (owner/developer/reviewer) on it.

    Centralizes a check that used to be re-implemented independently across
    workflows, ui_builder, designer, api_designer, models_routing, generator,
    and comments. No-op-safe: returns False for project=None rather than
    raising, so callers can use it directly in a boolean expression.
    """
    if project is None:
        return False
    return project.created_by_id == user.id or project.members.filter(user=user).exists()


def is_reviewer(project, user):
    """Whether `user`'s membership role on `project` is 'reviewer'."""
    if project is None:
        return False
    member = project.members.filter(user=user).first()
    return bool(member and member.role == 'reviewer')


def assert_project_write_access(project, user):
    """
    Raise PermissionDenied if `user` only has read (reviewer) access to
    `project`. No-op if `project` is None (caller has nothing to scope to
    yet, e.g. malformed payload — let serializer validation handle that) or
    if the user isn't a reviewer.
    """
    if is_reviewer(project, user):
        raise PermissionDenied('Reviewers have read-only access to this project.')


def assert_project_owner_access(project, user):
    """
    Raise PermissionDenied unless `user` holds the 'owner' role on `project`.
    Used for destructive actions (project deletion) that only owners may perform.
    """
    if project is None:
        return
    member = project.members.filter(user=user).first()
    if not member or member.role != 'owner':
        raise PermissionDenied('Only project owners can perform this action.')
