import { cn } from '@/lib/utils';

// Approved Limassol Fitness logo 01. Geometry is fixed; regenerate files with scripts/brand/generate.py.
const BrandMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 320 320" aria-hidden="true" focusable="false" data-testid="brand-mark" className={cn('h-7 w-7 shrink-0', className)}>
    <rect width="320" height="320" rx="56" fill="var(--brand-mark-tile)" />
    <path fill="var(--brand-mark-letters)" d="M66 79H110V198H227V242H66Z M135 79H234V110H169V125H224V156H169V181H135Z" />
  </svg>
);

export default BrandMark;
