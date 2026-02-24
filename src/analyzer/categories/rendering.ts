import type { AnalysisCategory } from '../../types/index.js';
import type { StaticRule } from './best-practices.js';

export const CATEGORY: AnalysisCategory = 'rendering';

export const DESCRIPTION = 'Analyzes UI code for rendering optimization issues, unnecessary re-renders, and performance bottlenecks.';

export const STATIC_RULES: StaticRule[] = [
  // ─── React / JSX ───
  {
    id: 'render-inline-function',
    pattern: /(?:onClick|onChange|onSubmit|onBlur|onFocus)\s*=\s*\{\s*\(\s*\)\s*=>/,
    title: 'Inline arrow function in JSX prop',
    description: 'Inline functions create new references on each render, preventing memoization. Extract to useCallback.',
    suggestion: 'Extract the handler: const handleClick = useCallback(() => { ... }, [deps]); then onClick={handleClick}.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-inline-object',
    pattern: /style\s*=\s*\{\s*\{/,
    title: 'Inline style object in JSX',
    description: 'Inline style objects create new references on each render. Extract to a constant or useMemo.',
    suggestion: 'Move style outside component: const styles = { color: "red" }; or use useMemo().',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-missing-key',
    pattern: /\.map\s*\([^)]*\)\s*=>\s*(?:<\w+\s+(?!.*key\s*=))/,
    title: 'Missing key prop in list rendering',
    description: 'List items must have a unique key prop for efficient reconciliation.',
    suggestion: 'Add a unique key: items.map(item => <Item key={item.id} ... />). Avoid using array index as key.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-large-useeffect',
    pattern: /useEffect\s*\(\s*\(\)\s*=>\s*\{[\s\S]{500,}/,
    title: 'Large useEffect body',
    description: 'Large useEffect blocks are hard to maintain. Split into smaller, focused effects.',
    suggestion: 'Split into multiple useEffect hooks, each handling one concern, with appropriate dependency arrays.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-index-as-key',
    pattern: /\.map\s*\(\s*\([^,)]*,\s*(\w+)\s*\).*key\s*=\s*\{\s*\1\s*\}/,
    title: 'Array index used as key',
    description: 'Using array index as key can cause issues with list reordering. Use a stable unique identifier.',
    suggestion: 'Use a unique property from the data: key={item.id} instead of key={index}.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  // ─── Django Templates ───
  {
    id: 'render-django-no-cache',
    pattern: /\{%\s*for\s+\w+\s+in\s+\w+\.objects\.all/,
    title: 'Database query in Django template',
    description: 'Running database queries directly in templates is slow and hard to optimize.',
    suggestion: 'Move the query to the view and pass results via context: context["items"] = Item.objects.all().',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'render-django-unescaped',
    pattern: /\{\{\s*\w+\s*\|\s*safe\s*\}\}/,
    title: 'Unescaped template variable with |safe',
    description: 'Using |safe disables auto-escaping. Ensure the content is trusted or sanitized.',
    suggestion: 'Remove |safe filter if not needed, or sanitize the content with bleach.clean() before rendering.',
    severity: 'warning',
    languages: ['Python'],
  },
  // ─── React (advanced) ───
  {
    id: 'render-usestate-object',
    pattern: /useState\s*\(\s*\{/,
    title: 'useState with object (consider useReducer)',
    description: 'Using useState with complex objects can cause unnecessary re-renders when only one property changes.',
    suggestion: 'For complex state, use useReducer or split into multiple useState calls for independent values.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-no-memo-component',
    pattern: /export\s+(?:default\s+)?function\s+\w+\s*\(\s*\{[^}]*\}\s*:\s*\w+\)/,
    title: 'Component with destructured props not wrapped in memo',
    description: 'Components receiving props may re-render unnecessarily. Consider React.memo for expensive components.',
    suggestion: 'Wrap with React.memo if the component is expensive: export default React.memo(MyComponent).',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-useeffect-no-deps',
    pattern: /useEffect\s*\(\s*(?:\(\)|[^,)]+)\s*\)\s*;/,
    title: 'useEffect without dependency array',
    description: 'useEffect without a dependency array runs on every render, which is usually not intended.',
    suggestion: 'Add a dependency array: useEffect(() => { ... }, [dep1, dep2]) or [] for mount-only effect.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-large-component',
    pattern: /(?:function|const)\s+\w+(?:Component|Page|View|Screen)\s*[=(]/,
    title: 'Large component name detected — verify size',
    description: 'Components should be small and focused. Large components are hard to test and cause unnecessary re-renders.',
    suggestion: 'Split into smaller sub-components. Extract reusable pieces and use composition.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'render-dangerouslysetinnerhtml',
    pattern: /dangerouslySetInnerHTML/,
    title: 'dangerouslySetInnerHTML usage',
    description: 'dangerouslySetInnerHTML bypasses React DOM escaping. Ensure content is sanitized to prevent XSS.',
    suggestion: 'Sanitize content with DOMPurify: dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }}.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  // ─── C# / .NET (Razor / Blazor) ───
  {
    id: 'render-razor-raw-html',
    pattern: /@Html\.Raw\s*\(/,
    title: '@Html.Raw() in Razor view',
    description: 'Html.Raw() bypasses auto-encoding. Ensure content is sanitized to prevent XSS.',
    suggestion: 'Use @Model.Property for auto-encoded output. Only use Html.Raw() for trusted content.',
    severity: 'warning',
    languages: ['C#'],
  },
  {
    id: 'render-razor-viewbag',
    pattern: /ViewBag\.\w+/,
    title: 'ViewBag usage in Razor view',
    description: 'ViewBag is dynamic and error-prone. Use strongly typed ViewModels instead.',
    suggestion: 'Create a ViewModel class and pass it to the view: return View(new MyViewModel { ... }).',
    severity: 'info',
    languages: ['C#'],
  },
  // ─── PHP (Blade / Twig) ───
  {
    id: 'render-php-echo-raw',
    pattern: /\{!!\s*\$\w+\s*!!\}/,
    title: 'Unescaped output in Blade ({!! !!})',
    description: '{!! !!} bypasses Blade auto-escaping. Use {{ }} for auto-escaped output.',
    suggestion: 'Use {{ $variable }} for auto-escaped output. Only use {!! !!} for trusted HTML.',
    severity: 'warning',
    languages: ['PHP'],
  },
  // ─── Swift (SwiftUI / UIKit) ───
  {
    id: 'render-swift-main-thread',
    pattern: /DispatchQueue\.global\(\)\.async\s*\{[^}]*(?:\.text|\.image|\.hidden|reloadData)/,
    title: 'UI update on background thread (Swift)',
    description: 'UI updates must happen on the main thread in iOS/macOS.',
    suggestion: 'Wrap UI updates: DispatchQueue.main.async { self.label.text = "value" }.',
    severity: 'critical',
    languages: ['Swift'],
  },
  // ─── Kotlin (Android) ───
  {
    id: 'render-kotlin-findviewbyid',
    pattern: /findViewById\s*\(/,
    title: 'findViewById() usage (Android)',
    description: 'findViewById is verbose and error-prone. Use ViewBinding or Jetpack Compose.',
    suggestion: 'Use ViewBinding: binding.myTextView instead of findViewById(R.id.myTextView).',
    severity: 'info',
    languages: ['Kotlin'],
  },
];
