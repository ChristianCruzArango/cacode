export const ANGULAR_KNOWLEDGE = `
## Angular Best Practices

### Change Detection
- Use OnPush change detection strategy for performance: changeDetection: ChangeDetectionStrategy.OnPush
- Avoid calling methods in templates (recalculated every cycle); use pipes or computed signals instead
- Use trackBy with *ngFor to prevent unnecessary DOM recreation

### RxJS
- ALWAYS unsubscribe from observables: use takeUntilDestroyed(), async pipe, or explicit unsubscribe in ngOnDestroy
- Prefer async pipe in templates over manual subscribe: {{ data$ | async }}
- Avoid nested subscribes; use switchMap, mergeMap, or combineLatest instead
- Use shareReplay for shared observables to prevent duplicate HTTP calls

### Services & DI
- Provide services at the appropriate level (root, module, or component)
- Use providedIn: 'root' for singleton services
- Inject dependencies via constructor, not manual instantiation

### Modules & Lazy Loading
- Lazy load feature modules with loadChildren in routes
- Use standalone components where possible (Angular 14+)
- Avoid importing entire modules when you only need one component

### Security
- Use Angular's built-in sanitization; avoid bypassSecurityTrust* unless absolutely necessary
- Use HttpInterceptors for auth tokens and error handling
- Validate user input on both client and server side
`.trim();
