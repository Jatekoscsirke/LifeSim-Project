/**
 * The warning before the year ends: letting it pass with this year's choice or scene
 * unfinished (fix 5), or an action that spends the last months.
 */
export function AgeWarning(props: {
  text: string;
  confirm: string;
  onBack: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="yc-backdrop" role="dialog" aria-modal="true">
      <div className="frame warn-box" data-testid="age-warning">
        <p>{props.text}</p>
        <div className="warn-actions">
          <button className="primary" data-testid="age-warning-back" onClick={props.onBack}>
            Go back
          </button>
          <button className="ghost" data-testid="age-warning-confirm" onClick={props.onConfirm}>
            {props.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
