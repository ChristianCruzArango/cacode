export const LARAVEL_KNOWLEDGE = `
## Laravel Best Practices

### Eloquent ORM
- ALWAYS use eager loading (with()) to prevent N+1 queries: User::with('posts', 'roles')->get()
- Define $fillable or $guarded on every model to prevent mass assignment vulnerabilities
- Use query scopes for reusable conditions: scopeActive(), scopePublished()
- Prefer chunking for large datasets: Model::chunk(200, fn) instead of Model::all()
- Use accessors/mutators (casts) for data transformation, not manual manipulation

### Controllers
- Keep controllers thin: extract business logic to Services or Actions
- Use Form Requests for validation instead of inline $request->validate()
- Return resources/responses, not raw arrays: return new UserResource($user)

### Security
- NEVER disable CSRF globally; exempt only specific API routes if needed
- Use Gate/Policy for authorization, not manual checks in controllers
- Use Hash::make() for passwords, never md5() or sha1()
- Use config() helper instead of env() outside of config files (env() returns null when cached)

### Architecture
- Register bindings in Service Providers, not in controllers
- Use Events and Listeners for side effects (emails, notifications)
- Queue heavy operations: dispatch(new ProcessJob($data))
- Use Laravel's built-in features: Cache, Queue, Events, Notifications

### Performance
- Use config:cache, route:cache, view:cache in production
- Avoid N+1: always eager load relationships accessed in loops
- Use database indexes on frequently queried columns
- Paginate results: Model::paginate(15) instead of Model::all()
`.trim();
