export const REACT_KNOWLEDGE = `
## React Best Practices

### Hooks
- Always include all dependencies in useEffect/useMemo/useCallback dependency arrays
- Clean up effects: return a cleanup function from useEffect for subscriptions, timers, listeners
- Avoid using useEffect for derived state; compute during render or use useMemo
- Do not call hooks conditionally or inside loops

### Performance
- Use React.memo() for components that receive stable props but re-render due to parent
- Use useMemo for expensive computations, useCallback for stable function references passed as props
- Always provide a stable key prop in lists (not array index if items can reorder)
- Use code splitting with React.lazy() and Suspense for large bundles

### State Management
- Lift state up only as far as needed; colocate state near where it's used
- Use useReducer for complex state logic instead of multiple useState
- Avoid prop drilling with Context or state management libraries
- Do not store derived values in state; compute them from source state

### Patterns
- Prefer composition over inheritance; use children and render props
- Extract reusable logic into custom hooks (useAuth, useFetch, etc.)
- Keep components small and focused; split when a component does too much
- Use Error Boundaries to catch rendering errors gracefully
`.trim();
