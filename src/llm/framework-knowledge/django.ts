export const DJANGO_KNOWLEDGE = `
## Django Best Practices

### ORM
- Use select_related() for ForeignKey/OneToOne to prevent N+1 with JOINs
- Use prefetch_related() for ManyToMany/reverse FK to batch separate queries
- Use .only() / .defer() to limit fetched columns
- Use .count() instead of len(queryset) — runs SQL COUNT vs fetching all rows
- Use F() expressions for database-level operations instead of Python-side

### Views
- Use class-based views (CBV) for CRUD; function views for simple/custom logic
- Always validate input with Django Forms or DRF Serializers
- Use get_object_or_404() instead of manual try/except DoesNotExist
- Return proper HTTP status codes; use JsonResponse for API endpoints

### Security
- Never set DEBUG=True in production
- Keep SECRET_KEY in environment variables, never commit it
- Set ALLOWED_HOSTS to specific domains, never ['*']
- Use @login_required or permission_classes on all protected views
- Use CSRF protection; only exempt API views with proper token auth

### Settings
- Use django-environ or similar for environment-based config
- Split settings: base.py, development.py, production.py
- Use DATABASES config from environment, never hardcode credentials

### Performance
- Use database indexes on frequently filtered/ordered fields
- Use Django's cache framework for expensive queries
- Paginate QuerySets; never pass .all() to templates without limits
- Use async views (Django 4.1+) for I/O-bound operations
`.trim();
