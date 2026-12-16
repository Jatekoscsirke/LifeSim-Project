/** The warning before Age Up when this year's choice or scene is unfinished (fix 5). */
export function AgeWarning(props: { text: string; onBack: () => void; onConfirm: () => void }) {
  return (
    <div className="yc-backdrop" role="dialog" aria-modal="true">
      <div className="frame warn-box" data-testid="age-warning">
        <p>{props.text}</p>
        <div className="warn-actions">
          <button className="primary" data-testid="age-warning-back" onClick={props.onBack}>
            Go back
          </button>
          <button className="ghost" data-testid="age-warning-confirm" onClick={props.onConfirm}>
            Age up anyway
          </button>
        </div>
      </div>
    </div>
  );
}
