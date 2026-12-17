import PropTypes from "prop-types";

const SHADE = "after:pointer-events-none after:absolute after:inset-0";
const SIDES = {
  left: `[clip-path:inset(-80px_0_-80px_-80px)] ${SHADE} after:bg-[linear-gradient(to_left,rgb(0_0_0/16%),rgb(0_0_0/5%)_4%,transparent_9%)]`,
  right: `[clip-path:inset(-80px_-80px_-80px_0)] ${SHADE} after:bg-[linear-gradient(to_right,rgb(0_0_0/18%),rgb(0_0_0/6%)_4%,transparent_9%)]`,
};
const SHADOW = "shadow-[0_14px_34px_rgb(15_23_42/18%)] dark:shadow-[0_18px_40px_rgb(0_0_0/38%)]";

function Sheet({ side = undefined, shadow = false, blank = false, children = null }) {
  const look = blank ? "" : `bg-white ${shadow ? SHADOW : ""}`;
  return (
    <div data-sheet aria-hidden={blank || undefined} className={`@container relative size-full overflow-hidden ${look} ${SIDES[side] || ""}`}>
      {children}
    </div>
  );
}

Sheet.propTypes = { side: PropTypes.oneOf(["left", "right"]), shadow: PropTypes.bool, blank: PropTypes.bool, children: PropTypes.node };

export default Sheet;
