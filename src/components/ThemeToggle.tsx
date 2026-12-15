import { useTheme } from '../core/theme/theme';

/** Botón para alternar entre modo oscuro (predeterminado) y modo claro. */
export function ThemeToggle({
  className = 'btn btn--ghost btn--small',
  withLabel = false,
}: {
  className?: string;
  withLabel?: boolean;
}) {
  const [theme, toggle] = useTheme();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button className={className} type="button" onClick={toggle} title={label} aria-label={label}>
      {theme === 'dark' ? '☀️' : '🌙'}
      {withLabel && (theme === 'dark' ? ' Light mode' : ' Dark mode')}
    </button>
  );
}
