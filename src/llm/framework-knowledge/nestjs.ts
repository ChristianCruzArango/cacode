export const NESTJS_KNOWLEDGE = `
## NestJS Best Practices

### Modules
- One module per feature/domain; avoid monolithic AppModule
- Use forRoot/forRootAsync for dynamic module configuration
- Export only what other modules need; keep internal services private

### Guards, Interceptors & Pipes
- Use Guards for authentication/authorization (CanActivate)
- Use Interceptors for logging, caching, response transformation
- Use Pipes for input validation and transformation (ValidationPipe globally)
- Apply ValidationPipe globally: app.useGlobalPipes(new ValidationPipe({ whitelist: true }))

### DTOs & Validation
- Define DTOs with class-validator decorators for all endpoints
- Use whitelist: true in ValidationPipe to strip unknown properties
- Separate CreateDto and UpdateDto (use PartialType for updates)

### Error Handling
- Use built-in HttpException classes (NotFoundException, BadRequestException)
- Create custom exception filters for consistent error responses
- Never expose internal errors to clients; log them server-side

### Architecture
- Follow the Repository pattern for data access; inject repositories into services
- Use dependency injection for all cross-cutting concerns
- Use ConfigService for environment variables, not process.env directly
- Use async/await consistently; avoid mixing Promises and callbacks
`.trim();
