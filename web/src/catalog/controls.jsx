import PropTypes from "prop-types";
import { AlertTriangle } from "lucide-react";

const LOOKS = {
  default: "border-line bg-surface text-ink enabled:hover:bg-hover",
  ghost: "border-transparent bg-transparent text-ink enabled:hover:bg-hover",
  danger: "border-line bg-surface text-danger enabled:hover:bg-hover",
  primary: "border-brand bg-brand text-white",
  selected: "border-accent bg-accent-soft text-ink enabled:hover:bg-hover",
};
const SIZES = { medium: "min-h-9 rounded-lg px-[13px]", large: "min-h-11 rounded-[10px] px-[13px]", icon: "size-8 rounded-lg" };

export const INPUT = "min-h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] font-normal text-ink outline-offset-1 outline-accent placeholder:text-[light-dark(#757575,#a9a9a9)] focus-visible:outline-2";
export const HINT = "text-[12px] leading-normal text-muted";

export function Button({ look = "default", size = "medium", type = "button", className = "", children, ...props }) {
  return (
    <button
      type={type === "submit" ? "submit" : "button"}
      className={`inline-flex cursor-pointer items-center justify-center gap-[7px] border text-[12px] font-bold outline-offset-1 outline-accent focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50 ${LOOKS[look]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

Button.propTypes = {
  look: PropTypes.oneOf(Object.keys(LOOKS)), size: PropTypes.oneOf(Object.keys(SIZES)), type: PropTypes.string,
  className: PropTypes.string, children: PropTypes.node.isRequired,
};

export function Field({ label, hint = null, rich = false, className = "", children }) {
  const Tag = rich ? "div" : "label";
  return (
    <Tag className={`grid min-w-0 content-start gap-[5px] ${className}`}>
      <span className="text-[12px] font-bold">{label}</span>
      {children}
      {hint && <small className="text-[11px] text-muted">{hint}</small>}
    </Tag>
  );
}

Field.propTypes = {
  label: PropTypes.string.isRequired, hint: PropTypes.node, rich: PropTypes.bool, className: PropTypes.string, children: PropTypes.node.isRequired,
};

export function ErrorMessage({ children }) {
  return (
    <p className="flex items-center gap-2 rounded-[9px] bg-danger-soft px-[13px] py-2.5 text-[12px] text-danger" role="alert">
      <AlertTriangle size={15} aria-hidden="true" />{children}
    </p>
  );
}

ErrorMessage.propTypes = { children: PropTypes.node.isRequired };
