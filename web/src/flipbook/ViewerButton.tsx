import type { ComponentProps } from "react";

interface ViewerButtonProps extends Omit<ComponentProps<"button">, "type"> {
  active?: boolean;
}

function ViewerButton({ active = false, className = "", children, ...props }: ViewerButtonProps) {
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

export default ViewerButton;
