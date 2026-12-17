import PropTypes from "prop-types";

function ViewerButton({ active = false, className = "", children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border bg-fb-fill px-[11px] text-[12px] font-bold outline-offset-2 outline-accent enabled:hover:bg-fb-hover focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40 ${active ? "border-accent text-accent" : "border-fb-line"} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

ViewerButton.propTypes = { active: PropTypes.bool, className: PropTypes.string, children: PropTypes.node.isRequired };

export default ViewerButton;
