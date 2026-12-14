import { Link } from 'react-router-dom';
import { profilePath } from './api';

/**
 * A player's name that opens their profile. Use `newTab` where leaving the page would
 * interrupt a game (e.g. the opponent's name during a ranked battle).
 */
export function PlayerLink({ name, newTab, className = '' }: { name: string; newTab?: boolean; className?: string }) {
  if (!name) return null;
  if (newTab) {
    return (
      <a className={`player-link ${className}`} href={`#${profilePath(name)}`} target="_blank" rel="noopener" title={`Open ${name}’s profile in a new tab`}>
        {name}
      </a>
    );
  }
  return (
    <Link className={`player-link ${className}`} to={profilePath(name)} title={`See ${name}’s profile`}>
      {name}
    </Link>
  );
}
