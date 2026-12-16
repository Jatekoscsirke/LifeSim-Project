/** The bottom bar: Travel, Actions and Inventory tabs (the others arrive in later milestones). */
import { Icon } from '../icons';
import type { View } from './SideNav';

export type Tab = 'actions' | 'travel';

export function BottomBar(props: {
  view: View;
  setView: (v: View) => void;
  tab: Tab | null;
  setTab: (t: Tab | null) => void;
}) {
  const { view, setView, tab, setTab } = props;
  return (
    <footer className="g-bottom frame">
      <BottomTab
        icon="map"
        label="Travel"
        active={tab === 'travel'}
        onClick={() => {
          setView('chronicle');
          setTab(tab === 'travel' ? null : 'travel');
        }}
      />
      <BottomTab icon="people" label="Relationships" later="Milestone 2.5" />
      <BottomTab
        icon="swords"
        label="Actions"
        active={tab === 'actions'}
        onClick={() => {
          setView('chronicle');
          setTab(tab === 'actions' ? null : 'actions');
        }}
      />
      <BottomTab
        icon="bag"
        label="Inventory"
        active={view === 'inventory'}
        onClick={() => setView(view === 'inventory' ? 'chronicle' : 'inventory')}
      />
      <BottomTab icon="compass" label="Skills" later="Milestone 3" />
    </footer>
  );
}

function BottomTab(props: {
  icon: string;
  label: string;
  active?: boolean;
  later?: string;
  onClick?: () => void;
}) {
  return (
    <button
      className={props.active ? 'active' : ''}
      disabled={Boolean(props.later)}
      title={props.later ? `Arrives in ${props.later}` : undefined}
      onClick={props.onClick}
    >
      <Icon name={props.icon} size={24} />
      <span>{props.label}</span>
    </button>
  );
}
