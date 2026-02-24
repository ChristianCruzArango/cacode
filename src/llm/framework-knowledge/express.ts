export const EXPRESS_KNOWLEDGE = `
## Express Best Practices

### Middleware
- Use helmet() for security headers
- Use cors() with specific origins, not '*' in production
- Use express.json() with size limits: express.json({ limit: '10kb' })
- Order middleware correctly: security > parsing > auth > routes > error handling

### Error Handling
- Always create a centralized error handling middleware: (err, req, res, next) =>
- Wrap async route handlers to catch rejected promises: use express-async-errors or manual try/catch
- Never send stack traces to clients; log them server-side
- Use proper HTTP status codes (400 for bad input, 401 for unauth, 403 for forbidden, 404 for not found)

### Security
- Validate and sanitize all user input (body, params, query)
- Use parameterized queries; never concatenate user input into SQL
- Implement rate limiting on auth endpoints: express-rate-limit
- Set secure cookie options: httpOnly, secure, sameSite
- Use HTTPS in production; redirect HTTP to HTTPS

### Architecture
- Separate routes, controllers, services, and data access layers
- Use Router() for modular route definitions
- Keep route handlers thin; delegate to services
- Use environment variables for configuration (never hardcode secrets)

### Performance
- Use compression middleware for response compression
- Implement proper caching headers (ETag, Cache-Control)
- Use connection pooling for database connections
- Avoid synchronous operations in request handlers
`.trim();
