/** MiniPort testing switches.
 * Universal OTP is allowed only in local development or an explicitly marked
 * Lovable Preview build. Production must not define either preview flag.
 */
const isExplicitPreview =
  import.meta.env.VITE_MINIPORT_TEST_MODE === "true" &&
  import.meta.env.VITE_MINIPORT_ENV === "preview";

export const MINIPORT_TEST_MODE = import.meta.env.DEV || isExplicitPreview;
export const TEST_OTP = "123456";
