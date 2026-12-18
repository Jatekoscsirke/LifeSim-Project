/** The main menu's buttons and arrow-key movement (D79), kept apart so they can be unit tested. */

export interface MenuItem {
  id: 'continue' | 'new' | 'settings' | 'quit';
  label: string;
}

/** The menu buttons, top to bottom. Continue only when there is a life to continue. */
export function menuItems(saveCount: number): MenuItem[] {
  return [
    ...(saveCount > 0 ? [{ id: 'continue' as const, label: 'Continue' }] : []),
    { id: 'new', label: 'New Game' },
    { id: 'settings', label: 'Settings' },
    { id: 'quit', label: 'Quit' },
  ];
}

/** Arrow-key movement through a list that wraps at both ends. */
export function stepIndex(index: number, delta: number, count: number): number {
  return (((index + delta) % count) + count) % count;
}
